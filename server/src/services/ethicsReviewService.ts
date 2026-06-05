import { Repository, DataSource } from 'typeorm';
import { EthicsReview } from '../entities/EthicsReview';
import { AdverseEvent } from '../entities/AdverseEvent';
import { User } from '../entities/User';
import { SystemLog, LogAction, LogModule } from '../entities/SystemLog';
import { ReviewDecision, UserRole, AESeverity } from '../entities/enums';
import { NotFoundError, ForbiddenError, ConflictError, BadRequestError } from '../utils/asyncHandler';
import { logger } from '../utils/logger';
import { canAccessProject, isAdmin, isEthics } from '../utils/permission';
import { AdverseEventService } from './adverseEventService';

export interface EthicsReviewFilters {
  adverseEventId?: string;
  reviewer?: string;
  decision?: ReviewDecision;
  unlockRequest?: boolean;
  unlockApproved?: boolean;
  reviewDateFrom?: Date;
  reviewDateTo?: Date;
  page?: number;
  pageSize?: number;
}

export interface SubmitReviewData {
  aeId: string;
  reviewerId: string;
  comments: string;
  decision: ReviewDecision;
}

export class EthicsReviewService {
  private ethicsReviewRepository: Repository<EthicsReview>;
  private aeRepository: Repository<AdverseEvent>;
  private userRepository: Repository<User>;
  private systemLogRepository: Repository<SystemLog>;
  private aeService: AdverseEventService;
  private dataSource: DataSource;

  constructor(
    ethicsReviewRepository: Repository<EthicsReview>,
    aeRepository: Repository<AdverseEvent>,
    userRepository: Repository<User>,
    systemLogRepository: Repository<SystemLog>,
    aeService: AdverseEventService,
    dataSource: DataSource
  ) {
    this.ethicsReviewRepository = ethicsReviewRepository;
    this.aeRepository = aeRepository;
    this.userRepository = userRepository;
    this.systemLogRepository = systemLogRepository;
    this.aeService = aeService;
    this.dataSource = dataSource;
  }

