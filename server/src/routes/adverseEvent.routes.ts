import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/permission';
import { UserRole } from '../entities/enums';
import {
  getAdverseEvents,
  getAdverseEventById,
  reportAE,
  updateAdverseEvent,
  updateAEStatus,
  lockRelatedData,
  unlockRelatedData,
  getSeriousAECount,
  getEthicsReviews,
  submitEthicsReview,
  requestUnlock,
  getPendingReviewsCount,
} from '../controllers/adverseEventController';

const router = Router();

router.get('/', authenticate, getAdverseEvents);
router.get('/serious-count', authenticate, getSeriousAECount);
router.get('/ethics-reviews', authenticate, getEthicsReviews);
router.get('/ethics-reviews/pending-count', authenticate, getPendingReviewsCount);
router.get('/:id', authenticate, getAdverseEventById);

router.post('/', authenticate, requireRole([UserRole.INVESTIGATOR, UserRole.MONITOR, UserRole.ADMIN]), reportAE);
router.post('/ethics-reviews', authenticate, requireRole([UserRole.ETHICS, UserRole.ADMIN]), submitEthicsReview);
router.post('/:id/request-unlock', authenticate, requireRole([UserRole.INVESTIGATOR, UserRole.MONITOR, UserRole.ADMIN]), requestUnlock);
router.post('/:id/lock', authenticate, requireRole([UserRole.MONITOR, UserRole.ETHICS, UserRole.ADMIN]), lockRelatedData);
router.post('/:id/unlock', authenticate, requireRole([UserRole.ETHICS, UserRole.ADMIN]), unlockRelatedData);

router.put('/:id', authenticate, requireRole([UserRole.INVESTIGATOR, UserRole.MONITOR, UserRole.ADMIN]), updateAdverseEvent);
router.patch('/:id/status', authenticate, requireRole([UserRole.INVESTIGATOR, UserRole.MONITOR, UserRole.ADMIN]), updateAEStatus);

export default router;
