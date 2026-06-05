import { Request, Response } from 'express';
import { UserService } from '../services/userService';
import { SystemService } from '../services/systemService';
import { UserRole, UserStatus } from '../entities/enums';
import { SystemSettings } from '../config';
import { asyncHandler, successResponse, errorResponse, ValidationError } from '../utils/asyncHandler';

export const getUsers = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { role, status, siteId, projectId, search, page, pageSize } = req.query;

  const filters = {
    role: role as UserRole,
    status: status as UserStatus,
    siteId: siteId as string,
    projectId: projectId as string,
    search: search as string,
    page: page ? parseInt(page as string, 10) : undefined,
    pageSize: pageSize ? parseInt(pageSize as string, 10) : undefined,
  };

  const userService: UserService = req.app.get('userService');
  const result = await userService.getUsers(filters, req.user);

  res.json(successResponse(result, '获取用户列表成功'));
});

export const getUserById = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;

  if (!id) {
    res.status(400).json(errorResponse('用户ID不能为空', 'MISSING_USER_ID'));
    return;
  }

  const userService: UserService = req.app.get('userService');
  const user = await userService.getUserById(id, req.user);

  res.json(successResponse(user, '获取用户详情成功'));
});

export const createUser = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { name, email, password, role, siteId, status } = req.body;

  const errors: string[] = [];

  if (!name || name.trim() === '') {
    errors.push('用户姓名不能为空');
  }
  if (!email || email.trim() === '') {
    errors.push('邮箱不能为空');
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.push('邮箱格式不正确');
  }
  if (!password || password.length < 8) {
    errors.push('密码不能为空且长度至少为8位');
  }
  if (!role) {
    errors.push('角色不能为空');
  } else if (![UserRole.INVESTIGATOR, UserRole.MONITOR, UserRole.ETHICS, UserRole.ADMIN].includes(role)) {
    errors.push('角色无效');
  }

  if (errors.length > 0) {
    throw new ValidationError('参数校验失败', errors);
  }

  const userService: UserService = req.app.get('userService');
  const user = await userService.createUser(
    {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      role,
      siteId: siteId?.trim(),
      status: status || UserStatus.ACTIVE,
    },
    req.user
  );

  res.status(201).json(successResponse(user, '创建用户成功'));
});

export const updateUser = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;
  const { name, email, role, siteId, status } = req.body;

  if (!id) {
    res.status(400).json(errorResponse('用户ID不能为空', 'MISSING_USER_ID'));
    return;
  }

  const data: any = {};
  if (name !== undefined) data.name = name.trim();
  if (email !== undefined) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new ValidationError('参数校验失败', ['邮箱格式不正确']);
    }
    data.email = email.trim().toLowerCase();
  }
  if (role !== undefined) data.role = role;
  if (siteId !== undefined) data.siteId = siteId?.trim();
  if (status !== undefined) data.status = status;

  if (Object.keys(data).length === 0) {
    throw new ValidationError('参数校验失败', ['至少提供一个要更新的字段']);
  }

  const userService: UserService = req.app.get('userService');
  const user = await userService.updateUser(id, data, req.user);

  res.json(successResponse(user, '更新用户成功'));
});

export const deleteUser = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;

  if (!id) {
    res.status(400).json(errorResponse('用户ID不能为空', 'MISSING_USER_ID'));
    return;
  }

  const userService: UserService = req.app.get('userService');
  await userService.deleteUser(id, req.user);

  res.json(successResponse(null, '删除用户成功'));
});

export const updateUserStatus = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;
  const { status } = req.body;

  if (!id) {
    res.status(400).json(errorResponse('用户ID不能为空', 'MISSING_USER_ID'));
    return;
  }

  if (!status) {
    throw new ValidationError('参数校验失败', ['状态不能为空']);
  }

  const validStatuses = [UserStatus.ACTIVE, UserStatus.DISABLED];
  if (!validStatuses.includes(status)) {
    throw new ValidationError('参数校验失败', [`状态必须是以下值之一: ${validStatuses.join(', ')}`]);
  }

  const userService: UserService = req.app.get('userService');
  const user = await userService.updateUserStatus(id, status, req.user);

  res.json(successResponse(user, '用户状态更新成功'));
});

