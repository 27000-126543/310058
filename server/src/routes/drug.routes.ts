import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import {
  getDrugBatches,
  getDrugBatchById,
  createDrugBatch,
  updateDrugBatch,
  dispenseDrug,
  getDrugDispenses,
  getRestockRequests,
  createRestockRequest,
  approveRestockRequest,
  rejectRestockRequest,
  checkDrugStock,
} from '../controllers/drugController';

const router = Router();

router.get('/batches', authenticate, getDrugBatches);
router.get('/batches/:id', authenticate, getDrugBatchById);
router.post('/batches', authenticate, createDrugBatch);
router.put('/batches/:id', authenticate, updateDrugBatch);
router.post('/dispense', authenticate, dispenseDrug);
router.get('/dispenses', authenticate, getDrugDispenses);
router.get('/restock-requests', authenticate, getRestockRequests);
router.post('/restock-requests', authenticate, createRestockRequest);
router.put('/restock-requests/:id/approve', authenticate, approveRestockRequest);
router.put('/restock-requests/:id/reject', authenticate, rejectRestockRequest);
router.post('/batches/:id/check-stock', authenticate, checkDrugStock);

export default router;
