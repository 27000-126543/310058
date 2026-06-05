import { DataSource } from 'typeorm';
import dayjs from 'dayjs';
import { logger } from './logger';
import { cache } from './cache';
import { AppDataSource } from '../../ormconfig';
import { Project } from '../entities/Project';
import { Subject } from '../entities/Subject';
import { Site } from '../entities/Site';
import { DataQuery } from '../entities/DataQuery';
import { AdverseEvent } from '../entities/AdverseEvent';
import { DrugBatch } from '../entities/DrugBatch';
import { QueryStatus, DrugStatus, SubjectStatus, ProjectStatus } from '../entities/enums';

interface ScheduledTask {
  name: string;
  interval: number;
  lastRun: Date | null;
  isRunning: boolean;
  task: () => Promise<void>;
}

class Scheduler {
  private tasks: Map<string, ScheduledTask> = new Map();
  private intervals: Map<string, NodeJS.Timeout> = new Map();
  private dataSource: DataSource;
  private isStarted: boolean = false;

  constructor(dataSource: DataSource) {
    this.dataSource = dataSource;
    this.initializeTasks();
  }

  private initializeTasks(): void {
    this.tasks.set('refreshDashboard', {
      name: '刷新大屏统计',
      interval: 10 * 1000,
      lastRun: null,
      isRunning: false,
      task: this.refreshDashboardStats.bind(this),
    });

    this.tasks.set('checkQueryOverdue', {
      name: '检查质疑超时',
      interval: 60 * 60 * 1000,
      lastRun: null,
      isRunning: false,
      task: this.checkQueryOverdue.bind(this),
    });

    this.tasks.set('checkDrugExpiry', {
      name: '检查药物有效期',
      interval: 24 * 60 * 60 * 1000,
      lastRun: null,
      isRunning: false,
      task: this.checkDrugExpiry.bind(this),
    });

    this.tasks.set('generateDailySnapshot', {
      name: '生成日报快照',
      interval: 24 * 60 * 60 * 1000,
      lastRun: null,
      isRunning: false,
      task: this.generateDailySnapshot.bind(this),
    });
  }

  start(): void {
    if (this.isStarted) {
      logger.info('定时任务调度器已启动');
      return;
    }

    logger.info('启动定时任务调度器...');

    this.tasks.forEach((task, key) => {
      logger.info(`注册定时任务: ${task.name}, 间隔: ${this.formatInterval(task.interval)}`);
      
      setTimeout(() => {
        this.runTask(key);
      }, 1000);

      const interval = setInterval(() => {
        this.runTask(key);
      }, task.interval);

      this.intervals.set(key, interval);
    });

    this.isStarted = true;
    logger.success('定时任务调度器已启动');
  }

  stop(): void {
    logger.info('停止定时任务调度器...');
    
    this.intervals.forEach((interval, key) => {
      clearInterval(interval);
      logger.info(`已停止任务: ${this.tasks.get(key)?.name}`);
    });

    this.intervals.clear();
    this.isStarted = false;
    logger.info('定时任务调度器已停止');
  }

  private async runTask(key: string): Promise<void> {
    const task = this.tasks.get(key);
    if (!task || task.isRunning) return;

    try {
      task.isRunning = true;
      task.lastRun = new Date();
      
      logger.debug(`开始执行任务: ${task.name}`);
      const startTime = Date.now();
      
      await task.task();
      
      const duration = Date.now() - startTime;
      logger.debug(`任务完成: ${task.name}, 耗时: ${duration}ms`);
    } catch (error) {
      logger.error(`任务执行失败: ${task.name}`, error);
    } finally {
      task.isRunning = false;
    }
  }

  private formatInterval(ms: number): string {
    if (ms < 60 * 1000) {
      return `${ms / 1000}秒`;
    } else if (ms < 60 * 60 * 1000) {
      return `${ms / (60 * 1000)}分钟`;
    } else if (ms < 24 * 60 * 60 * 1000) {
      return `${ms / (60 * 60 * 1000)}小时`;
    } else {
      return `${ms / (24 * 60 * 60 * 1000)}天`;
    }
  }

