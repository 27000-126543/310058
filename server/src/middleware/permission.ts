import { Request, Response, NextFunction } from 'express';
import { UserRole, AESeverity } from '../entities/enums';
import {
  hasRole,
  canAccessProject as canAccessProjectUtil,
  canAccessSite as canAccessSiteUtil,
  canAccessSubject as canAccessSubjectUtil,
  canModifyProject,
  isInvestigator,
} from '../utils/permission';
import { errorResponse } from '../utils/asyncHandler';
import { logger } from '../utils/logger';

export function requireRole(roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
      return;
    }

    if (!hasRole(req.user.role, roles)) {
      logger.warn(`User ${req.user.email} tried to access resource without required roles`);
      res.status(403).json(
        errorResponse('权限不足，无法访问该资源', 'INSUFFICIENT_PERMISSIONS', {
          requiredRoles: roles,
          userRole: req.user.role,
        })
      );
      return;
    }

    next();
  };
}

export function canAccessProject(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const projectId = (req.params.projectId || req.body.projectId || req.query.projectId) as string;

  if (!projectId) {
    res.status(400).json(errorResponse('缺少项目ID参数', 'MISSING_PROJECT_ID'));
    return;
  }

  if (!canAccessProjectUtil(req.user, projectId)) {
    logger.warn(`User ${req.user.email} tried to access project ${projectId} without permission`);
    res.status(403).json(
      errorResponse('无权访问该项目', 'PROJECT_ACCESS_DENIED', { projectId })
    );
    return;
  }

  next();
}

export function canAccessSite(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const siteId = (req.params.siteId || req.body.siteId || req.query.siteId) as string;

  if (!siteId) {
    res.status(400).json(errorResponse('缺少中心ID参数', 'MISSING_SITE_ID'));
    return;
  }

  if (!canAccessSiteUtil(req.user, siteId)) {
    logger.warn(`User ${req.user.email} tried to access site ${siteId} without permission`);
    res.status(403).json(errorResponse('无权访问该中心', 'SITE_ACCESS_DENIED', { siteId }));
    return;
  }

  next();
}

export function canAccessSubject(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { projectId, siteId } = { ...req.body, ...req.params, ...req.query };

  if (!projectId || !siteId) {
    res.status(400).json(errorResponse('缺少项目ID或中心ID参数', 'MISSING_SUBJECT_CONTEXT'));
    return;
  }

  const subject = {
    projectId: String(projectId),
    siteId: String(siteId),
  };

  if (!canAccessSubjectUtil(req.user, subject)) {
    logger.warn(`User ${req.user.email} tried to access subject without permission`);
    res.status(403).json(errorResponse('无权访问该受试者', 'SUBJECT_ACCESS_DENIED'));
    return;
  }

  next();
}

export function checkProjectOwnership(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const projectId = (req.params.projectId || req.body.projectId) as string;

  if (!projectId) {
    res.status(400).json(errorResponse('缺少项目ID参数', 'MISSING_PROJECT_ID'));
    return;
  }

  if (isInvestigator(req.user.role) && !req.user.projectIds?.includes(projectId)) {
    logger.warn(
      `Investigator ${req.user.email} tried to modify project ${projectId} which they don't own`
    );
    res
      .status(403)
      .json(
        errorResponse('研究者只能修改自己负责的项目数据', 'PROJECT_OWNERSHIP_REQUIRED', {
          projectId,
        })
      );
    return;
  }

  if (!canModifyProject(req.user, projectId)) {
    res.status(403).json(
      errorResponse('无权修改该项目数据', 'PROJECT_MODIFICATION_DENIED', { projectId })
    );
    return;
  }

  next();
}

export function checkDataLock(req: Request, res: Response, next: NextFunction): void {
  const { isDataLocked, isSerious, severity } = req.body || {};

  if (isDataLocked || isSerious || severity === AESeverity.SEVERE || severity === AESeverity.SERIOUS) {
    logger.warn('Attempted to modify locked data (serious adverse event)');
    res.status(403).json(
      errorResponse('该数据已被锁定（严重不良事件），禁止修改', 'DATA_LOCKED', {
        reason: '严重不良事件数据已锁定',
      })
    );
    return;
  }

  next();
}

export function checkOwnershipAndLock(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { isDataLocked, isSerious, severity } = req.body || {};

  if (isDataLocked || isSerious || severity === AESeverity.SEVERE || severity === AESeverity.SERIOUS) {
    logger.warn('Attempted to modify locked data (serious adverse event)');
    res.status(403).json(
      errorResponse('该数据已被锁定（严重不良事件），禁止修改', 'DATA_LOCKED', {
        reason: '严重不良事件数据已锁定',
      })
    );
    return;
  }

  const projectId = (req.params.projectId || req.body.projectId) as string;

  if (projectId && isInvestigator(req.user.role)) {
    if (!req.user.projectIds?.includes(projectId)) {
      logger.warn(
        `Investigator ${req.user.email} tried to modify project ${projectId} which they don't own`
      );
      res.status(403).json(
        errorResponse('研究者只能修改自己负责的项目数据', 'PROJECT_OWNERSHIP_REQUIRED', {
          projectId,
        })
      );
      return;
    }
  }

  next();
}