  private async checkReviewPermission(
    review: EthicsReview,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<void> {
    const ae = await this.aeRepository.findOne({ where: { id: review.adverseEventId } });
    if (!ae) {
      throw new NotFoundError('关联的不良事件不存在');
    }
    if (!canAccessProject(user, ae.projectId)) {
      throw new ForbiddenError('您无权访问该伦理审查');
    }
  }

  private validateDecision(decision: ReviewDecision): void {
    const validDecisions = [ReviewDecision.APPROVED, ReviewDecision.REJECTED, ReviewDecision.MORE_INFO];
    if (!validDecisions.includes(decision)) {
      throw new BadRequestError(`审查决定必须是以下值之一: ${validDecisions.join(', ')}`);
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

  async getEthicsReviews(
    filters: EthicsReviewFilters,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<{ data: EthicsReview[]; total: number; page: number; pageSize: number }> {
    const queryBuilder = this.ethicsReviewRepository
      .createQueryBuilder('review')
      .leftJoinAndSelect('review.adverseEvent', 'adverseEvent')
      .leftJoinAndSelect('adverseEvent.subject', 'subject')
      .leftJoinAndSelect('adverseEvent.project', 'project');

    if (!isAdmin(user.role) && !isEthics(user.role) && user.projectIds && user.projectIds.length > 0) {
      queryBuilder.leftJoin('adverseEvent.project', 'p');
      queryBuilder.andWhere('adverseEvent.projectId IN (:...projectIds)', { projectIds: user.projectIds });
    }

    if (filters.adverseEventId) {
      queryBuilder.andWhere('review.adverseEventId = :adverseEventId', { adverseEventId: filters.adverseEventId });
    }

    if (filters.reviewer) {
      queryBuilder.andWhere('review.reviewer = :reviewer', { reviewer: filters.reviewer });
    }

    if (filters.decision) {
      queryBuilder.andWhere('review.decision = :decision', { decision: filters.decision });
    }

    if (filters.unlockRequest !== undefined) {
      queryBuilder.andWhere('review.unlockRequest = :unlockRequest', { unlockRequest: filters.unlockRequest });
    }

    if (filters.unlockApproved !== undefined) {
      queryBuilder.andWhere('review.unlockApproved = :unlockApproved', { unlockApproved: filters.unlockApproved });
    }

    if (filters.reviewDateFrom) {
      queryBuilder.andWhere('review.reviewDate >= :reviewDateFrom', { reviewDateFrom: filters.reviewDateFrom });
    }

    if (filters.reviewDateTo) {
      queryBuilder.andWhere('review.reviewDate <= :reviewDateTo', { reviewDateTo: filters.reviewDateTo });
    }

    const page = filters.page || 1;
    const pageSize = filters.pageSize || 20;
    const skip = (page - 1) * pageSize;

    const [data, total] = await queryBuilder
      .orderBy('review.reviewDate', 'DESC')
      .addOrderBy('review.createdAt', 'DESC')
      .skip(skip)
      .take(pageSize)
      .getManyAndCount();

    return { data, total, page, pageSize };
  }

  async getEthicsReviewById(
    id: string,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<EthicsReview> {
    const review = await this.ethicsReviewRepository
      .createQueryBuilder('review')
      .leftJoinAndSelect('review.adverseEvent', 'adverseEvent')
      .leftJoinAndSelect('adverseEvent.subject', 'subject')
      .leftJoinAndSelect('adverseEvent.project', 'project')
      .where('review.id = :id', { id })
      .getOne();

    if (!review) {
      throw new NotFoundError('伦理审查不存在');
    }

    await this.checkReviewPermission(review, user);

    return review;
  }

  async submitEthicsReview(
    aeId: string,
    reviewerId: string,
    comments: string,
    decision: ReviewDecision,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[]; id: string; name?: string },
    io?: any
  ): Promise<EthicsReview> {
    if (!isAdmin(user.role) && !isEthics(user.role)) {
      throw new ForbiddenError('只有伦理委员和管理员可以提交伦理审查');
    }

    this.validateDecision(decision);

    const ae = await this.aeRepository.findOne({ where: { id: aeId } });
    if (!ae) {
      throw new NotFoundError('不良事件不存在');
    }

    if (!canAccessProject(user, ae.projectId)) {
      throw new ForbiddenError('您无权审查该项目的不良事件');
    }

    const reviewer = await this.userRepository.findOne({ where: { id: reviewerId } });
    if (!reviewer) {
      throw new NotFoundError('审查人不存在');
    }

    let existingReview = await this.ethicsReviewRepository.findOne({ where: { adverseEventId: aeId } });

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const now = new Date();
      const unlockApproved = existingReview?.unlockRequest === true && decision === ReviewDecision.APPROVED;

      if (existingReview) {
        existingReview.reviewer = reviewerId;
        existingReview.comments = comments;
        existingReview.decision = decision;
        existingReview.reviewDate = now;
        existingReview.unlockApproved = unlockApproved;
      } else {
        existingReview = queryRunner.manager.create(EthicsReview, {
          adverseEventId: aeId,
          reviewer: reviewerId,
          comments,
          decision,
          reviewDate: now,
          unlockRequest: false,
          unlockApproved,
        });
      }

      const savedReview = await queryRunner.manager.save(existingReview);

      if (unlockApproved) {
        await this.aeService.unlockRelatedData(
          aeId,
          user,
          `伦理审查通过，解锁数据，审查决定: ${decision}`
        );
      }

      if (io) {
        io.emit('ethics:review', {
          type: 'review_submitted',
          reviewId: savedReview.id,
          aeId,
          decision,
          reviewer: reviewer.name,
          timestamp: now.toISOString(),
        });
      }

      await this.createSystemLog(
        LogAction.ETHICS_REVIEW,
        LogModule.ETHICS,
        `提交伦理审查，AE ID: ${aeId}, 决定: ${decision}`,
        savedReview.id,
        user,
        { aeId, decision, comments, unlockApproved }
      );

      await queryRunner.commitTransaction();

      logger.success(
        `伦理审查提交成功，审查ID: ${savedReview.id}, AE ID: ${aeId}, 决定: ${decision}, 审查人: ${reviewer.name}`
      );

      return savedReview;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async requestUnlock(
    aeId: string,
    reason: string,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[]; id: string; name?: string }
  ): Promise<EthicsReview> {
    const ae = await this.aeRepository.findOne({ where: { id: aeId } });
    if (!ae) {
      throw new NotFoundError('不良事件不存在');
    }

    if (!canAccessProject(user, ae.projectId)) {
      throw new ForbiddenError('您无权请求解锁该项目的数据');
    }

    if (!ae.isLocked) {
      throw new ConflictError('该不良事件相关数据未锁定，无需请求解锁');
    }

    if (ae.severity !== AESeverity.SEVERE && ae.severity !== AESeverity.SERIOUS) {
      throw new ConflictError('只有严重不良事件锁定的数据需要伦理审查解锁');
    }

    let review = await this.ethicsReviewRepository.findOne({ where: { adverseEventId: aeId } });

    if (review && review.unlockRequest && review.decision !== ReviewDecision.APPROVED) {
      throw new ConflictError('已有待处理的解锁请求');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const now = new Date();

      if (review) {
        review.unlockRequest = true;
        review.unlockApproved = false;
        review.comments = review.comments + `\n\n解锁请求 (${now.toISOString()}): ${reason}`;
      } else {
        review = queryRunner.manager.create(EthicsReview, {
          adverseEventId: aeId,
          reviewer: '',
          comments: `解锁请求: ${reason}`,
          decision: ReviewDecision.MORE_INFO,
          reviewDate: now,
          unlockRequest: true,
          unlockApproved: false,
        });
      }

      const savedReview = await queryRunner.manager.save(review);

      await this.createSystemLog(
        LogAction.REQUEST_UNLOCK,
        LogModule.ETHICS,
        `请求解锁数据，AE ID: ${aeId}, 原因: ${reason}`,
        aeId,
        user,
        { reason }
      );

      await queryRunner.commitTransaction();

      logger.success(
        `解锁请求已提交，AE ID: ${aeId}, 请求人: ${user.id}, 原因: ${reason}`
      );

      return savedReview;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async getPendingReviewsCount(
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<{ total: number; unlockRequests: number }> {
    const queryBuilder = this.ethicsReviewRepository
      .createQueryBuilder('review')
      .leftJoin('review.adverseEvent', 'ae');

    if (!isAdmin(user.role) && !isEthics(user.role) && user.projectIds && user.projectIds.length > 0) {
      queryBuilder.andWhere('ae.projectId IN (:...projectIds)', { projectIds: user.projectIds });
    }

    const [total, unlockRequests] = await Promise.all([
      queryBuilder
        .clone()
        .andWhere('review.decision = :decision', { decision: ReviewDecision.MORE_INFO })
        .getCount(),
      queryBuilder
        .clone()
        .andWhere('review.unlockRequest = :unlockRequest', { unlockRequest: true })
        .andWhere('review.unlockApproved = :unlockApproved', { unlockApproved: false })
        .getCount(),
    ]);

    return { total, unlockRequests };
  }
}
