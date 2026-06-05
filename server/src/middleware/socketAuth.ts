import type { Socket } from 'socket.io';
import type { ExtendedError } from 'socket.io/dist/namespace';
import jwt from 'jsonwebtoken';
import type { Repository } from 'typeorm';
import type { User } from '../entities/User';
import type { Site } from '../entities/Site';
import { JWT_CONFIG } from '../config';
import { logger } from '../utils/logger';

interface AuthError extends Error {
  data?: {
    code: string;
  };
}

interface AuthenticatedSocket extends Socket {
  user?: {
    id: string;
    email: string;
    role: string;
    projectIds?: string[];
    siteIds?: string[];
  };
}

interface JwtPayload {
  userId: string;
  email: string;
  role: string;
  iat?: number;
  exp?: number;
}

function createAuthError(message: string, code: string): AuthError {
  const err = new Error(message) as AuthError;
  err.data = { code };
  return err;
}

export function createSocketAuthMiddleware(userRepository: Repository<User>) {
  return async (
    socket: AuthenticatedSocket,
    next: (err?: ExtendedError) => void
  ): Promise<void> => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.replace('Bearer ', '');

      if (!token) {
        logger.warn('Socket.IO 连接失败：未提供认证令牌');
        next(createAuthError('未提供认证令牌', 'MISSING_TOKEN') as ExtendedError);
        return;
      }

      const secret = JWT_CONFIG.secret;
      if (!secret) {
        logger.error('Socket.IO 认证失败：JWT secret 未配置');
        next(createAuthError('服务器配置错误', 'JWT_SECRET_NOT_CONFIGURED') as ExtendedError);
        return;
      }

      let decoded: JwtPayload;
      try {
        decoded = jwt.verify(token, secret, {
          algorithms: [JWT_CONFIG.algorithm as jwt.Algorithm],
        }) as JwtPayload;
      } catch (error) {
        if (error instanceof jwt.TokenExpiredError) {
          logger.warn('Socket.IO 连接失败：认证令牌已过期');
          next(createAuthError('认证令牌已过期', 'TOKEN_EXPIRED') as ExtendedError);
          return;
        }

        if (error instanceof jwt.JsonWebTokenError) {
          logger.warn('Socket.IO 连接失败：认证令牌无效');
          next(createAuthError('认证令牌无效', 'INVALID_TOKEN') as ExtendedError);
          return;
        }

        logger.error('Socket.IO 认证失败：', error);
        next(createAuthError('认证失败', 'AUTHENTICATION_FAILED') as ExtendedError);
        return;
      }

      const user = await userRepository.findOne({
        where: { id: decoded.userId },
        relations: ['projects', 'sites'],
      });

      if (!user) {
        logger.warn(`Socket.IO 连接失败：用户不存在 (ID: ${decoded.userId})`);
        next(createAuthError('用户不存在', 'USER_NOT_FOUND') as ExtendedError);
        return;
      }

      socket.user = {
        id: user.id,
        email: user.email,
        role: user.role,
        projectIds: user.projects?.map(p => p.id),
        siteIds: user.assignedSites?.map((s: Site) => s.id),
      };

      if (socket.user.projectIds) {
        socket.user.projectIds.forEach(projectId => {
          socket.join(`project:${projectId}`);
          logger.debug(`Socket ${socket.id} 加入项目房间: project:${projectId}`);
        });
      }

      if (socket.user.siteIds) {
        socket.user.siteIds.forEach(siteId => {
          socket.join(`site:${siteId}`);
          logger.debug(`Socket ${socket.id} 加入中心房间: site:${siteId}`);
        });
      }

      socket.join(`user:${user.id}`);
      logger.debug(`Socket ${socket.id} 加入用户房间: user:${user.id}`);

      logger.info(`Socket.IO 认证成功: ${user.email} (${user.role})`);
      next();
    } catch (error) {
      logger.error('Socket.IO 认证中间件错误:', error);
      next(createAuthError('认证失败', 'AUTHENTICATION_ERROR') as ExtendedError);
    }
  };
}

export function socketAuthMiddleware(
  socket: Socket,
  next: (err?: ExtendedError) => void
): void {
  next();
}

export default socketAuthMiddleware;
