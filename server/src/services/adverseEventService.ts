import { Repository, DataSource } from 'typeorm';
import { AdverseEvent } from '../entities/AdverseEvent';
import { EthicsReview } from '../entities/EthicsReview';
import { Subject } from '../entities/Subject';
import { CRFData } from '../entities/CRFData';
import { DrugDispense } from '../entities/DrugDispense';
import { SystemLog, LogAction, LogModule } from '../entities/SystemLog';
import { AESeverity, AEStatus, UserRole, CRFStatus, ReviewDecision } from '../entities/enums';
import { NotFoundError, ForbiddenError, ConflictError, BadRequestError } from '../utils/asyncHandler';
import { logger } from '../utils/logger';
import { canAccessProject, isAdmin, isMonitor, isInvestigator, isEthics } from '../utils/permission';

export interface AdverseEventFilters {
  subjectId?: string;
  projectId?: string;
  siteId?: string;
  severity?: AESeverity;
  status?: AEStatus;
  relatedToStudyDrug?: boolean;
  isLocked?: boolean;
  eventDateFrom?: Date;
  eventDateTo?: Date;
  reportedAtFrom?: Date;
  reportedAtTo?: Date;
  page?: number;
  pageSize?: number;
}

export interface CreateAEData {
  subjectId: string;
  projectId: string;
  siteId: string;
  eventName: string;
  eventDate: Date;
  severity: AESeverity;
  seriousness?: string;
  description: string;
  actionTaken: string;
  outcome: string;
  relatedToStudyDrug: boolean;
}

export interface UpdateAEData {
  eventName?: string;
  eventDate?: Date;
  severity?: AESeverity;
  seriousness?: string;
  description?: string;
  actionTaken?: string;
  outcome?: string;
  relatedToStudyDrug?: boolean;
  status?: AEStatus;
}

export interface LockRecord {
  lockedBy: string;
  lockedByName: string;
  lockedAt: Date;
  reason: string;
  aeId: string;
}

export class AdverseEventService {
  private aeRepository: Repository<AdverseEvent>;
  private ethicsReviewRepository: Repository<EthicsReview>;
  private subjectRepository: Repository<Subject>;
  private crfDataRepository: Repository<CRFData>;
  private drugDispenseRepository: Repository<DrugDispense>;
  private systemLogRepository: Repository<SystemLog>;
  private dataSource: DataSource;

  constructor(
    aeRepository: Repository<AdverseEvent>,
    ethicsReviewRepository: Repository<EthicsReview>,
    subjectRepository: Repository<Subject>,
    crfDataRepository: Repository<CRFData>,
    drugDispenseRepository: Repository<DrugDispense>,
    systemLogRepository: Repository<SystemLog>,
    dataSource: DataSource
  ) {
    this.aeRepository = aeRepository;
    this.ethicsReviewRepository = ethicsReviewRepository;
    this.subjectRepository = subjectRepository;
    this.crfDataRepository = crfDataRepository;
    this.drugDispenseRepository = drugDispenseRepository;
    this.systemLogRepository = systemLogRepository;
    this.dataSource = dataSource;
  }

