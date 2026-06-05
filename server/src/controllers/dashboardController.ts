import { Request, Response } from 'express';
import { asyncHandler, successResponse, errorResponse } from '../utils/asyncHandler';
import { logger } from '../utils/logger';

export const getDashboardStats = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const dashboardService = req.app.get('dashboardService');
  const stats = await dashboardService.getDashboardStats(req.user);

  res.json(successResponse(stats, '获取大屏综合统计数据成功'));
});

export const getEnrollmentProgress = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const dashboardService = req.app.get('dashboardService');
  const data = await dashboardService.getEnrollmentProgress(req.user);

  res.json(successResponse(data, '获取各中心入组进度成功'));
});

export const getCompletionRate = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const dashboardService = req.app.get('dashboardService');
  const data = await dashboardService.getCompletionRate(req.user);

  res.json(successResponse(data, '获取各项目数据完成率成功'));
});

export const getAEHeatmapData = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const dashboardService = req.app.get('dashboardService');
  const data = await dashboardService.getAEHeatmapData(req.user);

  res.json(successResponse(data, '获取不良事件分布热力图数据成功'));
});

export const getBudgetTrend = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const dashboardService = req.app.get('dashboardService');
  const data = await dashboardService.getBudgetTrend(req.user);

  res.json(successResponse(data, '获取经费执行曲线数据成功'));
});

export const getAEBySeverity = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const dashboardService = req.app.get('dashboardService');
  const data = await dashboardService.getAEBySeverity(req.user);

  res.json(successResponse(data, '获取AE按严重程度分布成功'));
});

export const getEnrollmentTrend = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const dashboardService = req.app.get('dashboardService');
  const data = await dashboardService.getEnrollmentTrend(req.user);

  res.json(successResponse(data, '获取入组趋势成功'));
});

export const refreshAllStats = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const dashboardService = req.app.get('dashboardService');
  await dashboardService.refreshAllStats();

  const realtimeService = req.app.get('realtimeService');
  if (realtimeService) {
    realtimeService.broadcastDashboardStats();
  }

  logger.success(`用户 ${req.user.email} 手动刷新大屏统计数据`);
  res.json(successResponse(null, '统计数据刷新成功'));
});
