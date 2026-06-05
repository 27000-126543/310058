import { Request, Response } from 'express';
import { CRFService } from '../services/crfService';
import { QueryService } from '../services/queryService';
import { CRFStatus, QueryStatus } from '../entities/enums';
import { asyncHandler, successResponse, errorResponse, ValidationError } from '../utils/asyncHandler';

export const getCRFData = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const {
    subjectId,
    visitId,
    projectId,
    formName,
    status,
    hasQueries,
    isLocked,
    submittedAtFrom,
    submittedAtTo,
    page,
    pageSize,
  } = req.query;

  const filters = {
    subjectId: subjectId as string,
    visitId: visitId as string,
    projectId: projectId as string,
    formName: formName as string,
    status: status as CRFStatus,
    hasQueries: hasQueries !== undefined ? hasQueries === 'true' : undefined,
    isLocked: isLocked !== undefined ? isLocked === 'true' : undefined,
    submittedAtFrom: submittedAtFrom ? new Date(submittedAtFrom as string) : undefined,
    submittedAtTo: submittedAtTo ? new Date(submittedAtTo as string) : undefined,
    page: page ? parseInt(page as string, 10) : undefined,
    pageSize: pageSize ? parseInt(pageSize as string, 10) : undefined,
  };

  const crfService: CRFService = req.app.get('crfService');
  const result = await crfService.getCRFData(filters, req.user);

  res.json(successResponse(result, '获取CRF数据列表成功'));
});

export const getCRFDataById = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;

  if (!id) {
    res.status(400).json(errorResponse('CRF ID不能为空', 'MISSING_CRF_ID'));
    return;
  }

  const crfService: CRFService = req.app.get('crfService');
  const crfData = await crfService.getCRFDataById(id, req.user);

  res.json(successResponse(crfData, '获取CRF数据详情成功'));
});

export const createCRFData = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { subjectId, visitId, formName, formData } = req.body;

  const errors: string[] = [];

  if (!subjectId || subjectId.trim() === '') {
    errors.push('受试者ID不能为空');
  }
  if (!visitId || visitId.trim() === '') {
    errors.push('随访ID不能为空');
  }
  if (!formName || formName.trim() === '') {
    errors.push('表单名称不能为空');
  }
  if (!formData || typeof formData !== 'object') {
    errors.push('表单数据不能为空且必须为对象');
  } else if (Object.keys(formData).length === 0) {
    errors.push('表单数据不能为空');
  }

  if (errors.length > 0) {
    throw new ValidationError('参数校验失败', errors);
  }

  const crfService: CRFService = req.app.get('crfService');
  const crfData = await crfService.createCRFData(
    subjectId.trim(),
    visitId.trim(),
    formName.trim(),
    formData,
    req.user,
    req.io
  );

  res.status(201).json(successResponse(crfData, '创建CRF数据成功'));
});

export const updateCRFData = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;
  const { formData } = req.body;

  if (!id) {
    res.status(400).json(errorResponse('CRF ID不能为空', 'MISSING_CRF_ID'));
    return;
  }

  if (!formData || typeof formData !== 'object') {
    throw new ValidationError('参数校验失败', ['表单数据不能为空且必须为对象']);
  }

  if (Object.keys(formData).length === 0) {
    throw new ValidationError('参数校验失败', ['表单数据不能为空']);
  }

  const crfService: CRFService = req.app.get('crfService');
  const crfData = await crfService.updateCRFData(id, formData, req.user, req.io);

  res.json(successResponse(crfData, '更新CRF数据成功'));
});

export const submitCRFData = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;

  if (!id) {
    res.status(400).json(errorResponse('CRF ID不能为空', 'MISSING_CRF_ID'));
    return;
  }

  const crfService: CRFService = req.app.get('crfService');
  const crfData = await crfService.submitCRFData(id, req.user);

  res.json(successResponse(crfData, 'CRF数据提交成功'));
});

export const verifyCRFData = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;

  if (!id) {
    res.status(400).json(errorResponse('CRF ID不能为空', 'MISSING_CRF_ID'));
    return;
  }

  const crfService: CRFService = req.app.get('crfService');
  const crfData = await crfService.verifyCRFData(id, req.user);

  res.json(successResponse(crfData, 'CRF数据审核成功'));
});

