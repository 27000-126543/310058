import { Repository } from 'typeorm';
import dayjs from 'dayjs';
import { DataQuery } from '../entities/DataQuery';
import { CRFData } from '../entities/CRFData';
import { QueryStatus, UserRole } from '../entities/enums';
import { CRF_QUERY_THRESHOLD, SOCKET_EVENTS } from '../config';
import { NotFoundError, ForbiddenError, ConflictError, BadRequestError } from '../utils/asyncHandler';
import { logger } from '../utils/logger';
import { canAccessProject, isAdmin, isMonitor, isInvestigator } from '../utils/permission';

export interface QueryFilters {
  crfDataId?: string;
  fieldName?: string;
  status?: QueryStatus;
  isOverdue?: boolean;
  createdAtFrom?: Date;
  createdAtTo?: Date;
  page?: number;
  pageSize?: number;
}

export interface OverdueQueryInfo {
  id: string;
  crfDataId: string;
  fieldName: string;
  question: string;
  deadline: Date;
  hoursOverdue: number;
  subjectId: string;
  projectId: string;
}

export class QueryService {
  private queryRepository: Repository<DataQuery>;
  private crfDataRepository: Repository<CRFData>;

  constructor(
    queryRepository: Repository<DataQuery>,
    crfDataRepository: Repository<CRFData>
  ) {
    this.queryRepository = queryRepository;
    this.crfDataRepository = crfDataRepository;
  }