  private async refreshDashboardStats(): Promise<void> {
    if (!this.dataSource.isInitialized) return;

    try {
      const projectRepository = this.dataSource.getRepository(Project);
      const subjectRepository = this.dataSource.getRepository(Subject);
      const siteRepository = this.dataSource.getRepository(Site);
      const queryRepository = this.dataSource.getRepository(DataQuery);
      const aeRepository = this.dataSource.getRepository(AdverseEvent);
      const drugBatchRepository = this.dataSource.getRepository(DrugBatch);

      const [
        projects,
        subjects,
        sites,
        queries,
        aes,
        drugBatches,
      ] = await Promise.all([
        projectRepository.find(),
        subjectRepository.find(),
        siteRepository.find(),
        queryRepository.find(),
        aeRepository.find(),
        drugBatchRepository.find(),
      ]);

      const now = new Date();
      const overdueQueries = queries.filter(q => 
        q.status === QueryStatus.PENDING && q.deadline < now
      );

      const activeProjects = projects.filter(p => p.status === ProjectStatus.ACTIVE).length;
      const completedProjects = projects.filter(p => p.status === ProjectStatus.COMPLETED).length;
      
      const enrolledSubjects = subjects.filter(s => 
        s.status !== SubjectStatus.SCREENING && s.status !== SubjectStatus.WITHDRAWN
      ).length;
      const screeningSubjects = subjects.filter(s => s.status === SubjectStatus.SCREENING).length;
      
      const activeSites = sites.filter(s => s.status === 'active').length;
      
      const pendingQueries = queries.filter(q => q.status === QueryStatus.PENDING).length;
      
      const seriousAEs = aes.filter(ae => ae.severity === 'serious').length;
      const ongoingAEs = aes.filter(ae => ae.status === 'active' || ae.status === 'ongoing').length;
      
      const lowStockBatches = drugBatches.filter(db => db.status === DrugStatus.LOW_STOCK).length;
      const expiredBatches = drugBatches.filter(db => db.status === DrugStatus.EXPIRED).length;

      const projectStats = projects.map(p => ({
        id: p.id,
        name: p.name,
        code: p.code,
        targetEnrollment: p.targetEnrollment,
        currentEnrollment: p.currentEnrollment,
        enrollmentRate: p.targetEnrollment > 0 ? (p.currentEnrollment / p.targetEnrollment) * 100 : 0,
        status: p.status,
      }));

      const enrollmentTrend = this.generateEnrollmentTrend(subjects);

      const stats = {
        totalProjects: projects.length,
        activeProjects,
        completedProjects,
        totalSubjects: subjects.length,
        enrolledSubjects,
        screeningSubjects,
        totalSites: sites.length,
        activeSites,
        totalQueries: queries.length,
        pendingQueries,
        overdueQueries: overdueQueries.length,
        totalAEs: aes.length,
        seriousAEs,
        ongoingAEs,
        totalDrugBatches: drugBatches.length,
        lowStockBatches,
        expiredBatches,
        timestamp: now.toISOString(),
        projectStats,
        enrollmentTrend,
      };

      cache.setDashboardStats(stats);
      logger.debug('大屏统计数据已更新');
    } catch (error) {
      logger.error('刷新大屏统计失败', error);
    }
  }

  private generateEnrollmentTrend(subjects: Subject[]): { date: string; count: number }[] {
    const trend: { date: string; count: number }[] = [];
    const enrolledSubjects = subjects.filter(s => s.enrollmentDate);
    
    for (let i = 29; i >= 0; i--) {
      const date = dayjs().subtract(i, 'day').startOf('day');
      const count = enrolledSubjects.filter(s => 
        s.enrollmentDate && dayjs(s.enrollmentDate).isBefore(date.endOf('day'))
      ).length;
      
      trend.push({
        date: date.format('YYYY-MM-DD'),
        count,
      });
    }

    return trend;
  }

  private async checkQueryOverdue(): Promise<void> {
    if (!this.dataSource.isInitialized) return;

    try {
      const queryRepository = this.dataSource.getRepository(DataQuery);
      const now = new Date();

      const overdueQueries = await queryRepository.find({
        where: {
          status: QueryStatus.PENDING,
        },
      });

      const trulyOverdue = overdueQueries.filter(q => q.deadline < now);
      
      if (trulyOverdue.length > 0) {
        logger.warn(`发现 ${trulyOverdue.length} 条已超时的数据质疑`);
        
        trulyOverdue.forEach(q => {
          const hoursOverdue = Math.floor((now.getTime() - q.deadline.getTime()) / (1000 * 60 * 60));
          logger.warn(`质疑 ${q.id} 已超时 ${hoursOverdue} 小时, 字段: ${q.fieldName}`);
        });

        cache.invalidateQueries();
      } else {
        logger.debug('无超时的数据质疑');
      }
    } catch (error) {
      logger.error('检查质疑超时失败', error);
    }
  }

