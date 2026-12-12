import { apiClient } from './client';
import { BookingItem, EventItem, EventSearchFilters } from '../types';

export async function fetchUpcomingEventsApi(): Promise<EventItem[]> {
  const { data } = await apiClient.get<{ events: EventItem[] }>('/events');
  return data.events;
}

export async function searchEventsApi(filters: EventSearchFilters): Promise<EventItem[]> {
  const params: Record<string, string> = {};
  (Object.keys(filters) as Array<keyof EventSearchFilters>).forEach((key) => {
    const value = filters[key]?.trim();
    if (value) {
      params[key] = value;
    }
  });

  const { data } = await apiClient.get<{ events: EventItem[] }>('/events/search', { params });
  return data.events;
}

export async function bookTicketsApi(eventId: string, tickets: number): Promise<BookingItem> {
  const { data } = await apiClient.post<{ booking: BookingItem }>(`/events/${eventId}/book`, {
    tickets,
  });
  return data.booking;
}

export interface EventMutationPayload {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export async function createEventApi(payload: EventMutationPayload): Promise<EventItem> {
  const { data } = await apiClient.post<{ event: EventItem }>('/events', payload);
  return data.event;
}

export async function updateEventApi(
  eventId: string,
  payload: Partial<EventMutationPayload>,
): Promise<EventItem> {
  const { data } = await apiClient.put<{ event: EventItem }>(`/events/${eventId}`, payload);
  return data.event;
}

export async function deleteEventApi(eventId: string): Promise<void> {
  await apiClient.delete(`/events/${eventId}`);
}

export async function addSeatsApi(eventId: string, seats: number): Promise<EventItem> {
  const { data } = await apiClient.post<{ event: EventItem }>(`/events/${eventId}/add-seats`, {
    seats,
  });
  return data.event;
}
