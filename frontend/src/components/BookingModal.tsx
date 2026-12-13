import { FormEvent, useState } from 'react';
import { bookTicketsApi } from '../api/events.api';
import { extractErrorMessage } from '../api/client';
import { EventItem } from '../types';

interface BookingModalProps {
  event: EventItem;
  onClose: () => void;
  onSuccess: (eventId: string, ticketsBooked: number) => void;
}

export function BookingModal({ event, onClose, onSuccess }: BookingModalProps) {
  const [tickets, setTickets] = useState<number>(1);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const totalPrice = (tickets > 0 ? tickets : 0) * event.ticketPrice;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!Number.isInteger(tickets) || tickets <= 0) {
      setError('Please enter a valid whole number of tickets (at least 1).');
      return;
    }

    if (tickets > event.seatsAvailable) {
      setError(`Only ${event.seatsAvailable} seat(s) available.`);
      return;
    }

    setIsSubmitting(true);
    try {
      await bookTicketsApi(event.id, tickets);
      onSuccess(event.id, tickets);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to book tickets'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl dark:border dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-xs font-medium text-indigo-600 dark:text-indigo-400">{event.eventCode}</p>
            <h2 id="booking-modal-title" className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
              Book Tickets
            </h2>
            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">{event.name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="ticket-quantity" className="block text-sm font-medium text-slate-700">
              Number of Tickets (Max {event.seatsAvailable})
            </label>
            <input
              id="ticket-quantity"
              type="number"
              min={1}
              max={event.seatsAvailable}
              step={1}
              value={tickets}
              onChange={(e) => setTickets(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
          </div>

          <div className="rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800">
            <div className="flex justify-between text-slate-600 dark:text-slate-300">
              <span>Price per ticket</span>
              <span>${event.ticketPrice.toFixed(2)}</span>
            </div>
            <div className="mt-2 flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900 dark:border-slate-700 dark:text-white">
              <span>Total</span>
              <span>${totalPrice.toFixed(2)}</span>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? 'Confirming...' : 'Confirm Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
