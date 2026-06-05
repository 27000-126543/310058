import { Repository, DataSource } from 'typeorm';
import dayjs from 'dayjs';
import { DrugBatch } from '../entities/DrugBatch';
import { DrugDispense } from '../entities/DrugDispense';
import { RestockRequest } from '../entities/RestockRequest';
import { Visit } from '../entities/Visit';
import { Subject } from '../entities/Subject';
import { DrugStatus, DispenseStatus, RequestStatus, UserRole } from '../entities/enums';
import { DRUG_WARNING_THRESHOLD, SOCKET_EVENTS } from '../config';
import { AppError, NotFoundError, ForbiddenError, BadRequestError, ConflictError } from '../utils/asyncHandler';
import { logger } from '../utils/logger';
import { canAccessProject, canAccessSite, isAdmin, isMonitor, isInvestigator } from '../utils/permission';

export interface DrugBatchFilters {
  projectId?: string;
  status?: DrugStatus;
  drugName?: string;
  batchNumber?: string;
  expiryDateFrom?: Date;
  expiryDateTo?: Date;
  page?: number;
  pageSize?: number;
}

export interface DrugDispenseFilters {
  subjectId?: string;
  visitId?: string;
  drugBatchId?: string;
  status?: DispenseStatus;
  dispenseDateFrom?: Date;
  dispenseDateTo?: Date;
  page?: number;
  pageSize?: number;
}

export interface RestockRequestFilters {
  drugBatchId?: string;
  siteId?: string;
  status?: RequestStatus;
  requestedAtFrom?: Date;
  requestedAtTo?: Date;
  page?: number;
  pageSize?: number;
}

export interface CreateDrugBatchData {
  batchNumber: string;
  drugName: string;
  manufacturer: string;
  productionDate: Date;
  expiryDate: Date;
  quantity: number;
  unit: string;
  storageCondition: string;
  projectId?: string;
}

export interface UpdateDrugBatchData {
  batchNumber?: string;
  drugName?: string;
  manufacturer?: string;
  productionDate?: Date;
  expiryDate?: Date;
  quantity?: number;
  unit?: string;
  storageCondition?: string;
  status?: DrugStatus;
  projectId?: string;
}

export interface DispenseDrugData {
  visitId: string;
  subjectId: string;
  drugBatchId: string;
  quantity: number;
  dispensedBy: string;
  notes?: string;
}

export interface CheckStockResult {
  valid: boolean;
  hasWarning: boolean;
  warnings: string[];
  errors: string[];
  availableQuantity: number;
  daysToExpiry: number;
}

export class DrugService {
  private drugBatchRepository: Repository<DrugBatch>;
  private drugDispenseRepository: Repository<DrugDispense>;
  private restockRequestRepository: Repository<RestockRequest>;
  private visitRepository: Repository<Visit>;
  private subjectRepository: Repository<Subject>;
  private dataSource: DataSource;

  constructor(
    drugBatchRepository: Repository<DrugBatch>,
    drugDispenseRepository: Repository<DrugDispense>,
    restockRequestRepository: Repository<RestockRequest>,
    visitRepository: Repository<Visit>,
    subjectRepository: Repository<Subject>,
    dataSource: DataSource
  ) {
    this.drugBatchRepository = drugBatchRepository;
    this.drugDispenseRepository = drugDispenseRepository;
    this.restockRequestRepository = restockRequestRepository;
    this.visitRepository = visitRepository;
    this.subjectRepository = subjectRepository;
    this.dataSource = dataSource;
  }

  private getUserProjectIds(user: { role: UserRole; projectIds?: string[] }): string[] | undefined {
    if (isAdmin(user.role) || isMonitor(user.role)) {
      return undefined;
    }
    return user.projectIds;
  }

