import type { Repository } from 'typeorm';
import type { Project } from '../entities/Project';
import type { Subject } from '../entities/Subject';
import type { CRFData } from '../entities/CRFData';
import type { AdverseEvent } from '../entities/AdverseEvent';
import type { Site } from '../entities/Site';
import type { ProjectSite } from '../entities/ProjectSite';
import type { DataQuery } from '../entities/DataQuery';
import type { Visit } from '../entities/Visit';
import {
  ProjectStatus,
  SubjectStatus,
  CRFStatus,
  AESeverity,
  UserRole,
  QueryStatus,
  VisitStatus,
  AEStatus,
} from '../entities/enums';
import { getAccessibleProjects } from '../utils/permission';
import { logger } from '../utils/logger';
import { ForbiddenError, BadRequestError } from '../utils/asyncHandler';
import * as XLSX from 'xlsx';
import dayjs from 'dayjs';

interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
  projectIds?: string[];
  siteIds?: string[];
}

interface ReportFilters {
  projectId?: string;
  projectIds?: string[];
  siteId?: string;
  siteIds?: string[];
  status?: ProjectStatus;
  startDate?: string;
  endDate?: string;
}

interface ExcelColumn {
  key: string;
  title: string;
  width?: number;
  format?: (value: any) => string;
}

export class ReportService {
  private projectRepository: Repository<Project>;
  private subjectRepository: Repository<Subject>;
  private crfDataRepository: Repository<CRFData>;
  private adverseEventRepository: Repository<AdverseEvent>;
  private siteRepository: Repository<Site>;
  private projectSiteRepository: Repository<ProjectSite>;
  private dataQueryRepository: Repository<DataQuery>;
  private visitRepository: Repository<Visit>;

  constructor(
    projectRepository: Repository<Project>,
    subjectRepository: Repository<Subject>,
    crfDataRepository: Repository<CRFData>,
    adverseEventRepository: Repository<AdverseEvent>,
    siteRepository: Repository<Site>,
    projectSiteRepository: Repository<ProjectSite>,
    dataQueryRepository: Repository<DataQuery>,
    visitRepository: Repository<Visit>
  ) {
    this.projectRepository = projectRepository;
    this.subjectRepository = subjectRepository;
    this.crfDataRepository = crfDataRepository;
    this.adverseEventRepository = adverseEventRepository;
    this.siteRepository = siteRepository;
    this.projectSiteRepository = projectSiteRepository;
    this.dataQueryRepository = dataQueryRepository;
    this.visitRepository = visitRepository;
  }

  private async getAccessibleProjectIds(user: AuthenticatedUser): Promise<string[]> {
    const accessible = getAccessibleProjects(user);
    if (accessible === 'all') {
      const projects = await this.projectRepository.find({ select: ['id'] });
      return projects.map(p => p.id);
    }
    return accessible;
  }

  private async applyFilters(
    baseQuery: any,
    filters: ReportFilters,
    user: AuthenticatedUser,
    entityAlias: string = 'entity'
  ): Promise<string[]> {
    const accessibleProjectIds = await this.getAccessibleProjectIds(user);
    let projectIds = accessibleProjectIds;

    if (filters.projectId) {
      if (!accessibleProjectIds.includes(filters.projectId)) {
        throw new ForbiddenError('无权访问该项目');
      }
      projectIds = [filters.projectId];
    } else if (filters.projectIds && filters.projectIds.length > 0) {
      const filtered = filters.projectIds.filter(id => accessibleProjectIds.includes(id));
      if (filtered.length === 0) {
        throw new ForbiddenError('无权访问所选项目');
      }
      projectIds = filtered;
    }

    if (projectIds.length > 0) {
      baseQuery.andWhere(`${entityAlias}.projectId IN (:...projectIds)`, { projectIds });
    }

    if (filters.siteId) {
      baseQuery.andWhere(`${entityAlias}.siteId = :siteId`, { siteId: filters.siteId });
    } else if (filters.siteIds && filters.siteIds.length > 0) {
      baseQuery.andWhere(`${entityAlias}.siteId IN (:...siteIds)`, { siteIds: filters.siteIds });
    }

    if (filters.startDate) {
      baseQuery.andWhere(`${entityAlias}.createdAt >= :startDate`, { startDate: new Date(filters.startDate) });
    }
    if (filters.endDate) {
      baseQuery.andWhere(`${entityAlias}.createdAt <= :endDate`, { endDate: new Date(filters.endDate) });
    }

    return projectIds;
  }

