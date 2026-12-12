import { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError';
import { BookingService } from '../services/booking.service';
import { AddSeatsInput, BookTicketsInput } from '../validators/booking.validator';

export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  bookTickets = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new AppError('Authentication required', 401);
      }
      const { tickets } = req.body as BookTicketsInput;
      const booking = await this.bookingService.bookTickets(
        req.user.id,
        String(req.params.id),
        tickets,
      );
      res.status(201).json({ booking });
    } catch (error) {
      next(error);
    }
  };

  addSeats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { seats } = req.body as AddSeatsInput;
      const event = await this.bookingService.addSeats(String(req.params.id), seats);
      res.status(200).json({ event });
    } catch (error) {
      next(error);
    }
  };

  getMyBookings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new AppError('Authentication required', 401);
      }
      const bookings = await this.bookingService.getUserBookings(req.user.id);
      res.status(200).json({ bookings });
    } catch (error) {
      next(error);
    }
  };

  cancelBooking = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new AppError('Authentication required', 401);
      }
      const booking = await this.bookingService.cancelBooking(String(req.params.id), req.user.id);
      res.status(200).json({ booking });
    } catch (error) {
      next(error);
    }
  };
}
