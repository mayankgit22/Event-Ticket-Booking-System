import { EventItem } from '../types';

interface EventCardProps {
  event: EventItem;
  onBookClick: (event: EventItem) => void;
}

export function EventCard({ event, onBookClick }: EventCardProps) {
  const eventDate = new Date(event.dateTime);
  const isStarted = eventDate.getTime() <= Date.now();
  const isSoldOut = event.seatsAvailable <= 0;
  const isDisabled = isStarted || isSoldOut;

  const buttonLabel = isStarted ? 'Event Started' : isSoldOut ? 'Sold Out' : 'Book';

  const formattedDate = eventDate.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-1 font-mono text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {event.eventCode}
          </span>
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
            {event.category}
          </span>
        </div>

        <h2 className="mt-3 text-lg font-semibold text-slate-900 dark:text-white">{event.name}</h2>

        <dl className="mt-4 space-y-2 text-sm text-slate-600 dark:text-slate-400">
          <div className="flex justify-between gap-2">
            <dt className="font-medium text-slate-500 dark:text-slate-400">Venue</dt>
            <dd className="text-right text-slate-800 dark:text-slate-200">{event.venue}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="font-medium text-slate-500 dark:text-slate-400">Date &amp; Time</dt>
            <dd className="text-right text-slate-800 dark:text-slate-200">{formattedDate}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="font-medium text-slate-500 dark:text-slate-400">Price</dt>
            <dd className="font-semibold text-slate-900 dark:text-white">${event.ticketPrice.toFixed(2)}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="font-medium text-slate-500 dark:text-slate-400">Seats Available</dt>
            <dd
              className={`font-semibold ${
                isSoldOut ? 'text-red-600 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {event.seatsAvailable}
            </dd>
          </div>
        </dl>
      </div>

      <button
        type="button"
        disabled={isDisabled}
        onClick={() => onBookClick(event)}
        className={`mt-6 w-full rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
          isDisabled
            ? 'cursor-not-allowed bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-500'
            : 'cursor-pointer bg-indigo-600 text-white hover:bg-indigo-700'
        }`}
      >
        {buttonLabel}
      </button>
    </article>
  );
}
