import { Request, Response } from 'express';
import { DrugService, CreateDrugBatchData, UpdateDrugBatchData, DispenseDrugData } from '../services/drugService';
import { DrugStatus, DispenseStatus, RequestStatus } from '../entities/enums';
import { asyncHandler, successResponse, errorResponse, ValidationError, BadRequestError } from '../utils/asyncHandler';
import { logger } from '../utils/logger';

export const getDrugBatches = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const {
    projectId,
    status,
    drugName,
    batchNumber,
    expiryDateFrom,
    expiryDateTo,
    page,
    pageSize,
  } = req.query;

  const filters = {
    projectId: projectId as string,
    status: status as DrugStatus,
    drugName: drugName as string,
    batchNumber: batchNumber as string,
    expiryDateFrom: expiryDateFrom ? new Date(expiryDateFrom as string) : undefined,
    expiryDateTo: expiryDateTo ? new Date(expiryDateTo as string) : undefined,
    page: page ? parseInt(page as string, 10) : undefined,
    pageSize: pageSize ? parseInt(pageSize as string, 10) : undefined,
  };

  const drugService: DrugService = req.app.get('drugService');
  const result = await drugService.getDrugBatches(filters, req.user);

  res.json(successResponse(result, '获取药物批次列表成功'));
});

export const getDrugBatchById = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;

  if (!id) {
    res.status(400).json(errorResponse('批次ID不能为空', 'MISSING_BATCH_ID'));
    return;
  }

  const drugService: DrugService = req.app.get('drugService');
  const drugBatch = await drugService.getDrugBatchById(id, req.user);

  res.json(successResponse(drugBatch, '获取药物批次详情成功'));
});

export const createDrugBatch = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const {
    batchNumber,
    drugName,
    manufacturer,
    productionDate,
    expiryDate,
    quantity,
    unit,
    storageCondition,
    projectId,
  } = req.body;

  const errors: string[] = [];

  if (!batchNumber || batchNumber.trim() === '') {
    errors.push('批次号不能为空');
  }
  if (!drugName || drugName.trim() === '') {
    errors.push('药品名称不能为空');
  }
  if (!manufacturer || manufacturer.trim() === '') {
    errors.push('生产厂家不能为空');
  }
  if (!productionDate) {
    errors.push('生产日期不能为空');
  }
  if (!expiryDate) {
    errors.push('有效期不能为空');
  }
  if (quantity === undefined || quantity === null) {
    errors.push('数量不能为空');
  } else if (typeof quantity !== 'number' || quantity <= 0) {
    errors.push('数量必须为大于0的数字');
  }
  if (!unit || unit.trim() === '') {
    errors.push('单位不能为空');
  }
  if (!storageCondition || storageCondition.trim() === '') {
    errors.push('储存条件不能为空');
  }

  if (errors.length > 0) {
    throw new ValidationError('参数校验失败', errors);
  }

  const prodDate = new Date(productionDate);
  const expDate = new Date(expiryDate);

  if (isNaN(prodDate.getTime())) {
    errors.push('生产日期格式无效');
  }
  if (isNaN(expDate.getTime())) {
    errors.push('有效期格式无效');
  }
  if (prodDate >= expDate) {
    errors.push('生产日期必须早于有效期');
  }

  if (errors.length > 0) {
    throw new ValidationError('参数校验失败', errors);
  }

  const data: CreateDrugBatchData = {
    batchNumber: batchNumber.trim(),
    drugName: drugName.trim(),
    manufacturer: manufacturer.trim(),
    productionDate: prodDate,
    expiryDate: expDate,
    quantity,
    unit: unit.trim(),
    storageCondition: storageCondition.trim(),
    projectId: projectId || undefined,
  };

  const drugService: DrugService = req.app.get('drugService');
  const drugBatch = await drugService.createDrugBatch(data, req.user);

  res.status(201).json(successResponse(drugBatch, '创建药物批次成功'));
});