  private async checkDrugBatchPermission(
    drugBatch: DrugBatch,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<void> {
    if (drugBatch.projectId && !canAccessProject(user, drugBatch.projectId)) {
      throw new ForbiddenError('您无权访问该药物批次');
    }
  }

  async getDrugBatches(
    filters: DrugBatchFilters,
    user: { role: UserRole; projectIds?: string[] }
  ): Promise<{ data: DrugBatch[]; total: number; page: number; pageSize: number }> {
    const queryBuilder = this.drugBatchRepository
      .createQueryBuilder('drugBatch')
      .leftJoinAndSelect('drugBatch.project', 'project');

    const projectIds = this.getUserProjectIds(user);
    if (projectIds && projectIds.length > 0) {
      queryBuilder.andWhere('drugBatch.projectId IN (:...projectIds)', { projectIds });
    }

    if (filters.projectId) {
      queryBuilder.andWhere('drugBatch.projectId = :projectId', { projectId: filters.projectId });
    }

    if (filters.status) {
      queryBuilder.andWhere('drugBatch.status = :status', { status: filters.status });
    }

    if (filters.drugName) {
      queryBuilder.andWhere('drugBatch.drugName LIKE :drugName', { drugName: `%${filters.drugName}%` });
    }

    if (filters.batchNumber) {
      queryBuilder.andWhere('drugBatch.batchNumber LIKE :batchNumber', { batchNumber: `%${filters.batchNumber}%` });
    }

    if (filters.expiryDateFrom) {
      queryBuilder.andWhere('drugBatch.expiryDate >= :expiryDateFrom', { expiryDateFrom: filters.expiryDateFrom });
    }

    if (filters.expiryDateTo) {
      queryBuilder.andWhere('drugBatch.expiryDate <= :expiryDateTo', { expiryDateTo: filters.expiryDateTo });
    }

    const page = filters.page || 1;
    const pageSize = filters.pageSize || 20;
    const skip = (page - 1) * pageSize;

    const [data, total] = await queryBuilder
      .orderBy('drugBatch.createdAt', 'DESC')
      .skip(skip)
      .take(pageSize)
      .getManyAndCount();

    return { data, total, page, pageSize };
  }

  async getDrugBatchById(
    id: string,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<DrugBatch> {
    const drugBatch = await this.drugBatchRepository
      .createQueryBuilder('drugBatch')
      .leftJoinAndSelect('drugBatch.project', 'project')
      .leftJoinAndSelect('drugBatch.drugDispenses', 'drugDispenses')
      .leftJoinAndSelect('drugBatch.restockRequests', 'restockRequests')
      .where('drugBatch.id = :id', { id })
      .getOne();

    if (!drugBatch) {
      throw new NotFoundError('药物批次不存在');
    }

    await this.checkDrugBatchPermission(drugBatch, user);

    return drugBatch;
  }

  async createDrugBatch(
    data: CreateDrugBatchData,
    user: { role: UserRole; projectIds?: string[]; id: string }
  ): Promise<DrugBatch> {
    if (data.projectId && !canAccessProject(user, data.projectId)) {
      throw new ForbiddenError('您无权在该项目下创建药物批次');
    }

    const existingBatch = await this.drugBatchRepository.findOne({
      where: { batchNumber: data.batchNumber },
    });

    if (existingBatch) {
      throw new ConflictError('批次号已存在');
    }

    const today = dayjs().startOf('day');
    const expiryDate = dayjs(data.expiryDate).startOf('day');
    const daysToExpiry = expiryDate.diff(today, 'day');

    let status = DrugStatus.AVAILABLE;
    if (daysToExpiry < 0) {
      status = DrugStatus.EXPIRED;
    } else if (data.quantity < DRUG_WARNING_THRESHOLD.quantity) {
      status = DrugStatus.LOW_STOCK;
    }

    const drugBatch = this.drugBatchRepository.create({
      ...data,
      availableQuantity: data.quantity,
      status,
    });

    const savedBatch = await this.drugBatchRepository.save(drugBatch);
    logger.success(`药物批次 ${savedBatch.batchNumber} 创建成功，操作人: ${user.id}`);

    return savedBatch;
  }

  async updateDrugBatch(
    id: string,
    data: UpdateDrugBatchData,
    user: { role: UserRole; projectIds?: string[]; id: string }
  ): Promise<DrugBatch> {
    const drugBatch = await this.drugBatchRepository.findOne({ where: { id } });

    if (!drugBatch) {
      throw new NotFoundError('药物批次不存在');
    }

    await this.checkDrugBatchPermission(drugBatch, user);

    if (!isAdmin(user.role) && !isMonitor(user.role) && drugBatch.projectId && !canAccessProject(user, drugBatch.projectId)) {
      throw new ForbiddenError('您无权修改该药物批次');
    }

    if (data.batchNumber && data.batchNumber !== drugBatch.batchNumber) {
      const existingBatch = await this.drugBatchRepository.findOne({
        where: { batchNumber: data.batchNumber },
      });
      if (existingBatch) {
        throw new ConflictError('批次号已存在');
      }
    }

    const updatedData = { ...drugBatch, ...data };

    if (data.quantity !== undefined) {
      const dispensedQuantity = drugBatch.quantity - drugBatch.availableQuantity;
      updatedData.availableQuantity = data.quantity - dispensedQuantity;
    }

    const today = dayjs().startOf('day');
    const expiryDate = dayjs(updatedData.expiryDate).startOf('day');
    const daysToExpiry = expiryDate.diff(today, 'day');

    if (daysToExpiry < 0) {
      updatedData.status = DrugStatus.EXPIRED;
    } else if (updatedData.availableQuantity < DRUG_WARNING_THRESHOLD.quantity) {
      updatedData.status = DrugStatus.LOW_STOCK;
    } else if (updatedData.status === DrugStatus.LOW_STOCK && updatedData.availableQuantity >= DRUG_WARNING_THRESHOLD.quantity) {
      updatedData.status = DrugStatus.AVAILABLE;
    }

    const updatedBatch = await this.drugBatchRepository.save(updatedData);
    logger.success(`药物批次 ${updatedBatch.batchNumber} 更新成功，操作人: ${user.id}`);

    return updatedBatch;
  }

  async checkDrugStock(drugBatchId: string, quantity: number): Promise<CheckStockResult> {
    const drugBatch = await this.drugBatchRepository.findOne({ where: { id: drugBatchId } });

    if (!drugBatch) {
      throw new NotFoundError('药物批次不存在');
    }

    const result: CheckStockResult = {
      valid: true,
      hasWarning: false,
      warnings: [],
      errors: [],
      availableQuantity: drugBatch.availableQuantity,
      daysToExpiry: 0,
    };

    const today = dayjs().startOf('day');
    const expiryDate = dayjs(drugBatch.expiryDate).startOf('day');
    const daysToExpiry = expiryDate.diff(today, 'day');
    result.daysToExpiry = daysToExpiry;

    if (daysToExpiry < 0) {
      result.valid = false;
      result.errors.push(`药物已过期 ${Math.abs(daysToExpiry)} 天`);
    } else if (daysToExpiry < DRUG_WARNING_THRESHOLD.expiryDays) {
      result.hasWarning = true;
      result.warnings.push(`药物将在 ${daysToExpiry} 天后过期`);
    }

    if (drugBatch.availableQuantity < quantity) {
      result.valid = false;
      result.errors.push(`库存不足，当前库存: ${drugBatch.availableQuantity} ${drugBatch.unit}，需要: ${quantity} ${drugBatch.unit}`);
    }

    if (drugBatch.status === DrugStatus.EXPIRED) {
      result.valid = false;
      result.errors.push('药物批次已过期');
    }

    if (drugBatch.status === DrugStatus.USED_UP) {
      result.valid = false;
      result.errors.push('药物批次已用完');
    }

    return result;
  }

  async dispenseDrug(
    data: DispenseDrugData,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[]; id: string },
    io?: any
  ): Promise<DrugDispense> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const visit = await this.visitRepository.findOne({
        where: { id: data.visitId },
        relations: ['subject'],
      });

      if (!visit) {
        throw new NotFoundError('随访记录不存在');
      }

      const subject = await this.subjectRepository.findOne({
        where: { id: data.subjectId },
      });

      if (!subject) {
        throw new NotFoundError('受试者不存在');
      }

      if (!canAccessProject(user, subject.projectId)) {
        throw new ForbiddenError('您无权为该受试者发药');
      }

      const drugBatch = await queryRunner.manager.findOne(DrugBatch, {
        where: { id: data.drugBatchId },
      });

      if (!drugBatch) {
        throw new NotFoundError('药物批次不存在');
      }

      const stockCheck = await this.checkDrugStock(data.drugBatchId, data.quantity);

      if (!stockCheck.valid) {
        throw new BadRequestError('发药失败', stockCheck.errors);
      }

      drugBatch.availableQuantity -= data.quantity;

      if (drugBatch.availableQuantity <= 0) {
        drugBatch.status = DrugStatus.USED_UP;
      } else if (drugBatch.availableQuantity < DRUG_WARNING_THRESHOLD.quantity && drugBatch.status === DrugStatus.AVAILABLE) {
        drugBatch.status = DrugStatus.LOW_STOCK;
      }

      await queryRunner.manager.save(drugBatch);

      const drugDispense = queryRunner.manager.create(DrugDispense, {
        visitId: data.visitId,
        subjectId: data.subjectId,
        drugBatchId: data.drugBatchId,
        quantity: data.quantity,
        dispensedBy: data.dispensedBy,
        dispenseDate: new Date(),
        status: DispenseStatus.DISPENSED,
        notes: data.notes || null,
      });

      const savedDispense = await queryRunner.manager.save(drugDispense);

      if (drugBatch.availableQuantity < DRUG_WARNING_THRESHOLD.quantity) {
        await this.autoCreateRestockRequest(drugBatch, subject.siteId, user, queryRunner.manager);
      }

      await queryRunner.commitTransaction();

      logger.success(`发药成功，批次: ${drugBatch.batchNumber}, 受试者: ${subject.patientId}, 数量: ${data.quantity}, 操作人: ${user.id}`);
      logger.info(`通知药房：发药完成，批次 ${drugBatch.batchNumber}，数量 ${data.quantity}`);

      if (io && stockCheck.hasWarning) {
        io.emit(SOCKET_EVENTS.DRUG_ALERT, {
          type: 'dispense_warning',
          drugBatchId: drugBatch.id,
          batchNumber: drugBatch.batchNumber,
          warnings: stockCheck.warnings,
          timestamp: new Date().toISOString(),
        });
      }

      if (io && drugBatch.status === DrugStatus.LOW_STOCK) {
        io.emit(SOCKET_EVENTS.DRUG_ALERT, {
          type: 'low_stock',
          drugBatchId: drugBatch.id,
          batchNumber: drugBatch.batchNumber,
          availableQuantity: drugBatch.availableQuantity,
          threshold: DRUG_WARNING_THRESHOLD.quantity,
          timestamp: new Date().toISOString(),
        });
      }

      return savedDispense;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async getDrugDispenses(
    filters: DrugDispenseFilters,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<{ data: DrugDispense[]; total: number; page: number; pageSize: number }> {
    const queryBuilder = this.drugDispenseRepository
      .createQueryBuilder('drugDispense')
      .leftJoinAndSelect('drugDispense.drugBatch', 'drugBatch')
      .leftJoinAndSelect('drugDispense.subject', 'subject')
      .leftJoinAndSelect('drugDispense.visit', 'visit');

    const projectIds = this.getUserProjectIds(user);
    if (projectIds && projectIds.length > 0) {
      queryBuilder
        .leftJoin('subject.project', 'project')
        .andWhere('project.id IN (:...projectIds)', { projectIds });
    }

    if (filters.subjectId) {
      queryBuilder.andWhere('drugDispense.subjectId = :subjectId', { subjectId: filters.subjectId });
    }

    if (filters.visitId) {
      queryBuilder.andWhere('drugDispense.visitId = :visitId', { visitId: filters.visitId });
    }

    if (filters.drugBatchId) {
      queryBuilder.andWhere('drugDispense.drugBatchId = :drugBatchId', { drugBatchId: filters.drugBatchId });
    }

    if (filters.status) {
      queryBuilder.andWhere('drugDispense.status = :status', { status: filters.status });
    }

    if (filters.dispenseDateFrom) {
      queryBuilder.andWhere('drugDispense.dispenseDate >= :dispenseDateFrom', { dispenseDateFrom: filters.dispenseDateFrom });
    }

    if (filters.dispenseDateTo) {
      queryBuilder.andWhere('drugDispense.dispenseDate <= :dispenseDateTo', { dispenseDateTo: filters.dispenseDateTo });
    }

    const page = filters.page || 1;
    const pageSize = filters.pageSize || 20;
    const skip = (page - 1) * pageSize;

    const [data, total] = await queryBuilder
      .orderBy('drugDispense.dispenseDate', 'DESC')
      .skip(skip)
      .take(pageSize)
      .getManyAndCount();

    return { data, total, page, pageSize };
  }

  async getRestockRequests(
    filters: RestockRequestFilters,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<{ data: RestockRequest[]; total: number; page: number; pageSize: number }> {
    const queryBuilder = this.restockRequestRepository
      .createQueryBuilder('restockRequest')
      .leftJoinAndSelect('restockRequest.drugBatch', 'drugBatch')
      .leftJoinAndSelect('restockRequest.site', 'site');

    if (isInvestigator(user.role) && user.siteIds && user.siteIds.length > 0) {
      queryBuilder.andWhere('restockRequest.siteId IN (:...siteIds)', { siteIds: user.siteIds });
    }

    if (filters.drugBatchId) {
      queryBuilder.andWhere('restockRequest.drugBatchId = :drugBatchId', { drugBatchId: filters.drugBatchId });
    }

    if (filters.siteId) {
      if (!canAccessSite(user, filters.siteId)) {
        throw new ForbiddenError('您无权访问该中心的补货申请');
      }
      queryBuilder.andWhere('restockRequest.siteId = :siteId', { siteId: filters.siteId });
    }

    if (filters.status) {
      queryBuilder.andWhere('restockRequest.status = :status', { status: filters.status });
    }

    if (filters.requestedAtFrom) {
      queryBuilder.andWhere('restockRequest.requestedAt >= :requestedAtFrom', { requestedAtFrom: filters.requestedAtFrom });
    }

    if (filters.requestedAtTo) {
      queryBuilder.andWhere('restockRequest.requestedAt <= :requestedAtTo', { requestedAtTo: filters.requestedAtTo });
    }

    const page = filters.page || 1;
    const pageSize = filters.pageSize || 20;
    const skip = (page - 1) * pageSize;

    const [data, total] = await queryBuilder
      .orderBy('restockRequest.requestedAt', 'DESC')
      .skip(skip)
      .take(pageSize)
      .getManyAndCount();

    return { data, total, page, pageSize };
  }

  async createRestockRequest(
    drugBatchId: string,
    siteId: string,
    quantity: number,
    reason: string,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[]; id: string }
  ): Promise<RestockRequest> {
    if (!canAccessSite(user, siteId)) {
      throw new ForbiddenError('您无权为该中心创建补货申请');
    }

    const drugBatch = await this.drugBatchRepository.findOne({ where: { id: drugBatchId } });
    if (!drugBatch) {
      throw new NotFoundError('药物批次不存在');
    }

    await this.checkDrugBatchPermission(drugBatch, user);

    const restockRequest = this.restockRequestRepository.create({
      drugBatchId,
      siteId,
      requestedQuantity: quantity,
      reason,
      status: RequestStatus.PENDING,
      requestedBy: user.id,
      requestedAt: new Date(),
    });

    const savedRequest = await this.restockRequestRepository.save(restockRequest);
    logger.success(`补货申请创建成功，批次: ${drugBatch.batchNumber}, 数量: ${quantity}, 操作人: ${user.id}`);

    return savedRequest;
  }

  async autoCreateRestockRequest(
    drugBatch: DrugBatch,
    siteId: string,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[]; id: string },
    manager?: any
  ): Promise<RestockRequest | null> {
    const existingPendingRequest = await (manager || this.restockRequestRepository).findOne({
      where: {
        drugBatchId: drugBatch.id,
        siteId,
        status: RequestStatus.PENDING,
      },
    });

    if (existingPendingRequest) {
      logger.info(`已存在待审批的补货申请，跳过自动创建，批次: ${drugBatch.batchNumber}`);
      return null;
    }

    const suggestedQuantity = Math.max(
      DRUG_WARNING_THRESHOLD.quantity * 2,
      drugBatch.quantity - drugBatch.availableQuantity
    );

    const restockRequest = (manager || this.restockRequestRepository).create(RestockRequest, {
      drugBatchId: drugBatch.id,
      siteId,
      requestedQuantity: suggestedQuantity,
      reason: `库存不足自动创建补货申请，当前库存: ${drugBatch.availableQuantity} ${drugBatch.unit}，预警值: ${DRUG_WARNING_THRESHOLD.quantity} ${drugBatch.unit}`,
      status: RequestStatus.PENDING,
      requestedBy: user.id,
      requestedAt: new Date(),
    });

    const savedRequest = await (manager || this.restockRequestRepository).save(restockRequest);
    logger.success(`自动创建补货申请成功，批次: ${drugBatch.batchNumber}, 建议数量: ${suggestedQuantity}`);

    return savedRequest;
  }

  async approveRestockRequest(
    requestId: string,
    user: { role: UserRole; projectIds?: string[]; id: string }
  ): Promise<RestockRequest> {
    if (!isAdmin(user.role) && !isMonitor(user.role)) {
      throw new ForbiddenError('您无权审批补货申请');
    }

    const restockRequest = await this.restockRequestRepository.findOne({
      where: { id: requestId },
      relations: ['drugBatch'],
    });

    if (!restockRequest) {
      throw new NotFoundError('补货申请不存在');
    }

    if (restockRequest.status !== RequestStatus.PENDING) {
      throw new ConflictError('补货申请已处理，无法重复审批');
    }

    restockRequest.status = RequestStatus.APPROVED;
    restockRequest.approvedBy = user.id;
    restockRequest.approvedAt = new Date();

    const updatedRequest = await this.restockRequestRepository.save(restockRequest);
    logger.success(`补货申请已批准，申请ID: ${requestId}, 操作人: ${user.id}`);

    return updatedRequest;
  }

  async rejectRestockRequest(
    requestId: string,
    reason: string,
    user: { role: UserRole; projectIds?: string[]; id: string }
  ): Promise<RestockRequest> {
    if (!isAdmin(user.role) && !isMonitor(user.role)) {
      throw new ForbiddenError('您无权拒绝补货申请');
    }

    const restockRequest = await this.restockRequestRepository.findOne({
      where: { id: requestId },
    });

    if (!restockRequest) {
      throw new NotFoundError('补货申请不存在');
    }

    if (restockRequest.status !== RequestStatus.PENDING) {
      throw new ConflictError('补货申请已处理，无法重复操作');
    }

    restockRequest.status = RequestStatus.REJECTED;
    restockRequest.approvedBy = user.id;
    restockRequest.approvedAt = new Date();
    restockRequest.reason = `${restockRequest.reason} | 拒绝原因: ${reason}`;

    const updatedRequest = await this.restockRequestRepository.save(restockRequest);
    logger.success(`补货申请已拒绝，申请ID: ${requestId}, 操作人: ${user.id}`);

    return updatedRequest;
  }
}
