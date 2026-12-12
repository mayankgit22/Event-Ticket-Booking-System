import { SignOptions } from 'jsonwebtoken';
import { AppError } from '../errors/AppError';

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new AppError('JWT secret is not configured', 500);
  }
  return secret;
}

export function getJwtExpiresIn(): SignOptions['expiresIn'] {
  return (process.env.JWT_EXPIRES_IN ?? '1d') as SignOptions['expiresIn'];
}
