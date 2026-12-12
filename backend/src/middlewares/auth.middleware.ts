import { NextFunction, Request, Response } from 'express';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { Role } from '@prisma/client';
import { AppError } from '../errors/AppError';
import { getJwtSecret } from '../config/env';
import { AuthUserPayload } from '../types/express';

interface TokenPayload extends JwtPayload {
  sub: string;
  email: string;
  role: Role;
}

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(new AppError('Authentication token is missing', 401));
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    next(new AppError('Authentication token is missing', 401));
    return;
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as TokenPayload;
    if (!decoded.sub || !decoded.email || !decoded.role) {
      next(new AppError('Invalid authentication token', 401));
      return;
    }

    req.user = {
      id: decoded.sub,
      email: decoded.email,
      role: decoded.role,
    };
    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
      return;
    }
    next(new AppError('Invalid or expired authentication token', 401));
  }
}

export function authorizeRoles(...allowedRoles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Authentication required', 401));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new AppError('Forbidden: insufficient permissions', 403));
      return;
    }

    next();
  };
}

export const requireAdmin = authorizeRoles(Role.ADMIN);

export function getAuthenticatedUser(req: Request): AuthUserPayload {
  if (!req.user) {
    throw new AppError('Authentication required', 401);
  }
  return req.user;
}
