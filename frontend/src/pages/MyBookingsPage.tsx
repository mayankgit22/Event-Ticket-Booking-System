import { useCallback, useEffect, useState } from 'react';
import { cancelBookingApi, fetchMyBookingsApi } from '../api/bookings.api';
import { extractErrorMessage } from '../api/client';
import { BookingItem } from '../types';

export function MyBookingsPage() {
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchMyBookingsApi();
      setBookings(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load bookings'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const handleCancel = async (bookingId: string) => {
    setError(null);
    setCancellingId(bookingId);
    try {
      const updated = await cancelBookingApi(bookingId);
      setBookings((prev) =>
        prev.map((item) => (item.id === bookingId ? { ...item, status: updated.status } : item)),
      );
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to cancel booking'));
    } finally {
      setCancellingId(null);
    }
  };

  const canCancelBooking = (booking: BookingItem): boolean => {
    if (booking.status !== 'CONFIRMED') return false;
    if (!booking.event) return false;
    return new Date(booking.event.dateTime).getTime() > Date.now();
  };

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl dark:text-white">My Bookings</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Review your ticket reservations and manage upcoming bookings.
        </p>
      </section>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2].map((item) => (
            <div
              key={item}
              className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-slate-100"
            />
          ))}
        </div>
      ) : bookings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-base font-medium text-slate-700">You have no bookings yet.</p>
          <p className="mt-1 text-sm text-slate-500">Explore upcoming events to book tickets.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => {
            const cancellable = canCancelBooking(booking);
            const eventDate = booking.event
              ? new Date(booking.event.dateTime).toLocaleString(undefined, {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })
              : 'N/A';
            const bookedAt = new Date(booking.bookedAt).toLocaleString(undefined, {
              dateStyle: 'medium',
              timeStyle: 'short',
            });

            return (
              <article
                key={booking.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        booking.status === 'CONFIRMED'
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {booking.status}
                    </span>
                    {booking.event && (
                      <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                        {booking.event.eventCode}
                      </span>
                    )}
                  </div>

                  <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                    {booking.event?.name ?? 'Event'}
                  </h2>

                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {booking.event?.venue ?? 'Venue unavailable'} • {eventDate}
                  </p>

                  <div className="flex flex-wrap gap-x-5 gap-y-1 pt-1 text-sm text-slate-700 dark:text-slate-300">
                    <span>
                      Tickets: <strong>{booking.tickets}</strong>
                    </span>
                    <span>
                      Total Paid: <strong>${booking.totalPrice.toFixed(2)}</strong>
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">Booked: {bookedAt}</span>
                  </div>
                </div>

                {cancellable && (
                  <div className="shrink-0">
                    <button
                      type="button"
                      disabled={cancellingId === booking.id}
                      onClick={() => void handleCancel(booking.id)}
                      className="rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50 transition-colors cursor-pointer dark:border-red-800 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/40"
                    >
                      {cancellingId === booking.id ? 'Cancelling...' : 'Cancel'}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
