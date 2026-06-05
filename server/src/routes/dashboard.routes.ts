import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/permission';
import { UserRole } from '../entities/enums';
import {
  getDashboardStats,
  getEnrollmentProgress,
  getCompletionRate,
  getAEHeatmapData,
  getBudgetTrend,
  getAEBySeverity,
  getEnrollmentTrend,
  refreshAllStats,
} from '../controllers/dashboardController';

const router = Router();

router.get(
  '/stats',
  authenticate,
  getDashboardStats
);

router.get(
  '/enrollment-progress',
  authenticate,
  getEnrollmentProgress
);

router.get(
  '/completion-rate',
  authenticate,
  getCompletionRate
);

router.get(
  '/ae-heatmap',
  authenticate,
  getAEHeatmapData
);

router.get(
  '/budget-trend',
  authenticate,
  requireRole([UserRole.ADMIN, UserRole.MONITOR]),
  getBudgetTrend
);

router.get(
  '/ae-by-severity',
  authenticate,
  getAEBySeverity
);

router.get(
  '/enrollment-trend',
  authenticate,
  getEnrollmentTrend
);

router.post(
  '/refresh',
  authenticate,
  refreshAllStats
);

export default router;
