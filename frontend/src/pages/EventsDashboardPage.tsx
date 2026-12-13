import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchUpcomingEventsApi, searchEventsApi } from '../api/events.api';
import { extractErrorMessage } from '../api/client';
import { BookingModal } from '../components/BookingModal';
import { EventCard } from '../components/EventCard';
import { EventSearchBar } from '../components/EventSearchBar';
import { useAuth } from '../context/AuthContext';
import { EventItem, EventSearchFilters } from '../types';

export function EventsDashboardPage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  const loadUpcoming = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchUpcomingEventsApi();
      setEvents(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load upcoming events'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUpcoming();
  }, [loadUpcoming]);

  const handleSearch = async (filters: EventSearchFilters) => {
    setIsLoading(true);
    setError(null);
    setSuccessMessage(null);
    try {
      const hasAnyFilter = Object.values(filters).some((v) => Boolean(v?.trim()));
      const data = hasAnyFilter
        ? await searchEventsApi(filters)
        : await fetchUpcomingEventsApi();
      setEvents(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to search events'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleBookClick = (event: EventItem) => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    setSuccessMessage(null);
    setSelectedEvent(event);
  };

  const handleBookingSuccess = (eventId: string, ticketsBooked: number) => {
    setEvents((prev) =>
      prev.map((ev) =>
        ev.id === eventId
          ? { ...ev, seatsAvailable: Math.max(0, ev.seatsAvailable - ticketsBooked) }
          : ev,
      ),
    );
    const bookedName = selectedEvent?.name ?? 'event';
    setSelectedEvent(null);
    setSuccessMessage(`Successfully booked ${ticketsBooked} ticket(s) for ${bookedName}!`);
  };

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl dark:text-white">Upcoming Events</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Browse upcoming concerts, conferences, and workshops and reserve your seats.
        </p>
      </section>

      <EventSearchBar
        onSearch={(filters) => void handleSearch(filters)}
        onReset={() => void loadUpcoming()}
        isLoading={isLoading}
      />

      {successMessage && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {successMessage}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-slate-100"
            />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-base font-medium text-slate-700">No events match your criteria.</p>
          <p className="mt-1 text-sm text-slate-500">Try clearing filters or checking back later.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard key={event.id} event={event} onBookClick={handleBookClick} />
          ))}
        </div>
      )}

      {selectedEvent && (
        <BookingModal
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
          onSuccess={handleBookingSuccess}
        />
      )}
    </div>
  );
}
