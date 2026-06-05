import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/permission';
import { UserRole } from '../entities/enums';
import {
  generateProjectProgressReport,
  generateBudgetReport,
  generateDataQualityReport,
  generateAEReport,
  generateCustomReport,
} from '../controllers/reportController';

const router = Router();

router.get(
  '/project-progress',
  authenticate,
  requireRole([UserRole.INVESTIGATOR, UserRole.MONITOR, UserRole.ETHICS, UserRole.ADMIN]),
  generateProjectProgressReport
);

router.get(
  '/budget',
  authenticate,
  requireRole([UserRole.MONITOR, UserRole.ADMIN]),
  generateBudgetReport
);

router.get(
  '/data-quality',
  authenticate,
  requireRole([UserRole.INVESTIGATOR, UserRole.MONITOR, UserRole.ETHICS, UserRole.ADMIN]),
  generateDataQualityReport
);

router.get(
  '/adverse-events',
  authenticate,
  requireRole([UserRole.INVESTIGATOR, UserRole.MONITOR, UserRole.ETHICS, UserRole.ADMIN]),
  generateAEReport
);

router.post(
  '/custom',
  authenticate,
  requireRole([UserRole.INVESTIGATOR, UserRole.MONITOR, UserRole.ETHICS, UserRole.ADMIN]),
  generateCustomReport
);

export default router;
