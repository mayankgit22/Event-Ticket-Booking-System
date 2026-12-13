import { FormEvent, useCallback, useEffect, useState } from 'react';
import { extractErrorMessage } from '../api/client';
import {
  addSeatsApi,
  createEventApi,
  deleteEventApi,
  EventMutationPayload,
  fetchUpcomingEventsApi,
  updateEventApi,
} from '../api/events.api';
import { EventItem } from '../types';

interface EventFormState {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  dateTime: string;
  ticketPrice: string;
  seatsAvailable: string;
}

const emptyForm: EventFormState = {
  eventCode: '',
  name: '',
  venue: '',
  category: '',
  dateTime: '',
  ticketPrice: '',
  seatsAvailable: '',
};

function toDateTimeLocalValue(isoString: string): string {
  const date = new Date(isoString);
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

export function AdminPanelPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<EventFormState>(emptyForm);
  const [isSaving, setIsSaving] = useState(false);

  const [seatInputs, setSeatInputs] = useState<Record<string, string>>({});

  const loadEvents = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchUpcomingEventsApi();
      setEvents(data);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load events'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const handleFormChange = (field: keyof EventFormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleEditClick = (event: EventItem) => {
    setError(null);
    setSuccess(null);
    setEditingId(event.id);
    setForm({
      eventCode: event.eventCode,
      name: event.name,
      venue: event.venue,
      category: event.category,
      dateTime: toDateTimeLocalValue(event.dateTime),
      ticketPrice: String(event.ticketPrice),
      seatsAvailable: String(event.seatsAvailable),
    });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setForm(emptyForm);
  };

  const handleSubmitEvent = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const ticketPrice = Number(form.ticketPrice);
    const seatsAvailable = Number(form.seatsAvailable);

    if (!form.eventCode.trim() || !form.name.trim() || !form.venue.trim() || !form.category.trim()) {
      setError('Event code, name, venue, and category are required.');
      return;
    }
    if (!form.dateTime) {
      setError('Date and time are required.');
      return;
    }
    if (Number.isNaN(ticketPrice) || ticketPrice < 0) {
      setError('Ticket price must be a non-negative number.');
      return;
    }
    if (!Number.isInteger(seatsAvailable) || seatsAvailable < 0) {
      setError('Seats available must be a non-negative whole number.');
      return;
    }

    const payload: EventMutationPayload = {
      eventCode: form.eventCode.trim(),
      name: form.name.trim(),
      venue: form.venue.trim(),
      category: form.category.trim(),
      dateTime: new Date(form.dateTime).toISOString(),
      ticketPrice,
      seatsAvailable,
    };

    setIsSaving(true);
    try {
      if (editingId) {
        const updated = await updateEventApi(editingId, payload);
        setEvents((prev) => prev.map((ev) => (ev.id === editingId ? updated : ev)));
        setSuccess(`Updated event "${updated.name}".`);
        setEditingId(null);
      } else {
        const created = await createEventApi(payload);
        setEvents((prev) => [...prev, created]);
        setSuccess(`Created event "${created.name}".`);
      }
      setForm(emptyForm);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to save event'));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (event: EventItem) => {
    setError(null);
    setSuccess(null);
    try {
      await deleteEventApi(event.id);
      setEvents((prev) => prev.filter((ev) => ev.id !== event.id));
      if (editingId === event.id) {
        handleCancelEdit();
      }
      setSuccess(`Deleted event "${event.name}".`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete event'));
    }
  };

  const handleAddSeats = async (eventId: string) => {
    setError(null);
    setSuccess(null);
    const raw = seatInputs[eventId] ?? '';
    const seats = Number(raw);
    if (!Number.isInteger(seats) || seats <= 0) {
      setError('Please enter a positive whole number of seats to add.');
      return;
    }

    try {
      const updated = await addSeatsApi(eventId, seats);
      setEvents((prev) => prev.map((ev) => (ev.id === eventId ? updated : ev)));
      setSeatInputs((prev) => ({ ...prev, [eventId]: '' }));
      setSuccess(`Added ${seats} seat(s) to "${updated.name}".`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to add seats'));
    }
  };

  const inputClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100';

  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl dark:text-white">Admin Panel</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Create, edit, delete events, and manage seat capacity.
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

      {success && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {success}
        </div>
      )}

      <form
        onSubmit={handleSubmitEvent}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          {editingId ? 'Edit Event' : 'Add New Event'}
        </h2>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="admin-event-code" className="mb-1 block text-xs font-medium text-slate-600">
              Event Code
            </label>
            <input
              id="admin-event-code"
              type="text"
              value={form.eventCode}
              onChange={(e) => handleFormChange('eventCode', e.target.value)}
              placeholder="EVT-2026-01"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="admin-event-name" className="mb-1 block text-xs font-medium text-slate-600">
              Event Name
            </label>
            <input
              id="admin-event-name"
              type="text"
              value={form.name}
              onChange={(e) => handleFormChange('name', e.target.value)}
              placeholder="React Summit"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="admin-event-venue" className="mb-1 block text-xs font-medium text-slate-600">
              Venue
            </label>
            <input
              id="admin-event-venue"
              type="text"
              value={form.venue}
              onChange={(e) => handleFormChange('venue', e.target.value)}
              placeholder="Main Hall"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="admin-event-category" className="mb-1 block text-xs font-medium text-slate-600">
              Category
            </label>
            <input
              id="admin-event-category"
              type="text"
              value={form.category}
              onChange={(e) => handleFormChange('category', e.target.value)}
              placeholder="Technology"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="admin-event-datetime" className="mb-1 block text-xs font-medium text-slate-600">
              Date &amp; Time
            </label>
            <input
              id="admin-event-datetime"
              type="datetime-local"
              value={form.dateTime}
              onChange={(e) => handleFormChange('dateTime', e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="admin-event-price" className="mb-1 block text-xs font-medium text-slate-600">
                Price ($)
              </label>
              <input
                id="admin-event-price"
                type="number"
                min={0}
                step="0.01"
                value={form.ticketPrice}
                onChange={(e) => handleFormChange('ticketPrice', e.target.value)}
                placeholder="99.00"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="admin-event-seats" className="mb-1 block text-xs font-medium text-slate-600">
                Seats
              </label>
              <input
                id="admin-event-seats"
                type="number"
                min={0}
                step={1}
                value={form.seatsAvailable}
                onChange={(e) => handleFormChange('seatsAvailable', e.target.value)}
                placeholder="100"
                className={inputClass}
              />
            </div>
          </div>
        </div>

        <div className="mt-5 flex gap-3">
          <button
            type="submit"
            disabled={isSaving}
            className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
          >
            {isSaving ? 'Saving...' : editingId ? 'Update Event' : 'Create Event'}
          </button>
          {editingId && (
            <button
              type="button"
              onClick={handleCancelEdit}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
        </div>
      </form>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Manage Upcoming Events</h2>

        {isLoading ? (
          <div className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900" />
        ) : events.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">No upcoming events found.</p>
        ) : (
          <div className="space-y-3">
            {events.map((event) => (
              <div
                key={event.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {event.eventCode}
                    </span>
                    <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400">{event.category}</span>
                  </div>
                  <h3 className="mt-1 font-semibold text-slate-900 dark:text-white">{event.name}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {event.venue} • ${event.ticketPrice.toFixed(2)} •{' '}
                    <strong className="text-slate-900 dark:text-slate-200">{event.seatsAvailable}</strong> seats left
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    step={1}
                    aria-label={`Add seats for ${event.name}`}
                    placeholder="+ Seats"
                    value={seatInputs[event.id] ?? ''}
                    onChange={(e) =>
                      setSeatInputs((prev) => ({ ...prev, [event.id]: e.target.value }))
                    }
                    className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => void handleAddSeats(event.id)}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    Add Seats
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEditClick(event)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(event)}
                    className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 cursor-pointer dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950/40"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
