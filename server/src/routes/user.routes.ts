import { Router } from 'express';
import { authenticate } from '../middleware/auth';
import { requireRole } from '../middleware/permission';
import { UserRole } from '../entities/enums';
import {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
  updateUserStatus,
  resetPassword,
  changePassword,
  assignProject,
  removeProject,
  getSystemSettings,
  updateSystemSettings,
  getSystemLogs,
  exportSystemLogs,
} from '../controllers/userController';

const router = Router();

router.get('/', authenticate, requireRole([UserRole.ADMIN]), getUsers);
router.get('/:id', authenticate, getUserById);
router.post('/', authenticate, requireRole([UserRole.ADMIN]), createUser);
router.put('/:id', authenticate, updateUser);
router.delete('/:id', authenticate, requireRole([UserRole.ADMIN]), deleteUser);
router.patch('/:id/status', authenticate, requireRole([UserRole.ADMIN]), updateUserStatus);
router.post('/:id/reset-password', authenticate, requireRole([UserRole.ADMIN]), resetPassword);
router.post('/change-password', authenticate, changePassword);
router.post('/:id/projects/:projectId', authenticate, requireRole([UserRole.ADMIN]), assignProject);
router.delete('/:id/projects/:projectId', authenticate, requireRole([UserRole.ADMIN]), removeProject);

router.get('/system/settings', authenticate, requireRole([UserRole.ADMIN]), getSystemSettings);
router.put('/system/settings', authenticate, requireRole([UserRole.ADMIN]), updateSystemSettings);
router.get('/system/logs', authenticate, requireRole([UserRole.ADMIN]), getSystemLogs);
router.get('/system/logs/export', authenticate, requireRole([UserRole.ADMIN]), exportSystemLogs);

export default router;
