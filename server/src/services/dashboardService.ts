import type { Repository } from 'typeorm';
import type { Project } from '../entities/Project';
import type { Subject } from '../entities/Subject';
import type { CRFData } from '../entities/CRFData';
import type { AdverseEvent } from '../entities/AdverseEvent';
import type { Site } from '../entities/Site';
import type { ProjectSite } from '../entities/ProjectSite';
import type { DataQuery } from '../entities/DataQuery';
import { ProjectStatus, SubjectStatus, CRFStatus, AESeverity, UserRole } from '../entities/enums';
import { getAccessibleProjects } from '../utils/permission';
import { logger } from '../utils/logger';
import { ForbiddenError } from '../utils/asyncHandler';

interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
  projectIds?: string[];
  siteIds?: string[];
}

interface DashboardStats {
  totalProjects: number;
  activeProjects: number;
  totalSubjects: number;
  enrolledSubjects: number;
  enrollmentRate: number;
  totalCRFs: number;
  completedCRFs: number;
  crfCompletionRate: number;
  totalAEs: number;
  seriousAEs: number;
  totalBudget: number;
  usedBudget: number;
  budgetUsageRate: number;
}

interface EnrollmentProgressItem {
  siteId: string;
  siteName: string;
  siteCode: string;
  targetEnrollment: number;
  currentEnrollment: number;
  enrollmentRate: number;
}

interface CompletionRateItem {
  projectId: string;
  projectName: string;
  expectedForms: number;
  completedForms: number;
  completionRate: number;
}

interface AEHeatmapItem {
  siteId: string;
  siteName: string;
  mild: number;
  moderate: number;
  severe: number;
  serious: number;
}

interface BudgetTrendItem {
  month: string;
  budget: number;
  actual: number;
}

interface AESeverityDistribution {
  mild: number;
  moderate: number;
  severe: number;
  serious: number;
}

interface EnrollmentTrendItem {
  month: string;
  count: number;
  cumulative: number;
}

export class DashboardService {
  private projectRepository: Repository<Project>;
  private subjectRepository: Repository<Subject>;
  private crfDataRepository: Repository<CRFData>;
  private adverseEventRepository: Repository<AdverseEvent>;
  private siteRepository: Repository<Site>;
  private projectSiteRepository: Repository<ProjectSite>;
  private dataQueryRepository: Repository<DataQuery>;
  private statsCache: Map<string, { data: any; timestamp: number }>;
  private readonly CACHE_TTL = 10000;

  constructor(
    projectRepository: Repository<Project>,
    subjectRepository: Repository<Subject>,
    crfDataRepository: Repository<CRFData>,
    adverseEventRepository: Repository<AdverseEvent>,
    siteRepository: Repository<Site>,
    projectSiteRepository: Repository<ProjectSite>,
    dataQueryRepository: Repository<DataQuery>
  ) {
    this.projectRepository = projectRepository;
    this.subjectRepository = subjectRepository;
    this.crfDataRepository = crfDataRepository;
    this.adverseEventRepository = adverseEventRepository;
    this.siteRepository = siteRepository;
    this.projectSiteRepository = projectSiteRepository;
    this.dataQueryRepository = dataQueryRepository;
    this.statsCache = new Map();
  }

  private getCacheKey(key: string, user: AuthenticatedUser): string {
    const projectIds = getAccessibleProjects(user);
    const projectKey = Array.isArray(projectIds) ? projectIds.join(',') : 'all';
    return `${key}:${user.id}:${projectKey}`;
  }