export const lockCRFData = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;
  const { reason } = req.body;

  if (!id) {
    res.status(400).json(errorResponse('CRF ID不能为空', 'MISSING_CRF_ID'));
    return;
  }

  if (!reason || reason.trim() === '') {
    throw new ValidationError('参数校验失败', ['锁定原因不能为空']);
  }

  const crfService: CRFService = req.app.get('crfService');
  const crfData = await crfService.lockCRFData(id, reason.trim(), req.user);

  res.json(successResponse(crfData, 'CRF数据已锁定'));
});

export const unlockCRFData = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;

  if (!id) {
    res.status(400).json(errorResponse('CRF ID不能为空', 'MISSING_CRF_ID'));
    return;
  }

  const crfService: CRFService = req.app.get('crfService');
  const crfData = await crfService.unlockCRFData(id, req.user);

  res.json(successResponse(crfData, 'CRF数据已解锁'));
});

export const getQueries = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const {
    crfDataId,
    fieldName,
    status,
    isOverdue,
    createdAtFrom,
    createdAtTo,
    page,
    pageSize,
  } = req.query;

  const filters = {
    crfDataId: crfDataId as string,
    fieldName: fieldName as string,
    status: status as QueryStatus,
    isOverdue: isOverdue !== undefined ? isOverdue === 'true' : undefined,
    createdAtFrom: createdAtFrom ? new Date(createdAtFrom as string) : undefined,
    createdAtTo: createdAtTo ? new Date(createdAtTo as string) : undefined,
    page: page ? parseInt(page as string, 10) : undefined,
    pageSize: pageSize ? parseInt(pageSize as string, 10) : undefined,
  };

  const queryService: QueryService = req.app.get('queryService');
  const result = await queryService.getQueries(filters, req.user);

  res.json(successResponse(result, '获取质疑列表成功'));
});

export const createQuery = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { crfDataId, fieldName, question } = req.body;

  const errors: string[] = [];

  if (!crfDataId || crfDataId.trim() === '') {
    errors.push('CRF数据ID不能为空');
  }
  if (!fieldName || fieldName.trim() === '') {
    errors.push('字段名称不能为空');
  }
  if (!question || question.trim() === '') {
    errors.push('质疑问题不能为空');
  }

  if (errors.length > 0) {
    throw new ValidationError('参数校验失败', errors);
  }

  const queryService: QueryService = req.app.get('queryService');
  const dataQuery = await queryService.createQuery(
    crfDataId.trim(),
    fieldName.trim(),
    question.trim(),
    req.user,
    req.io
  );

  res.status(201).json(successResponse(dataQuery, '创建质疑成功'));
});

export const respondToQuery = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;
  const { response } = req.body;

  if (!id) {
    res.status(400).json(errorResponse('质疑ID不能为空', 'MISSING_QUERY_ID'));
    return;
  }

  if (!response || response.trim() === '') {
    throw new ValidationError('参数校验失败', ['回复内容不能为空']);
  }

  const queryService: QueryService = req.app.get('queryService');
  const dataQuery = await queryService.respondToQuery(id, response.trim(), req.user, req.io);

  res.json(successResponse(dataQuery, '回复质疑成功'));
});

export const resolveQuery = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;

  if (!id) {
    res.status(400).json(errorResponse('质疑ID不能为空', 'MISSING_QUERY_ID'));
    return;
  }

  const queryService: QueryService = req.app.get('queryService');
  const dataQuery = await queryService.resolveQuery(id, req.user, req.io);

  res.json(successResponse(dataQuery, '质疑已解决'));
});

export const closeQuery = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;

  if (!id) {
    res.status(400).json(errorResponse('质疑ID不能为空', 'MISSING_QUERY_ID'));
    return;
  }

  const queryService: QueryService = req.app.get('queryService');
  const dataQuery = await queryService.closeQuery(id, req.user, req.io);

  res.json(successResponse(dataQuery, '质疑已关闭'));
});

export const getPendingQueriesCount = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const queryService: QueryService = req.app.get('queryService');
  const count = await queryService.getPendingQueriesCount(req.user);

  res.json(successResponse(count, '获取待回复质疑数量成功'));
});
