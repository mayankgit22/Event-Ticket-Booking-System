import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { PrismaEventRepository } from '../repositories/event.repository';
import { EventService } from '../services/event.service';
import { EventController } from '../controllers/event.controller';
import { authenticate, requireAdmin } from '../middlewares/auth.middleware';
import { validateBody, validateQuery } from '../middlewares/validate.middleware';
import { createBookingController } from './booking.routes';
import { addSeatsSchema, bookTicketsSchema } from '../validators/booking.validator';
import {
  createEventSchema,
  searchEventsQuerySchema,
  updateEventSchema,
} from '../validators/event.validator';

export function createEventRouter(): Router {
  const router = Router();
  const eventRepository = new PrismaEventRepository(prisma);
  const eventService = new EventService(eventRepository);
  const eventController = new EventController(eventService);
  const bookingController = createBookingController();

  router.get('/', eventController.listUpcoming);
  // Register /search before /:id so Express does not treat "search" as an event ID
  router.get('/search', validateQuery(searchEventsQuerySchema), eventController.search);
  router.get('/:id', eventController.getById);

  router.post(
    '/',
    authenticate,
    requireAdmin,
    validateBody(createEventSchema),
    eventController.create,
  );
  router.put(
    '/:id',
    authenticate,
    requireAdmin,
    validateBody(updateEventSchema),
    eventController.update,
  );
  router.delete('/:id', authenticate, requireAdmin, eventController.remove);

  router.post(
    '/:id/book',
    authenticate,
    validateBody(bookTicketsSchema),
    bookingController.bookTickets,
  );
  router.post(
    '/:id/add-seats',
    authenticate,
    requireAdmin,
    validateBody(addSeatsSchema),
    bookingController.addSeats,
  );

  return router;
}
