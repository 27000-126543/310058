import { Request, Response } from 'express';
import { AdverseEventService } from '../services/adverseEventService';
import { EthicsReviewService } from '../services/ethicsReviewService';
import { AESeverity, AEStatus, ReviewDecision } from '../entities/enums';
import { asyncHandler, successResponse, errorResponse, ValidationError } from '../utils/asyncHandler';

export const getAdverseEvents = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const {
    subjectId,
    projectId,
    siteId,
    severity,
    status,
    relatedToStudyDrug,
    isLocked,
    eventDateFrom,
    eventDateTo,
    reportedAtFrom,
    reportedAtTo,
    page,
    pageSize,
  } = req.query;

  const filters = {
    subjectId: subjectId as string,
    projectId: projectId as string,
    siteId: siteId as string,
    severity: severity as AESeverity,
    status: status as AEStatus,
    relatedToStudyDrug: relatedToStudyDrug !== undefined ? relatedToStudyDrug === 'true' : undefined,
    isLocked: isLocked !== undefined ? isLocked === 'true' : undefined,
    eventDateFrom: eventDateFrom ? new Date(eventDateFrom as string) : undefined,
    eventDateTo: eventDateTo ? new Date(eventDateTo as string) : undefined,
    reportedAtFrom: reportedAtFrom ? new Date(reportedAtFrom as string) : undefined,
    reportedAtTo: reportedAtTo ? new Date(reportedAtTo as string) : undefined,
    page: page ? parseInt(page as string, 10) : undefined,
    pageSize: pageSize ? parseInt(pageSize as string, 10) : undefined,
  };

  const aeService: AdverseEventService = req.app.get('aeService');
  const result = await aeService.getAdverseEvents(filters, req.user);

  res.json(successResponse(result, '获取不良事件列表成功'));
});

export const getAdverseEventById = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;

  if (!id) {
    res.status(400).json(errorResponse('不良事件ID不能为空', 'MISSING_AE_ID'));
    return;
  }

  const aeService: AdverseEventService = req.app.get('aeService');
  const ae = await aeService.getAdverseEventById(id, req.user);

  res.json(successResponse(ae, '获取不良事件详情成功'));
});

export const reportAE = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const {
    subjectId,
    projectId,
    siteId,
    eventName,
    eventDate,
    severity,
    seriousness,
    description,
    actionTaken,
    outcome,
    relatedToStudyDrug,
  } = req.body;

  const errors: string[] = [];

  if (!subjectId || subjectId.trim() === '') {
    errors.push('受试者ID不能为空');
  }
  if (!projectId || projectId.trim() === '') {
    errors.push('项目ID不能为空');
  }
  if (!siteId || siteId.trim() === '') {
    errors.push('中心ID不能为空');
  }
  if (!eventName || eventName.trim() === '') {
    errors.push('事件名称不能为空');
  }
  if (!eventDate) {
    errors.push('事件日期不能为空');
  }
  if (!severity) {
    errors.push('严重程度不能为空');
  }
  if (severity === AESeverity.SERIOUS && (!seriousness || seriousness.trim() === '')) {
    errors.push('严重不良事件必须填写严重程度详情');
  }
  if (!description || description.trim() === '') {
    errors.push('事件描述不能为空');
  }
  if (!actionTaken || actionTaken.trim() === '') {
    errors.push('采取措施不能为空');
  }
  if (!outcome || outcome.trim() === '') {
    errors.push('事件结局不能为空');
  }
  if (relatedToStudyDrug === undefined) {
    errors.push('是否与研究药物相关不能为空');
  }

  if (errors.length > 0) {
    throw new ValidationError('参数校验失败', errors);
  }

  const aeService: AdverseEventService = req.app.get('aeService');
  const ae = await aeService.reportAE(
    {
      subjectId: subjectId.trim(),
      projectId: projectId.trim(),
      siteId: siteId.trim(),
      eventName: eventName.trim(),
      eventDate: new Date(eventDate),
      severity,
      seriousness: seriousness?.trim(),
      description: description.trim(),
      actionTaken: actionTaken.trim(),
      outcome: outcome.trim(),
      relatedToStudyDrug,
    },
    req.user,
    req.io
  );

  res.status(201).json(successResponse(ae, '不良事件上报成功'));
});

export const updateAdverseEvent = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;
  const {
    eventName,
    eventDate,
    severity,
    seriousness,
    description,
    actionTaken,
    outcome,
    relatedToStudyDrug,
    status,
  } = req.body;

  if (!id) {
    res.status(400).json(errorResponse('不良事件ID不能为空', 'MISSING_AE_ID'));
    return;
  }

  const data: any = {};
  if (eventName !== undefined) data.eventName = eventName.trim();
  if (eventDate !== undefined) data.eventDate = new Date(eventDate);
  if (severity !== undefined) data.severity = severity;
  if (seriousness !== undefined) data.seriousness = seriousness?.trim();
  if (description !== undefined) data.description = description.trim();
  if (actionTaken !== undefined) data.actionTaken = actionTaken.trim();
  if (outcome !== undefined) data.outcome = outcome.trim();
  if (relatedToStudyDrug !== undefined) data.relatedToStudyDrug = relatedToStudyDrug;
  if (status !== undefined) data.status = status;

  if (Object.keys(data).length === 0) {
    throw new ValidationError('参数校验失败', ['至少提供一个要更新的字段']);
  }

  if (severity === AESeverity.SERIOUS && (!seriousness || seriousness.trim() === '')) {
    throw new ValidationError('参数校验失败', ['严重不良事件必须填写严重程度详情']);
  }

  const aeService: AdverseEventService = req.app.get('aeService');
  const ae = await aeService.updateAdverseEvent(id, data, req.user);

  res.json(successResponse(ae, '不良事件更新成功'));
});