  private getFromCache(cacheKey: string): any | null {
    const cached = this.statsCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < this.CACHE_TTL) {
      return cached.data;
    }
    return null;
  }

  private setCache(cacheKey: string, data: any): void {
    this.statsCache.set(cacheKey, {
      data,
      timestamp: Date.now(),
    });
  }

  private async getAccessibleProjectIds(user: AuthenticatedUser): Promise<string[]> {
    const accessible = getAccessibleProjects(user);
    if (accessible === 'all') {
      const projects = await this.projectRepository.find({ select: ['id'] });
      return projects.map(p => p.id);
    }
    return accessible;
  }

  async getDashboardStats(user: AuthenticatedUser): Promise<DashboardStats> {
    const cacheKey = this.getCacheKey('dashboardStats', user);
    const cached = this.getFromCache(cacheKey);
    if (cached) return cached;

    const projectIds = await this.getAccessibleProjectIds(user);

    if (projectIds.length === 0) {
      const emptyStats: DashboardStats = {
        totalProjects: 0,
        activeProjects: 0,
        totalSubjects: 0,
        enrolledSubjects: 0,
        enrollmentRate: 0,
        totalCRFs: 0,
        completedCRFs: 0,
        crfCompletionRate: 0,
        totalAEs: 0,
        seriousAEs: 0,
        totalBudget: 0,
        usedBudget: 0,
        budgetUsageRate: 0,
      };
      this.setCache(cacheKey, emptyStats);
      return emptyStats;
    }

    const [
      totalProjects,
      activeProjects,
      totalSubjects,
      enrolledSubjects,
      totalCRFs,
      completedCRFs,
      totalAEs,
      seriousAEs,
    ] = await Promise.all([
      this.projectRepository.count({ where: { id: projectIds as any } }),
      this.projectRepository.count({
        where: {
          id: projectIds as any,
          status: ProjectStatus.ACTIVE,
        } as any,
      }),
      this.subjectRepository.count({ where: { projectId: projectIds as any } }),
      this.subjectRepository.count({
        where: {
          projectId: projectIds as any,
          status: SubjectStatus.ENROLLED,
        } as any,
      }),
      this.crfDataRepository.count({ where: { projectId: projectIds as any } }),
      this.crfDataRepository.count({
        where: {
          projectId: projectIds as any,
          status: CRFStatus.VERIFIED,
        } as any,
      }),
      this.adverseEventRepository.count({ where: { projectId: projectIds as any } }),
      this.adverseEventRepository.count({
        where: {
          projectId: projectIds as any,
          severity: AESeverity.SERIOUS,
        } as any,
      }),
    ]);

    const projects = await this.projectRepository.findByIds(projectIds);
    const totalBudget = projects.reduce((sum, p) => sum + Number(p.budget), 0);
    const usedBudget = projects.reduce((sum, p) => sum + Number(p.budgetUsed), 0);
    const totalTargetEnrollment = projects.reduce((sum, p) => sum + p.targetEnrollment, 0);

    const stats: DashboardStats = {
      totalProjects,
      activeProjects,
      totalSubjects,
      enrolledSubjects,
      enrollmentRate: totalTargetEnrollment > 0 ? Math.round((enrolledSubjects / totalTargetEnrollment) * 100) : 0,
      totalCRFs,
      completedCRFs,
      crfCompletionRate: totalCRFs > 0 ? Math.round((completedCRFs / totalCRFs) * 100) : 0,
      totalAEs,
      seriousAEs,
      totalBudget,
      usedBudget,
      budgetUsageRate: totalBudget > 0 ? Math.round((usedBudget / totalBudget) * 100) : 0,
    };

    this.setCache(cacheKey, stats);
    logger.info(`用户 ${user.email} 获取大屏综合统计数据`);
    return stats;
  }

  async getEnrollmentProgress(user: AuthenticatedUser): Promise<EnrollmentProgressItem[]> {
    const cacheKey = this.getCacheKey('enrollmentProgress', user);
    const cached = this.getFromCache(cacheKey);
    if (cached) return cached;

    const projectIds = await this.getAccessibleProjectIds(user);

    if (projectIds.length === 0) {
      this.setCache(cacheKey, []);
      return [];
    }

    const projectSites = await this.projectSiteRepository
      .createQueryBuilder('ps')
      .leftJoinAndSelect('ps.site', 'site')
      .where('ps.projectId IN (:...projectIds)', { projectIds })
      .getMany();

    const siteMap = new Map<string, {
      siteId: string;
      siteName: string;
      siteCode: string;
      targetEnrollment: number;
      currentEnrollment: number;
    }>();

    for (const ps of projectSites) {
      const key = ps.siteId;
      if (!siteMap.has(key)) {
        siteMap.set(key, {
          siteId: ps.siteId,
          siteName: ps.site?.name || '未知中心',
          siteCode: ps.site?.code || '',
          targetEnrollment: 0,
          currentEnrollment: 0,
        });
      }
      const siteData = siteMap.get(key)!;
      siteData.targetEnrollment += ps.targetEnrollment;
      siteData.currentEnrollment += ps.currentEnrollment;
    }

    const result: EnrollmentProgressItem[] = Array.from(siteMap.values()).map(site => ({
      ...site,
      enrollmentRate: site.targetEnrollment > 0
        ? Math.round((site.currentEnrollment / site.targetEnrollment) * 100)
        : 0,
    }));

    this.setCache(cacheKey, result);
    logger.info(`用户 ${user.email} 获取各中心入组进度数据`);
    return result;
  }

  async getCompletionRate(user: AuthenticatedUser): Promise<CompletionRateItem[]> {
    const cacheKey = this.getCacheKey('completionRate', user);
    const cached = this.getFromCache(cacheKey);
    if (cached) return cached;

    const projectIds = await this.getAccessibleProjectIds(user);

    if (projectIds.length === 0) {
      this.setCache(cacheKey, []);
      return [];
    }

    const projects = await this.projectRepository.findByIds(projectIds);
    const result: CompletionRateItem[] = [];

    for (const project of projects) {
      const [totalCRFs, completedCRFs] = await Promise.all([
        this.crfDataRepository.count({ where: { projectId: project.id } }),
        this.crfDataRepository.count({
          where: {
            projectId: project.id,
            status: CRFStatus.VERIFIED,
          } as any,
        }),
      ]);

      const expectedForms = totalCRFs || project.targetEnrollment * 5;

      result.push({
        projectId: project.id,
        projectName: project.name,
        expectedForms,
        completedForms: completedCRFs,
        completionRate: expectedForms > 0 ? Math.round((completedCRFs / expectedForms) * 100) : 0,
      });
    }

    this.setCache(cacheKey, result);
    logger.info(`用户 ${user.email} 获取各项目数据完成率`);
    return result;
  }

  async getAEHeatmapData(user: AuthenticatedUser): Promise<AEHeatmapItem[]> {
    const cacheKey = this.getCacheKey('aeHeatmap', user);
    const cached = this.getFromCache(cacheKey);
    if (cached) return cached;

    const projectIds = await this.getAccessibleProjectIds(user);

    if (projectIds.length === 0) {
      this.setCache(cacheKey, []);
      return [];
    }

    const aes = await this.adverseEventRepository
      .createQueryBuilder('ae')
      .leftJoinAndSelect('ae.site', 'site')
      .where('ae.projectId IN (:...projectIds)', { projectIds })
      .getMany();

    const siteMap = new Map<string, AEHeatmapItem>();

    for (const ae of aes) {
      const key = ae.siteId;
      if (!siteMap.has(key)) {
        siteMap.set(key, {
          siteId: ae.siteId,
          siteName: ae.site?.name || '未知中心',
          mild: 0,
          moderate: 0,
          severe: 0,
          serious: 0,
        });
      }
      const siteData = siteMap.get(key)!;
      switch (ae.severity) {
        case AESeverity.MILD:
          siteData.mild++;
          break;
        case AESeverity.MODERATE:
          siteData.moderate++;
          break;
        case AESeverity.SEVERE:
          siteData.severe++;
          break;
        case AESeverity.SERIOUS:
          siteData.serious++;
          break;
      }
    }

    const result = Array.from(siteMap.values());
    this.setCache(cacheKey, result);
    logger.info(`用户 ${user.email} 获取不良事件分布热力图数据`);
    return result;
  }

  async getBudgetTrend(user: AuthenticatedUser): Promise<BudgetTrendItem[]> {
    const cacheKey = this.getCacheKey('budgetTrend', user);
    const cached = this.getFromCache(cacheKey);
    if (cached) return cached;

    if (user.role !== UserRole.ADMIN && user.role !== UserRole.MONITOR) {
      throw new ForbiddenError('无权访问预算数据');
    }

    const projectIds = await this.getAccessibleProjectIds(user);

    if (projectIds.length === 0) {
      this.setCache(cacheKey, []);
      return [];
    }

    const projects = await this.projectRepository.findByIds(projectIds);
    const now = new Date();
    const result: BudgetTrendItem[] = [];

    for (let i = 11; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

      let monthlyBudget = 0;
      let monthlyActual = 0;

      for (const project of projects) {
        const projectStart = new Date(project.startDate);
        const projectEnd = new Date(project.endDate);

        if (date >= projectStart && date <= projectEnd) {
          const totalMonths = Math.ceil(
            (projectEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24 * 30)
          );
          monthlyBudget += Number(project.budget) / Math.max(totalMonths, 1);

          const monthsSinceStart = Math.ceil(
            (date.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24 * 30)
          );
          monthlyActual += (Number(project.budgetUsed) / Math.max(totalMonths, 1)) * Math.min(monthsSinceStart, totalMonths) / Math.max(monthsSinceStart, 1);
        }
      }

      result.push({
        month: monthKey,
        budget: Math.round(monthlyBudget * 100) / 100,
        actual: Math.round(monthlyActual * 100) / 100,
      });
    }

    this.setCache(cacheKey, result);
    logger.info(`用户 ${user.email} 获取经费执行曲线数据`);
    return result;
  }

  async getAEBySeverity(user: AuthenticatedUser): Promise<AESeverityDistribution> {
    const cacheKey = this.getCacheKey('aeBySeverity', user);
    const cached = this.getFromCache(cacheKey);
    if (cached) return cached;

    const projectIds = await this.getAccessibleProjectIds(user);

    if (projectIds.length === 0) {
      const empty: AESeverityDistribution = { mild: 0, moderate: 0, severe: 0, serious: 0 };
      this.setCache(cacheKey, empty);
      return empty;
    }

    const [mild, moderate, severe, serious] = await Promise.all([
      this.adverseEventRepository.count({
        where: { projectId: projectIds as any, severity: AESeverity.MILD } as any,
      }),
      this.adverseEventRepository.count({
        where: { projectId: projectIds as any, severity: AESeverity.MODERATE } as any,
      }),
      this.adverseEventRepository.count({
        where: { projectId: projectIds as any, severity: AESeverity.SEVERE } as any,
      }),
      this.adverseEventRepository.count({
        where: { projectId: projectIds as any, severity: AESeverity.SERIOUS } as any,
      }),
    ]);

    const result: AESeverityDistribution = { mild, moderate, severe, serious };
    this.setCache(cacheKey, result);
    logger.info(`用户 ${user.email} 获取AE按严重程度分布数据`);
    return result;
  }

  async getEnrollmentTrend(user: AuthenticatedUser): Promise<EnrollmentTrendItem[]> {
    const cacheKey = this.getCacheKey('enrollmentTrend', user);
    const cached = this.getFromCache(cacheKey);
    if (cached) return cached;

    const projectIds = await this.getAccessibleProjectIds(user);

    if (projectIds.length === 0) {
      this.setCache(cacheKey, []);
      return [];
    }

    const enrolledSubjects = await this.subjectRepository
      .createQueryBuilder('subject')
      .where('subject.projectId IN (:...projectIds)', { projectIds })
      .andWhere('subject.status IN (:...statuses)', {
        statuses: [SubjectStatus.ENROLLED, SubjectStatus.ACTIVE, SubjectStatus.COMPLETED],
      })
      .andWhere('subject.enrollmentDate IS NOT NULL')
      .orderBy('subject.enrollmentDate', 'ASC')
      .getMany();

    const now = new Date();
    const monthlyMap = new Map<string, number>();

    for (let i = 11; i >= 0; i--) {
      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      monthlyMap.set(monthKey, 0);
    }

    for (const subject of enrolledSubjects) {
      if (subject.enrollmentDate) {
        const enrollDate = new Date(subject.enrollmentDate);
        const monthKey = `${enrollDate.getFullYear()}-${String(enrollDate.getMonth() + 1).padStart(2, '0')}`;
        if (monthlyMap.has(monthKey)) {
          monthlyMap.set(monthKey, (monthlyMap.get(monthKey) || 0) + 1);
        }
      }
    }

    let cumulative = 0;
    const result: EnrollmentTrendItem[] = Array.from(monthlyMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([month, count]) => {
        cumulative += count;
        return {
          month,
          count,
          cumulative,
        };
      });

    this.setCache(cacheKey, result);
    logger.info(`用户 ${user.email} 获取入组趋势数据`);
    return result;
  }

  async refreshAllStats(): Promise<void> {
    this.statsCache.clear();
    logger.info('大屏统计数据缓存已刷新');
  }
}
