import { v4 as uuidv4 } from 'uuid';
import type { Repository } from 'typeorm';
import type { Project } from '../entities/Project';
import type { Site } from '../entities/Site';
import { TrialPhase } from '../entities/enums';
import type {
  RecruitmentPlan,
  SiteAllocation,
  RecruitmentChannel,
  RecruitmentMilestone,
  Criterion,
} from '../entities/types';
import { logger } from '../utils/logger';
import { BadRequestError, NotFoundError } from '../utils/asyncHandler';

const BASE_ENROLLMENT_RATE = {
  [TrialPhase.I]: 0.8,
  [TrialPhase.II]: 1.2,
  [TrialPhase.III]: 1.5,
  [TrialPhase.IV]: 2.0,
  [TrialPhase.BE]: 1.8,
};

const SCREEN_FAILURE_RATE = 0.3;
const PRE_SCREENING_DAYS = 14;
const SCREENING_PERIOD_DAYS = 28;
const POST_ENROLLMENT_BUFFER_DAYS = 14;

interface RecruitmentChannelConfig {
  name: string;
  description: string;
  baseReach: number;
  baseCost: number;
  applicablePhases: TrialPhase[];
}

const RECRUITMENT_CHANNELS: RecruitmentChannelConfig[] = [
  {
    name: '医院门诊招募',
    description: '通过合作医院的门诊和住院部门直接招募符合条件的患者',
    baseReach: 500,
    baseCost: 5000,
    applicablePhases: [TrialPhase.I, TrialPhase.II, TrialPhase.III, TrialPhase.IV, TrialPhase.BE],
  },
  {
    name: '患者协会合作',
    description: '与相关疾病的患者协会、病友团体建立合作关系',
    baseReach: 300,
    baseCost: 8000,
    applicablePhases: [TrialPhase.II, TrialPhase.III, TrialPhase.IV],
  },
  {
    name: '社交媒体推广',
    description: '通过微信、微博、抖音等社交媒体平台发布招募信息',
    baseReach: 2000,
    baseCost: 15000,
    applicablePhases: [TrialPhase.II, TrialPhase.III, TrialPhase.IV, TrialPhase.BE],
  },
  {
    name: '专业医学网站',
    description: '在丁香园、好大夫等专业医学平台发布招募广告',
    baseReach: 800,
    baseCost: 12000,
    applicablePhases: [TrialPhase.II, TrialPhase.III, TrialPhase.IV],
  },
  {
    name: '转诊网络',
    description: '建立基层医院和社区卫生服务中心的转诊渠道',
    baseReach: 400,
    baseCost: 6000,
    applicablePhases: [TrialPhase.II, TrialPhase.III, TrialPhase.IV],
  },
  {
    name: '健康体检中心',
    description: '与体检中心合作，从体检人群中筛选潜在受试者',
    baseReach: 600,
    baseCost: 10000,
    applicablePhases: [TrialPhase.I, TrialPhase.BE],
  },
  {
    name: '患者数据库',
    description: '利用医院HIS系统和患者数据库进行精准匹配',
    baseReach: 1000,
    baseCost: 8000,
    applicablePhases: [TrialPhase.II, TrialPhase.III, TrialPhase.IV],
  },
  {
    name: '纸质海报宣传',
    description: '在医院公告栏、社区中心等场所张贴招募海报',
    baseReach: 200,
    baseCost: 2000,
    applicablePhases: [TrialPhase.I, TrialPhase.II, TrialPhase.III, TrialPhase.IV, TrialPhase.BE],
  },
];

export class RecruitmentService {
  private siteRepository: Repository<Site>;

  constructor(siteRepository: Repository<Site>) {
    this.siteRepository = siteRepository;
  }

