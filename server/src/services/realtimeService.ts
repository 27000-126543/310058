import type { Server as SocketIOServer } from 'socket.io';
import type { AdverseEvent } from '../entities/AdverseEvent';
import type { DataQuery } from '../entities/DataQuery';
import type { DrugBatch } from '../entities/DrugBatch';
import type { Subject } from '../entities/Subject';
import type { EthicsReview } from '../entities/EthicsReview';
import type { Repository } from 'typeorm';
import type { Project } from '../entities/Project';
import { SOCKET_EVENTS, REFRESH_INTERVAL, UserRole } from '../config';
import { AESeverity } from '../entities/enums';
import { logger } from '../utils/logger';

interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
  projectIds?: string[];
  siteIds?: string[];
}

type StatsRefreshCallback = () => void | Promise<void>;

export class RealtimeService {
  private io: SocketIOServer | null = null;
  private projectRepository: Repository<Project>;
  private statsRefreshListeners: StatsRefreshCallback[] = [];
  private refreshIntervalId: NodeJS.Timeout | null = null;

  constructor(projectRepository: Repository<Project>) {
    this.projectRepository = projectRepository;
  }

  initialize(io: SocketIOServer): void {
    this.io = io;
    logger.success('实时推送服务初始化完成');
  }

  private getRoomForProject(projectId: string): string {
    return `project:${projectId}`;
  }

  private getRoomForSite(siteId: string): string {
    return `site:${siteId}`;
  }

  private getRoomForUser(userId: string): string {
    return `user:${userId}`;
  }

  private async getRelevantRooms(
    projectId?: string,
    siteId?: string,
    userId?: string
  ): Promise<string[]> {
    const rooms: string[] = [];

    if (projectId) {
      rooms.push(this.getRoomForProject(projectId));
    }

    if (siteId) {
      rooms.push(this.getRoomForSite(siteId));
    }

    if (userId) {
      rooms.push(this.getRoomForUser(userId));
    }

    if (projectId) {
      const project = await this.projectRepository.findOne({
        where: { id: projectId },
        relations: ['investigators'],
      });
      if (project && project.investigators) {
        project.investigators.forEach(investigator => {
          rooms.push(this.getRoomForUser(investigator.id));
        });
      }
    }

    return rooms;
  }

  async broadcastDashboardStats(): Promise<void> {
    if (!this.io) {
      logger.warn('Socket.IO 未初始化，无法广播大屏统计数据');
      return;
    }

    try {
      await Promise.all(this.statsRefreshListeners.map(callback => callback()));

      this.io.emit(SOCKET_EVENTS.DASHBOARD_UPDATE, {
        timestamp: new Date().toISOString(),
        type: 'stats_refresh',
      });

      logger.debug('已广播大屏统计数据更新');
    } catch (error) {
      logger.error('广播大屏统计数据失败:', error);
    }
  }

  async notifyNewAE(ae: AdverseEvent): Promise<void> {
    if (!this.io) {
      logger.warn('Socket.IO 未初始化，无法推送新AE通知');
      return;
    }

    const rooms = await this.getRelevantRooms(ae.projectId, ae.siteId, ae.reportedBy);

    const notification = {
      id: ae.id,
      eventName: ae.eventName,
      severity: ae.severity,
      subjectId: ae.subjectId,
      projectId: ae.projectId,
      siteId: ae.siteId,
      eventDate: ae.eventDate,
      description: ae.description,
      timestamp: new Date().toISOString(),
      type: 'new_ae',
    };

    rooms.forEach(room => {
      this.io!.to(room).emit(SOCKET_EVENTS.AE_ALERT, notification);
    });

    logger.info(`已推送新AE通知: ${ae.eventName} 至 ${rooms.length} 个房间`);
  }

  async notifySeriousAE(ae: AdverseEvent): Promise<void> {
    if (!this.io) {
      logger.warn('Socket.IO 未初始化，无法推送严重AE预警');
      return;
    }

    if (ae.severity !== AESeverity.SERIOUS && ae.severity !== AESeverity.SEVERE) {
      return;
    }

    const rooms = await this.getRelevantRooms(ae.projectId, ae.siteId);

    const alert = {
      id: ae.id,
      eventName: ae.eventName,
      severity: ae.severity,
      subjectId: ae.subjectId,
      projectId: ae.projectId,
      siteId: ae.siteId,
      eventDate: ae.eventDate,
      description: ae.description,
      seriousness: ae.seriousness,
      timestamp: new Date().toISOString(),
      type: 'serious_ae',
      urgent: true,
    };

    rooms.forEach(room => {
      this.io!.to(room).emit(SOCKET_EVENTS.AE_ALERT, alert);
    });

    this.io.emit(SOCKET_EVENTS.AE_ALERT, {
      ...alert,
      broadcast: true,
    });

    logger.warn(`已推送严重AE预警: ${ae.eventName} (${ae.severity})`);
  }

