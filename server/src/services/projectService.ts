import type { Repository } from 'typeorm';
import type { Project } from '../entities/Project';
import type { Subject } from '../entities/Subject';
import type { CRFData } from '../entities/CRFData';
import type { DataQuery } from '../entities/DataQuery';
import type { AdverseEvent } from '../entities/AdverseEvent';
import type { Site } from '../entities/Site';
import type { ProjectSite } from '../entities/ProjectSite';
import { ProjectStatus, UserRole, AESeverity, SubjectStatus, CRFStatus, QueryStatus, TrialPhase } from '../entities/enums';
import type { RecruitmentPlan, ProjectStats, Criterion } from '../entities/types';
import { getAccessibleProjects, canModifyProject, canAccessProject } from '../utils/permission';
import { logger } from '../utils/logger';
import {
  NotFoundError,
  ForbiddenError,
  BadRequestError,
  ConflictError,
} from '../utils/asyncHandler';
import type { RecruitmentService } from './recruitmentService';

interface ProjectFilters {
  status?: ProjectStatus;
  trialPhase?: TrialPhase;
  search?: string;
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
}

interface CreateProjectData {
  name: string;
  code: string;
  sponsor: string;
  trialPhase: TrialPhase;
  startDate: Date;
  endDate: Date;
  targetEnrollment: number;
  budget: number;
  inclusionCriteria: Criterion[];
  exclusionCriteria: Criterion[];
  primaryInvestigatorId?: string;
  siteIds?: string[];
}

interface UpdateProjectData {
  name?: string;
  code?: string;
  sponsor?: string;
  trialPhase?: TrialPhase;
  status?: ProjectStatus;
  startDate?: Date;
  endDate?: Date;
  targetEnrollment?: number;
  budget?: number;
  inclusionCriteria?: Criterion[];
  exclusionCriteria?: Criterion[];
  primaryInvestigatorId?: string;
  siteIds?: string[];
}

interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
  projectIds?: string[];
  siteIds?: string[];
}

export class ProjectService {
  private projectRepository: Repository<Project>;
  private subjectRepository: Repository<Subject>;
  private crfDataRepository: Repository<CRFData>;
  private dataQueryRepository: Repository<DataQuery>;
  private adverseEventRepository: Repository<AdverseEvent>;
  private siteRepository: Repository<Site>;
  private projectSiteRepository: Repository<ProjectSite>;
  private recruitmentService: RecruitmentService;

  constructor(
    projectRepository: Repository<Project>,
    subjectRepository: Repository<Subject>,
    crfDataRepository: Repository<CRFData>,
    dataQueryRepository: Repository<DataQuery>,
    adverseEventRepository: Repository<AdverseEvent>,
    siteRepository: Repository<Site>,
    projectSiteRepository: Repository<ProjectSite>,
    recruitmentService: RecruitmentService
  ) {
    this.projectRepository = projectRepository;
    this.subjectRepository = subjectRepository;
    this.crfDataRepository = crfDataRepository;
    this.dataQueryRepository = dataQueryRepository;
    this.adverseEventRepository = adverseEventRepository;
    this.siteRepository = siteRepository;
    this.projectSiteRepository = projectSiteRepository;
    this.recruitmentService = recruitmentService;
  }