  calculateRecruitmentDuration(targetEnrollment: number, siteCount: number, trialPhase: TrialPhase): number {
    if (targetEnrollment <= 0) {
      throw new BadRequestError('目标入组人数必须大于0');
    }
    if (siteCount <= 0) {
      throw new BadRequestError('中心数量必须大于0');
    }

    const baseRate = BASE_ENROLLMENT_RATE[trialPhase] || 1.0;
    const adjustedRate = baseRate * (1 + Math.log(siteCount) / Math.log(10));
    const adjustedTarget = targetEnrollment * (1 + SCREEN_FAILURE_RATE);
    const durationWeeks = Math.ceil(adjustedTarget / (adjustedRate * siteCount));
    const durationDays = durationWeeks * 7 + PRE_SCREENING_DAYS + SCREENING_PERIOD_DAYS + POST_ENROLLMENT_BUFFER_DAYS;

    logger.debug(`招募周期计算: 目标入组=${targetEnrollment}, 中心数=${siteCount}, 试验阶段=${trialPhase}, 预计周期=${durationDays}天`);

    return Math.max(durationDays, 30);
  }

  async generateSiteAllocation(project: Project, sites: Site[]): Promise<SiteAllocation[]> {
    if (!sites || sites.length === 0) {
      throw new BadRequestError('至少需要一个研究中心');
    }

    const targetEnrollment = project.targetEnrollment;
    const siteCount = sites.length;
    const baseAllocation = Math.floor(targetEnrollment / siteCount);
    const remainder = targetEnrollment % siteCount;

    const sitePerformanceFactors = [1.2, 1.1, 1.0, 0.95, 0.9];

    const allocations: SiteAllocation[] = sites.map((site, index) => {
      const performanceFactor = sitePerformanceFactors[index % sitePerformanceFactors.length];
      let allocation = Math.round(baseAllocation * performanceFactor);

      if (index < remainder) {
        allocation += 1;
      }

      const siteDuration = this.calculateRecruitmentDuration(
        allocation,
        1,
        project.trialPhase
      );

      return {
        siteId: site.id,
        siteName: site.name,
        targetEnrollment: allocation,
        estimatedDurationDays: siteDuration,
      };
    });

    const totalAllocated = allocations.reduce((sum, a) => sum + a.targetEnrollment, 0);
    if (totalAllocated !== targetEnrollment) {
      const diff = targetEnrollment - totalAllocated;
      allocations[0].targetEnrollment += diff;
    }

    logger.debug(`中心分配生成: 总目标=${targetEnrollment}, 实际分配=${allocations.reduce((s, a) => s + a.targetEnrollment, 0)}`);

    return allocations;
  }

  generateRecruitmentChannels(project: Project): RecruitmentChannel[] {
    const targetEnrollment = project.targetEnrollment;
    const trialPhase = project.trialPhase;

    const applicableChannels = RECRUITMENT_CHANNELS.filter(channel =>
      channel.applicablePhases.includes(trialPhase)
    );

    const scaleFactor = Math.min(Math.max(targetEnrollment / 100, 0.5), 3);

    const channels: RecruitmentChannel[] = applicableChannels
      .slice(0, Math.min(5, applicableChannels.length))
      .map(channel => ({
        name: channel.name,
        description: channel.description,
        estimatedReach: Math.round(channel.baseReach * scaleFactor),
        cost: Math.round(channel.baseCost * scaleFactor),
      }));

    const hospitalChannel = channels.find(c => c.name === '医院门诊招募');
    if (!hospitalChannel) {
      channels.unshift({
        name: '医院门诊招募',
        description: '通过合作医院的门诊和住院部门直接招募符合条件的患者',
        estimatedReach: Math.round(500 * scaleFactor),
        cost: Math.round(5000 * scaleFactor),
      });
    }

    logger.debug(`招募渠道生成: 共 ${channels.length} 个渠道, 预计覆盖 ${channels.reduce((s, c) => s + c.estimatedReach, 0)} 人`);

    return channels;
  }

  generateRecruitmentMilestones(project: Project): RecruitmentMilestone[] {
    const startDate = new Date(project.startDate);
    const totalDays = this.calculateRecruitmentDuration(
      project.targetEnrollment,
      project.sites?.length || 3,
      project.trialPhase
    );
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + totalDays);

    const milestones: RecruitmentMilestone[] = [];

    milestones.push({
      name: '方案启动',
      date: new Date(startDate),
      description: '完成伦理审查、中心启动、人员培训',
    });