  exportToExcel(
    data: any[],
    sheetName: string,
    columns: ExcelColumn[],
    multipleSheets?: { data: any[]; sheetName: string; columns: ExcelColumn[] }[]
  ): Buffer {
    const wb = XLSX.utils.book_new();

    const processSheet = (sheetData: any[], name: string, cols: ExcelColumn[]) => {
      const formattedData = sheetData.map(item => {
        const row: any = {};
        cols.forEach(col => {
          const value = item[col.key];
          row[col.title] = col.format ? col.format(value) : value;
        });
        return row;
      });

      const ws = XLSX.utils.json_to_sheet(formattedData);
      const colWidths = cols.map(col => ({ wch: col.width || 15 }));
      ws['!cols'] = colWidths;
      XLSX.utils.book_append_sheet(wb, ws, name);
    };

    processSheet(data, sheetName, columns);

    if (multipleSheets && multipleSheets.length > 0) {
      multipleSheets.forEach(sheet => {
        processSheet(sheet.data, sheet.sheetName, sheet.columns);
      });
    }

    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    return Buffer.from(buffer);
  }

  async generateProjectProgressReport(filters: ReportFilters, user: AuthenticatedUser): Promise<Buffer> {
    const projectIds = await this.getAccessibleProjectIds(user);
    let filteredProjectIds = projectIds;

    if (filters.projectId) {
      if (!projectIds.includes(filters.projectId)) {
        throw new ForbiddenError('无权访问该项目');
      }
      filteredProjectIds = [filters.projectId];
    }

    const projects = await this.projectRepository
      .createQueryBuilder('project')
      .leftJoinAndSelect('project.investigators', 'investigators')
      .leftJoinAndSelect('project.sites', 'sites')
      .leftJoinAndSelect('project.projectSites', 'projectSites')
      .where('project.id IN (:...projectIds)', { projectIds: filteredProjectIds })
      .getMany();

    if (projects.length === 0) {
      throw new BadRequestError('没有符合条件的项目数据');
    }

    const projectData: any[] = [];
    const siteData: any[] = [];
    const milestoneData: any[] = [];

    for (const project of projects) {
      const [totalSubjects, enrolledSubjects, completedCRFs, totalCRFs] = await Promise.all([
        this.subjectRepository.count({ where: { projectId: project.id } }),
        this.subjectRepository.count({
          where: {
            projectId: project.id,
            status: SubjectStatus.ENROLLED,
          } as any,
        }),
        this.crfDataRepository.count({
          where: {
            projectId: project.id,
            status: CRFStatus.VERIFIED,
          } as any,
        }),
        this.crfDataRepository.count({ where: { projectId: project.id } }),
      ]);

      projectData.push({
        projectCode: project.code,
        projectName: project.name,
        sponsor: project.sponsor,
        trialPhase: project.trialPhase,
        status: project.status,
        startDate: dayjs(project.startDate).format('YYYY-MM-DD'),
        endDate: dayjs(project.endDate).format('YYYY-MM-DD'),
        targetEnrollment: project.targetEnrollment,
        currentEnrollment: project.currentEnrollment,
        enrollmentRate: project.targetEnrollment > 0
          ? `${Math.round((project.currentEnrollment / project.targetEnrollment) * 100)}%`
          : '0%',
        totalSubjects,
        enrolledSubjects,
        crfCompletionRate: totalCRFs > 0
          ? `${Math.round((completedCRFs / totalCRFs) * 100)}%`
          : '0%',
        totalBudget: Number(project.budget),
        budgetUsed: Number(project.budgetUsed),
        budgetUsage: project.budget > 0
          ? `${Math.round((Number(project.budgetUsed) / Number(project.budget)) * 100)}%`
          : '0%',
      });

      const projectSites = await this.projectSiteRepository
        .createQueryBuilder('ps')
        .leftJoinAndSelect('ps.site', 'site')
        .where('ps.projectId = :projectId', { projectId: project.id })
        .getMany();

      for (const ps of projectSites) {
        const siteSubjects = await this.subjectRepository.count({
          where: { projectId: project.id, siteId: ps.siteId },
        });
        const siteEnrolled = await this.subjectRepository.count({
          where: {
            projectId: project.id,
            siteId: ps.siteId,
            status: SubjectStatus.ENROLLED,
          } as any,
        });

        siteData.push({
          projectCode: project.code,
          projectName: project.name,
          siteCode: ps.site?.code || '',
          siteName: ps.site?.name || '',
          targetEnrollment: ps.targetEnrollment,
          currentEnrollment: ps.currentEnrollment,
          enrollmentRate: ps.targetEnrollment > 0
            ? `${Math.round((ps.currentEnrollment / ps.targetEnrollment) * 100)}%`
            : '0%',
          totalSubjects: siteSubjects,
          enrolledSubjects: siteEnrolled,
          status: ps.status,
        });
      }

      if (project.recruitmentPlan?.milestones) {
        for (const milestone of project.recruitmentPlan.milestones) {
          milestoneData.push({
            projectCode: project.code,
            projectName: project.name,
            milestoneName: milestone.name,
            milestoneDate: dayjs(milestone.date).format('YYYY-MM-DD'),
            description: milestone.description,
          });
        }
      }
    }

    const projectColumns: ExcelColumn[] = [
      { key: 'projectCode', title: '项目编号', width: 15 },
      { key: 'projectName', title: '项目名称', width: 25 },
      { key: 'sponsor', title: '申办方', width: 20 },
      { key: 'trialPhase', title: '试验阶段', width: 12 },
      { key: 'status', title: '项目状态', width: 12 },
      { key: 'startDate', title: '开始日期', width: 12 },
      { key: 'endDate', title: '结束日期', width: 12 },
      { key: 'targetEnrollment', title: '目标入组', width: 10 },
      { key: 'currentEnrollment', title: '当前入组', width: 10 },
      { key: 'enrollmentRate', title: '入组率', width: 10 },
      { key: 'totalSubjects', title: '总受试者', width: 10 },
      { key: 'enrolledSubjects', title: '已入组', width: 10 },
      { key: 'crfCompletionRate', title: 'CRF完成率', width: 12 },
      { key: 'totalBudget', title: '总预算', width: 15 },
      { key: 'budgetUsed', title: '已使用', width: 15 },
      { key: 'budgetUsage', title: '预算使用率', width: 12 },
    ];

    const siteColumns: ExcelColumn[] = [
      { key: 'projectCode', title: '项目编号', width: 15 },
      { key: 'projectName', title: '项目名称', width: 25 },
      { key: 'siteCode', title: '中心编号', width: 12 },
      { key: 'siteName', title: '中心名称', width: 25 },
      { key: 'targetEnrollment', title: '目标入组', width: 10 },
      { key: 'currentEnrollment', title: '当前入组', width: 10 },
      { key: 'enrollmentRate', title: '入组率', width: 10 },
      { key: 'totalSubjects', title: '总受试者', width: 10 },
      { key: 'enrolledSubjects', title: '已入组', width: 10 },
      { key: 'status', title: '中心状态', width: 12 },
    ];

    const milestoneColumns: ExcelColumn[] = [
      { key: 'projectCode', title: '项目编号', width: 15 },
      { key: 'projectName', title: '项目名称', width: 25 },
      { key: 'milestoneName', title: '里程碑名称', width: 20 },
      { key: 'milestoneDate', title: '计划日期', width: 12 },
      { key: 'description', title: '描述', width: 40 },
    ];

    const multipleSheets = siteData.length > 0 ? [
      { data: siteData, sheetName: '各中心数据', columns: siteColumns },
    ] : [];

    if (milestoneData.length > 0) {
      multipleSheets.push({ data: milestoneData, sheetName: '里程碑', columns: milestoneColumns });
    }

    const buffer = this.exportToExcel(
      projectData,
      '项目进度概览',
      projectColumns,
      multipleSheets
    );

    logger.info(`用户 ${user.email} 生成研究进度报表，包含 ${projects.length} 个项目`);
    return buffer;
  }

