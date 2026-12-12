import 'dotenv/config';
import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? 'admin@eventbooking.local';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'Admin@12345';
  const passwordHash = await bcrypt.hash(adminPassword, 10);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      name: 'System Admin',
      email: adminEmail,
      passwordHash,
      role: Role.ADMIN,
    },
  });

  const sampleEvents = [
    {
      eventCode: 'EVT-TECH-2026',
      name: 'Global TypeScript Summit 2026',
      venue: 'Bengaluru International Exhibition Centre',
      category: 'Technology',
      dateTime: new Date('2026-06-15T09:30:00.000Z'),
      ticketPrice: 149.99,
      seatsAvailable: 120,
    },
    {
      eventCode: 'EVT-MUSIC-2026',
      name: 'Indie Horizon Music Festival',
      venue: 'Jawaharlal Nehru Stadium, New Delhi',
      category: 'Music',
      dateTime: new Date('2026-07-20T18:00:00.000Z'),
      ticketPrice: 79.5,
      seatsAvailable: 300,
    },
    {
      eventCode: 'EVT-WORKSHOP-2026',
      name: 'Clean Architecture & TDD Workshop',
      venue: 'Koramangala Innovation Hub, Bengaluru',
      category: 'Workshop',
      dateTime: new Date('2026-08-10T10:00:00.000Z'),
      ticketPrice: 49.0,
      seatsAvailable: 40,
    },
  ];

  for (const event of sampleEvents) {
    await prisma.event.upsert({
      where: { eventCode: event.eventCode },
      update: {},
      create: event,
    });
  }
}

main()
  .catch((error) => {
    console.error('Error seeding database:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