    const siteInitDate = new Date(startDate);
    siteInitDate.setDate(siteInitDate.getDate() + 14);
    milestones.push({
      name: '中心启动完成',
      date: siteInitDate,
      description: '所有研究中心完成启动，具备入组条件',
    });

    const firstPatientDate = new Date(startDate);
    firstPatientDate.setDate(firstPatientDate.getDate() + 28);
    milestones.push({
      name: '首例入组',
      date: firstPatientDate,
      description: '完成首例受试者筛选和入组',
    });

    const twentyFivePercentDate = new Date(startDate);
    twentyFivePercentDate.setDate(twentyFivePercentDate.getDate() + Math.round(totalDays * 0.25));
    milestones.push({
      name: '25%入组完成',
      date: twentyFivePercentDate,
      description: `完成 ${Math.round(project.targetEnrollment * 0.25)} 例受试者入组`,
    });

    const fiftyPercentDate = new Date(startDate);
    fiftyPercentDate.setDate(fiftyPercentDate.getDate() + Math.round(totalDays * 0.5));
    milestones.push({
      name: '50%入组完成',
      date: fiftyPercentDate,
      description: `完成 ${Math.round(project.targetEnrollment * 0.5)} 例受试者入组，进行期中分析`,
    });

    const seventyFivePercentDate = new Date(startDate);
    seventyFivePercentDate.setDate(seventyFivePercentDate.getDate() + Math.round(totalDays * 0.75));
    milestones.push({
      name: '75%入组完成',
      date: seventyFivePercentDate,
      description: `完成 ${Math.round(project.targetEnrollment * 0.75)} 例受试者入组`,
    });

    const oneHundredPercentDate = new Date(startDate);
    oneHundredPercentDate.setDate(oneHundredPercentDate.getDate() + totalDays);
    milestones.push({
      name: '100%入组完成',
      date: oneHundredPercentDate,
      description: `完成全部 ${project.targetEnrollment} 例受试者入组`,
    });

    const closeoutDate = new Date(oneHundredPercentDate);
    closeoutDate.setDate(closeoutDate.getDate() + 30);
    milestones.push({
      name: '招募结束',
      date: closeoutDate,
      description: '完成所有受试者随访，数据库锁定',
    });

    logger.debug(`招募里程碑生成: 共 ${milestones.length} 个里程碑节点`);

    return milestones;
  }

  async createRecruitmentPlan(project: Project): Promise<RecruitmentPlan> {
    if (!project) {
      throw new NotFoundError('项目不存在');
    }

    if (!project.inclusionCriteria || project.inclusionCriteria.length === 0) {
      throw new BadRequestError('请先设置入排标准');
    }

    if (!project.targetEnrollment || project.targetEnrollment <= 0) {
      throw new BadRequestError('请设置有效的目标入组人数');
    }

    let sites: Site[] = [];
    if (project.sites && project.sites.length > 0) {
      sites = project.sites;
    } else {
      sites = await this.siteRepository.find({
        take: 5,
        order: { createdAt: 'DESC' },
      });
    }

    if (sites.length === 0) {
      throw new BadRequestError('没有可用的研究中心，请先添加中心');
    }

    const estimatedDurationDays = this.calculateRecruitmentDuration(
      project.targetEnrollment,
      sites.length,
      project.trialPhase
    );

    const startDate = new Date(project.startDate);
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + estimatedDurationDays);

    const siteAllocations = await this.generateSiteAllocation(project, sites);
    const channels = this.generateRecruitmentChannels(project);
    const milestones = this.generateRecruitmentMilestones(project);

    const plan: RecruitmentPlan = {
      id: uuidv4(),
      projectId: project.id,
      generatedAt: new Date(),
      targetEnrollment: project.targetEnrollment,
      estimatedDurationDays,
      startDate,
      endDate,
      siteAllocations,
      channels,
      milestones,
      inclusionCriteria: project.inclusionCriteria as Criterion[],
      exclusionCriteria: project.exclusionCriteria as Criterion[],
    };

    logger.success(`招募方案生成完成: 项目ID=${project.id}, 预计周期=${estimatedDurationDays}天, 目标入组=${project.targetEnrollment}`);

    return plan;
  }
}
