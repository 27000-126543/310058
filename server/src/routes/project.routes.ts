import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { requireRole, canAccessProject, checkProjectOwnership } from '../middleware/permission';
import { UserRole } from '../entities/enums';
import { asyncHandler, successResponse } from '../utils/asyncHandler';
import {
  getProjects,
  getProject,
  createProject,
  updateProject,
  deleteProject,
  generateRecruitmentPlan,
  getProjectStats,
} from '../controllers/projectController';

const router = Router();

router.param('id', (req: Request, _res: Response, next, id: string) => {
  req.params.projectId = id;
  next();
});

router.get(
  '/',
  authenticate,
  getProjects
);

router.get(
  '/:id',
  authenticate,
  canAccessProject,
  getProject
);

router.post(
  '/',
  authenticate,
  requireRole([UserRole.ADMIN, UserRole.MONITOR]),
  createProject
);

router.put(
  '/:id',
  authenticate,
  canAccessProject,
  checkProjectOwnership,
  updateProject
);

router.delete(
  '/:id',
  authenticate,
  requireRole([UserRole.ADMIN]),
  deleteProject
);

router.post(
  '/:id/generate-recruitment-plan',
  authenticate,
  canAccessProject,
  generateRecruitmentPlan
);

router.get(
  '/:id/stats',
  authenticate,
  canAccessProject,
  getProjectStats
);

export default router;