  private async checkCRFDataPermission(
    crfData: CRFData,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<void> {
    if (!canAccessProject(user, crfData.projectId)) {
      throw new ForbiddenError('您无权访问该CRF数据');
    }
  }

  private async checkQueryPermission(
    query: DataQuery,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<void> {
    const crfData = await this.crfDataRepository.findOne({
      where: { id: query.crfDataId },
      select: ['projectId'],
    });

    if (!crfData) {
      throw new NotFoundError('关联的CRF数据不存在');
    }

    await this.checkCRFDataPermission(crfData, user);
  }

  async getQueries(
    filters: QueryFilters,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<{ data: DataQuery[]; total: number; page: number; pageSize: number }> {
    const queryBuilder = this.queryRepository
      .createQueryBuilder('query')
      .leftJoinAndSelect('query.crfData', 'crfData')
      .leftJoinAndSelect('crfData.subject', 'subject');

    if (!isAdmin(user.role) && !isMonitor(user.role) && user.projectIds && user.projectIds.length > 0) {
      queryBuilder.andWhere('crfData.projectId IN (:...projectIds)', { projectIds: user.projectIds });
    }

    if (filters.crfDataId) {
      queryBuilder.andWhere('query.crfDataId = :crfDataId', { crfDataId: filters.crfDataId });
    }

    if (filters.fieldName) {
      queryBuilder.andWhere('query.fieldName LIKE :fieldName', { fieldName: `%${filters.fieldName}%` });
    }

    if (filters.status) {
      queryBuilder.andWhere('query.status = :status', { status: filters.status });
    }

    if (filters.isOverdue !== undefined) {
      const now = new Date();
      if (filters.isOverdue) {
        queryBuilder.andWhere('query.deadline < :now', { now });
        queryBuilder.andWhere('query.status = :status', { status: QueryStatus.PENDING });
      } else {
        queryBuilder.andWhere('query.deadline >= :now OR query.status != :status', {
          now,
          status: QueryStatus.PENDING,
        });
      }
    }

    if (filters.createdAtFrom) {
      queryBuilder.andWhere('query.queryCreatedAt >= :createdAtFrom', { createdAtFrom: filters.createdAtFrom });
    }

    if (filters.createdAtTo) {
      queryBuilder.andWhere('query.queryCreatedAt <= :createdAtTo', { createdAtTo: filters.createdAtTo });
    }

    const page = filters.page || 1;
    const pageSize = filters.pageSize || 20;
    const skip = (page - 1) * pageSize;

    const [data, total] = await queryBuilder
      .orderBy('query.deadline', 'ASC')
      .addOrderBy('query.queryCreatedAt', 'DESC')
      .skip(skip)
      .take(pageSize)
      .getManyAndCount();

    return { data, total, page, pageSize };
  }

  async getQueryById(
    id: string,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<DataQuery> {
    const query = await this.queryRepository
      .createQueryBuilder('query')
      .leftJoinAndSelect('query.crfData', 'crfData')
      .leftJoinAndSelect('crfData.subject', 'subject')
      .where('query.id = :id', { id })
      .getOne();

    if (!query) {
      throw new NotFoundError('质疑不存在');
    }

    await this.checkQueryPermission(query, user);

    return query;
  }

  async createQuery(
    crfDataId: string,
    fieldName: string,
    question: string,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[]; id: string },
    io?: any
  ): Promise<DataQuery> {
    if (!isAdmin(user.role) && !isMonitor(user.role)) {
      throw new ForbiddenError('只有监查员和管理员可以创建质疑');
    }

    const crfData = await this.crfDataRepository.findOne({
      where: { id: crfDataId },
      relations: ['subject'],
    });

    if (!crfData) {
      throw new NotFoundError('CRF数据不存在');
    }

    await this.checkCRFDataPermission(crfData, user);

    const existingQuery = await this.queryRepository.findOne({
      where: {
        crfDataId,
        fieldName,
        status: QueryStatus.PENDING,
      },
    });

    if (existingQuery) {
      throw new ConflictError('该字段已存在待处理的质疑');
    }

    const deadline = dayjs().add(CRF_QUERY_THRESHOLD.responseHours, 'hour').toDate();

    const dataQuery = this.queryRepository.create({
      crfDataId,
      fieldName,
      question,
      status: QueryStatus.PENDING,
      queryCreatedAt: new Date(),
      deadline,
      createdBy: user.id,
    });

    const savedQuery = await this.queryRepository.save(dataQuery);

    await this.crfDataRepository.update(crfDataId, { hasQueries: true });

    logger.success(`质疑创建成功，CRF: ${crfDataId}, 字段: ${fieldName}, 操作人: ${user.id}`);

    if (io) {
      io.emit(SOCKET_EVENTS.QUERY_ALERT, {
        type: 'new_query',
        queryId: savedQuery.id,
        crfDataId,
        fieldName,
        question,
        deadline,
        subjectId: crfData.subjectId,
        projectId: crfData.projectId,
        timestamp: new Date().toISOString(),
      });
    }

    return savedQuery;
  }

  async respondToQuery(
    queryId: string,
    response: string,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[]; id: string },
    io?: any
  ): Promise<DataQuery> {
    if (!isAdmin(user.role) && !isInvestigator(user.role)) {
      throw new ForbiddenError('只有研究者和管理员可以回复质疑');
    }

    const query = await this.queryRepository.findOne({
      where: { id: queryId },
      relations: ['crfData'],
    });

    if (!query) {
      throw new NotFoundError('质疑不存在');
    }

    await this.checkQueryPermission(query, user);

    if (query.status !== QueryStatus.PENDING) {
      throw new ConflictError('该质疑已处理，无法回复');
    }

    const now = new Date();
    const isOverdue = query.deadline < now;

    query.response = response;
    query.status = QueryStatus.RESPONDED;
    query.respondedAt = now;

    const updatedQuery = await this.queryRepository.save(query);

    logger.success(
      `质疑回复成功，质疑ID: ${queryId}, ${isOverdue ? '已超时' : '按时'}, 操作人: ${user.id}`
    );

    if (io) {
      io.emit(SOCKET_EVENTS.QUERY_ALERT, {
        type: 'query_responded',
        queryId,
        isOverdue,
        respondedAt: now,
        timestamp: new Date().toISOString(),
      });
    }

    return updatedQuery;
  }

  async resolveQuery(
    queryId: string,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[]; id: string },
    io?: any
  ): Promise<DataQuery> {
    if (!isAdmin(user.role) && !isMonitor(user.role)) {
      throw new ForbiddenError('只有监查员和管理员可以解决质疑');
    }

    const query = await this.queryRepository.findOne({
      where: { id: queryId },
      relations: ['crfData'],
    });

    if (!query) {
      throw new NotFoundError('质疑不存在');
    }

    await this.checkQueryPermission(query, user);

    if (query.status !== QueryStatus.RESPONDED) {
      throw new ConflictError('只有已回复的质疑可以解决');
    }

    query.status = QueryStatus.RESOLVED;
    query.resolvedAt = new Date();

    const updatedQuery = await this.queryRepository.save(query);

    const remainingQueries = await this.queryRepository.count({
      where: {
        crfDataId: query.crfDataId,
        status: QueryStatus.PENDING,
      },
    });

    if (remainingQueries === 0) {
      await this.crfDataRepository.update(query.crfDataId, { hasQueries: false });
    }

    logger.success(`质疑已解决，质疑ID: ${queryId}, 操作人: ${user.id}`);

    if (io) {
      io.emit(SOCKET_EVENTS.QUERY_ALERT, {
        type: 'query_resolved',
        queryId,
        resolvedAt: query.resolvedAt,
        timestamp: new Date().toISOString(),
      });
    }

    return updatedQuery;
  }

  async closeQuery(
    queryId: string,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[]; id: string },
    io?: any
  ): Promise<DataQuery> {
    if (!isAdmin(user.role) && !isMonitor(user.role)) {
      throw new ForbiddenError('只有监查员和管理员可以关闭质疑');
    }

    const query = await this.queryRepository.findOne({
      where: { id: queryId },
      relations: ['crfData'],
    });

    if (!query) {
      throw new NotFoundError('质疑不存在');
    }

    await this.checkQueryPermission(query, user);

    if (query.status === QueryStatus.CLOSED) {
      throw new ConflictError('该质疑已关闭');
    }

    query.status = QueryStatus.CLOSED;
    query.resolvedAt = new Date();

    const updatedQuery = await this.queryRepository.save(query);

    const remainingQueries = await this.queryRepository.count({
      where: {
        crfDataId: query.crfDataId,
        status: QueryStatus.PENDING,
      },
    });

    if (remainingQueries === 0) {
      await this.crfDataRepository.update(query.crfDataId, { hasQueries: false });
    }

    logger.success(`质疑已关闭，质疑ID: ${queryId}, 操作人: ${user.id}`);

    if (io) {
      io.emit(SOCKET_EVENTS.QUERY_ALERT, {
        type: 'query_closed',
        queryId,
        timestamp: new Date().toISOString(),
      });
    }

    return updatedQuery;
  }