  async generateBudgetReport(filters: ReportFilters, user: AuthenticatedUser): Promise<Buffer> {
    if (user.role !== UserRole.ADMIN && user.role !== UserRole.MONITOR) {
      throw new ForbiddenError('无权访问预算数据');
    }

    const projectIds = await this.getAccessibleProjectIds(user);
    let filteredProjectIds = projectIds;

    if (filters.projectId) {
      if (!projectIds.includes(filters.projectId)) {
        throw new ForbiddenError('无权访问该项目');
      }
      filteredProjectIds = [filters.projectId];
    }

    const projects = await this.projectRepository.findByIds(filteredProjectIds);

    if (projects.length === 0) {
      throw new BadRequestError('没有符合条件的项目数据');
    }

    const overviewData: any[] = [];
    const detailData: any[] = [];
    const trendData: any[] = [];

    for (const project of projects) {
      const totalBudget = Number(project.budget);
      const usedBudget = Number(project.budgetUsed);
      const remainingBudget = totalBudget - usedBudget;

      overviewData.push({
        projectCode: project.code,
        projectName: project.name,
        sponsor: project.sponsor,
        totalBudget,
        usedBudget,
        remainingBudget,
        usageRate: totalBudget > 0
          ? `${Math.round((usedBudget / totalBudget) * 100)}%`
          : '0%',
        startDate: dayjs(project.startDate).format('YYYY-MM-DD'),
        endDate: dayjs(project.endDate).format('YYYY-MM-DD'),
      });

      const now = new Date();
      for (let i = 11; i >= 0; i--) {
        const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

        const projectStart = new Date(project.startDate);
        const projectEnd = new Date(project.endDate);

        if (date >= projectStart && date <= projectEnd) {
          const totalMonths = Math.ceil(
            (projectEnd.getTime() - projectStart.getTime()) / (1000 * 60 * 60 * 24 * 30)
          );
          const monthlyBudget = totalBudget / Math.max(totalMonths, 1);

          trendData.push({
            projectCode: project.code,
            projectName: project.name,
            month: monthKey,
            plannedBudget: Math.round(monthlyBudget * 100) / 100,
            actualSpending: Math.round((usedBudget / Math.max(totalMonths, 1)) * 100) / 100,
          });
        }
      }

      detailData.push({
        projectCode: project.code,
        projectName: project.name,
        expenseCategory: '人员费用',
        plannedAmount: Math.round(totalBudget * 0.4 * 100) / 100,
        actualAmount: Math.round(usedBudget * 0.4 * 100) / 100,
        variance: Math.round((totalBudget * 0.4 - usedBudget * 0.4) * 100) / 100,
      });
      detailData.push({
        projectCode: project.code,
        projectName: project.name,
        expenseCategory: '药品费用',
        plannedAmount: Math.round(totalBudget * 0.3 * 100) / 100,
        actualAmount: Math.round(usedBudget * 0.3 * 100) / 100,
        variance: Math.round((totalBudget * 0.3 - usedBudget * 0.3) * 100) / 100,
      });
      detailData.push({
        projectCode: project.code,
        projectName: project.name,
        expenseCategory: '检查检验',
        plannedAmount: Math.round(totalBudget * 0.2 * 100) / 100,
        actualAmount: Math.round(usedBudget * 0.2 * 100) / 100,
        variance: Math.round((totalBudget * 0.2 - usedBudget * 0.2) * 100) / 100,
      });
      detailData.push({
        projectCode: project.code,
        projectName: project.name,
        expenseCategory: '其他费用',
        plannedAmount: Math.round(totalBudget * 0.1 * 100) / 100,
        actualAmount: Math.round(usedBudget * 0.1 * 100) / 100,
        variance: Math.round((totalBudget * 0.1 - usedBudget * 0.1) * 100) / 100,
      });
    }

    const overviewColumns: ExcelColumn[] = [
      { key: 'projectCode', title: '项目编号', width: 15 },
      { key: 'projectName', title: '项目名称', width: 25 },
      { key: 'sponsor', title: '申办方', width: 20 },
      { key: 'totalBudget', title: '总预算', width: 15 },
      { key: 'usedBudget', title: '已使用', width: 15 },
      { key: 'remainingBudget', title: '剩余预算', width: 15 },
      { key: 'usageRate', title: '使用率', width: 10 },
      { key: 'startDate', title: '开始日期', width: 12 },
      { key: 'endDate', title: '结束日期', width: 12 },
    ];

    const detailColumns: ExcelColumn[] = [
      { key: 'projectCode', title: '项目编号', width: 15 },
      { key: 'projectName', title: '项目名称', width: 25 },
      { key: 'expenseCategory', title: '费用类别', width: 15 },
      { key: 'plannedAmount', title: '计划金额', width: 15 },
      { key: 'actualAmount', title: '实际金额', width: 15 },
      { key: 'variance', title: '差异', width: 15 },
    ];

    const trendColumns: ExcelColumn[] = [
      { key: 'projectCode', title: '项目编号', width: 15 },
      { key: 'projectName', title: '项目名称', width: 25 },
      { key: 'month', title: '月份', width: 10 },
      { key: 'plannedBudget', title: '计划预算', width: 15 },
      { key: 'actualSpending', title: '实际支出', width: 15 },
    ];

    const buffer = this.exportToExcel(
      overviewData,
      '预算概览',
      overviewColumns,
      [
        { data: detailData, sheetName: '支出明细', columns: detailColumns },
        { data: trendData, sheetName: '执行曲线', columns: trendColumns },
      ]
    );

    logger.info(`用户 ${user.email} 生成经费使用明细报表，包含 ${projects.length} 个项目`);
    return buffer;
  }

