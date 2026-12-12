import { NextFunction, Request, Response } from 'express';
import { AuthService } from '../services/auth.service';
import { AppError } from '../errors/AppError';
import { LoginInput, RegisterInput } from '../validators/auth.validator';

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.authService.register(req.body as RegisterInput);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  };

  login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.authService.login(req.body as LoginInput);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  me = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new AppError('Authentication required', 401);
      }
      const user = await this.authService.getProfile(req.user.id);
      res.status(200).json({ user });
    } catch (error) {
      next(error);
    }
  };

  adminCheck = (_req: Request, res: Response): void => {
    res.status(200).json({ status: 'ok' });
  };
}
