import { Event } from '@prisma/client';
import { AppError } from '../errors/AppError';
import { IEventRepository } from '../repositories/event.repository';
import {
  CreateEventInput,
  SearchEventsQuery,
  UpdateEventInput,
} from '../validators/event.validator';

export class EventService {
  constructor(private readonly eventRepository: IEventRepository) {}

  async createEvent(input: CreateEventInput): Promise<Event> {
    const existing = await this.eventRepository.findByEventCode(input.eventCode);
    if (existing) {
      throw new AppError('An event with this eventCode already exists', 409);
    }
    return this.eventRepository.create(input);
  }

  async getUpcomingEvents(): Promise<Event[]> {
    return this.eventRepository.findUpcoming(new Date());
  }

  async searchEvents(filters: SearchEventsQuery): Promise<Event[]> {
    return this.eventRepository.search(filters);
  }

  async getEventById(id: string): Promise<Event> {
    const event = await this.eventRepository.findById(id);
    if (!event) {
      throw new AppError('Event not found', 404);
    }
    return event;
  }

  async updateEvent(id: string, input: UpdateEventInput): Promise<Event> {
    const existingEvent = await this.eventRepository.findById(id);
    if (!existingEvent) {
      throw new AppError('Event not found', 404);
    }

    if (input.eventCode && input.eventCode !== existingEvent.eventCode) {
      const codeOwner = await this.eventRepository.findByEventCode(input.eventCode);
      if (codeOwner && codeOwner.id !== id) {
        throw new AppError('An event with this eventCode already exists', 409);
      }
    }

    return this.eventRepository.update(id, input);
  }

  async deleteEvent(id: string): Promise<void> {
    const existingEvent = await this.eventRepository.findById(id);
    if (!existingEvent) {
      throw new AppError('Event not found', 404);
    }
    await this.eventRepository.delete(id);
  }
}