  async getAllProjects(filters: ProjectFilters, user: AuthenticatedUser) {
    const accessibleProjects = getAccessibleProjects(user);

    const queryBuilder = this.projectRepository
      .createQueryBuilder('project')
      .leftJoinAndSelect('project.investigators', 'investigators')
      .leftJoinAndSelect('project.sites', 'sites')
      .leftJoinAndSelect('project.projectSites', 'projectSites');

    if (accessibleProjects !== 'all') {
      if (accessibleProjects.length === 0) {
        return { data: [], total: 0, page: filters.page || 1, pageSize: filters.pageSize || 10, totalPages: 0 };
      }
      queryBuilder.where('project.id IN (:...projectIds)', { projectIds: accessibleProjects });
    }

    if (filters.status) {
      queryBuilder.andWhere('project.status = :status', { status: filters.status });
    }

    if (filters.trialPhase) {
      queryBuilder.andWhere('project.trialPhase = :trialPhase', { trialPhase: filters.trialPhase });
    }

    if (filters.search) {
      queryBuilder.andWhere(
        '(project.name LIKE :search OR project.code LIKE :search OR project.sponsor LIKE :search)',
        { search: `%${filters.search}%` }
      );
    }

    const sortBy = filters.sortBy || 'createdAt';
    const sortOrder = filters.sortOrder || 'DESC';
    queryBuilder.orderBy(`project.${sortBy}`, sortOrder);

    const page = filters.page || 1;
    const pageSize = filters.pageSize || 10;
    const skip = (page - 1) * pageSize;

    queryBuilder.skip(skip).take(pageSize);

    const [projects, total] = await queryBuilder.getManyAndCount();

    logger.info(`用户 ${user.email} 获取项目列表，共 ${total} 个项目`);

    return {
      data: projects,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async getProjectById(id: string, user: AuthenticatedUser): Promise<Project> {
    if (!canAccessProject(user, id)) {
      throw new ForbiddenError('无权访问该项目');
    }

    const project = await this.projectRepository
      .createQueryBuilder('project')
      .leftJoinAndSelect('project.investigators', 'investigators')
      .leftJoinAndSelect('project.sites', 'sites')
      .leftJoinAndSelect('project.projectSites', 'projectSites')
      .leftJoinAndSelect('project.subjects', 'subjects')
      .where('project.id = :id', { id })
      .getOne();

    if (!project) {
      throw new NotFoundError('项目不存在');
    }

    logger.info(`用户 ${user.email} 获取项目详情: ${project.name}`);

    return project;
  }

  async createProject(data: CreateProjectData, user: AuthenticatedUser): Promise<Project> {
    const existingProject = await this.projectRepository.findOne({
      where: { code: data.code },
    });

    if (existingProject) {
      throw new ConflictError('项目编号已存在');
    }

    if (data.startDate >= data.endDate) {
      throw new BadRequestError('开始日期必须早于结束日期');
    }

    if (data.targetEnrollment <= 0) {
      throw new BadRequestError('目标入组人数必须大于0');
    }

    const projectData: Partial<Project> = {
      name: data.name,
      code: data.code,
      sponsor: data.sponsor,
      trialPhase: data.trialPhase,
      startDate: new Date(data.startDate),
      endDate: new Date(data.endDate),
      targetEnrollment: data.targetEnrollment,
      budget: data.budget,
      inclusionCriteria: data.inclusionCriteria,
      exclusionCriteria: data.exclusionCriteria,
      primaryInvestigatorId: data.primaryInvestigatorId,
      status: ProjectStatus.PLANNING,
      currentEnrollment: 0,
      budgetUsed: 0,
    };

    const project = this.projectRepository.create(projectData as any);
    const savedProject = await this.projectRepository.save(project as any);

    if (data.siteIds && data.siteIds.length > 0) {
      const sites = await this.siteRepository.findByIds(data.siteIds);
      (savedProject as any).sites = sites;
      await this.projectRepository.save(savedProject as any);
    }

    logger.success(`用户 ${user.email} 创建项目: ${(savedProject as any).name}`);

    return savedProject as any as Project;
  }

  async updateProject(id: string, data: UpdateProjectData, user: AuthenticatedUser): Promise<Project> {
    if (!canModifyProject(user, id)) {
      throw new ForbiddenError('无权修改该项目');
    }

    const project = await this.projectRepository
      .createQueryBuilder('project')
      .leftJoinAndSelect('project.sites', 'sites')
      .where('project.id = :id', { id })
      .getOne();

    if (!project) {
      throw new NotFoundError('项目不存在');
    }

    if (data.code && data.code !== project.code) {
      const existingProject = await this.projectRepository.findOne({
        where: { code: data.code },
      });
      if (existingProject) {
        throw new ConflictError('项目编号已存在');
      }
    }

    if (data.startDate && data.endDate) {
      if (new Date(data.startDate) >= new Date(data.endDate)) {
        throw new BadRequestError('开始日期必须早于结束日期');
      }
    }

    if (data.targetEnrollment !== undefined && data.targetEnrollment <= 0) {
      throw new BadRequestError('目标入组人数必须大于0');
    }

    if (data.siteIds) {
      const sites = await this.siteRepository.findByIds(data.siteIds);
      project.sites = sites;
    }

    Object.assign(project, {
      ...data,
      startDate: data.startDate ? new Date(data.startDate) : project.startDate,
      endDate: data.endDate ? new Date(data.endDate) : project.endDate,
    });

    const updatedProject = await this.projectRepository.save(project);

    logger.success(`用户 ${user.email} 更新项目: ${updatedProject.name}`);

    return updatedProject;
  }

  async deleteProject(id: string, user: AuthenticatedUser): Promise<void> {
    if (user.role !== UserRole.ADMIN) {
      throw new ForbiddenError('只有管理员可以删除项目');
    }

    const project = await this.projectRepository.findOne({ where: { id } });
    if (!project) {
      throw new NotFoundError('项目不存在');
    }

    const subjectCount = await this.subjectRepository.count({ where: { projectId: id } });
    if (subjectCount > 0) {
      throw new BadRequestError('该项目下存在受试者数据，无法删除');
    }

    await this.projectRepository.delete(id);

    logger.success(`用户 ${user.email} 删除项目: ${project.name}`);
  }

  async generateRecruitmentPlan(projectId: string, user: AuthenticatedUser): Promise<RecruitmentPlan> {
    if (!canAccessProject(user, projectId)) {
      throw new ForbiddenError('无权访问该项目');
    }

    const project = await this.projectRepository
      .createQueryBuilder('project')
      .leftJoinAndSelect('project.sites', 'sites')
      .where('project.id = :id', { id: projectId })
      .getOne();

    if (!project) {
      throw new NotFoundError('项目不存在');
    }

    const plan = await this.recruitmentService.createRecruitmentPlan(project);

    project.recruitmentPlan = plan as any;
    await this.projectRepository.save(project);

    logger.success(`用户 ${user.email} 为项目 ${project.name} 生成招募方案`);

    return plan;
  }

  async getProjectStats(projectId: string, user: AuthenticatedUser): Promise<ProjectStats> {
    if (!canAccessProject(user, projectId)) {
      throw new ForbiddenError('无权访问该项目');
    }

    const project = await this.projectRepository.findOne({ where: { id: projectId } });
    if (!project) {
      throw new NotFoundError('项目不存在');
    }

    const subjects = await this.subjectRepository.find({
      where: { projectId },
      relations: ['site'],
    });

    const enrolledSubjects = subjects.filter(s => s.status === SubjectStatus.ENROLLED || s.status === SubjectStatus.ACTIVE || s.status === SubjectStatus.COMPLETED);
    const enrollmentPercentage = project.targetEnrollment > 0
      ? Math.round((enrolledSubjects.length / project.targetEnrollment) * 100)
      : 0;

    let projectedCompletionDate: Date | null = null;
    if (enrolledSubjects.length > 0 && project.startDate) {
      const daysSinceStart = Math.floor(
        (new Date().getTime() - new Date(project.startDate).getTime()) / (1000 * 60 * 60 * 24)
      );
      const enrollmentRate = enrolledSubjects.length / Math.max(daysSinceStart, 1);
      const remainingSubjects = project.targetEnrollment - enrolledSubjects.length;
      const remainingDays = Math.ceil(remainingSubjects / enrollmentRate);
      projectedCompletionDate = new Date();
      projectedCompletionDate.setDate(projectedCompletionDate.getDate() + remainingDays);
    }

    const crfDataList = await this.crfDataRepository.find({
      where: { project: { id: projectId } },
      relations: ['queries'],
    });

    const completedCRFs = crfDataList.filter(crf => crf.status === CRFStatus.VERIFIED || crf.status === CRFStatus.LOCKED).length;
    const pendingQueries = await this.dataQueryRepository.count({
      where: { status: QueryStatus.PENDING },
    });

    const crfPercentage = crfDataList.length > 0
      ? Math.round((completedCRFs / crfDataList.length) * 100)
      : 0;

    const projectSites = await this.projectSiteRepository
      .createQueryBuilder('ps')
      .leftJoinAndSelect('ps.site', 'site')
      .where('ps.projectId = :projectId', { projectId })
      .getMany();

    const sitePerformance = projectSites.map(ps => {
      const siteSubjects = subjects.filter(s => s.siteId === ps.siteId);
      const siteEnrolled = siteSubjects.filter(s =>
        s.status === SubjectStatus.ENROLLED || s.status === SubjectStatus.ACTIVE || s.status === SubjectStatus.COMPLETED
      ).length;
      const siteTarget = ps.targetEnrollment || Math.ceil(project.targetEnrollment / projectSites.length);
      return {
        siteId: ps.siteId,
        siteName: ps.site?.name || '未知中心',
        enrollmentTarget: siteTarget,
        currentEnrollment: siteEnrolled,
        percentage: siteTarget > 0 ? Math.round((siteEnrolled / siteTarget) * 100) : 0,
      };
    });

    const adverseEvents = await this.adverseEventRepository.find({
      where: { projectId },
    });

    const aeStats = {
      total: adverseEvents.length,
      mild: adverseEvents.filter(ae => ae.severity === AESeverity.MILD).length,
      moderate: adverseEvents.filter(ae => ae.severity === AESeverity.MODERATE).length,
      severe: adverseEvents.filter(ae => ae.severity === AESeverity.SEVERE).length,
      serious: adverseEvents.filter(ae => ae.severity === AESeverity.SERIOUS).length,
    };

    const budgetPercentage = project.budget > 0
      ? Math.round((project.budgetUsed / project.budget) * 100)
      : 0;

    const stats: ProjectStats = {
      projectId: project.id,
      projectName: project.name,
      enrollment: {
        target: project.targetEnrollment,
        current: enrolledSubjects.length,
        percentage: enrollmentPercentage,
        projectedCompletionDate,
      },
      dataCompletion: {
        expectedForms: crfDataList.length || project.targetEnrollment * 5,
        completedForms: completedCRFs,
        percentage: crfPercentage,
        pendingQueries,
      },
      sitePerformance,
      adverseEvents: aeStats,
      budget: {
        total: project.budget,
        used: project.budgetUsed,
        percentage: budgetPercentage,
      },
    };

    logger.info(`用户 ${user.email} 获取项目统计: ${project.name}`);

    return stats;
  }
}
