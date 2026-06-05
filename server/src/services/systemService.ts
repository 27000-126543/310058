import { Repository } from 'typeorm';
import { SystemLog, LogAction, LogModule } from '../entities/SystemLog';
import { UserRole } from '../entities/enums';
import { SystemSettings, DEFAULT_SYSTEM_SETTINGS, CRFQueryThreshold, DrugWarningThreshold } from '../config';
import { NotFoundError, ForbiddenError, BadRequestError } from '../utils/asyncHandler';
import { logger } from '../utils/logger';
import { isAdmin } from '../utils/permission';

export interface SystemLogFilters {
  userId?: string;
  action?: LogAction;
  module?: LogModule;
  targetId?: string;
  createdAtFrom?: Date;
  createdAtTo?: Date;
  page?: number;
  pageSize?: number;
}

let cachedSettings: SystemSettings | null = null;

export class SystemService {
  private systemLogRepository: Repository<SystemLog>;

  constructor(systemLogRepository: Repository<SystemLog>) {
    this.systemLogRepository = systemLogRepository;
  }

  private checkAdminPermission(user: { role: UserRole }): void {
    if (!isAdmin(user.role)) {
      throw new ForbiddenError('只有管理员可以执行此操作');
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

  private validateSettings(settings: Partial<SystemSettings>): void {
    if (settings.queryRules) {
      if (settings.queryRules.maxDiffPercent < 0 || settings.queryRules.maxDiffPercent > 100) {
        throw new BadRequestError('基线差异阈值必须在0-100之间');
      }
      if (settings.queryRules.responseHours < 1 || settings.queryRules.responseHours > 168) {
        throw new BadRequestError('回复时限必须在1-168小时之间');
      }
    }

    if (settings.drugWarningThreshold) {
      if (settings.drugWarningThreshold.quantity < 0) {
        throw new BadRequestError('库存阈值不能为负数');
      }
      if (settings.drugWarningThreshold.expiryDays < 1 || settings.drugWarningThreshold.expiryDays > 365) {
        throw new BadRequestError('有效期阈值必须在1-365天之间');
      }
    }

    if (settings.autoRefresh) {
      if (settings.autoRefresh.interval < 1000 || settings.autoRefresh.interval > 60000) {
        throw new BadRequestError('自动刷新间隔必须在1000-60000毫秒之间');
      }
    }

    if (settings.passwordPolicy) {
      if (settings.passwordPolicy.minLength < 6 || settings.passwordPolicy.minLength > 32) {
        throw new BadRequestError('密码最小长度必须在6-32位之间');
      }
      if (settings.passwordPolicy.expiryDays < 0 || settings.passwordPolicy.expiryDays > 365) {
        throw new BadRequestError('密码过期天数必须在0-365天之间');
      }
    }

    if (settings.dataRetention) {
      if (settings.dataRetention.retentionYears < 1 || settings.dataRetention.retentionYears > 50) {
        throw new BadRequestError('数据保留年限必须在1-50年之间');
      }
    }
  }

  async getSystemSettings(
    user: { role: UserRole }
  ): Promise<SystemSettings> {
    this.checkAdminPermission(user);

    if (!cachedSettings) {
      cachedSettings = { ...DEFAULT_SYSTEM_SETTINGS };
    }

    return { ...cachedSettings };
  }

  async updateSystemSettings(
    settings: Partial<SystemSettings>,
    user: { role: UserRole; id: string; name?: string }
  ): Promise<SystemSettings> {
    this.checkAdminPermission(user);
    this.validateSettings(settings);

    if (!cachedSettings) {
      cachedSettings = { ...DEFAULT_SYSTEM_SETTINGS };
    }

    const oldSettings = { ...cachedSettings };

    if (settings.queryRules) {
      cachedSettings.queryRules = { ...cachedSettings.queryRules, ...settings.queryRules };
    }
    if (settings.drugWarningThreshold) {
      cachedSettings.drugWarningThreshold = { ...cachedSettings.drugWarningThreshold, ...settings.drugWarningThreshold };
    }
    if (settings.autoRefresh) {
      cachedSettings.autoRefresh = { ...cachedSettings.autoRefresh, ...settings.autoRefresh };
    }
    if (settings.aeNotification) {
      cachedSettings.aeNotification = { ...cachedSettings.aeNotification, ...settings.aeNotification };
    }
    if (settings.passwordPolicy) {
      cachedSettings.passwordPolicy = { ...cachedSettings.passwordPolicy, ...settings.passwordPolicy };
    }
    if (settings.dataRetention) {
      cachedSettings.dataRetention = { ...cachedSettings.dataRetention, ...settings.dataRetention };
    }

    await this.createSystemLog(
      LogAction.SETTINGS_UPDATE,
      LogModule.SYSTEM,
      `更新系统设置`,
      null,
      user,
      { oldSettings, newSettings: { ...cachedSettings } }
    );

    logger.success(
      `系统设置更新成功，操作人: ${user.id}`
    );

    return { ...cachedSettings };
  }

  async updateQueryRules(
    queryRules: Partial<CRFQueryThreshold>,
    user: { role: UserRole; id: string; name?: string }
  ): Promise<SystemSettings> {
    return this.updateSystemSettings({ queryRules: queryRules as CRFQueryThreshold }, user);
  }

  async updateDrugWarningRules(
    drugWarningThreshold: Partial<DrugWarningThreshold>,
    user: { role: UserRole; id: string; name?: string }
  ): Promise<SystemSettings> {
    return this.updateSystemSettings({ drugWarningThreshold: drugWarningThreshold as DrugWarningThreshold }, user);
  }

  async getSystemLogs(
    filters: SystemLogFilters,
    user: { role: UserRole }
  ): Promise<{ data: SystemLog[]; total: number; page: number; pageSize: number }> {
    this.checkAdminPermission(user);

    const queryBuilder = this.systemLogRepository.createQueryBuilder('log');

    if (filters.userId) {
      queryBuilder.andWhere('log.userId = :userId', { userId: filters.userId });
    }

    if (filters.action) {
      queryBuilder.andWhere('log.action = :action', { action: filters.action });
    }

    if (filters.module) {
      queryBuilder.andWhere('log.module = :module', { module: filters.module });
    }

    if (filters.targetId) {
      queryBuilder.andWhere('log.targetId = :targetId', { targetId: filters.targetId });
    }

    if (filters.createdAtFrom) {
      queryBuilder.andWhere('log.createdAt >= :createdAtFrom', { createdAtFrom: filters.createdAtFrom });
    }

    if (filters.createdAtTo) {
      queryBuilder.andWhere('log.createdAt <= :createdAtTo', { createdAtTo: filters.createdAtTo });
    }

    const page = filters.page || 1;
    const pageSize = filters.pageSize || 20;
    const skip = (page - 1) * pageSize;

    const [data, total] = await queryBuilder
      .orderBy('log.createdAt', 'DESC')
      .skip(skip)
      .take(pageSize)
      .getManyAndCount();

    return { data, total, page, pageSize };
  }

  async exportSystemLogs(
    filters: SystemLogFilters,
    user: { role: UserRole; id: string; name?: string }
  ): Promise<{ data: SystemLog[]; filename: string }> {
    this.checkAdminPermission(user);

    const filtersWithoutPagination = { ...filters };
    delete filtersWithoutPagination.page;
    delete filtersWithoutPagination.pageSize;

    const result = await this.getSystemLogs(filtersWithoutPagination, user);

    await this.createSystemLog(
      LogAction.LOG_EXPORT,
      LogModule.SYSTEM,
      `导出系统日志，共${result.total}条`,
      null,
      user,
      { filters, count: result.total }
    );

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `system-logs-${timestamp}.json`;

    logger.success(
      `系统日志导出成功，共${result.total}条，操作人: ${user.id}`
    );

    return { data: result.data, filename };
  }

  async getSystemStats(
    user: { role: UserRole }
  ): Promise<{
    totalUsers: number;
    activeUsers: number;
    totalLogs: number;
    logsToday: number;
    totalProjects: number;
    totalSubjects: number;
  }> {
    this.checkAdminPermission(user);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [totalUsers, activeUsers, totalLogs, logsToday] = await Promise.all([
      this.systemLogRepository.manager.count('User'),
      this.systemLogRepository.manager.count('User', { where: { status: 'active' } }),
      this.systemLogRepository.count(),
      this.systemLogRepository
        .createQueryBuilder('log')
        .where('log.createdAt >= :today', { today })
        .getCount(),
    ]);

    const [totalProjects, totalSubjects] = await Promise.all([
      this.systemLogRepository.manager.count('Project'),
      this.systemLogRepository.manager.count('Subject'),
    ]);

    return {
      totalUsers,
      activeUsers,
      totalLogs,
      logsToday,
      totalProjects,
      totalSubjects,
    };
  }
}
