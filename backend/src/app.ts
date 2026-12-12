import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { errorHandler } from './middlewares/errorHandler';
import { AppError } from './errors/AppError';
import { createAuthRouter } from './routes/auth.routes';
import { createEventRouter } from './routes/event.routes';

export function createApp(): Express {
  const app = express();

  app.use(helmet());
  app.use(cors());
  app.use(express.json());

  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
  });

  app.use('/api/auth', createAuthRouter());
  app.use('/api/events', createEventRouter());

  app.use((_req: Request, _res: Response, next) => {
    next(new AppError('Route not found', 404));
  });

  app.use(errorHandler);

  return app;
}

export const app = createApp();
