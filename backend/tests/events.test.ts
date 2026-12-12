import request from 'supertest';
import bcrypt from 'bcryptjs';
import { Role } from '@prisma/client';
import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';

describe('Events Integration Tests', () => {
  let adminToken: string;
  let userToken: string;

  const futureDate = (daysAhead: number): string => {
    const date = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
    return date.toISOString();
  };

  const pastDate = (daysAgo: number): string => {
    const date = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
    return date.toISOString();
  };

  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();

    const adminHash = await bcrypt.hash('AdminPass123!', 10);
    const userHash = await bcrypt.hash('UserPass123!', 10);

    await prisma.user.create({
      data: {
        name: 'Admin User',
        email: 'admin@events.test',
        passwordHash: adminHash,
        role: Role.ADMIN,
      },
    });

    await prisma.user.create({
      data: {
        name: 'Regular User',
        email: 'user@events.test',
        passwordHash: userHash,
        role: Role.USER,
      },
    });

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@events.test',
      password: 'AdminPass123!',
    });
    adminToken = adminLogin.body.token;

    const userLogin = await request(app).post('/api/auth/login').send({
      email: 'user@events.test',
      password: 'UserPass123!',
    });
    userToken = userLogin.body.token;
  });

  afterAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  describe('POST /api/events', () => {
    const validEventPayload = {
      eventCode: 'EVT-CONF-2026',
      name: 'Node.js Summit',
      venue: 'Bengaluru Convention Center',
      category: 'Technology',
      dateTime: futureDate(10),
      ticketPrice: 120,
      seatsAvailable: 100,
    };

    it('allows Admin to create an event (201)', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validEventPayload);

      expect(res.status).toBe(201);
      expect(res.body.event).toMatchObject({
        eventCode: validEventPayload.eventCode,
        name: validEventPayload.name,
        venue: validEventPayload.venue,
        category: validEventPayload.category,
        ticketPrice: validEventPayload.ticketPrice,
        seatsAvailable: validEventPayload.seatsAvailable,
      });
      expect(res.body.event.id).toBeDefined();
    });

    it('returns 403 for regular User', async () => {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${userToken}`)
        .send(validEventPayload);

      expect(res.status).toBe(403);
      expect(res.body.message).toBeDefined();
    });

    it('returns 401 when unauthenticated', async () => {
      const res = await request(app).post('/api/events').send(validEventPayload);

      expect(res.status).toBe(401);
      expect(res.body.message).toBeDefined();
    });

    it('fails with 409 and clear error message when eventCode already exists', async () => {
      await prisma.event.create({
        data: {
          ...validEventPayload,
          dateTime: new Date(validEventPayload.dateTime),
        },
      });

      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...validEventPayload,
          name: 'Duplicate Code Event',
        });

      expect(res.status).toBe(409);
      expect(res.body.message).toMatch(/eventCode|event code|already exists/i);
    });
  });

  describe('GET /api/events', () => {
    it('returns all upcoming events (dateTime > now) and excludes past events', async () => {
      await prisma.event.createMany({
        data: [
          {
            eventCode: 'EVT-PAST-1',
            name: 'Past Concert',
            venue: 'Old Arena',
            category: 'Music',
            dateTime: new Date(pastDate(5)),
            ticketPrice: 50,
            seatsAvailable: 100,
          },
          {
            eventCode: 'EVT-UPCOMING-1',
            name: 'Upcoming Tech Talk',
            venue: 'Tech Hub',
            category: 'Technology',
            dateTime: new Date(futureDate(5)),
            ticketPrice: 80,
            seatsAvailable: 50,
          },
          {
            eventCode: 'EVT-UPCOMING-2',
            name: 'Upcoming Art Expo',
            venue: 'City Gallery',
            category: 'Art',
            dateTime: new Date(futureDate(15)),
            ticketPrice: 30,
            seatsAvailable: 200,
          },
        ],
      });

      const res = await request(app).get('/api/events');

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.events)).toBe(true);
      expect(res.body.events).toHaveLength(2);
      const codes = res.body.events.map((e: { eventCode: string }) => e.eventCode);
      expect(codes).toContain('EVT-UPCOMING-1');
      expect(codes).toContain('EVT-UPCOMING-2');
      expect(codes).not.toContain('EVT-PAST-1');
    });
  });

  describe('GET /api/events/search', () => {
    beforeEach(async () => {
      await prisma.event.createMany({
        data: [
          {
            eventCode: 'EVT-SRCH-1',
            name: 'TypeScript Mastery Workshop',
            venue: 'Bengaluru Tech Park',
            category: 'Technology',
            dateTime: new Date(futureDate(5)),
            ticketPrice: 50,
            seatsAvailable: 40,
          },
          {
            eventCode: 'EVT-SRCH-2',
            name: 'Jazz Night Live',
            venue: 'Mumbai Opera House',
            category: 'Music',
            dateTime: new Date(futureDate(12)),
            ticketPrice: 120,
            seatsAvailable: 150,
          },
          {
            eventCode: 'EVT-SRCH-3',
            name: 'Advanced TypeScript & Node',
            venue: 'Delhi Convention Hall',
            category: 'Technology',
            dateTime: new Date(futureDate(25)),
            ticketPrice: 200,
            seatsAvailable: 80,
          },
        ],
      });
    });

    it('filters by name (partial, case-insensitive)', async () => {
      const res = await request(app).get('/api/events/search').query({ name: 'typescript' });

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(2);
    });

    it('filters by venue and category', async () => {
      const res = await request(app)
        .get('/api/events/search')
        .query({ venue: 'mumbai', category: 'Music' });

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(1);
      expect(res.body.events[0].eventCode).toBe('EVT-SRCH-2');
    });

    it('filters by minPrice and maxPrice', async () => {
      const res = await request(app)
        .get('/api/events/search')
        .query({ minPrice: '60', maxPrice: '150' });

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(1);
      expect(res.body.events[0].eventCode).toBe('EVT-SRCH-2');
    });

    it('filters by startDate and endDate', async () => {
      const res = await request(app)
        .get('/api/events/search')
        .query({ startDate: futureDate(10), endDate: futureDate(20) });

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(1);
      expect(res.body.events[0].eventCode).toBe('EVT-SRCH-2');
    });

    it('filters by a combination of name, category, minPrice, maxPrice, startDate, endDate', async () => {
      const res = await request(app)
        .get('/api/events/search')
        .query({
          name: 'typescript',
          category: 'Technology',
          minPrice: '100',
          maxPrice: '250',
          startDate: futureDate(20),
          endDate: futureDate(30),
        });

      expect(res.status).toBe(200);
      expect(res.body.events).toHaveLength(1);
      expect(res.body.events[0].eventCode).toBe('EVT-SRCH-3');
    });
  });

  describe('PUT /api/events/:id', () => {
    it('allows Admin to update event details', async () => {
      const created = await prisma.event.create({
        data: {
          eventCode: 'EVT-UPD-1',
          name: 'Original Name',
          venue: 'Original Venue',
          category: 'Workshop',
          dateTime: new Date(futureDate(10)),
          ticketPrice: 40,
          seatsAvailable: 50,
        },
      });

      const res = await request(app)
        .put(`/api/events/${created.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Updated Name',
          ticketPrice: 65,
        });

      expect(res.status).toBe(200);
      expect(res.body.event).toMatchObject({
        id: created.id,
        eventCode: 'EVT-UPD-1',
        name: 'Updated Name',
        ticketPrice: 65,
      });
    });

    it('rejects with 409 if the new eventCode belongs to another event', async () => {
      const eventA = await prisma.event.create({
        data: {
          eventCode: 'EVT-CODE-A',
          name: 'Event A',
          venue: 'Venue A',
          category: 'Tech',
          dateTime: new Date(futureDate(10)),
          ticketPrice: 50,
          seatsAvailable: 50,
        },
      });

      await prisma.event.create({
        data: {
          eventCode: 'EVT-CODE-B',
          name: 'Event B',
          venue: 'Venue B',
          category: 'Tech',
          dateTime: new Date(futureDate(12)),
          ticketPrice: 60,
          seatsAvailable: 60,
        },
      });

      const res = await request(app)
        .put(`/api/events/${eventA.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ eventCode: 'EVT-CODE-B' });

      expect(res.status).toBe(409);
      expect(res.body.message).toBeDefined();
    });

    it('returns 403 for regular User', async () => {
      const created = await prisma.event.create({
        data: {
          eventCode: 'EVT-UPD-2',
          name: 'Protected Event',
          venue: 'Venue',
          category: 'Tech',
          dateTime: new Date(futureDate(10)),
          ticketPrice: 50,
          seatsAvailable: 50,
        },
      });

      const res = await request(app)
        .put(`/api/events/${created.id}`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ name: 'Hacked Name' });

      expect(res.status).toBe(403);
    });
  });

  describe('DELETE /api/events/:id', () => {
    it('allows Admin to delete an event (200 or 204)', async () => {
      const created = await prisma.event.create({
        data: {
          eventCode: 'EVT-DEL-1',
          name: 'Deletable Event',
          venue: 'Venue',
          category: 'Music',
          dateTime: new Date(futureDate(10)),
          ticketPrice: 35,
          seatsAvailable: 20,
        },
      });

      const res = await request(app)
        .delete(`/api/events/${created.id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect([200, 204]).toContain(res.status);
      const found = await prisma.event.findUnique({ where: { id: created.id } });
      expect(found).toBeNull();
    });

    it('returns 403 for regular User', async () => {
      const created = await prisma.event.create({
        data: {
          eventCode: 'EVT-DEL-2',
          name: 'Protected Delete Event',
          venue: 'Venue',
          category: 'Music',
          dateTime: new Date(futureDate(10)),
          ticketPrice: 35,
          seatsAvailable: 20,
        },
      });

      const res = await request(app)
        .delete(`/api/events/${created.id}`)
        .set('Authorization', `Bearer ${userToken}`);

      expect(res.status).toBe(403);
    });

    it('returns 404 for a missing event ID', async () => {
      const missingId = '00000000-0000-4000-8000-000000000000';
      const res = await request(app)
        .delete(`/api/events/${missingId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(404);
      expect(res.body.message).toBeDefined();
    });
  });
});