  async notifyQueryDeadline(query: DataQuery): Promise<void> {
    if (!this.io) {
      logger.warn('Socket.IO 未初始化，无法推送质疑即将到期通知');
      return;
    }

    const now = new Date();
    const deadline = new Date(query.deadline);
    const hoursUntilDeadline = (deadline.getTime() - now.getTime()) / (1000 * 60 * 60);

    if (hoursUntilDeadline > 24 || hoursUntilDeadline < 0) {
      return;
    }

    const crfData = query.crfData;
    const projectId = crfData?.projectId;
    const siteId = crfData?.subject?.siteId;

    const rooms: string[] = [];
    if (projectId) rooms.push(this.getRoomForProject(projectId));
    if (siteId) rooms.push(this.getRoomForSite(siteId));
    rooms.push(this.getRoomForUser(query.createdBy));

    const notification = {
      id: query.id,
      fieldName: query.fieldName,
      question: query.question,
      deadline: query.deadline,
      hoursUntilDeadline: Math.round(hoursUntilDeadline),
      crfDataId: query.crfDataId,
      subjectId: crfData?.subjectId,
      projectId,
      siteId,
      timestamp: new Date().toISOString(),
      type: 'query_deadline',
      urgent: hoursUntilDeadline <= 4,
    };

    rooms.forEach(room => {
      this.io!.to(room).emit(SOCKET_EVENTS.QUERY_ALERT, notification);
    });

    logger.info(`已推送质疑即将到期通知: ${query.fieldName} (${Math.round(hoursUntilDeadline)}小时后到期)`);
  }

  async notifyLowStock(batch: DrugBatch): Promise<void> {
    if (!this.io) {
      logger.warn('Socket.IO 未初始化，无法推送库存预警');
      return;
    }

    const projectId = batch.projectId;
    const rooms: string[] = [];

    if (projectId) {
      rooms.push(this.getRoomForProject(projectId));
    }

    const alert = {
      id: batch.id,
      batchNumber: batch.batchNumber,
      drugName: batch.drugName,
      availableQuantity: batch.availableQuantity,
      unit: batch.unit,
      expiryDate: batch.expiryDate,
      projectId: batch.projectId,
      status: batch.status,
      timestamp: new Date().toISOString(),
      type: 'low_stock',
    };

    rooms.forEach(room => {
      this.io!.to(room).emit(SOCKET_EVENTS.DRUG_ALERT, alert);
    });

    this.io.emit(SOCKET_EVENTS.DRUG_ALERT, {
      ...alert,
      broadcast: true,
    });

    logger.warn(`已推送库存预警: ${batch.drugName} (批次: ${batch.batchNumber}, 剩余: ${batch.availableQuantity}${batch.unit})`);
  }

  async notifyEthicsDecision(review: EthicsReview): Promise<void> {
    if (!this.io) {
      logger.warn('Socket.IO 未初始化，无法推送伦理审查结果');
      return;
    }

    const ae = review.adverseEvent;
    const projectId = ae?.projectId;
    const siteId = ae?.siteId;

    const rooms = await this.getRelevantRooms(projectId, siteId, review.reviewer);

    const notification = {
      id: review.id,
      adverseEventId: review.adverseEventId,
      decision: review.decision,
      comments: review.comments,
      reviewer: review.reviewer,
      reviewDate: review.reviewDate,
      eventName: ae?.eventName,
      subjectId: ae?.subjectId,
      projectId,
      siteId,
      timestamp: new Date().toISOString(),
      type: 'ethics_decision',
    };

    rooms.forEach(room => {
      this.io!.to(room).emit(SOCKET_EVENTS.AE_ALERT, notification);
    });

    logger.info(`已推送伦理审查结果: ${review.decision} (AE: ${review.adverseEventId})`);
  }

  async notifyEnrollmentUpdate(subject: Subject): Promise<void> {
    if (!this.io) {
      logger.warn('Socket.IO 未初始化，无法推送入组更新');
      return;
    }

    const rooms = await this.getRelevantRooms(subject.projectId, subject.siteId);

    const notification = {
      id: subject.id,
      patientId: subject.patientId,
      name: subject.name,
      status: subject.status,
      enrollmentDate: subject.enrollmentDate,
      projectId: subject.projectId,
      siteId: subject.siteId,
      treatmentGroup: subject.treatmentGroup,
      timestamp: new Date().toISOString(),
      type: 'enrollment_update',
    };

    rooms.forEach(room => {
      this.io!.to(room).emit(SOCKET_EVENTS.ENROLLMENT_UPDATE, notification);
    });

    logger.info(`已推送入组更新: ${subject.patientId} (状态: ${subject.status})`);
  }

  addStatsRefreshListener(callback: StatsRefreshCallback): void {
    this.statsRefreshListeners.push(callback);
    logger.debug(`已添加统计刷新监听器，当前共 ${this.statsRefreshListeners.length} 个监听器`);
  }

  scheduleStatsRefresh(intervalMs: number = REFRESH_INTERVAL): void {
    if (this.refreshIntervalId) {
      clearInterval(this.refreshIntervalId);
    }

    this.refreshIntervalId = setInterval(() => {
      this.broadcastDashboardStats();
    }, intervalMs);

    logger.success(`已定时刷新统计数据，间隔: ${intervalMs}ms`);
  }

  stopStatsRefresh(): void {
    if (this.refreshIntervalId) {
      clearInterval(this.refreshIntervalId);
      this.refreshIntervalId = null;
      logger.info('已停止定时刷新统计数据');
    }
  }

  getIO(): SocketIOServer | null {
    return this.io;
  }
}
