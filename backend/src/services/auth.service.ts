import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import { Role, User } from '@prisma/client';
import { AppError } from '../errors/AppError';
import { IUserRepository } from '../repositories/user.repository';
import { LoginInput, RegisterInput } from '../validators/auth.validator';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: Date;
}

export interface AuthResult {
  token: string;
  user: PublicUser;
}

export class AuthService {
  private readonly saltRounds = 10;

  constructor(private readonly userRepository: IUserRepository) {}

  async register(input: RegisterInput): Promise<AuthResult> {
    const existing = await this.userRepository.findByEmail(input.email);
    if (existing) {
      throw new AppError('Email already in use', 409);
    }

    const passwordHash = await bcrypt.hash(input.password, this.saltRounds);
    const user = await this.userRepository.create({
      name: input.name,
      email: input.email,
      passwordHash,
      role: Role.USER,
    });

    const token = this.signToken(user);
    return { token, user: this.toPublicUser(user) };
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const user = await this.userRepository.findByEmail(input.email);
    if (!user) {
      throw new AppError('Invalid email or password', 401);
    }

    const passwordValid = await bcrypt.compare(input.password, user.passwordHash);
    if (!passwordValid) {
      throw new AppError('Invalid email or password', 401);
    }

    const token = this.signToken(user);
    return { token, user: this.toPublicUser(user) };
  }

  async getProfile(userId: string): Promise<PublicUser> {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new AppError('User not found', 404);
    }
    return this.toPublicUser(user);
  }

  private signToken(user: User): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new AppError('JWT secret is not configured', 500);
    }

    const expiresIn = (process.env.JWT_EXPIRES_IN ?? '1d') as SignOptions['expiresIn'];
    return jwt.sign({ sub: user.id, email: user.email, role: user.role }, secret, { expiresIn });
  }

  private toPublicUser(user: User): PublicUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    };
  }
}