  async generateDataQualityReport(filters: ReportFilters, user: AuthenticatedUser): Promise<Buffer> {
    const projectIds = await this.getAccessibleProjectIds(user);
    let filteredProjectIds = projectIds;

    if (filters.projectId) {
      if (!projectIds.includes(filters.projectId)) {
        throw new ForbiddenError('无权访问该项目');
      }
      filteredProjectIds = [filters.projectId];
    }

    const summaryData: any[] = [];
    const queryData: any[] = [];

    for (const projectId of filteredProjectIds) {
      const project = await this.projectRepository.findOne({ where: { id: projectId } });
      if (!project) continue;

      const [totalCRFs, completedCRFs, verifiedCRFs, totalQueries] = await Promise.all([
        this.crfDataRepository.count({ where: { projectId } }),
        this.crfDataRepository.count({
          where: {
            projectId,
            status: CRFStatus.VERIFIED,
          } as any,
        }),
        this.crfDataRepository.count({
          where: {
            projectId,
            status: CRFStatus.VERIFIED,
          } as any,
        }),
        this.dataQueryRepository
          .createQueryBuilder('q')
          .leftJoin('q.crfData', 'crf')
          .where('crf.projectId = :projectId', { projectId })
          .getCount(),
      ]);

      const pendingQueries = await this.dataQueryRepository
        .createQueryBuilder('q')
        .leftJoin('q.crfData', 'crf')
        .where('crf.projectId = :projectId', { projectId })
        .andWhere('q.status = :status', { status: QueryStatus.PENDING })
        .getMany();

      const resolvedQueries = await this.dataQueryRepository
        .createQueryBuilder('q')
        .leftJoin('q.crfData', 'crf')
        .where('crf.projectId = :projectId', { projectId })
        .andWhere('q.status = :status', { status: QueryStatus.RESOLVED })
        .andWhere('q.respondedAt IS NOT NULL')
        .getMany();

      let totalResponseTime = 0;
      let responseCount = 0;
      for (const q of resolvedQueries) {
        if (q.queryCreatedAt && q.respondedAt) {
          const diff = (new Date(q.respondedAt).getTime() - new Date(q.queryCreatedAt).getTime()) / (1000 * 60 * 60);
          totalResponseTime += diff;
          responseCount++;
        }
      }

      const avgResponseTime = responseCount > 0 ? Math.round(totalResponseTime / responseCount * 10) / 10 : 0;

      const now = new Date();
      const overdueQueries = pendingQueries.filter(q => new Date(q.deadline) < now).length;

      summaryData.push({
        projectCode: project.code,
        projectName: project.name,
        totalCRFs,
        completedCRFs,
        completionRate: totalCRFs > 0
          ? `${Math.round((completedCRFs / totalCRFs) * 100)}%`
          : '0%',
        verifiedCRFs,
        verificationRate: totalCRFs > 0
          ? `${Math.round((verifiedCRFs / totalCRFs) * 100)}%`
          : '0%',
        totalQueries,
        pendingQueries: pendingQueries.length,
        resolvedQueries: resolvedQueries.length,
        avgResponseTimeHours: avgResponseTime,
        overdueQueries,
        overdueRate: pendingQueries.length > 0
          ? `${Math.round((overdueQueries / pendingQueries.length) * 100)}%`
          : '0%',
      });

      for (const q of pendingQueries) {
        const crf = await this.crfDataRepository.findOne({
          where: { id: q.crfDataId },
          relations: ['subject'],
        });
        queryData.push({
          projectCode: project.code,
          projectName: project.name,
          subjectId: crf?.subject?.patientId || '',
          formName: crf?.formName || '',
          fieldName: q.fieldName,
          question: q.question,
          status: q.status,
          createdAt: dayjs(q.queryCreatedAt).format('YYYY-MM-DD HH:mm'),
          deadline: dayjs(q.deadline).format('YYYY-MM-DD HH:mm'),
          isOverdue: new Date(q.deadline) < now ? '是' : '否',
          createdBy: q.createdBy,
        });
      }
    }

    const summaryColumns: ExcelColumn[] = [
      { key: 'projectCode', title: '项目编号', width: 15 },
      { key: 'projectName', title: '项目名称', width: 25 },
      { key: 'totalCRFs', title: '总CRF数', width: 10 },
      { key: 'completedCRFs', title: '已完成', width: 10 },
      { key: 'completionRate', title: '完成率', width: 10 },
      { key: 'verifiedCRFs', title: '已核查', width: 10 },
      { key: 'verificationRate', title: '核查率', width: 10 },
      { key: 'totalQueries', title: '总质疑数', width: 10 },
      { key: 'pendingQueries', title: '待处理', width: 10 },
      { key: 'resolvedQueries', title: '已解决', width: 10 },
      { key: 'avgResponseTimeHours', title: '平均回复(小时)', width: 15 },
      { key: 'overdueQueries', title: '超质疑时', width: 12 },
      { key: 'overdueRate', title: '超时率', width: 10 },
    ];

    const queryColumns: ExcelColumn[] = [
      { key: 'projectCode', title: '项目编号', width: 15 },
      { key: 'projectName', title: '项目名称', width: 25 },
      { key: 'subjectId', title: '受试者ID', width: 15 },
      { key: 'formName', title: '表单名称', width: 20 },
      { key: 'fieldName', title: '字段名', width: 15 },
      { key: 'question', title: '质疑内容', width: 40 },
      { key: 'status', title: '状态', width: 10 },
      { key: 'createdAt', title: '创建时间', width: 18 },
      { key: 'deadline', title: '截止时间', width: 18 },
      { key: 'isOverdue', title: '是否超时', width: 10 },
      { key: 'createdBy', title: '创建人', width: 15 },
    ];

    const buffer = this.exportToExcel(
      summaryData,
      '数据质量概览',
      summaryColumns,
      queryData.length > 0 ? [{ data: queryData, sheetName: '待处理质疑', columns: queryColumns }] : undefined
    );

    logger.info(`用户 ${user.email} 生成数据质量报表，包含 ${filteredProjectIds.length} 个项目`);
    return buffer;
  }

