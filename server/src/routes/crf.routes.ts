import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import {
  getCRFData,
  getCRFDataById,
  createCRFData,
  updateCRFData,
  submitCRFData,
  verifyCRFData,
  lockCRFData,
  unlockCRFData,
  getQueries,
  createQuery,
  respondToQuery,
  resolveQuery,
  closeQuery,
  getPendingQueriesCount,
} from '../controllers/crfController';

const router = Router();

router.get('/', authenticate, getCRFData);
router.get('/queries', authenticate, getQueries);
router.get('/queries/pending-count', authenticate, getPendingQueriesCount);
router.get('/:id', authenticate, getCRFDataById);
router.post('/', authenticate, createCRFData);
router.put('/:id', authenticate, updateCRFData);
router.put('/:id/submit', authenticate, submitCRFData);
router.put('/:id/verify', authenticate, verifyCRFData);
router.put('/:id/lock', authenticate, lockCRFData);
router.put('/:id/unlock', authenticate, unlockCRFData);
router.post('/queries', authenticate, createQuery);
router.put('/queries/:id/respond', authenticate, respondToQuery);
router.put('/queries/:id/resolve', authenticate, resolveQuery);
router.put('/queries/:id/close', authenticate, closeQuery);

export default router;
