import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { PrismaBookingRepository } from '../repositories/booking.repository';
import { BookingService } from '../services/booking.service';
import { BookingController } from '../controllers/booking.controller';
import { authenticate } from '../middlewares/auth.middleware';

export function createBookingController(): BookingController {
  const bookingRepository = new PrismaBookingRepository(prisma);
  const bookingService = new BookingService(bookingRepository);
  return new BookingController(bookingService);
}

export function createBookingRouter(): Router {
  const router = Router();
  const bookingController = createBookingController();

  router.get('/me', authenticate, bookingController.getMyBookings);
  router.post('/:id/cancel', authenticate, bookingController.cancelBooking);

  return router;
}
