import { Repository, DataSource } from 'typeorm';
import { CRFData } from '../entities/CRFData';
import { Subject } from '../entities/Subject';
import { Visit } from '../entities/Visit';
import { CRFStatus, UserRole, VisitType } from '../entities/enums';
import { BaselineDiff } from '../entities/types';
import { calculateBaselineDiff, getAbnormalFields } from './calculationService';
import { QueryService } from './queryService';
import { NotFoundError, ForbiddenError, ConflictError, BadRequestError } from '../utils/asyncHandler';
import { logger } from '../utils/logger';
import { canAccessProject, isAdmin, isMonitor, isInvestigator, isEthics } from '../utils/permission';

export interface CRFDataFilters {
  subjectId?: string;
  visitId?: string;
  projectId?: string;
  formName?: string;
  status?: CRFStatus;
  hasQueries?: boolean;
  isLocked?: boolean;
  submittedAtFrom?: Date;
  submittedAtTo?: Date;
  page?: number;
  pageSize?: number;
}

export interface CreateCRFDataData {
  subjectId: string;
  visitId: string;
  formName: string;
  formData: Record<string, any>;
}

export interface UpdateCRFDataData {
  formData?: Record<string, any>;
}

export class CRFService {
  private crfDataRepository: Repository<CRFData>;
  private subjectRepository: Repository<Subject>;
  private visitRepository: Repository<Visit>;
  private queryService: QueryService;
  private dataSource: DataSource;

  constructor(
    crfDataRepository: Repository<CRFData>,
    subjectRepository: Repository<Subject>,
    visitRepository: Repository<Visit>,
    queryService: QueryService,
    dataSource: DataSource
  ) {
    this.crfDataRepository = crfDataRepository;
    this.subjectRepository = subjectRepository;
    this.visitRepository = visitRepository;
    this.queryService = queryService;
    this.dataSource = dataSource;
  }

