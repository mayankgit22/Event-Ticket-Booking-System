import { apiClient } from './client';
import { BookingItem } from '../types';

export async function fetchMyBookingsApi(): Promise<BookingItem[]> {
  const { data } = await apiClient.get<{ bookings: BookingItem[] }>('/bookings/me');
  return data.bookings;
}

export async function cancelBookingApi(bookingId: string): Promise<BookingItem> {
  const { data } = await apiClient.post<{ booking: BookingItem }>(`/bookings/${bookingId}/cancel`);
  return data.booking;
}
