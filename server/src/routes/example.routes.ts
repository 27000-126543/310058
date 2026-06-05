import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import {
  requireRole,
  canAccessProject,
  canAccessSite,
  canAccessSubject,
  checkProjectOwnership,
  checkDataLock,
  checkOwnershipAndLock,
} from '../middleware/permission';
import { UserRole } from '../entities/enums';
import { asyncHandler, successResponse } from '../utils/asyncHandler';

const router = Router();

router.get(
  '/projects',
  authenticate,
  requireRole([UserRole.INVESTIGATOR, UserRole.MONITOR, UserRole.ETHICS, UserRole.ADMIN]),
  asyncHandler(async (req, res) => {
    res.json(successResponse({ projects: [] }, '获取项目列表成功'));
  })
);

router.get(
  '/projects/:projectId',
  authenticate,
  canAccessProject,
  asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    res.json(successResponse({ id: projectId }, '获取项目详情成功'));
  })
);

router.post(
  '/projects',
  authenticate,
  requireRole([UserRole.INVESTIGATOR, UserRole.MONITOR, UserRole.ADMIN]),
  asyncHandler(async (req, res) => {
    res.json(successResponse(null, '项目创建成功'));
  })
);

router.put(
  '/projects/:projectId',
  authenticate,
  checkProjectOwnership,
  asyncHandler(async (req, res) => {
    const { projectId } = req.params;
    res.json(successResponse({ id: projectId }, '项目更新成功'));
  })
);

router.get(
  '/sites/:siteId',
  authenticate,
  canAccessSite,
  asyncHandler(async (req, res) => {
    const { siteId } = req.params;
    res.json(successResponse({ id: siteId }, '获取中心详情成功'));
  })
);

router.get(
  '/subjects/:subjectId',
  authenticate,
  canAccessSubject,
  asyncHandler(async (req, res) => {
    const { subjectId } = req.params;
    res.json(successResponse({ id: subjectId }, '获取受试者详情成功'));
  })
);

router.put(
  '/adverse-events/:id',
  authenticate,
  checkOwnershipAndLock,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    res.json(successResponse({ id }, '不良事件更新成功'));
  })
);

router.put(
  '/crf-data/:id',
  authenticate,
  checkDataLock,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    res.json(successResponse({ id }, 'CRF数据更新成功'));
  })
);

router.get(
  '/admin/users',
  authenticate,
  requireRole([UserRole.ADMIN]),
  asyncHandler(async (req, res) => {
    res.json(successResponse({ users: [] }, '获取用户列表成功'));
  })
);

router.get(
  '/ethics/review',
  authenticate,
  requireRole([UserRole.ETHICS, UserRole.ADMIN]),
  asyncHandler(async (req, res) => {
    res.json(successResponse({ reviews: [] }, '获取伦理审查列表成功'));
  })
);

export default router;