export const updateDrugBatch = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;

  if (!id) {
    res.status(400).json(errorResponse('批次ID不能为空', 'MISSING_BATCH_ID'));
    return;
  }

  const {
    batchNumber,
    drugName,
    manufacturer,
    productionDate,
    expiryDate,
    quantity,
    unit,
    storageCondition,
    status,
    projectId,
  } = req.body;

  const errors: string[] = [];

  if (quantity !== undefined && (typeof quantity !== 'number' || quantity < 0)) {
    errors.push('数量必须为大于等于0的数字');
  }

  let prodDate: Date | undefined;
  let expDate: Date | undefined;

  if (productionDate) {
    prodDate = new Date(productionDate);
    if (isNaN(prodDate.getTime())) {
      errors.push('生产日期格式无效');
    }
  }

  if (expiryDate) {
    expDate = new Date(expiryDate);
    if (isNaN(expDate.getTime())) {
      errors.push('有效期格式无效');
    }
  }

  if (prodDate && expDate && prodDate >= expDate) {
    errors.push('生产日期必须早于有效期');
  }

  if (status && !Object.values(DrugStatus).includes(status as DrugStatus)) {
    errors.push(`无效的状态值，有效值为: ${Object.values(DrugStatus).join(', ')}`);
  }

  if (errors.length > 0) {
    throw new ValidationError('参数校验失败', errors);
  }

  const data: UpdateDrugBatchData = {
    batchNumber: batchNumber?.trim(),
    drugName: drugName?.trim(),
    manufacturer: manufacturer?.trim(),
    productionDate: prodDate,
    expiryDate: expDate,
    quantity,
    unit: unit?.trim(),
    storageCondition: storageCondition?.trim(),
    status: status as DrugStatus,
    projectId: projectId || undefined,
  };

  const drugService: DrugService = req.app.get('drugService');
  const drugBatch = await drugService.updateDrugBatch(id, data, req.user);

  res.json(successResponse(drugBatch, '更新药物批次成功'));
});

export const dispenseDrug = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const {
    visitId,
    subjectId,
    drugBatchId,
    quantity,
    dispensedBy,
    notes,
  } = req.body;

  const errors: string[] = [];

  if (!visitId || visitId.trim() === '') {
    errors.push('随访ID不能为空');
  }
  if (!subjectId || subjectId.trim() === '') {
    errors.push('受试者ID不能为空');
  }
  if (!drugBatchId || drugBatchId.trim() === '') {
    errors.push('药物批次ID不能为空');
  }
  if (quantity === undefined || quantity === null) {
    errors.push('发药数量不能为空');
  } else if (typeof quantity !== 'number' || quantity <= 0) {
    errors.push('发药数量必须为大于0的数字');
  }
  if (!dispensedBy || dispensedBy.trim() === '') {
    errors.push('发药人不能为空');
  }

  if (errors.length > 0) {
    throw new ValidationError('参数校验失败', errors);
  }

  const data: DispenseDrugData = {
    visitId: visitId.trim(),
    subjectId: subjectId.trim(),
    drugBatchId: drugBatchId.trim(),
    quantity,
    dispensedBy: dispensedBy.trim(),
    notes: notes?.trim() || undefined,
  };

  const drugService: DrugService = req.app.get('drugService');
  const drugDispense = await drugService.dispenseDrug(data, req.user, req.io);

  res.status(201).json(successResponse(drugDispense, '发药成功'));
});

export const getDrugDispenses = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const {
    subjectId,
    visitId,
    drugBatchId,
    status,
    dispenseDateFrom,
    dispenseDateTo,
    page,
    pageSize,
  } = req.query;

  const filters = {
    subjectId: subjectId as string,
    visitId: visitId as string,
    drugBatchId: drugBatchId as string,
    status: status as DispenseStatus,
    dispenseDateFrom: dispenseDateFrom ? new Date(dispenseDateFrom as string) : undefined,
    dispenseDateTo: dispenseDateTo ? new Date(dispenseDateTo as string) : undefined,
    page: page ? parseInt(page as string, 10) : undefined,
    pageSize: pageSize ? parseInt(pageSize as string, 10) : undefined,
  };

  const drugService: DrugService = req.app.get('drugService');
  const result = await drugService.getDrugDispenses(filters, req.user);

  res.json(successResponse(result, '获取发药记录成功'));
});

