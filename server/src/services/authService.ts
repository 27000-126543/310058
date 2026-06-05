import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { User } from '../entities/User';
import { UserRole, UserStatus } from '../entities/enums';
import type { JwtPayload } from '../types/express';
import { JWT_CONFIG } from '../config';
import { AppError, UnauthorizedError, ForbiddenError, NotFoundError, ConflictError } from '../utils/asyncHandler';
import { logger } from '../utils/logger';

export async function hashPassword(password: string): Promise<string> {
  const saltRounds = 10;
  return bcrypt.hash(password, saltRounds);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateToken(user: {
  id: string;
  email: string;
  role: UserRole;
}): string {
  const secret = JWT_CONFIG.secret;
  if (!secret) {
    throw new AppError('JWT_SECRET is not configured', 500, 'JWT_CONFIG_ERROR');
  }

  const payload: JwtPayload = {
    userId: user.id,
    email: user.email,
    role: user.role,
  };

  return jwt.sign(payload, secret, {
    algorithm: JWT_CONFIG.algorithm as jwt.Algorithm,
    expiresIn: JWT_CONFIG.expiresIn as jwt.SignOptions['expiresIn'],
  });
}

export interface LoginResult {
  token: string;
  user: Omit<User, 'password'>;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export class AuthService {
  private userRepository: Repository<User>;

  constructor(userRepository: Repository<User>) {
    this.userRepository = userRepository;
  }

  async findUserByEmail(email: string, includePassword: boolean = false): Promise<User | null> {
    const queryBuilder = this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.projects', 'projects')
      .leftJoinAndSelect('user.assignedSites', 'assignedSites')
      .where('user.email = :email', { email });

    if (includePassword) {
      queryBuilder.addSelect('user.password');
    }

    return queryBuilder.getOne();
  }

  async findUserById(id: string): Promise<User | null> {
    return this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.projects', 'projects')
      .leftJoinAndSelect('user.assignedSites', 'assignedSites')
      .where('user.id = :id', { id })
      .getOne();
  }

  async login(credentials: LoginCredentials): Promise<LoginResult> {
    const { email, password } = credentials;

    const user = await this.findUserByEmail(email, true);
    if (!user) {
      logger.warn(`Login failed: User not found for email ${email}`);
      throw new UnauthorizedError('邮箱或密码错误');
    }

    if (user.status !== UserStatus.ACTIVE) {
      logger.warn(`Login failed: User ${email} is disabled`);
      throw new ForbiddenError('账户已被禁用，请联系管理员');
    }

    const isPasswordValid = await verifyPassword(password, user.password);
    if (!isPasswordValid) {
      logger.warn(`Login failed: Invalid password for user ${email}`);
      throw new UnauthorizedError('邮箱或密码错误');
    }

    const token = generateToken({
      id: user.id,
      email: user.email,
      role: user.role,
    });

    const { password: _password, ...userWithoutPassword } = user;

    logger.success(`User ${email} logged in successfully`);

    return {
      token,
      user: userWithoutPassword as Omit<User, 'password'>,
    };
  }

  async createUser(
    userData: Omit<User, 'id' | 'createdAt' | 'updatedAt' | 'password' | 'projects' | 'assignedSites'> & {
      password: string;
    }
  ): Promise<Omit<User, 'password'>> {
    const existingUser = await this.findUserByEmail(userData.email);
    if (existingUser) {
      throw new ConflictError('该邮箱已被注册');
    }

    const hashedPassword = await hashPassword(userData.password);

    const user = this.userRepository.create({
      ...userData,
      password: hashedPassword,
    });

    const savedUser = await this.userRepository.save(user);

    logger.success(`User ${savedUser.email} created successfully`);

    const { password: _password, ...userWithoutPassword } = savedUser;
    return userWithoutPassword as Omit<User, 'password'>;
  }

  async updateUser(
    id: string,
    updates: Partial<Omit<User, 'id' | 'createdAt' | 'password' | 'projects' | 'assignedSites'>> & {
      password?: string;
    }
  ): Promise<Omit<User, 'password'>> {
    const user = await this.findUserById(id);
    if (!user) {
      throw new NotFoundError('用户不存在');
    }

    if (updates.email && updates.email !== user.email) {
      const existingUser = await this.findUserByEmail(updates.email);
      if (existingUser) {
        throw new ConflictError('该邮箱已被注册');
      }
    }

    const hashedPassword = updates.password
      ? await hashPassword(updates.password)
      : undefined;

    const updatedUser = await this.userRepository.save({
      ...user,
      ...updates,
      password: hashedPassword || user.password,
    });

    logger.success(`User ${updatedUser.email} updated successfully`);

    const { password: _password, ...userWithoutPassword } = updatedUser;
    return userWithoutPassword as Omit<User, 'password'>;
  }

  async getAllUsers(): Promise<Omit<User, 'password'>[]> {
    const users = await this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.projects', 'projects')
      .leftJoinAndSelect('user.assignedSites', 'assignedSites')
      .getMany();

    return users.map(user => {
      const { password: _password, ...userWithoutPassword } = user;
      return userWithoutPassword as Omit<User, 'password'>;
    });
  }

  async deleteUser(id: string): Promise<void> {
    const user = await this.findUserById(id);
    if (!user) {
      throw new NotFoundError('用户不存在');
    }

    await this.userRepository.delete(id);
    logger.success(`User ${id} deleted successfully`);
  }
}
