import { Router, Request, Response } from 'express';
import { authenticate } from '../middleware/auth';
import { requireRole, canAccessProject, canAccessSubject } from '../middleware/permission';
import { asyncHandler } from '../utils/asyncHandler';
import { UserRole } from '../entities/enums';
import { SubjectController } from '../controllers/subjectController';

const router = Router();

function getSubjectController(req: Request): SubjectController {
  return req.app.get('subjectController');
}

router.get(
  '/',
  authenticate,
  requireRole([UserRole.INVESTIGATOR, UserRole.MONITOR, UserRole.ETHICS, UserRole.ADMIN]),
  asyncHandler(async (req: Request, res: Response) => {
    const controller = getSubjectController(req);
    await controller.getSubjects(req, res);
  })
);

router.get(
  '/recommended/:projectId',
  authenticate,
  requireRole([UserRole.INVESTIGATOR, UserRole.MONITOR, UserRole.ADMIN]),
  canAccessProject,
  asyncHandler(async (req: Request, res: Response) => {
    const controller = getSubjectController(req);
    await controller.getRecommendedSubjects(req, res);
  })
);

router.get(
  '/:id',
  authenticate,
  requireRole([UserRole.INVESTIGATOR, UserRole.MONITOR, UserRole.ETHICS, UserRole.ADMIN]),
  asyncHandler(async (req: Request, res: Response) => {
    const controller = getSubjectController(req);
    await controller.getSubjectById(req, res);
  })
);

router.post(
  '/enroll',
  authenticate,
  requireRole([UserRole.INVESTIGATOR, UserRole.MONITOR, UserRole.ADMIN]),
  canAccessSubject,
  asyncHandler(async (req: Request, res: Response) => {
    const controller = getSubjectController(req);
    await controller.enrollSubject(req, res);
  })
);

router.put(
  '/:id',
  authenticate,
  requireRole([UserRole.INVESTIGATOR, UserRole.MONITOR, UserRole.ADMIN]),
  asyncHandler(async (req: Request, res: Response) => {
    const controller = getSubjectController(req);
    await controller.updateSubject(req, res);
  })
);

router.patch(
  '/:id/status',
  authenticate,
  requireRole([UserRole.INVESTIGATOR, UserRole.MONITOR, UserRole.ADMIN]),
  asyncHandler(async (req: Request, res: Response) => {
    const controller = getSubjectController(req);
    await controller.updateSubjectStatus(req, res);
  })
);

router.get(
  '/:id/visits',
  authenticate,
  requireRole([UserRole.INVESTIGATOR, UserRole.MONITOR, UserRole.ETHICS, UserRole.ADMIN]),
  asyncHandler(async (req: Request, res: Response) => {
    const controller = getSubjectController(req);
    await controller.getSubjectVisits(req, res);
  })
);

router.get(
  '/:id/crf',
  authenticate,
  requireRole([UserRole.INVESTIGATOR, UserRole.MONITOR, UserRole.ETHICS, UserRole.ADMIN]),
  asyncHandler(async (req: Request, res: Response) => {
    const controller = getSubjectController(req);
    await controller.getSubjectCRFData(req, res);
  })
);

router.get(
  '/:id/aes',
  authenticate,
  requireRole([UserRole.INVESTIGATOR, UserRole.MONITOR, UserRole.ETHICS, UserRole.ADMIN]),
  asyncHandler(async (req: Request, res: Response) => {
    const controller = getSubjectController(req);
    await controller.getSubjectAdverseEvents(req, res);
  })
);

router.post(
  '/informed-consent/:id',
  authenticate,
  requireRole([UserRole.INVESTIGATOR, UserRole.ADMIN]),
  asyncHandler(async (req: Request, res: Response) => {
    const controller = getSubjectController(req);
    await controller.signInformedConsent(req, res);
  })
);

router.post(
  '/informed-consent/:id/template',
  authenticate,
  requireRole([UserRole.INVESTIGATOR, UserRole.ADMIN]),
  asyncHandler(async (req: Request, res: Response) => {
    const controller = getSubjectController(req);
    await controller.pushInformedConsentTemplate(req, res);
  })
);

export default router;
