import { Booking, Event } from '@prisma/client';
import { BookingWithEvent, IBookingRepository } from '../repositories/booking.repository';

export class BookingService {
  constructor(private readonly bookingRepository: IBookingRepository) {}

  async bookTickets(userId: string, eventId: string, tickets: number): Promise<Booking> {
    return this.bookingRepository.bookTicketsTransactional(userId, eventId, tickets);
  }

  async addSeats(eventId: string, seats: number): Promise<Event> {
    return this.bookingRepository.addSeats(eventId, seats);
  }

  async getUserBookings(userId: string): Promise<BookingWithEvent[]> {
    return this.bookingRepository.findByUserIdWithEvent(userId);
  }

  async cancelBooking(bookingId: string, userId: string): Promise<Booking> {
    return this.bookingRepository.cancelBookingTransactional(bookingId, userId);
  }
}