  private async checkAEPermission(
    ae: AdverseEvent,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<void> {
    if (!canAccessProject(user, ae.projectId)) {
      throw new ForbiddenError('您无权访问该不良事件');
    }
  }

  private validateSeverity(severity: AESeverity): void {
    const validSeverities = [AESeverity.MILD, AESeverity.MODERATE, AESeverity.SEVERE, AESeverity.SERIOUS];
    if (!validSeverities.includes(severity)) {
      throw new BadRequestError(`严重程度必须是以下值之一: ${validSeverities.join(', ')}`);
    }
  }

  private async createSystemLog(
    action: LogAction,
    module: LogModule,
    description: string,
    targetId: string | null,
    user: { id: string; name?: string },
    details?: Record<string, any>
  ): Promise<void> {
    const log = this.systemLogRepository.create({
      userId: user.id,
      userName: user.name || null,
      action,
      module,
      description,
      targetId,
      details: details || null,
    });
    await this.systemLogRepository.save(log);
  }

  async getAdverseEvents(
    filters: AdverseEventFilters,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<{ data: AdverseEvent[]; total: number; page: number; pageSize: number }> {
    const queryBuilder = this.aeRepository
      .createQueryBuilder('ae')
      .leftJoinAndSelect('ae.subject', 'subject')
      .leftJoinAndSelect('ae.project', 'project')
      .leftJoinAndSelect('ae.site', 'site')
      .leftJoinAndSelect('ae.ethicsReview', 'ethicsReview');

    if (!isAdmin(user.role) && !isMonitor(user.role) && !isEthics(user.role) && user.projectIds && user.projectIds.length > 0) {
      queryBuilder.andWhere('ae.projectId IN (:...projectIds)', { projectIds: user.projectIds });
    }

    if (filters.subjectId) {
      queryBuilder.andWhere('ae.subjectId = :subjectId', { subjectId: filters.subjectId });
    }

    if (filters.projectId) {
      if (!canAccessProject(user, filters.projectId)) {
        throw new ForbiddenError('您无权访问该项目的不良事件');
      }
      queryBuilder.andWhere('ae.projectId = :projectId', { projectId: filters.projectId });
    }

    if (filters.siteId) {
      queryBuilder.andWhere('ae.siteId = :siteId', { siteId: filters.siteId });
    }

    if (filters.severity) {
      queryBuilder.andWhere('ae.severity = :severity', { severity: filters.severity });
    }

    if (filters.status) {
      queryBuilder.andWhere('ae.status = :status', { status: filters.status });
    }

    if (filters.relatedToStudyDrug !== undefined) {
      queryBuilder.andWhere('ae.relatedToStudyDrug = :relatedToStudyDrug', { relatedToStudyDrug: filters.relatedToStudyDrug });
    }

    if (filters.isLocked !== undefined) {
      queryBuilder.andWhere('ae.isLocked = :isLocked', { isLocked: filters.isLocked });
    }

    if (filters.eventDateFrom) {
      queryBuilder.andWhere('ae.eventDate >= :eventDateFrom', { eventDateFrom: filters.eventDateFrom });
    }

    if (filters.eventDateTo) {
      queryBuilder.andWhere('ae.eventDate <= :eventDateTo', { eventDateTo: filters.eventDateTo });
    }

    if (filters.reportedAtFrom) {
      queryBuilder.andWhere('ae.reportedAt >= :reportedAtFrom', { reportedAtFrom: filters.reportedAtFrom });
    }

    if (filters.reportedAtTo) {
      queryBuilder.andWhere('ae.reportedAt <= :reportedAtTo', { reportedAtTo: filters.reportedAtTo });
    }

    const page = filters.page || 1;
    const pageSize = filters.pageSize || 20;
    const skip = (page - 1) * pageSize;

    const [data, total] = await queryBuilder
      .orderBy('ae.reportedAt', 'DESC')
      .addOrderBy('ae.createdAt', 'DESC')
      .skip(skip)
      .take(pageSize)
      .getManyAndCount();

    return { data, total, page, pageSize };
  }

  async getAdverseEventById(
    id: string,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<AdverseEvent> {
    const ae = await this.aeRepository
      .createQueryBuilder('ae')
      .leftJoinAndSelect('ae.subject', 'subject')
      .leftJoinAndSelect('ae.project', 'project')
      .leftJoinAndSelect('ae.site', 'site')
      .leftJoinAndSelect('ae.ethicsReview', 'ethicsReview')
      .where('ae.id = :id', { id })
      .getOne();

    if (!ae) {
      throw new NotFoundError('不良事件不存在');
    }

    await this.checkAEPermission(ae, user);

    return ae;
  }

  async reportAE(
    aeData: CreateAEData,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[]; id: string; name?: string },
    io?: any
  ): Promise<AdverseEvent> {
    const subject = await this.subjectRepository.findOne({ where: { id: aeData.subjectId } });
    if (!subject) {
      throw new NotFoundError('受试者不存在');
    }

    if (!canAccessProject(user, aeData.projectId)) {
      throw new ForbiddenError('您无权为该项目上报不良事件');
    }

    if (subject.projectId !== aeData.projectId || subject.siteId !== aeData.siteId) {
      throw new BadRequestError('受试者与项目或中心不匹配');
    }

    this.validateSeverity(aeData.severity);

    if (aeData.severity === AESeverity.SERIOUS && !aeData.seriousness) {
      throw new BadRequestError('严重不良事件必须填写严重程度详情');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const now = new Date();
      const ae = queryRunner.manager.create(AdverseEvent, {
        ...aeData,
        status: AEStatus.ACTIVE,
        reportedBy: user.id,
        reportedAt: now,
        isLocked: false,
      });

      const savedAE = await queryRunner.manager.save(ae);

      const ethicsReview = queryRunner.manager.create(EthicsReview, {
        adverseEventId: savedAE.id,
        reviewer: '',
        comments: '系统自动创建，等待伦理审查',
        decision: ReviewDecision.MORE_INFO,
        reviewDate: now,
        unlockRequest: false,
        unlockApproved: false,
      });
      await queryRunner.manager.save(ethicsReview);

      if (aeData.severity === AESeverity.SEVERE || aeData.severity === AESeverity.SERIOUS) {
        savedAE.isLocked = true;
        await queryRunner.manager.save(savedAE);

        await this.lockRelatedDataInternal(queryRunner.manager, savedAE.id, aeData.subjectId, '严重不良事件自动锁定', user);

        if (io) {
          io.emit('ae:alert', {
            type: 'serious_ae',
            aeId: savedAE.id,
            subjectId: aeData.subjectId,
            projectId: aeData.projectId,
            severity: aeData.severity,
            eventName: aeData.eventName,
            timestamp: now.toISOString(),
          });
        }
      }

      await this.createSystemLog(
        LogAction.REPORT_AE,
        LogModule.AE,
        `上报不良事件: ${aeData.eventName}, 严重程度: ${aeData.severity}`,
        savedAE.id,
        user,
        { subjectId: aeData.subjectId, severity: aeData.severity }
      );

      await queryRunner.commitTransaction();

      logger.success(
        `不良事件上报成功，AE ID: ${savedAE.id}, 受试者: ${subject.patientId}, 严重程度: ${aeData.severity}, 操作人: ${user.id}`
      );

      return savedAE;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async updateAdverseEvent(
    id: string,
    data: UpdateAEData,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[]; id: string; name?: string }
  ): Promise<AdverseEvent> {
    const ae = await this.aeRepository.findOne({ where: { id } });
    if (!ae) {
      throw new NotFoundError('不良事件不存在');
    }

    await this.checkAEPermission(ae, user);

    if (ae.isLocked && !isAdmin(user.role) && !isEthics(user.role)) {
      throw new ForbiddenError('已锁定的不良事件仅管理员和伦理委员可修改');
    }

    if (!isAdmin(user.role) && !isInvestigator(user.role) && !isMonitor(user.role)) {
      throw new ForbiddenError('只有研究者、监查员和管理员可以修改不良事件');
    }

    if (data.severity) {
      this.validateSeverity(data.severity);
      if (data.severity === AESeverity.SERIOUS && !data.seriousness && !ae.seriousness) {
        throw new BadRequestError('严重不良事件必须填写严重程度详情');
      }
    }

    const updatedAE = await this.aeRepository.save({
      ...ae,
      ...data,
    });

    await this.createSystemLog(
      LogAction.UPDATE_AE,
      LogModule.AE,
      `更新不良事件: ${ae.eventName}`,
      id,
      user,
      { changes: data }
    );

    logger.success(
      `不良事件更新成功，AE ID: ${id}, 操作人: ${user.id}`
    );

    return updatedAE;
  }

  async updateAEStatus(
    id: string,
    status: AEStatus,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[]; id: string; name?: string }
  ): Promise<AdverseEvent> {
    const ae = await this.aeRepository.findOne({ where: { id } });
    if (!ae) {
      throw new NotFoundError('不良事件不存在');
    }

    await this.checkAEPermission(ae, user);

    if (!isAdmin(user.role) && !isMonitor(user.role) && !isInvestigator(user.role)) {
      throw new ForbiddenError('只有研究者、监查员和管理员可以更新不良事件状态');
    }

    const validStatuses = [AEStatus.ACTIVE, AEStatus.RESOLVED, AEStatus.ONGOING, AEStatus.FATAL];
    if (!validStatuses.includes(status)) {
      throw new BadRequestError(`状态必须是以下值之一: ${validStatuses.join(', ')}`);
    }

    ae.status = status;
    const updatedAE = await this.aeRepository.save(ae);

    await this.createSystemLog(
      LogAction.UPDATE_AE,
      LogModule.AE,
      `更新不良事件状态: ${ae.eventName} -> ${status}`,
      id,
      user,
      { oldStatus: ae.status, newStatus: status }
    );

    logger.success(
      `不良事件状态更新成功，AE ID: ${id}, 新状态: ${status}, 操作人: ${user.id}`
    );

    return updatedAE;
  }

  private async lockRelatedDataInternal(
    manager: any,
    aeId: string,
    subjectId: string,
    reason: string,
    user: { id: string; name?: string }
  ): Promise<void> {
    const crfData = await manager.find(CRFData, { where: { subjectId } });
    for (const crf of crfData) {
      if (!crf.isLocked) {
        crf.isLocked = true;
        crf.status = CRFStatus.LOCKED;
        await manager.save(crf);
      }
    }

    const drugDispenses = await manager.find(DrugDispense, { where: { subjectId } });
    for (const dispense of drugDispenses) {
      if (!dispense.isLocked) {
        dispense.isLocked = true;
        await manager.save(dispense);
      }
    }

    const lockRecord: LockRecord = {
      lockedBy: user.id,
      lockedByName: user.name || '',
      lockedAt: new Date(),
      reason,
      aeId,
    };

    logger.info(
      `数据锁定完成，AE ID: ${aeId}, 受试者: ${subjectId}, 锁定CRF: ${crfData.length}条, 锁定发药: ${drugDispenses.length}条, 原因: ${reason}`
    );
  }

  async lockRelatedData(
    aeId: string,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[]; id: string; name?: string },
    reason?: string
  ): Promise<{ lockedCRF: number; lockedDispenses: number }> {
    const ae = await this.aeRepository.findOne({ where: { id: aeId }, relations: ['subject'] });
    if (!ae) {
      throw new NotFoundError('不良事件不存在');
    }

    await this.checkAEPermission(ae, user);

    if (!isAdmin(user.role) && !isMonitor(user.role) && !isEthics(user.role)) {
      throw new ForbiddenError('只有监查员、伦理委员和管理员可以锁定数据');
    }

    if (ae.isLocked) {
      throw new ConflictError('该不良事件相关数据已锁定');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      ae.isLocked = true;
      await queryRunner.manager.save(ae);

      const lockReason = reason || `不良事件锁定，AE: ${ae.eventName}`;
      await this.lockRelatedDataInternal(queryRunner.manager, aeId, ae.subjectId, lockReason, user);

      const crfCount = await queryRunner.manager.count(CRFData, { where: { subjectId: ae.subjectId, isLocked: true } });
      const dispenseCount = await queryRunner.manager
        .createQueryBuilder(DrugDispense, 'd')
        .where('d.subjectId = :subjectId', { subjectId: ae.subjectId })
        .andWhere('d.isLocked = :isLocked', { isLocked: true })
        .getCount();

      await this.createSystemLog(
        LogAction.LOCK_DATA,
        LogModule.AE,
        `锁定相关数据，原因: ${lockReason}`,
        aeId,
        user,
        { lockedCRF: crfCount, lockedDispenses: dispenseCount, reason: lockReason }
      );

      await queryRunner.commitTransaction();

      logger.success(
        `数据锁定成功，AE ID: ${aeId}, 锁定CRF: ${crfCount}条, 锁定发药: ${dispenseCount}条, 操作人: ${user.id}`
      );

      return { lockedCRF: crfCount, lockedDispenses: dispenseCount };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async unlockRelatedData(
    aeId: string,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[]; id: string; name?: string },
    reason?: string
  ): Promise<{ unlockedCRF: number; unlockedDispenses: number }> {
    const ae = await this.aeRepository.findOne({ where: { id: aeId }, relations: ['subject'] });
    if (!ae) {
      throw new NotFoundError('不良事件不存在');
    }

    await this.checkAEPermission(ae, user);

    if (!isAdmin(user.role) && !isEthics(user.role)) {
      throw new ForbiddenError('只有伦理委员和管理员可以解锁数据');
    }

    if (!ae.isLocked) {
      throw new ConflictError('该不良事件相关数据未锁定');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      ae.isLocked = false;
      await queryRunner.manager.save(ae);

      const crfData = await queryRunner.manager.find(CRFData, { where: { subjectId: ae.subjectId, isLocked: true } });
      for (const crf of crfData) {
        crf.isLocked = false;
        crf.status = CRFStatus.VERIFIED;
        await queryRunner.manager.save(crf);
      }

      const drugDispenses = await queryRunner.manager
        .createQueryBuilder(DrugDispense, 'd')
        .where('d.subjectId = :subjectId', { subjectId: ae.subjectId })
        .andWhere('d.isLocked = :isLocked', { isLocked: true })
        .getMany();
      for (const dispense of drugDispenses) {
        dispense.isLocked = false;
        await queryRunner.manager.save(dispense);
      }

      const unlockReason = reason || `伦理审批通过，解锁数据，AE: ${ae.eventName}`;

      await this.createSystemLog(
        LogAction.UNLOCK_DATA,
        LogModule.AE,
        `解锁相关数据，原因: ${unlockReason}`,
        aeId,
        user,
        { unlockedCRF: crfData.length, unlockedDispenses: drugDispenses.length, reason: unlockReason, approver: user.id }
      );

      await queryRunner.commitTransaction();

      logger.success(
        `数据解锁成功，AE ID: ${aeId}, 解锁CRF: ${crfData.length}条, 解锁发药: ${drugDispenses.length}条, 操作人: ${user.id}`
      );

      return { unlockedCRF: crfData.length, unlockedDispenses: drugDispenses.length };
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async getSeriousAECount(
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<{ total: number; severe: number; serious: number }> {
    const queryBuilder = this.aeRepository.createQueryBuilder('ae');

    if (!isAdmin(user.role) && !isMonitor(user.role) && !isEthics(user.role) && user.projectIds && user.projectIds.length > 0) {
      queryBuilder.andWhere('ae.projectId IN (:...projectIds)', { projectIds: user.projectIds });
    }

    const [severe, serious] = await Promise.all([
      queryBuilder.clone().andWhere('ae.severity = :severity', { severity: AESeverity.SEVERE }).getCount(),
      queryBuilder.clone().andWhere('ae.severity = :severity', { severity: AESeverity.SERIOUS }).getCount(),
    ]);

    return {
      total: severe + serious,
      severe,
      serious,
    };
  }
}