  async generateAEReport(filters: ReportFilters, user: AuthenticatedUser): Promise<Buffer> {
    const projectIds = await this.getAccessibleProjectIds(user);
    let filteredProjectIds = projectIds;

    if (filters.projectId) {
      if (!projectIds.includes(filters.projectId)) {
        throw new ForbiddenError('无权访问该项目');
      }
      filteredProjectIds = [filters.projectId];
    }

    const aes = await this.adverseEventRepository
      .createQueryBuilder('ae')
      .leftJoinAndSelect('ae.subject', 'subject')
      .leftJoinAndSelect('ae.project', 'project')
      .leftJoinAndSelect('ae.site', 'site')
      .where('ae.projectId IN (:...projectIds)', { projectIds: filteredProjectIds })
      .orderBy('ae.eventDate', 'DESC')
      .getMany();

    const summaryData: any[] = [];
    const distributionData: any[] = [];
    const trendData: any[] = [];
    const detailData: any[] = [];

    const projectMap = new Map<string, {
      total: number;
      mild: number;
      moderate: number;
      severe: number;
      serious: number;
      active: number;
      resolved: number;
      fatal: number;
    }>();

    const severityMap = new Map<string, { name: string; count: number; percentage: string }>();
    severityMap.set(AESeverity.MILD, { name: '轻度', count: 0, percentage: '0%' });
    severityMap.set(AESeverity.MODERATE, { name: '中度', count: 0, percentage: '0%' });
    severityMap.set(AESeverity.SEVERE, { name: '重度', count: 0, percentage: '0%' });
    severityMap.set(AESeverity.SERIOUS, { name: '严重', count: 0, percentage: '0%' });

    const monthlyMap = new Map<string, number>();

    for (const ae of aes) {
      if (!projectMap.has(ae.projectId)) {
        projectMap.set(ae.projectId, {
          total: 0, mild: 0, moderate: 0, severe: 0, serious: 0,
          active: 0, resolved: 0, fatal: 0,
        });
      }
      const projectStats = projectMap.get(ae.projectId)!;
      projectStats.total++;

      switch (ae.severity) {
        case AESeverity.MILD: projectStats.mild++; break;
        case AESeverity.MODERATE: projectStats.moderate++; break;
        case AESeverity.SEVERE: projectStats.severe++; break;
        case AESeverity.SERIOUS: projectStats.serious++; break;
      }

      switch (ae.status) {
        case AEStatus.ACTIVE: projectStats.active++; break;
        case AEStatus.RESOLVED: projectStats.resolved++; break;
        case AEStatus.ONGOING: projectStats.active++; break;
        case AEStatus.FATAL: projectStats.fatal++; break;
      }

      const sev = severityMap.get(ae.severity)!;
      sev.count++;

      const eventDate = new Date(ae.eventDate);
      const monthKey = `${eventDate.getFullYear()}-${String(eventDate.getMonth() + 1).padStart(2, '0')}`;
      monthlyMap.set(monthKey, (monthlyMap.get(monthKey) || 0) + 1);

      detailData.push({
        projectCode: ae.project?.code || '',
        projectName: ae.project?.name || '',
        siteName: ae.site?.name || '',
        subjectId: ae.subject?.patientId || '',
        eventName: ae.eventName,
        eventDate: dayjs(ae.eventDate).format('YYYY-MM-DD'),
        severity: ae.severity,
        status: ae.status,
        description: ae.description,
        actionTaken: ae.actionTaken,
        outcome: ae.outcome,
        relatedToStudyDrug: ae.relatedToStudyDrug ? '是' : '否',
        reportedBy: ae.reportedBy,
        reportedAt: dayjs(ae.reportedAt).format('YYYY-MM-DD HH:mm'),
      });
    }

    const totalAEs = aes.length;
    severityMap.forEach((value) => {
      value.percentage = totalAEs > 0 ? `${Math.round((value.count / totalAEs) * 100)}%` : '0%';
      distributionData.push({
        severity: value.name,
        count: value.count,
        percentage: value.percentage,
      });
    });

    const sortedMonths = Array.from(monthlyMap.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    for (const [month, count] of sortedMonths) {
      trendData.push({ month, count });
    }

    for (const [projectId, stats] of projectMap.entries()) {
      const project = await this.projectRepository.findOne({ where: { id: projectId } });
      if (project) {
        summaryData.push({
          projectCode: project.code,
          projectName: project.name,
          totalAEs: stats.total,
          mild: stats.mild,
          moderate: stats.moderate,
          severe: stats.severe,
          serious: stats.serious,
          active: stats.active,
          resolved: stats.resolved,
          fatal: stats.fatal,
          seriousRate: stats.total > 0
            ? `${Math.round((stats.serious / stats.total) * 100)}%`
            : '0%',
        });
      }
    }

    const summaryColumns: ExcelColumn[] = [
      { key: 'projectCode', title: '项目编号', width: 15 },
      { key: 'projectName', title: '项目名称', width: 25 },
      { key: 'totalAEs', title: '总AE数', width: 10 },
      { key: 'mild', title: '轻度', width: 8 },
      { key: 'moderate', title: '中度', width: 8 },
      { key: 'severe', title: '重度', width: 8 },
      { key: 'serious', title: '严重', width: 8 },
      { key: 'active', title: '进行中', width: 10 },
      { key: 'resolved', title: '已解决', width: 10 },
      { key: 'fatal', title: '致死', width: 8 },
      { key: 'seriousRate', title: '严重率', width: 10 },
    ];

    const distributionColumns: ExcelColumn[] = [
      { key: 'severity', title: '严重程度', width: 15 },
      { key: 'count', title: '数量', width: 15 },
      { key: 'percentage', title: '占比', width: 15 },
    ];

    const trendColumns: ExcelColumn[] = [
      { key: 'month', title: '月份', width: 15 },
      { key: 'count', title: 'AE数量', width: 15 },
    ];

    const detailColumns: ExcelColumn[] = [
      { key: 'projectCode', title: '项目编号', width: 15 },
      { key: 'projectName', title: '项目名称', width: 25 },
      { key: 'siteName', title: '中心名称', width: 20 },
      { key: 'subjectId', title: '受试者ID', width: 15 },
      { key: 'eventName', title: '事件名称', width: 20 },
      { key: 'eventDate', title: '发生日期', width: 12 },
      { key: 'severity', title: '严重程度', width: 10 },
      { key: 'status', title: '状态', width: 10 },
      { key: 'description', title: '描述', width: 40 },
      { key: 'actionTaken', title: '采取措施', width: 30 },
      { key: 'outcome', title: '转归', width: 20 },
      { key: 'relatedToStudyDrug', title: '与药物相关', width: 12 },
      { key: 'reportedBy', title: '报告人', width: 15 },
      { key: 'reportedAt', title: '报告时间', width: 18 },
    ];

    const multipleSheets = [
      { data: distributionData, sheetName: '严重程度分布', columns: distributionColumns },
      { data: trendData, sheetName: '月度趋势', columns: trendColumns },
    ];

    if (detailData.length > 0) {
      multipleSheets.push({ data: detailData, sheetName: 'AE明细', columns: detailColumns });
    }

    const buffer = this.exportToExcel(
      summaryData,
      'AE统计概览',
      summaryColumns,
      multipleSheets
    );

    logger.info(`用户 ${user.email} 生成不良事件报表，包含 ${aes.length} 条AE记录`);
    return buffer;
  }

  async generateCustomReport(
    reportType: string,
    filters: ReportFilters,
    user: AuthenticatedUser
  ): Promise<Buffer> {
    switch (reportType) {
      case 'project-progress':
        return this.generateProjectProgressReport(filters, user);
      case 'budget':
        return this.generateBudgetReport(filters, user);
      case 'data-quality':
        return this.generateDataQualityReport(filters, user);
      case 'adverse-events':
        return this.generateAEReport(filters, user);
      default:
        throw new BadRequestError('不支持的报表类型');
    }
  }
}
