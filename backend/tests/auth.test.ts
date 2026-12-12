import request from 'supertest';
import bcrypt from 'bcryptjs';
import { Role } from '@prisma/client';
import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';

describe('Authentication Integration Tests', () => {
  beforeEach(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.booking.deleteMany();
    await prisma.event.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  describe('POST /api/auth/register', () => {
    it('registers a new user, hashes the password, omits passwordHash, and returns 201 + JWT', async () => {
      const payload = {
        name: 'Alice Johnson',
        email: 'alice@example.com',
        password: 'Password123!',
      };

      const res = await request(app).post('/api/auth/register').send(payload);

      expect(res.status).toBe(201);
      expect(typeof res.body.token).toBe('string');
      expect(res.body.token.length).toBeGreaterThan(0);
      expect(res.body.user).toMatchObject({
        name: payload.name,
        email: payload.email,
        role: Role.USER,
      });
      expect(res.body.user.id).toBeDefined();
      expect(res.body.user.password).toBeUndefined();
      expect(res.body.user.passwordHash).toBeUndefined();

      const savedUser = await prisma.user.findUnique({
        where: { email: payload.email },
      });
      expect(savedUser).not.toBeNull();
      expect(savedUser?.passwordHash).not.toBe(payload.password);
      const isMatch = await bcrypt.compare(payload.password, savedUser!.passwordHash);
      expect(isMatch).toBe(true);
    });

    it('rejects duplicate email with 409', async () => {
      const passwordHash = await bcrypt.hash('Password123!', 10);
      await prisma.user.create({
        data: {
          name: 'Existing User',
          email: 'duplicate@example.com',
          passwordHash,
          role: Role.USER,
        },
      });

      const res = await request(app).post('/api/auth/register').send({
        name: 'Another User',
        email: 'duplicate@example.com',
        password: 'Password123!',
      });

      expect(res.status).toBe(409);
      expect(res.body.message).toBeDefined();
    });

    it('rejects invalid payload with 400', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: '',
        email: 'not-an-email',
        password: '123',
      });

      expect(res.status).toBe(400);
      expect(res.body.message).toBeDefined();
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      const passwordHash = await bcrypt.hash('ValidPass123!', 10);
      await prisma.user.create({
        data: {
          name: 'Bob Smith',
          email: 'bob@example.com',
          passwordHash,
          role: Role.USER,
        },
      });
    });

    it('returns 200 + JWT for valid credentials', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'bob@example.com',
        password: 'ValidPass123!',
      });

      expect(res.status).toBe(200);
      expect(typeof res.body.token).toBe('string');
      expect(res.body.token.length).toBeGreaterThan(0);
      expect(res.body.user).toMatchObject({
        name: 'Bob Smith',
        email: 'bob@example.com',
        role: Role.USER,
      });
      expect(res.body.user.passwordHash).toBeUndefined();
    });

    it('returns 401 for wrong password', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'bob@example.com',
        password: 'WrongPassword!',
      });

      expect(res.status).toBe(401);
      expect(res.body.message).toBeDefined();
    });

    it('returns 401 for unknown email', async () => {
      const res = await request(app).post('/api/auth/login').send({
        email: 'unknown@example.com',
        password: 'ValidPass123!',
      });

      expect(res.status).toBe(401);
      expect(res.body.message).toBeDefined();
    });
  });

  describe('Protected and Admin Routes', () => {
    it('rejects missing JWT with 401', async () => {
      const res = await request(app).get('/api/auth/me');

      expect(res.status).toBe(401);
      expect(res.body.message).toBeDefined();
    });

    it('rejects invalid JWT with 401', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid.jwt.token');

      expect(res.status).toBe(401);
      expect(res.body.message).toBeDefined();
    });

    it('allows authenticated user on protected route', async () => {
      const registerRes = await request(app).post('/api/auth/register').send({
        name: 'Protected User',
        email: 'protected@example.com',
        password: 'Password123!',
      });

      const res = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${registerRes.body.token}`);

      expect(res.status).toBe(200);
      expect(res.body.user).toMatchObject({
        name: 'Protected User',
        email: 'protected@example.com',
        role: Role.USER,
      });
    });

    it('rejects non-admin user on an admin route with 403', async () => {
      const registerRes = await request(app).post('/api/auth/register').send({
        name: 'Regular User',
        email: 'regular@example.com',
        password: 'Password123!',
      });

      const res = await request(app)
        .get('/api/auth/admin')
        .set('Authorization', `Bearer ${registerRes.body.token}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toBeDefined();
    });

    it('allows admin user on an admin route with 200', async () => {
      const passwordHash = await bcrypt.hash('AdminPass123!', 10);
      await prisma.user.create({
        data: {
          name: 'Admin User',
          email: 'admin@example.com',
          passwordHash,
          role: Role.ADMIN,
        },
      });

      const loginRes = await request(app).post('/api/auth/login').send({
        email: 'admin@example.com',
        password: 'AdminPass123!',
      });

      const res = await request(app)
        .get('/api/auth/admin')
        .set('Authorization', `Bearer ${loginRes.body.token}`);

      expect(res.status).toBe(200);
    });
  });
});
