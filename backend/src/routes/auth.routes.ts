import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { PrismaUserRepository } from '../repositories/user.repository';
import { AuthService } from '../services/auth.service';
import { AuthController } from '../controllers/auth.controller';
import { validateBody } from '../middlewares/validate.middleware';
import { authenticate, requireAdmin } from '../middlewares/auth.middleware';
import { loginSchema, registerSchema } from '../validators/auth.validator';

export function createAuthRouter(): Router {
  const router = Router();
  const userRepository = new PrismaUserRepository(prisma);
  const authService = new AuthService(userRepository);
  const authController = new AuthController(authService);

  router.post('/register', validateBody(registerSchema), authController.register);
  router.post('/login', validateBody(loginSchema), authController.login);
  router.get('/me', authenticate, authController.me);
  router.get('/admin', authenticate, requireAdmin, authController.adminCheck);

  return router;
}
