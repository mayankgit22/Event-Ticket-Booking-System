import { Event, Prisma, PrismaClient } from '@prisma/client';
import {
  CreateEventInput,
  SearchEventsQuery,
  UpdateEventInput,
} from '../validators/event.validator';

export interface IEventRepository {
  create(data: CreateEventInput): Promise<Event>;
  findById(id: string): Promise<Event | null>;
  findByEventCode(eventCode: string): Promise<Event | null>;
  findUpcoming(now: Date): Promise<Event[]>;
  search(filters: SearchEventsQuery): Promise<Event[]>;
  update(id: string, data: UpdateEventInput): Promise<Event>;
  delete(id: string): Promise<void>;
}

export class PrismaEventRepository implements IEventRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(data: CreateEventInput): Promise<Event> {
    return this.prisma.event.create({ data });
  }

  async findById(id: string): Promise<Event | null> {
    return this.prisma.event.findUnique({ where: { id } });
  }

  async findByEventCode(eventCode: string): Promise<Event | null> {
    return this.prisma.event.findUnique({ where: { eventCode } });
  }

  async findUpcoming(now: Date): Promise<Event[]> {
    return this.prisma.event.findMany({
      where: {
        dateTime: {
          gt: now,
        },
      },
      orderBy: {
        dateTime: 'asc',
      },
    });
  }

  async search(filters: SearchEventsQuery): Promise<Event[]> {
    const where: Prisma.EventWhereInput = {};

    if (filters.name) {
      where.name = { contains: filters.name, mode: 'insensitive' };
    }

    if (filters.venue) {
      where.venue = { contains: filters.venue, mode: 'insensitive' };
    }

    if (filters.category) {
      where.category = { contains: filters.category, mode: 'insensitive' };
    }

    if (filters.startDate || filters.endDate) {
      where.dateTime = {
        ...(filters.startDate ? { gte: filters.startDate } : {}),
        ...(filters.endDate ? { lte: filters.endDate } : {}),
      };
    }

    if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
      where.ticketPrice = {
        ...(filters.minPrice !== undefined ? { gte: filters.minPrice } : {}),
        ...(filters.maxPrice !== undefined ? { lte: filters.maxPrice } : {}),
      };
    }

    return this.prisma.event.findMany({
      where,
      orderBy: {
        dateTime: 'asc',
      },
    });
  }

  async update(id: string, data: UpdateEventInput): Promise<Event> {
    return this.prisma.event.update({
      where: { id },
      data,
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.event.delete({ where: { id } });
  }
}
