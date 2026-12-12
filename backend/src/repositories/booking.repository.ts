import { Booking, BookingStatus, Event, PrismaClient } from '@prisma/client';
import { AppError } from '../errors/AppError';

export type BookingWithEvent = Booking & { event: Event };

export interface IBookingRepository {
  bookTicketsTransactional(userId: string, eventId: string, tickets: number): Promise<Booking>;
  addSeats(eventId: string, seats: number): Promise<Event>;
  findByUserIdWithEvent(userId: string): Promise<BookingWithEvent[]>;
  cancelBookingTransactional(bookingId: string, userId: string): Promise<Booking>;
}

export class PrismaBookingRepository implements IBookingRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async bookTicketsTransactional(
    userId: string,
    eventId: string,
    tickets: number,
  ): Promise<Booking> {
    return this.prisma.$transaction(async (tx) => {
      const event = await tx.event.findUnique({ where: { id: eventId } });
      if (!event) {
        throw new AppError('Event not found', 404);
      }

      const now = new Date();
      if (event.dateTime <= now) {
        throw new AppError('Cannot book tickets for a past event', 400);
      }

      const updated = await tx.event.updateMany({
        where: {
          id: eventId,
          seatsAvailable: { gte: tickets },
          dateTime: { gt: now },
        },
        data: {
          seatsAvailable: { decrement: tickets },
        },
      });

      if (updated.count === 0) {
        throw new AppError('Not enough seats available', 400);
      }

      return tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          totalPrice: Number((event.ticketPrice * tickets).toFixed(2)),
          status: BookingStatus.CONFIRMED,
        },
      });
    });
  }

  async addSeats(eventId: string, seats: number): Promise<Event> {
    const existing = await this.prisma.event.findUnique({ where: { id: eventId } });
    if (!existing) {
      throw new AppError('Event not found', 404);
    }

    return this.prisma.event.update({
      where: { id: eventId },
      data: {
        seatsAvailable: { increment: seats },
      },
    });
  }

  async findByUserIdWithEvent(userId: string): Promise<BookingWithEvent[]> {
    return this.prisma.booking.findMany({
      where: { userId },
      include: { event: true },
      orderBy: { bookedAt: 'desc' },
    });
  }

  async cancelBookingTransactional(bookingId: string, userId: string): Promise<Booking> {
    return this.prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { event: true },
      });

      if (!booking) {
        throw new AppError('Booking not found', 404);
      }

      if (booking.userId !== userId) {
        throw new AppError('Forbidden: you can only cancel your own booking', 403);
      }

      if (booking.event.dateTime <= new Date()) {
        throw new AppError('Cannot cancel booking after the event has started', 400);
      }

      const updated = await tx.booking.updateMany({
        where: {
          id: bookingId,
          userId,
          status: BookingStatus.CONFIRMED,
        },
        data: {
          status: BookingStatus.CANCELLED,
        },
      });

      if (updated.count === 0) {
        throw new AppError('Booking is already cancelled', 409);
      }

      await tx.event.update({
        where: { id: booking.eventId },
        data: {
          seatsAvailable: { increment: booking.tickets },
        },
      });

      return tx.booking.findUniqueOrThrow({ where: { id: bookingId } });
    });
  }
}