  private async checkCRFDataPermission(
    crfData: CRFData,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<void> {
    if (!canAccessProject(user, crfData.projectId)) {
      throw new ForbiddenError('您无权访问该CRF数据');
    }
  }

  private checkNotLocked(crfData: CRFData, operation: string): void {
    if (crfData.isLocked) {
      throw new ForbiddenError(`CRF数据已锁定，无法${operation}`);
    }
  }

  private async findBaselineData(subjectId: string): Promise<Record<string, any> | null> {
    const baselineCRF = await this.crfDataRepository
      .createQueryBuilder('crf')
      .leftJoinAndSelect('crf.visit', 'visit')
      .where('crf.subjectId = :subjectId', { subjectId })
      .andWhere('visit.visitType = :visitType', { visitType: VisitType.BASELINE })
      .andWhere('crf.status IN (:...statuses)', {
        statuses: [CRFStatus.SUBMITTED, CRFStatus.VERIFIED, CRFStatus.LOCKED],
      })
      .orderBy('crf.submittedAt', 'DESC')
      .getOne();

    return baselineCRF?.formData || null;
  }

  async getCRFData(
    filters: CRFDataFilters,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<{ data: CRFData[]; total: number; page: number; pageSize: number }> {
    const queryBuilder = this.crfDataRepository
      .createQueryBuilder('crfData')
      .leftJoinAndSelect('crfData.subject', 'subject')
      .leftJoinAndSelect('crfData.visit', 'visit')
      .leftJoinAndSelect('crfData.project', 'project');

    if (!isAdmin(user.role) && !isMonitor(user.role) && !isEthics(user.role) && user.projectIds && user.projectIds.length > 0) {
      queryBuilder.andWhere('crfData.projectId IN (:...projectIds)', { projectIds: user.projectIds });
    }

    if (filters.subjectId) {
      queryBuilder.andWhere('crfData.subjectId = :subjectId', { subjectId: filters.subjectId });
    }

    if (filters.visitId) {
      queryBuilder.andWhere('crfData.visitId = :visitId', { visitId: filters.visitId });
    }

    if (filters.projectId) {
      if (!canAccessProject(user, filters.projectId)) {
        throw new ForbiddenError('您无权访问该项目的CRF数据');
      }
      queryBuilder.andWhere('crfData.projectId = :projectId', { projectId: filters.projectId });
    }

    if (filters.formName) {
      queryBuilder.andWhere('crfData.formName LIKE :formName', { formName: `%${filters.formName}%` });
    }

    if (filters.status) {
      queryBuilder.andWhere('crfData.status = :status', { status: filters.status });
    }

    if (filters.hasQueries !== undefined) {
      queryBuilder.andWhere('crfData.hasQueries = :hasQueries', { hasQueries: filters.hasQueries });
    }

    if (filters.isLocked !== undefined) {
      queryBuilder.andWhere('crfData.isLocked = :isLocked', { isLocked: filters.isLocked });
    }

    if (filters.submittedAtFrom) {
      queryBuilder.andWhere('crfData.submittedAt >= :submittedAtFrom', { submittedAtFrom: filters.submittedAtFrom });
    }

    if (filters.submittedAtTo) {
      queryBuilder.andWhere('crfData.submittedAt <= :submittedAtTo', { submittedAtTo: filters.submittedAtTo });
    }

    const page = filters.page || 1;
    const pageSize = filters.pageSize || 20;
    const skip = (page - 1) * pageSize;

    const [data, total] = await queryBuilder
      .orderBy('crfData.submittedAt', 'DESC')
      .addOrderBy('crfData.createdAt', 'DESC')
      .skip(skip)
      .take(pageSize)
      .getManyAndCount();

    return { data, total, page, pageSize };
  }

  async getCRFDataById(
    id: string,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<CRFData> {
    const crfData = await this.crfDataRepository
      .createQueryBuilder('crfData')
      .leftJoinAndSelect('crfData.subject', 'subject')
      .leftJoinAndSelect('crfData.visit', 'visit')
      .leftJoinAndSelect('crfData.project', 'project')
      .leftJoinAndSelect('crfData.queries', 'queries')
      .where('crfData.id = :id', { id })
      .getOne();

    if (!crfData) {
      throw new NotFoundError('CRF数据不存在');
    }

    await this.checkCRFDataPermission(crfData, user);

    return crfData;
  }

  async createCRFData(
    subjectId: string,
    visitId: string,
    formName: string,
    formData: Record<string, any>,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[]; id: string },
    io?: any
  ): Promise<CRFData> {
    const subject = await this.subjectRepository.findOne({ where: { id: subjectId } });
    if (!subject) {
      throw new NotFoundError('受试者不存在');
    }

    if (!canAccessProject(user, subject.projectId)) {
      throw new ForbiddenError('您无权为该受试者创建CRF数据');
    }

    const visit = await this.visitRepository.findOne({ where: { id: visitId } });
    if (!visit) {
      throw new NotFoundError('随访记录不存在');
    }

    if (visit.subjectId !== subjectId) {
      throw new BadRequestError('随访记录与受试者不匹配');
    }

    const existingCRF = await this.crfDataRepository.findOne({
      where: {
        subjectId,
        visitId,
        formName,
      },
    });

    if (existingCRF) {
      throw new ConflictError('该受试者该随访的该表单已存在CRF数据');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      let baselineDiff: BaselineDiff | null = null;
      let abnormalFields: string[] = [];

      if (visit.visitType !== VisitType.BASELINE) {
        const baselineData = await this.findBaselineData(subjectId);
        if (baselineData) {
          baselineDiff = calculateBaselineDiff(baselineData, formData);
          abnormalFields = getAbnormalFields(baselineDiff);
        }
      }

      const now = new Date();
      const crfData = queryRunner.manager.create(CRFData, {
        subjectId,
        visitId,
        projectId: subject.projectId,
        formName,
        formData,
        baselineDiff,
        hasQueries: abnormalFields.length > 0,
        status: CRFStatus.DRAFT,
        submittedBy: user.id,
        submittedAt: now,
        isLocked: false,
      });

      const savedCRFData = await queryRunner.manager.save(crfData);

      if (abnormalFields.length > 0 && baselineDiff) {
        await this.queryService.autoCreateQueriesForAbnormalFields(
          savedCRFData.id,
          abnormalFields,
          baselineDiff,
          user,
          io
        );
      }

      await queryRunner.commitTransaction();

      logger.success(
        `CRF数据创建成功，受试者: ${subject.patientId}, 表单: ${formName}, 异常字段: ${abnormalFields.length}个, 操作人: ${user.id}`
      );

      return savedCRFData;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async updateCRFData(
    id: string,
    formData: Record<string, any>,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[]; id: string },
    io?: any
  ): Promise<CRFData> {
    const crfData = await this.crfDataRepository.findOne({
      where: { id },
      relations: ['subject', 'visit'],
    });

    if (!crfData) {
      throw new NotFoundError('CRF数据不存在');
    }

    await this.checkCRFDataPermission(crfData, user);
    this.checkNotLocked(crfData, '修改');

    if (crfData.status === CRFStatus.VERIFIED || crfData.status === CRFStatus.LOCKED) {
      throw new ForbiddenError('已审核或已锁定的CRF数据无法修改');
    }

    if (!isAdmin(user.role) && !isInvestigator(user.role)) {
      throw new ForbiddenError('只有研究者和管理员可以修改CRF数据');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      let baselineDiff: BaselineDiff | null = crfData.baselineDiff;
      let abnormalFields: string[] = [];

      if (crfData.visit && crfData.visit.visitType !== VisitType.BASELINE) {
        const baselineData = await this.findBaselineData(crfData.subjectId);
        if (baselineData) {
          baselineDiff = calculateBaselineDiff(baselineData, formData);
          abnormalFields = getAbnormalFields(baselineDiff);
        }
      }

      crfData.formData = formData;
      crfData.baselineDiff = baselineDiff;
      crfData.hasQueries = abnormalFields.length > 0 || crfData.hasQueries;

      const updatedCRFData = await queryRunner.manager.save(crfData);

      if (abnormalFields.length > 0 && baselineDiff) {
        await this.queryService.autoCreateQueriesForAbnormalFields(
          updatedCRFData.id,
          abnormalFields,
          baselineDiff,
          user,
          io
        );
      }

      await queryRunner.commitTransaction();

      logger.success(
        `CRF数据更新成功，CRF ID: ${id}, 异常字段: ${abnormalFields.length}个, 操作人: ${user.id}`
      );

      return updatedCRFData;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async submitCRFData(
    id: string,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[]; id: string }
  ): Promise<CRFData> {
    const crfData = await this.crfDataRepository.findOne({
      where: { id },
      relations: ['subject', 'visit'],
    });

    if (!crfData) {
      throw new NotFoundError('CRF数据不存在');
    }

    await this.checkCRFDataPermission(crfData, user);
    this.checkNotLocked(crfData, '提交');

    if (crfData.status !== CRFStatus.DRAFT) {
      throw new ConflictError('只有草稿状态的CRF数据可以提交');
    }

    if (!isAdmin(user.role) && !isInvestigator(user.role)) {
      throw new ForbiddenError('只有研究者和管理员可以提交CRF数据');
    }

    crfData.status = CRFStatus.SUBMITTED;
    crfData.submittedBy = user.id;
    crfData.submittedAt = new Date();

    const updatedCRFData = await this.crfDataRepository.save(crfData);

    logger.success(
      `CRF数据提交成功，CRF ID: ${id}, 表单: ${crfData.formName}, 操作人: ${user.id}`
    );

    return updatedCRFData;
  }

  async verifyCRFData(
    id: string,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[]; id: string }
  ): Promise<CRFData> {
    const crfData = await this.crfDataRepository.findOne({
      where: { id },
      relations: ['subject'],
    });

    if (!crfData) {
      throw new NotFoundError('CRF数据不存在');
    }

    await this.checkCRFDataPermission(crfData, user);
    this.checkNotLocked(crfData, '审核');

    if (crfData.status !== CRFStatus.SUBMITTED) {
      throw new ConflictError('只有已提交状态的CRF数据可以审核');
    }

    if (!isAdmin(user.role) && !isMonitor(user.role)) {
      throw new ForbiddenError('只有监查员和管理员可以审核CRF数据');
    }

    if (crfData.hasQueries) {
      const pendingQueries = await this.queryService.getQueries(
        { crfDataId: id, status: 'pending' as any },
        user
      );
      if (pendingQueries.total > 0) {
        throw new ConflictError('存在待处理的质疑，请先解决所有质疑后再审核');
      }
    }

    crfData.status = CRFStatus.VERIFIED;
    crfData.verifiedBy = user.id;
    crfData.verifiedAt = new Date();

    const updatedCRFData = await this.crfDataRepository.save(crfData);

    logger.success(
      `CRF数据审核成功，CRF ID: ${id}, 表单: ${crfData.formName}, 操作人: ${user.id}`
    );

    return updatedCRFData;
  }

  async lockCRFData(
    id: string,
    reason: string,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[]; id: string }
  ): Promise<CRFData> {
    const crfData = await this.crfDataRepository.findOne({
      where: { id },
      relations: ['subject'],
    });

    if (!crfData) {
      throw new NotFoundError('CRF数据不存在');
    }

    await this.checkCRFDataPermission(crfData, user);

    if (crfData.isLocked) {
      throw new ConflictError('CRF数据已锁定');
    }

    if (!isAdmin(user.role) && !isMonitor(user.role) && !isEthics(user.role)) {
      throw new ForbiddenError('只有监查员、伦理委员和管理员可以锁定CRF数据');
    }

    crfData.isLocked = true;
    crfData.status = CRFStatus.LOCKED;

    const updatedCRFData = await this.crfDataRepository.save(crfData);

    logger.success(
      `CRF数据已锁定，CRF ID: ${id}, 原因: ${reason}, 操作人: ${user.id}`
    );

    return updatedCRFData;
  }

  async unlockCRFData(
    id: string,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[]; id: string }
  ): Promise<CRFData> {
    const crfData = await this.crfDataRepository.findOne({
      where: { id },
      relations: ['subject'],
    });

    if (!crfData) {
      throw new NotFoundError('CRF数据不存在');
    }

    await this.checkCRFDataPermission(crfData, user);

    if (!crfData.isLocked) {
      throw new ConflictError('CRF数据未锁定');
    }

    if (!isAdmin(user.role) && !isEthics(user.role)) {
      throw new ForbiddenError('只有伦理委员和管理员可以解锁CRF数据');
    }

    crfData.isLocked = false;
    crfData.status = CRFStatus.VERIFIED;

    const updatedCRFData = await this.crfDataRepository.save(crfData);

    logger.success(
      `CRF数据已解锁，CRF ID: ${id}, 操作人: ${user.id}`
    );

    return updatedCRFData;
  }
}