export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;
  const { newPassword } = req.body;

  if (!id) {
    res.status(400).json(errorResponse('用户ID不能为空', 'MISSING_USER_ID'));
    return;
  }

  if (!newPassword || newPassword.length < 8) {
    throw new ValidationError('参数校验失败', ['新密码不能为空且长度至少为8位']);
  }

  const userService: UserService = req.app.get('userService');
  await userService.resetPassword(id, newPassword, req.user);

  res.json(successResponse(null, '密码重置成功'));
});

export const changePassword = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { userId, oldPassword, newPassword } = req.body;

  const errors: string[] = [];

  if (!userId || userId.trim() === '') {
    errors.push('用户ID不能为空');
  }
  if (!oldPassword || oldPassword.trim() === '') {
    errors.push('原密码不能为空');
  }
  if (!newPassword || newPassword.length < 8) {
    errors.push('新密码不能为空且长度至少为8位');
  }

  if (errors.length > 0) {
    throw new ValidationError('参数校验失败', errors);
  }

  const userService: UserService = req.app.get('userService');
  await userService.changePassword(userId.trim(), oldPassword, newPassword, req.user);

  res.json(successResponse(null, '密码修改成功'));
});

export const assignProject = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id, projectId } = req.params;

  if (!id) {
    res.status(400).json(errorResponse('用户ID不能为空', 'MISSING_USER_ID'));
    return;
  }

  if (!projectId) {
    res.status(400).json(errorResponse('项目ID不能为空', 'MISSING_PROJECT_ID'));
    return;
  }

  const userService: UserService = req.app.get('userService');
  const user = await userService.assignProject(id, projectId, req.user);

  res.json(successResponse(user, '项目分配成功'));
});

export const removeProject = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id, projectId } = req.params;

  if (!id) {
    res.status(400).json(errorResponse('用户ID不能为空', 'MISSING_USER_ID'));
    return;
  }

  if (!projectId) {
    res.status(400).json(errorResponse('项目ID不能为空', 'MISSING_PROJECT_ID'));
    return;
  }

  const userService: UserService = req.app.get('userService');
  const user = await userService.removeProject(id, projectId, req.user);

  res.json(successResponse(user, '项目移除成功'));
});

export const getSystemSettings = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const systemService: SystemService = req.app.get('systemService');
  const settings = await systemService.getSystemSettings(req.user);

  res.json(successResponse(settings, '获取系统设置成功'));
});

export const updateSystemSettings = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const settings = req.body as Partial<SystemSettings>;

  if (Object.keys(settings).length === 0) {
    throw new ValidationError('参数校验失败', ['至少提供一个要更新的设置']);
  }

  const systemService: SystemService = req.app.get('systemService');
  const updatedSettings = await systemService.updateSystemSettings(settings, req.user);

  res.json(successResponse(updatedSettings, '系统设置更新成功'));
});

export const getSystemLogs = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { userId, action, module: logModule, targetId, createdAtFrom, createdAtTo, page, pageSize } = req.query;

  const filters = {
    userId: userId as string,
    action: action as any,
    module: logModule as any,
    targetId: targetId as string,
    createdAtFrom: createdAtFrom ? new Date(createdAtFrom as string) : undefined,
    createdAtTo: createdAtTo ? new Date(createdAtTo as string) : undefined,
    page: page ? parseInt(page as string, 10) : undefined,
    pageSize: pageSize ? parseInt(pageSize as string, 10) : undefined,
  };

  const systemService: SystemService = req.app.get('systemService');
  const result = await systemService.getSystemLogs(filters, req.user);

  res.json(successResponse(result, '获取系统日志成功'));
});

export const exportSystemLogs = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { userId, action, module: logModule, targetId, createdAtFrom, createdAtTo } = req.query;

  const filters = {
    userId: userId as string,
    action: action as any,
    module: logModule as any,
    targetId: targetId as string,
    createdAtFrom: createdAtFrom ? new Date(createdAtFrom as string) : undefined,
    createdAtTo: createdAtTo ? new Date(createdAtTo as string) : undefined,
  };

  const systemService: SystemService = req.app.get('systemService');
  const result = await systemService.exportSystemLogs(filters, req.user);

  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
  res.json(successResponse(result.data, '系统日志导出成功'));
});