  private async checkDrugExpiry(): Promise<void> {
    if (!this.dataSource.isInitialized) return;

    try {
      const drugBatchRepository = this.dataSource.getRepository(DrugBatch);
      const now = new Date();
      const thirtyDaysLater = dayjs().add(30, 'day').toDate();

      const batches = await drugBatchRepository.find({
        where: [
          { status: DrugStatus.AVAILABLE },
          { status: DrugStatus.LOW_STOCK },
        ],
      });

      const expiringSoon = batches.filter(db => 
        db.expiryDate > now && db.expiryDate <= thirtyDaysLater
      );
      const expired = batches.filter(db => db.expiryDate <= now && db.status !== DrugStatus.EXPIRED);

      if (expiringSoon.length > 0) {
        logger.warn(`发现 ${expiringSoon.length} 个药物批次将在30天内过期`);
        expiringSoon.forEach(db => {
          const daysUntilExpiry = Math.ceil((db.expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
          logger.warn(`批次 ${db.batchNumber} (${db.drugName}) 将在 ${daysUntilExpiry} 天后过期`);
        });
      }

      if (expired.length > 0) {
        logger.warn(`发现 ${expired.length} 个已过期的药物批次，正在更新状态...`);
        
        for (const db of expired) {
          db.status = DrugStatus.EXPIRED;
          await drugBatchRepository.save(db);
          logger.info(`已将批次 ${db.batchNumber} 标记为已过期`);
        }

        cache.invalidateDashboard();
      }

      if (expiringSoon.length === 0 && expired.length === 0) {
        logger.debug('无即将过期或已过期的药物批次');
      }
    } catch (error) {
      logger.error('检查药物有效期失败', error);
    }
  }

  private async generateDailySnapshot(): Promise<void> {
    if (!this.dataSource.isInitialized) return;

    try {
      const today = dayjs().format('YYYY-MM-DD');
      logger.info(`生成 ${today} 的日报快照...`);

      const projectRepository = this.dataSource.getRepository(Project);
      const subjectRepository = this.dataSource.getRepository(Subject);
      const aeRepository = this.dataSource.getRepository(AdverseEvent);

      const [projects, subjects, aes] = await Promise.all([
        projectRepository.find(),
        subjectRepository.find(),
        aeRepository.find(),
      ]);

      const snapshot = {
        date: today,
        generatedAt: new Date().toISOString(),
        projectSummary: projects.map(p => ({
          projectId: p.id,
          projectName: p.name,
          projectCode: p.code,
          targetEnrollment: p.targetEnrollment,
          currentEnrollment: p.currentEnrollment,
          enrollmentRate: p.targetEnrollment > 0 ? (p.currentEnrollment / p.targetEnrollment) * 100 : 0,
          status: p.status,
        })),
        subjectSummary: {
          total: subjects.length,
          screening: subjects.filter(s => s.status === SubjectStatus.SCREENING).length,
          enrolled: subjects.filter(s => s.status !== SubjectStatus.SCREENING && s.status !== SubjectStatus.WITHDRAWN).length,
          completed: subjects.filter(s => s.status === SubjectStatus.COMPLETED).length,
          withdrawn: subjects.filter(s => s.status === SubjectStatus.WITHDRAWN).length,
          experimentalGroup: subjects.filter(s => s.treatmentGroup === 'experimental').length,
          controlGroup: subjects.filter(s => s.treatmentGroup === 'control').length,
        },
        aeSummary: {
          total: aes.length,
          mild: aes.filter(ae => ae.severity === 'mild').length,
          moderate: aes.filter(ae => ae.severity === 'moderate').length,
          severe: aes.filter(ae => ae.severity === 'severe').length,
          serious: aes.filter(ae => ae.severity === 'serious').length,
          resolved: aes.filter(ae => ae.status === 'resolved').length,
          ongoing: aes.filter(ae => ae.status === 'active' || ae.status === 'ongoing').length,
        },
        newEnrollmentsToday: subjects.filter(s => 
          s.enrollmentDate && dayjs(s.enrollmentDate).format('YYYY-MM-DD') === today
        ).length,
        newAEsToday: aes.filter(ae => 
          dayjs(ae.createdAt).format('YYYY-MM-DD') === today
        ).length,
      };

      const snapshotKey = `snapshot:${today}`;
      cache.setExportResult(snapshotKey, snapshot);

      logger.success(`日报快照已生成，包含 ${projects.length} 个项目, ${subjects.length} 个受试者`);
    } catch (error) {
      logger.error('生成日报快照失败', error);
    }
  }

  async runTaskNow(taskName: string): Promise<void> {
    const task = this.tasks.get(taskName);
    if (!task) {
      logger.error(`未找到任务: ${taskName}`);
      return;
    }

    logger.info(`手动执行任务: ${task.name}`);
    await this.runTask(taskName);
  }

  getTaskStatus(): { name: string; interval: string; lastRun: string | null; isRunning: boolean }[] {
    return Array.from(this.tasks.values()).map(task => ({
      name: task.name,
      interval: this.formatInterval(task.interval),
      lastRun: task.lastRun ? task.lastRun.toISOString() : null,
      isRunning: task.isRunning,
    }));
  }

  isSchedulerStarted(): boolean {
    return this.isStarted;
  }
}

let schedulerInstance: Scheduler | null = null;

export const getScheduler = (dataSource?: DataSource): Scheduler => {
  if (!schedulerInstance) {
    const ds = dataSource || AppDataSource;
    schedulerInstance = new Scheduler(ds);
  }
  return schedulerInstance;
};

export { Scheduler };