export const updateAEStatus = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;
  const { status } = req.body;

  if (!id) {
    res.status(400).json(errorResponse('不良事件ID不能为空', 'MISSING_AE_ID'));
    return;
  }

  if (!status) {
    throw new ValidationError('参数校验失败', ['状态不能为空']);
  }

  const validStatuses = [AEStatus.ACTIVE, AEStatus.RESOLVED, AEStatus.ONGOING, AEStatus.FATAL];
  if (!validStatuses.includes(status)) {
    throw new ValidationError('参数校验失败', [`状态必须是以下值之一: ${validStatuses.join(', ')}`]);
  }

  const aeService: AdverseEventService = req.app.get('aeService');
  const ae = await aeService.updateAEStatus(id, status, req.user);

  res.json(successResponse(ae, '不良事件状态更新成功'));
});

export const lockRelatedData = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;
  const { reason } = req.body;

  if (!id) {
    res.status(400).json(errorResponse('不良事件ID不能为空', 'MISSING_AE_ID'));
    return;
  }

  if (!reason || reason.trim() === '') {
    throw new ValidationError('参数校验失败', ['锁定原因不能为空']);
  }

  const aeService: AdverseEventService = req.app.get('aeService');
  const result = await aeService.lockRelatedData(id, req.user, reason.trim());

  res.json(successResponse(result, '相关数据已锁定'));
});

export const unlockRelatedData = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;
  const { reason } = req.body;

  if (!id) {
    res.status(400).json(errorResponse('不良事件ID不能为空', 'MISSING_AE_ID'));
    return;
  }

  const aeService: AdverseEventService = req.app.get('aeService');
  const result = await aeService.unlockRelatedData(id, req.user, reason?.trim());

  res.json(successResponse(result, '相关数据已解锁'));
});

export const getSeriousAECount = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const aeService: AdverseEventService = req.app.get('aeService');
  const count = await aeService.getSeriousAECount(req.user);

  res.json(successResponse(count, '获取严重不良事件数量成功'));
});

export const getEthicsReviews = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const {
    adverseEventId,
    reviewer,
    decision,
    unlockRequest,
    unlockApproved,
    reviewDateFrom,
    reviewDateTo,
    page,
    pageSize,
  } = req.query;

  const filters = {
    adverseEventId: adverseEventId as string,
    reviewer: reviewer as string,
    decision: decision as ReviewDecision,
    unlockRequest: unlockRequest !== undefined ? unlockRequest === 'true' : undefined,
    unlockApproved: unlockApproved !== undefined ? unlockApproved === 'true' : undefined,
    reviewDateFrom: reviewDateFrom ? new Date(reviewDateFrom as string) : undefined,
    reviewDateTo: reviewDateTo ? new Date(reviewDateTo as string) : undefined,
    page: page ? parseInt(page as string, 10) : undefined,
    pageSize: pageSize ? parseInt(pageSize as string, 10) : undefined,
  };

  const ethicsReviewService: EthicsReviewService = req.app.get('ethicsReviewService');
  const result = await ethicsReviewService.getEthicsReviews(filters, req.user);

  res.json(successResponse(result, '获取伦理审查列表成功'));
});

export const submitEthicsReview = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { aeId, reviewerId, comments, decision } = req.body;

  const errors: string[] = [];

  if (!aeId || aeId.trim() === '') {
    errors.push('不良事件ID不能为空');
  }
  if (!reviewerId || reviewerId.trim() === '') {
    errors.push('审查人ID不能为空');
  }
  if (!comments || comments.trim() === '') {
    errors.push('审查意见不能为空');
  }
  if (!decision) {
    errors.push('审查决定不能为空');
  }

  if (errors.length > 0) {
    throw new ValidationError('参数校验失败', errors);
  }

  const validDecisions = [ReviewDecision.APPROVED, ReviewDecision.REJECTED, ReviewDecision.MORE_INFO];
  if (!validDecisions.includes(decision)) {
    throw new ValidationError('参数校验失败', [`审查决定必须是以下值之一: ${validDecisions.join(', ')}`]);
  }

  const ethicsReviewService: EthicsReviewService = req.app.get('ethicsReviewService');
  const review = await ethicsReviewService.submitEthicsReview(
    aeId.trim(),
    reviewerId.trim(),
    comments.trim(),
    decision,
    req.user,
    req.io
  );

  res.status(201).json(successResponse(review, '伦理审查提交成功'));
});

export const requestUnlock = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;
  const { reason } = req.body;

  if (!id) {
    res.status(400).json(errorResponse('不良事件ID不能为空', 'MISSING_AE_ID'));
    return;
  }

  if (!reason || reason.trim() === '') {
    throw new ValidationError('参数校验失败', ['解锁原因不能为空']);
  }

  const ethicsReviewService: EthicsReviewService = req.app.get('ethicsReviewService');
  const review = await ethicsReviewService.requestUnlock(id, reason.trim(), req.user);

  res.json(successResponse(review, '解锁请求已提交'));
});

export const getPendingReviewsCount = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const ethicsReviewService: EthicsReviewService = req.app.get('ethicsReviewService');
  const count = await ethicsReviewService.getPendingReviewsCount(req.user);

  res.json(successResponse(count, '获取待审查数量成功'));
});