  async checkQueryDeadlines(io?: any): Promise<OverdueQueryInfo[]> {
    const now = new Date();

    const overdueQueries = await this.queryRepository
      .createQueryBuilder('query')
      .leftJoinAndSelect('query.crfData', 'crfData')
      .where('query.status = :status', { status: QueryStatus.PENDING })
      .andWhere('query.deadline < :now', { now })
      .getMany();

    const result: OverdueQueryInfo[] = overdueQueries.map((query) => {
      const hoursOverdue = Math.floor(
        (now.getTime() - new Date(query.deadline).getTime()) / (1000 * 60 * 60)
      );

      return {
        id: query.id,
        crfDataId: query.crfDataId,
        fieldName: query.fieldName,
        question: query.question,
        deadline: query.deadline,
        hoursOverdue,
        subjectId: query.crfData?.subjectId || '',
        projectId: query.crfData?.projectId || '',
      };
    });

    if (result.length > 0) {
      logger.warn(`发现 ${result.length} 个超时质疑`);

      if (io) {
        for (const info of result) {
          io.emit(SOCKET_EVENTS.QUERY_ALERT, {
            type: 'query_overdue',
            ...info,
            timestamp: new Date().toISOString(),
          });
        }
      }
    }

    return result;
  }

  async getPendingQueriesCount(
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<{ total: number; overdue: number; byProject: Record<string, number> }> {
    const queryBuilder = this.queryRepository
      .createQueryBuilder('query')
      .leftJoin('query.crfData', 'crfData')
      .where('query.status = :status', { status: QueryStatus.PENDING });

    if (!isAdmin(user.role) && !isMonitor(user.role) && user.projectIds && user.projectIds.length > 0) {
      queryBuilder.andWhere('crfData.projectId IN (:...projectIds)', { projectIds: user.projectIds });
    }

    const now = new Date();

    const [allPending, overduePending] = await Promise.all([
      queryBuilder.clone().getCount(),
      queryBuilder.clone().andWhere('query.deadline < :now', { now }).getCount(),
    ]);

    const byProjectResult = await queryBuilder
      .select('crfData.projectId', 'projectId')
      .addSelect('COUNT(*)', 'count')
      .groupBy('crfData.projectId')
      .getRawMany();

    const byProject: Record<string, number> = {};
    for (const item of byProjectResult) {
      if (item.projectId) {
        byProject[item.projectId] = Number(item.count);
      }
    }

    return {
      total: allPending,
      overdue: overduePending,
      byProject,
    };
  }

  async autoCreateQueriesForAbnormalFields(
    crfDataId: string,
    abnormalFields: string[],
    baselineDiff: Record<string, any>,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[]; id: string },
    io?: any
  ): Promise<DataQuery[]> {
    const createdQueries: DataQuery[] = [];

    for (const field of abnormalFields) {
      const diff = baselineDiff[field];
      if (!diff) continue;

      const existingQuery = await this.queryRepository.findOne({
        where: {
          crfDataId,
          fieldName: field,
          status: QueryStatus.PENDING,
        },
      });

      if (existingQuery) {
        logger.info(`字段 ${field} 已存在待处理质疑，跳过自动创建`);
        continue;
      }

      const question = `字段 ${field} 与基线值差异超过 ${CRF_QUERY_THRESHOLD.maxDiffPercent}%，当前值变化率为 ${diff.percentChange}%，请确认数据准确性。`;

      try {
        const query = await this.createQuery(crfDataId, field, question, user, io);
        createdQueries.push(query);
      } catch (error) {
        if (error instanceof ConflictError) {
          logger.info(`字段 ${field} 质疑已存在，跳过`);
        } else {
          logger.error(`为字段 ${field} 创建质疑失败:`, error);
        }
      }
    }

    return createdQueries;
  }
}
