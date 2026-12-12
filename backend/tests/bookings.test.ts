import request from 'supertest';
import bcrypt from 'bcryptjs';
import { BookingStatus, Role } from '@prisma/client';
import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';

describe('Bookings Integration Tests', () => {
  let adminToken: string;
  let userToken: string;
  let otherUserToken: string;
  let userId: string;
  let otherUserId: string;

  const futureDate = (daysAhead: number): Date =>
    new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);

  const pastDate = (daysAgo: number): Date => new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);

  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();

    const adminHash = await bcrypt.hash('AdminPass123!', 10);
    const userHash = await bcrypt.hash('UserPass123!', 10);

    await prisma.user.create({
      data: {
        name: 'Admin User',
        email: 'admin@bookings.test',
        passwordHash: adminHash,
        role: Role.ADMIN,
      },
    });

    const user = await prisma.user.create({
      data: {
        name: 'Booking User',
        email: 'user@bookings.test',
        passwordHash: userHash,
        role: Role.USER,
      },
    });
    userId = user.id;

    const otherUser = await prisma.user.create({
      data: {
        name: 'Other User',
        email: 'other@bookings.test',
        passwordHash: userHash,
        role: Role.USER,
      },
    });
    otherUserId = otherUser.id;

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@bookings.test',
      password: 'AdminPass123!',
    });
    adminToken = adminLogin.body.token;

    const userLogin = await request(app).post('/api/auth/login').send({
      email: 'user@bookings.test',
      password: 'UserPass123!',
    });
    userToken = userLogin.body.token;

    const otherLogin = await request(app).post('/api/auth/login').send({
      email: 'other@bookings.test',
      password: 'UserPass123!',
    });
    otherUserToken = otherLogin.body.token;
  });

  afterAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  describe('POST /api/events/:id/book', () => {
    it('books tickets (201), decrements seatsAvailable, stores totalPrice, bookedAt, and CONFIRMED status', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'EVT-BOOK-1',
          name: 'Rock Concert',
          venue: 'Main Arena',
          category: 'Music',
          dateTime: futureDate(10),
          ticketPrice: 75.5,
          seatsAvailable: 10,
        },
      });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 2 });

      expect(res.status).toBe(201);
      expect(res.body.booking).toMatchObject({
        userId,
        eventId: event.id,
        tickets: 2,
        totalPrice: 151,
        status: BookingStatus.CONFIRMED,
      });
      expect(res.body.booking.id).toBeDefined();
      expect(res.body.booking.bookedAt).toBeDefined();

      const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(updatedEvent?.seatsAvailable).toBe(8);
    });

    it('rejects tickets <= 0 with 400 and leaves seatsAvailable unchanged', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'EVT-BOOK-2',
          name: 'Tech Talk',
          venue: 'Hall A',
          category: 'Technology',
          dateTime: futureDate(10),
          ticketPrice: 50,
          seatsAvailable: 10,
        },
      });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 0 });

      expect(res.status).toBe(400);
      const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchanged?.seatsAvailable).toBe(10);
    });

    it('rejects non-integer tickets (e.g. 1.5) with 400 and leaves seatsAvailable unchanged', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'EVT-BOOK-3',
          name: 'Workshop',
          venue: 'Room 1',
          category: 'Workshop',
          dateTime: futureDate(10),
          ticketPrice: 50,
          seatsAvailable: 10,
        },
      });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1.5 });

      expect(res.status).toBe(400);
      const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchanged?.seatsAvailable).toBe(10);
    });

    it('rejects tickets > seatsAvailable with 400 and leaves seatsAvailable unchanged', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'EVT-BOOK-4',
          name: 'Limited Show',
          venue: 'Small Theater',
          category: 'Theater',
          dateTime: futureDate(10),
          ticketPrice: 100,
          seatsAvailable: 3,
        },
      });

      const res = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 5 });

      expect(res.status).toBe(400);
      const unchanged = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchanged?.seatsAvailable).toBe(3);
    });

    it('rejects booking an event whose dateTime is in the past with 400', async () => {
      const pastEvent = await prisma.event.create({
        data: {
          eventCode: 'EVT-BOOK-PAST',
          name: 'Past Event',
          venue: 'Old Hall',
          category: 'Music',
          dateTime: pastDate(2),
          ticketPrice: 40,
          seatsAvailable: 20,
        },
      });

      const res = await request(app)
        .post(`/api/events/${pastEvent.id}/book`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ tickets: 1 });

      expect(res.status).toBe(400);
      const unchanged = await prisma.event.findUnique({ where: { id: pastEvent.id } });
      expect(unchanged?.seatsAvailable).toBe(20);
    });
  });

  describe('POST /api/events/:id/add-seats', () => {
    it('allows Admin to add seats and increments seatsAvailable', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'EVT-SEATS-1',
          name: 'Expandable Event',
          venue: 'Arena',
          category: 'Sports',
          dateTime: futureDate(10),
          ticketPrice: 60,
          seatsAvailable: 20,
        },
      });

      const res = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 50 });

      expect(res.status).toBe(200);
      expect(res.body.event.seatsAvailable).toBe(70);

      const updated = await prisma.event.findUnique({ where: { id: event.id } });
      expect(updated?.seatsAvailable).toBe(70);
    });

    it('returns 403 for regular User', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'EVT-SEATS-2',
          name: 'Admin Only Seats',
          venue: 'Arena',
          category: 'Sports',
          dateTime: futureDate(10),
          ticketPrice: 60,
          seatsAvailable: 20,
        },
      });

      const res = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ seats: 50 });

      expect(res.status).toBe(403);
    });

    it('returns 400 for invalid seat count (<= 0 or decimal)', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'EVT-SEATS-3',
          name: 'Seat Validation Event',
          venue: 'Arena',
          category: 'Sports',
          dateTime: futureDate(10),
          ticketPrice: 60,
          seatsAvailable: 20,
        },
      });

      const zeroRes = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 0 });
      expect(zeroRes.status).toBe(400);

      const decimalRes = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ seats: 5.5 });
      expect(decimalRes.status).toBe(400);
    });
  });

  describe('GET /api/bookings/me', () => {
    it('returns only the logged-in user bookings along with event details', async () => {
      const event1 = await prisma.event.create({
        data: {
          eventCode: 'EVT-MY-1',
          name: 'User Event 1',
          venue: 'Venue 1',
          category: 'Tech',
          dateTime: futureDate(5),
          ticketPrice: 50,
          seatsAvailable: 100,
        },
      });

      const event2 = await prisma.event.create({
        data: {
          eventCode: 'EVT-MY-2',
          name: 'Other User Event',
          venue: 'Venue 2',
          category: 'Music',
          dateTime: futureDate(8),
          ticketPrice: 80,
          seatsAvailable: 100,
        },
      });

      await prisma.booking.create({
        data: {
          userId,
          eventId: event1.id,
          tickets: 2,
          totalPrice: 100,
          status: BookingStatus.CONFIRMED,
        },
      });

      await prisma.booking.create({
        data: {
          userId: otherUserId,
          eventId: event2.id,
          tickets: 3,
          totalPrice: 240,
          status: BookingStatus.CONFIRMED,
        },
      });

      const res = await request(app)
        .get('/api/bookings/me')
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.bookings)).toBe(true);
      expect(res.body.bookings).toHaveLength(1);
      expect(res.body.bookings[0]).toMatchObject({
        userId,
        eventId: event1.id,
        tickets: 2,
        totalPrice: 100,
        status: BookingStatus.CONFIRMED,
      });
      expect(res.body.bookings[0].event).toMatchObject({
        id: event1.id,
        eventCode: 'EVT-MY-1',
        name: 'User Event 1',
      });
    });
  });

  describe('POST /api/bookings/:id/cancel', () => {
    it('allows owner to cancel before event starts, marks CANCELLED, and restores seatsAvailable', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'EVT-CAN-1',
          name: 'Cancellable Event',
          venue: 'Venue',
          category: 'Tech',
          dateTime: futureDate(5),
          ticketPrice: 50,
          seatsAvailable: 8,
        },
      });

      const booking = await prisma.booking.create({
        data: {
          userId,
          eventId: event.id,
          tickets: 2,
          totalPrice: 100,
          status: BookingStatus.CONFIRMED,
        },
      });

      const res = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(200);
      expect(res.body.booking.status).toBe(BookingStatus.CANCELLED);

      const updatedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(updatedEvent?.seatsAvailable).toBe(10);
    });

    it('returns 403 when another user tries to cancel', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'EVT-CAN-2',
          name: 'Protected Booking Event',
          venue: 'Venue',
          category: 'Tech',
          dateTime: futureDate(5),
          ticketPrice: 50,
          seatsAvailable: 8,
        },
      });

      const booking = await prisma.booking.create({
        data: {
          userId,
          eventId: event.id,
          tickets: 2,
          totalPrice: 100,
          status: BookingStatus.CONFIRMED,
        },
      });

      const res = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${otherUserToken}`);

      expect(res.status).toBe(403);
      const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchangedEvent?.seatsAvailable).toBe(8);
    });

    it('rejects cancelling an already CANCELLED booking with 400 or 409 and does NOT add seats back again', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'EVT-CAN-3',
          name: 'Double Cancel Event',
          venue: 'Venue',
          category: 'Tech',
          dateTime: futureDate(5),
          ticketPrice: 50,
          seatsAvailable: 10,
        },
      });

      const booking = await prisma.booking.create({
        data: {
          userId,
          eventId: event.id,
          tickets: 2,
          totalPrice: 100,
          status: BookingStatus.CANCELLED,
        },
      });

      const res = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect([400, 409]).toContain(res.status);
      const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchangedEvent?.seatsAvailable).toBe(10);
    });

    it('rejects cancelling after event dateTime has passed with 400', async () => {
      const event = await prisma.event.create({
        data: {
          eventCode: 'EVT-CAN-4',
          name: 'Started Event',
          venue: 'Venue',
          category: 'Tech',
          dateTime: pastDate(1),
          ticketPrice: 50,
          seatsAvailable: 8,
        },
      });

      const booking = await prisma.booking.create({
        data: {
          userId,
          eventId: event.id,
          tickets: 2,
          totalPrice: 100,
          status: BookingStatus.CONFIRMED,
        },
      });

      const res = await request(app)
        .post(`/api/bookings/${booking.id}/cancel`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(400);
      const unchangedEvent = await prisma.event.findUnique({ where: { id: event.id } });
      expect(unchangedEvent?.seatsAvailable).toBe(8);
    });
  });
});
