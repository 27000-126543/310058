import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import type { JwtPayload } from '../types/express';
import { JWT_CONFIG } from '../config';
import { errorResponse } from '../utils/asyncHandler';
import { logger } from '../utils/logger';

export function authenticate(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    res.status(401).json(errorResponse('未提供认证令牌', 'MISSING_TOKEN'));
    return;
  }

  const parts = authHeader.split(' ');

  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    res.status(401).json(errorResponse('认证令牌格式无效', 'INVALID_TOKEN_FORMAT'));
    return;
  }

  const token = parts[1];

  try {
    const secret = JWT_CONFIG.secret;
    if (!secret) {
      logger.error('JWT secret is not configured');
      res.status(500).json(errorResponse('服务器配置错误', 'JWT_SECRET_NOT_CONFIGURED'));
      return;
    }

    const decoded = jwt.verify(token, secret, {
      algorithms: [JWT_CONFIG.algorithm as jwt.Algorithm],
    }) as JwtPayload;

    req.user = {
      id: decoded.userId,
      email: decoded.email,
      role: decoded.role,
    };

    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      res.status(401).json(errorResponse('认证令牌已过期', 'TOKEN_EXPIRED'));
      return;
    }

    if (error instanceof jwt.JsonWebTokenError) {
      res.status(401).json(errorResponse('认证令牌无效', 'INVALID_TOKEN'));
      return;
    }

    logger.error('Authentication failed:', error);
    res.status(401).json(errorResponse('认证失败', 'AUTHENTICATION_FAILED'));
  }
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    next();
    return;
  }

  const parts = authHeader.split(' ');

  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    next();
    return;
  }

  const token = parts[1];

  try {
    const secret = JWT_CONFIG.secret;
    if (!secret) {
      next();
      return;
    }

    const decoded = jwt.verify(token, secret, {
      algorithms: [JWT_CONFIG.algorithm as jwt.Algorithm],
    }) as JwtPayload;

    req.user = {
      id: decoded.userId,
      email: decoded.email,
      role: decoded.role,
    };
  } catch {
    // 静默失败，不阻塞请求
  }

  next();
}