export const getRestockRequests = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const {
    drugBatchId,
    siteId,
    status,
    requestedAtFrom,
    requestedAtTo,
    page,
    pageSize,
  } = req.query;

  const filters = {
    drugBatchId: drugBatchId as string,
    siteId: siteId as string,
    status: status as RequestStatus,
    requestedAtFrom: requestedAtFrom ? new Date(requestedAtFrom as string) : undefined,
    requestedAtTo: requestedAtTo ? new Date(requestedAtTo as string) : undefined,
    page: page ? parseInt(page as string, 10) : undefined,
    pageSize: pageSize ? parseInt(pageSize as string, 10) : undefined,
  };

  const drugService: DrugService = req.app.get('drugService');
  const result = await drugService.getRestockRequests(filters, req.user);

  res.json(successResponse(result, '获取补货申请列表成功'));
});

export const createRestockRequest = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { drugBatchId, siteId, quantity, reason } = req.body;

  const errors: string[] = [];

  if (!drugBatchId || drugBatchId.trim() === '') {
    errors.push('药物批次ID不能为空');
  }
  if (!siteId || siteId.trim() === '') {
    errors.push('中心ID不能为空');
  }
  if (quantity === undefined || quantity === null) {
    errors.push('补货数量不能为空');
  } else if (typeof quantity !== 'number' || quantity <= 0) {
    errors.push('补货数量必须为大于0的数字');
  }
  if (!reason || reason.trim() === '') {
    errors.push('补货原因不能为空');
  }

  if (errors.length > 0) {
    throw new ValidationError('参数校验失败', errors);
  }

  const drugService: DrugService = req.app.get('drugService');
  const restockRequest = await drugService.createRestockRequest(
    drugBatchId.trim(),
    siteId.trim(),
    quantity,
    reason.trim(),
    req.user
  );

  res.status(201).json(successResponse(restockRequest, '创建补货申请成功'));
});

export const approveRestockRequest = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;

  if (!id) {
    res.status(400).json(errorResponse('申请ID不能为空', 'MISSING_REQUEST_ID'));
    return;
  }

  const drugService: DrugService = req.app.get('drugService');
  const restockRequest = await drugService.approveRestockRequest(id, req.user);

  res.json(successResponse(restockRequest, '补货申请已批准'));
});

export const rejectRestockRequest = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;
  const { reason } = req.body;

  if (!id) {
    res.status(400).json(errorResponse('申请ID不能为空', 'MISSING_REQUEST_ID'));
    return;
  }

  if (!reason || reason.trim() === '') {
    throw new ValidationError('拒绝原因不能为空', ['拒绝原因不能为空']);
  }

  const drugService: DrugService = req.app.get('drugService');
  const restockRequest = await drugService.rejectRestockRequest(id, reason.trim(), req.user);

  res.json(successResponse(restockRequest, '补货申请已拒绝'));
});

export const checkDrugStock = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;
  const { quantity } = req.body;

  if (!id) {
    res.status(400).json(errorResponse('批次ID不能为空', 'MISSING_BATCH_ID'));
    return;
  }

  if (quantity === undefined || quantity === null) {
    throw new ValidationError('检查数量不能为空', ['检查数量不能为空']);
  }

  if (typeof quantity !== 'number' || quantity <= 0) {
    throw new ValidationError('检查数量必须为大于0的数字', ['检查数量必须为大于0的数字']);
  }

  const drugService: DrugService = req.app.get('drugService');
  const stockCheck = await drugService.checkDrugStock(id, quantity);

  res.json(successResponse(stockCheck, '库存检查完成'));
});
