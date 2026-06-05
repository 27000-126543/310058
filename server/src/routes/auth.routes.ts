import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { asyncHandler, successResponse, errorResponse } from '../utils/asyncHandler';
import { UserRole, UserStatus } from '../entities/enums';
import type { User } from '../entities/User';

const router = Router();

interface LoginRequest {
  email: string;
  password: string;
}

router.post(
  '/login',
  asyncHandler(async (req: Request<{}, {}, LoginRequest>, res: Response) => {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json(errorResponse('邮箱和密码不能为空', 'MISSING_CREDENTIALS'));
      return;
    }

    const authService = req.app.get('authService');
    const result = await authService.login({ email, password });

    res.json(successResponse(result, '登录成功'));
  })
);

router.post(
  '/logout',
  (_req: Request, res: Response) => {
    res.json(successResponse(null, '登出成功'));
  }
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req: Request, res: Response) => {
    if (!req.user) {
      res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
      return;
    }

    const authService = req.app.get('authService');
    const user = await authService.findUserById(req.user.id);

    if (!user) {
      res.status(404).json(errorResponse('用户不存在', 'USER_NOT_FOUND'));
      return;
    }

    if (user.status !== UserStatus.ACTIVE) {
      res.status(403).json(errorResponse('账户已被禁用', 'USER_DISABLED'));
      return;
    }

    const { password: _password, ...userWithoutPassword } = user;

    res.json(successResponse(userWithoutPassword as Omit<User, 'password'>, '获取用户信息成功'));
  })
);

router.post(
  '/register',
  asyncHandler(async (
    req: Request<
      {},
      {},
      {
        name: string;
        email: string;
        password: string;
        role: UserRole;
      }
    >,
    res: Response
  ) => {
    const { name, email, password, role } = req.body;

    if (!name || !email || !password || !role) {
      res.status(400).json(errorResponse('缺少必要的注册信息', 'MISSING_REGISTRATION_DATA'));
      return;
    }

    const validRoles: UserRole[] = [
      UserRole.INVESTIGATOR,
      UserRole.MONITOR,
      UserRole.ETHICS,
      UserRole.ADMIN,
    ];
    if (!validRoles.includes(role)) {
      res.status(400).json(errorResponse('无效的用户角色', 'INVALID_ROLE', { validRoles }));
      return;
    }

    if (password.length < 6) {
      res.status(400).json(errorResponse('密码长度至少为6位', 'PASSWORD_TOO_SHORT'));
      return;
    }

    const authService = req.app.get('authService');
    const user = await authService.createUser({
      name,
      email,
      password,
      role,
      status: UserStatus.ACTIVE,
      siteId: '',
    });

    res.status(201).json(successResponse(user, '注册成功'));
  })
);

export default router;
