import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventCard } from '../components/EventCard';
import { Navbar } from '../components/Navbar';
import { TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '../api/client';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import { EventsDashboardPage } from '../pages/EventsDashboardPage';
import { MyBookingsPage } from '../pages/MyBookingsPage';
import * as eventsApi from '../api/events.api';
import * as bookingsApi from '../api/bookings.api';
import { BookingItem, EventItem } from '../types';

vi.mock('../api/events.api');
vi.mock('../api/bookings.api');

const futureIso = (daysAhead = 5) =>
  new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000).toISOString();

const pastIso = (daysAgo = 2) =>
  new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString();

describe('Event Ticket Booking Frontend Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  describe('EventCard Book button states', () => {
    it('disables Book button with "Sold Out" when seatsAvailable is 0', () => {
      const soldOutEvent: EventItem = {
        id: 'evt-1',
        eventCode: 'EVT-SOLD',
        name: 'Sold Out Show',
        venue: 'Arena',
        category: 'Music',
        dateTime: futureIso(5),
        ticketPrice: 50,
        seatsAvailable: 0,
      };

      render(<EventCard event={soldOutEvent} onBookClick={vi.fn()} />);

      const button = screen.getByRole('button', { name: /sold out/i });
      expect(button).toBeDisabled();
    });

    it('disables Book button with "Event Started" when event dateTime is in the past', () => {
      const pastEvent: EventItem = {
        id: 'evt-2',
        eventCode: 'EVT-PAST',
        name: 'Past Conference',
        venue: 'Hall B',
        category: 'Tech',
        dateTime: pastIso(1),
        ticketPrice: 75,
        seatsAvailable: 20,
      };

      render(<EventCard event={pastEvent} onBookClick={vi.fn()} />);

      const button = screen.getByRole('button', { name: /event started/i });
      expect(button).toBeDisabled();
    });

    it('enables Book button when upcoming and seats are available', () => {
      const activeEvent: EventItem = {
        id: 'evt-3',
        eventCode: 'EVT-OPEN',
        name: 'Open Workshop',
        venue: 'Lab 1',
        category: 'Workshop',
        dateTime: futureIso(3),
        ticketPrice: 30,
        seatsAvailable: 12,
      };

      render(<EventCard event={activeEvent} onBookClick={vi.fn()} />);

      const button = screen.getByRole('button', { name: /^book$/i });
      expect(button).toBeEnabled();
    });
  });

  describe('EventsDashboardPage Search & Filter', () => {
    it('triggers searchEventsApi with filter parameters when searching', async () => {
      const user = userEvent.setup();
      vi.mocked(eventsApi.fetchUpcomingEventsApi).mockResolvedValue([]);
      vi.mocked(eventsApi.searchEventsApi).mockResolvedValue([
        {
          id: 'evt-search-1',
          eventCode: 'EVT-TS',
          name: 'TypeScript Conf',
          venue: 'Bengaluru',
          category: 'Technology',
          dateTime: futureIso(10),
          ticketPrice: 100,
          seatsAvailable: 50,
        },
      ]);

      render(
        <MemoryRouter>
          <AuthProvider>
            <EventsDashboardPage />
          </AuthProvider>
        </MemoryRouter>,
      );

      await waitFor(() => {
        expect(eventsApi.fetchUpcomingEventsApi).toHaveBeenCalledTimes(1);
      });

      await user.type(screen.getByLabelText(/event name/i), 'TypeScript');
      await user.type(screen.getByLabelText(/category/i), 'Technology');
      await user.click(screen.getByRole('button', { name: /search events/i }));

      await waitFor(() => {
        expect(eventsApi.searchEventsApi).toHaveBeenCalledWith(
          expect.objectContaining({
            name: 'TypeScript',
            category: 'Technology',
          }),
        );
      });

      expect(screen.getByText('TypeScript Conf')).toBeInTheDocument();
    });
  });

  describe('MyBookingsPage Cancel button visibility', () => {
    it('shows Cancel button only for CONFIRMED upcoming bookings, not CANCELLED or past events', async () => {
      const mockBookings: BookingItem[] = [
        {
          id: 'bk-confirmed-upcoming',
          userId: 'u-1',
          eventId: 'e-1',
          tickets: 2,
          totalPrice: 100,
          bookedAt: new Date().toISOString(),
          status: 'CONFIRMED',
          event: {
            id: 'e-1',
            eventCode: 'EVT-UP',
            name: 'Upcoming Confirmed Event',
            venue: 'Venue 1',
            category: 'Music',
            dateTime: futureIso(4),
            ticketPrice: 50,
            seatsAvailable: 10,
          },
        },
        {
          id: 'bk-cancelled',
          userId: 'u-1',
          eventId: 'e-2',
          tickets: 1,
          totalPrice: 50,
          bookedAt: new Date().toISOString(),
          status: 'CANCELLED',
          event: {
            id: 'e-2',
            eventCode: 'EVT-CAN',
            name: 'Already Cancelled Event',
            venue: 'Venue 2',
            category: 'Art',
            dateTime: futureIso(6),
            ticketPrice: 50,
            seatsAvailable: 15,
          },
        },
        {
          id: 'bk-past',
          userId: 'u-1',
          eventId: 'e-3',
          tickets: 1,
          totalPrice: 40,
          bookedAt: new Date().toISOString(),
          status: 'CONFIRMED',
          event: {
            id: 'e-3',
            eventCode: 'EVT-OLD',
            name: 'Past Confirmed Event',
            venue: 'Venue 3',
            category: 'Tech',
            dateTime: pastIso(2),
            ticketPrice: 40,
            seatsAvailable: 5,
          },
        },
      ];

      vi.mocked(bookingsApi.fetchMyBookingsApi).mockResolvedValue(mockBookings);

      render(
        <MemoryRouter>
          <MyBookingsPage />
        </MemoryRouter>,
      );

      await waitFor(() => {
        expect(screen.getByText('Upcoming Confirmed Event')).toBeInTheDocument();
      });

      expect(screen.getByText('Already Cancelled Event')).toBeInTheDocument();
      expect(screen.getByText('Past Confirmed Event')).toBeInTheDocument();

      const cancelButtons = screen.getAllByRole('button', { name: /^cancel$/i });
      expect(cancelButtons).toHaveLength(1);
    });
  });

  describe('Navbar role-based Admin controls', () => {
    it('hides Admin Panel link from regular USER', () => {
      localStorage.setItem(TOKEN_STORAGE_KEY, 'fake-token');
      localStorage.setItem(
        USER_STORAGE_KEY,
        JSON.stringify({ id: 'u-1', name: 'Alice', email: 'alice@test.com', role: 'USER' }),
      );

      render(
        <MemoryRouter>
          <ThemeProvider>
            <AuthProvider>
              <Navbar />
            </AuthProvider>
          </ThemeProvider>
        </MemoryRouter>,
      );

      expect(screen.getByRole('link', { name: /my bookings/i })).toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /admin panel/i })).not.toBeInTheDocument();
    });

    it('shows Admin Panel link for ADMIN user', () => {
      localStorage.setItem(TOKEN_STORAGE_KEY, 'fake-admin-token');
      localStorage.setItem(
        USER_STORAGE_KEY,
        JSON.stringify({ id: 'a-1', name: 'Admin', email: 'admin@test.com', role: 'ADMIN' }),
      );

      render(
        <MemoryRouter>
          <ThemeProvider>
            <AuthProvider>
              <Navbar />
            </AuthProvider>
          </ThemeProvider>
        </MemoryRouter>,
      );

      expect(screen.getByRole('link', { name: /admin panel/i })).toBeInTheDocument();
    });

    it('toggles between light and dark mode', async () => {
      const user = userEvent.setup();
      document.documentElement.classList.remove('dark');

      render(
        <MemoryRouter>
          <ThemeProvider>
            <AuthProvider>
              <Navbar />
            </AuthProvider>
          </ThemeProvider>
        </MemoryRouter>,
      );

      const toggleBtn = screen.getByRole('button', { name: /switch to dark mode/i });
      await user.click(toggleBtn);

      expect(document.documentElement.classList.contains('dark')).toBe(true);
      expect(screen.getByRole('button', { name: /switch to light mode/i })).toBeInTheDocument();
    });
  });
});
