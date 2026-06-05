import * as bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import dayjs from 'dayjs';
import { generateCompleteCRFData, calculateBaselineDiff, CRFFormData } from './sampleCRFData';
import {
  UserRole,
  UserStatus,
  SiteStatus,
  TrialPhase,
  ProjectStatus,
  ProjectSiteStatus,
  CriterionType,
  SubjectStatus,
  Gender,
  TreatmentGroup,
  ConsentStatus,
  VisitStatus,
  VisitType,
  DrugStatus,
  DispenseStatus,
  RequestStatus,
  CRFStatus,
  QueryStatus,
  AESeverity,
  AEStatus,
  ReviewDecision,
} from '../entities/enums';
import { Criterion } from '../entities/types';
import { Site } from '../entities/Site';
import { Project } from '../entities/Project';
import { User } from '../entities/User';
import { ProjectSite } from '../entities/ProjectSite';
import { Subject } from '../entities/Subject';
import { InformedConsent } from '../entities/InformedConsent';
import { Randomization } from '../entities/Randomization';
import { Visit } from '../entities/Visit';
import { DrugBatch } from '../entities/DrugBatch';
import { DrugDispense } from '../entities/DrugDispense';
import { RestockRequest } from '../entities/RestockRequest';
import { CRFData } from '../entities/CRFData';
import { DataQuery } from '../entities/DataQuery';
import { AdverseEvent } from '../entities/AdverseEvent';
import { EthicsReview } from '../entities/EthicsReview';

const SALT_ROUNDS = 10;

export interface SeedData {
  users: User[];
  sites: Site[];
  projects: Project[];
  projectSites: ProjectSite[];
  subjects: Subject[];
  informedConsents: InformedConsent[];
  randomizations: Randomization[];
  visits: Visit[];
  drugBatches: DrugBatch[];
  drugDispenses: DrugDispense[];
  restockRequests: RestockRequest[];
  crfData: CRFData[];
  dataQueries: DataQuery[];
  adverseEvents: AdverseEvent[];
  ethicsReviews: EthicsReview[];
  systemLogs: SystemLog[];
}

export interface SystemLog {
  id: string;
  userId: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  ipAddress: string;
  userAgent: string;
  createdAt: Date;
}

export const generateUsers = async (): Promise<User[]> => {
  const hashedPassword = await bcrypt.hash('password123', SALT_ROUNDS);
  const now = new Date();

  return [
    {
      id: uuidv4(),
      name: '张医生',
      email: 'zhang.yisheng@hospital.com',
      password: hashedPassword,
      role: UserRole.INVESTIGATOR,
      siteId: null,
      status: UserStatus.ACTIVE,
      createdAt: now,
      updatedAt: now,
      projects: [],
      assignedSites: [],
    } as User,
    {
      id: uuidv4(),
      name: '李监查员',
      email: 'li.jiancha@cro.com',
      password: hashedPassword,
      role: UserRole.MONITOR,
      siteId: null,
      status: UserStatus.ACTIVE,
      createdAt: now,
      updatedAt: now,
      projects: [],
      assignedSites: [],
    } as User,
    {
      id: uuidv4(),
      name: '王伦理委员',
      email: 'wang.lunli@irb.com',
      password: hashedPassword,
      role: UserRole.ETHICS,
      siteId: null,
      status: UserStatus.ACTIVE,
      createdAt: now,
      updatedAt: now,
      projects: [],
      assignedSites: [],
    } as User,
    {
      id: uuidv4(),
      name: '赵管理员',
      email: 'zhao.admin@hospital.com',
      password: hashedPassword,
      role: UserRole.ADMIN,
      siteId: null,
      status: UserStatus.ACTIVE,
      createdAt: now,
      updatedAt: now,
      projects: [],
      assignedSites: [],
    } as User,
  ];
};

export const generateSites = (): Site[] => {
  const now = new Date();
  const sitesData = [
    { code: 'BJ-001', name: '北京协和医院', address: '北京市东城区帅府园1号', contact: '李主任', phone: '010-69156114' },
    { code: 'SH-001', name: '上海瑞金医院', address: '上海市黄浦区瑞金二路197号', contact: '王主任', phone: '021-64370045' },
    { code: 'GZ-001', name: '广州中山医院', address: '广州市越秀区中山二路58号', contact: '张主任', phone: '020-87332200' },
    { code: 'CD-001', name: '成都华西医院', address: '成都市武侯区国学巷37号', contact: '刘主任', phone: '028-85422114' },
    { code: 'WH-001', name: '武汉同济医院', address: '武汉市硚口区解放大道1095号', contact: '陈主任', phone: '027-83662688' },
  ];

  return sitesData.map(site => ({
    id: uuidv4(),
    ...site,
    status: SiteStatus.ACTIVE,
    createdAt: now,
    updatedAt: now,
    projectSites: [],
    subjects: [],
    restockRequests: [],
    adverseEvents: [],
    randomizations: [],
  } as Site));
};

const generateCriteria = (projectType: string): { inclusion: Criterion[]; exclusion: Criterion[] } => {
  const inclusionCriteria: Criterion[] = [
    {
      id: uuidv4(),
      type: CriterionType.INCLUSION,
      category: '年龄',
      description: '年龄在18-75岁之间',
      field: 'age',
      operator: 'between',
      value: [18, 75],
      weight: 10,
    },
    {
      id: uuidv4(),
      type: CriterionType.INCLUSION,
      category: '诊断',
      description: `符合${projectType}诊断标准`,
      field: 'diagnosis',
      operator: 'equals',
      value: projectType,
      weight: 15,
    },
    {
      id: uuidv4(),
      type: CriterionType.INCLUSION,
      category: '签署知情同意书',
      description: '自愿签署知情同意书',
      field: 'informedConsent',
      operator: 'equals',
      value: true,
      weight: 10,
    },
    {
      id: uuidv4(),
      type: CriterionType.INCLUSION,
      category: 'ECOG评分',
      description: 'ECOG体力状况评分0-1分',
      field: 'ecogScore',
      operator: 'between',
      value: [0, 1],
      weight: 8,
    },
    {
      id: uuidv4(),
      type: CriterionType.INCLUSION,
      category: '预期生存期',
      description: '预期生存期≥3个月',
      field: 'expectedSurvival',
      operator: 'gte',
      value: 90,
      weight: 8,
    },
  ];

  const exclusionCriteria: Criterion[] = [
    {
      id: uuidv4(),
      type: CriterionType.EXCLUSION,
      category: '妊娠哺乳',
      description: '妊娠或哺乳期妇女',
      field: 'pregnancy',
      operator: 'equals',
      value: true,
      weight: 20,
    },
    {
      id: uuidv4(),
      type: CriterionType.EXCLUSION,
      category: '严重疾病',
      description: '严重心、肝、肾功能不全',
      field: 'organFunction',
      operator: 'equals',
      value: 'impaired',
      weight: 15,
    },
    {
      id: uuidv4(),
      type: CriterionType.EXCLUSION,
      category: '过敏史',
      description: '对试验药物或同类药物过敏',
      field: 'drugAllergy',
      operator: 'equals',
      value: true,
      weight: 15,
    },
    {
      id: uuidv4(),
      type: CriterionType.EXCLUSION,
      category: '其他试验',
      description: '3个月内参加过其他临床试验',
      field: 'otherTrial',
      operator: 'equals',
      value: true,
      weight: 10,
    },
    {
      id: uuidv4(),
      type: CriterionType.EXCLUSION,
      category: '药物滥用',
      description: '有药物或酒精滥用史',
      field: 'substanceAbuse',
      operator: 'equals',
      value: true,
      weight: 10,
    },
  ];

  return { inclusion: inclusionCriteria, exclusion: exclusionCriteria };
};

export const generateProjects = (): Project[] => {
  const now = new Date();
  const projectsData = [
    {
      name: '抗肿瘤新药X的III期临床试验',
      code: 'ANTI-CANCER-III-001',
      sponsor: '创新药业有限公司',
      trialPhase: TrialPhase.III,
      status: ProjectStatus.ACTIVE,
      startDate: dayjs().subtract(6, 'month').toDate(),
      endDate: dayjs().add(18, 'month').toDate(),
      targetEnrollment: 100,
      currentEnrollment: 87,
      budget: 5000000,
      budgetUsed: 3250000,
      projectType: '晚期非小细胞肺癌',
    },
    {
      name: '糖尿病新药Y的II期临床试验',
      code: 'DIABETES-II-001',
      sponsor: '健康制药股份有限公司',
      trialPhase: TrialPhase.II,
      status: ProjectStatus.ACTIVE,
      startDate: dayjs().subtract(4, 'month').toDate(),
      endDate: dayjs().add(12, 'month').toDate(),
      targetEnrollment: 50,
      currentEnrollment: 24,
      budget: 2500000,
      budgetUsed: 1100000,
      projectType: 'II型糖尿病',
    },
    {
      name: '高血压仿制药Z的生物等效性试验',
      code: 'HYPERTENSION-BE-001',
      sponsor: '仿制药科技有限公司',
      trialPhase: TrialPhase.BE,
      status: ProjectStatus.COMPLETED,
      startDate: dayjs().subtract(12, 'month').toDate(),
      endDate: dayjs().subtract(1, 'month').toDate(),
      targetEnrollment: 30,
      currentEnrollment: 30,
      budget: 800000,
      budgetUsed: 780000,
      projectType: '原发性高血压',
    },
  ];

  return projectsData.map(project => {
    const { inclusion, exclusion } = generateCriteria(project.projectType);
    return {
      id: uuidv4(),
      name: project.name,
      code: project.code,
      sponsor: project.sponsor,
      trialPhase: project.trialPhase,
      status: project.status,
      startDate: project.startDate,
      endDate: project.endDate,
      targetEnrollment: project.targetEnrollment,
      currentEnrollment: project.currentEnrollment,
      budget: project.budget,
      budgetUsed: project.budgetUsed,
      inclusionCriteria: inclusion,
      exclusionCriteria: exclusion,
      recruitmentPlan: null,
      primaryInvestigatorId: null,
      createdAt: now,
      updatedAt: now,
      sites: [],
      investigators: [],
      subjects: [],
      projectSites: [],
      informedConsents: [],
      randomizations: [],
      visits: [],
      drugBatches: [],
      crfData: [],
      adverseEvents: [],
    } as Project;
  });
};

export const generateProjectSites = (projects: Project[], sites: Site[]): ProjectSite[] => {
  const now = new Date();
  
  return [
    {
      id: uuidv4(),
      projectId: projects[0].id,
      siteId: sites[0].id,
      targetEnrollment: 40,
      currentEnrollment: 35,
      status: ProjectSiteStatus.ACTIVE,
      createdAt: now,
      updatedAt: now,
      project: projects[0],
      site: sites[0],
    },
    {
      id: uuidv4(),
      projectId: projects[0].id,
      siteId: sites[1].id,
      targetEnrollment: 35,
      currentEnrollment: 32,
      status: ProjectSiteStatus.ACTIVE,
      createdAt: now,
      updatedAt: now,
      project: projects[0],
      site: sites[1],
    },
    {
      id: uuidv4(),
      projectId: projects[1].id,
      siteId: sites[0].id,
      targetEnrollment: 25,
      currentEnrollment: 12,
      status: ProjectSiteStatus.ACTIVE,
      createdAt: now,
      updatedAt: now,
      project: projects[1],
      site: sites[0],
    },
    {
      id: uuidv4(),
      projectId: projects[1].id,
      siteId: sites[2].id,
      targetEnrollment: 25,
      currentEnrollment: 12,
      status: ProjectSiteStatus.ACTIVE,
      createdAt: now,
      updatedAt: now,
      project: projects[1],
      site: sites[2],
    },
    {
      id: uuidv4(),
      projectId: projects[2].id,
      siteId: sites[3].id,
      targetEnrollment: 15,
      currentEnrollment: 15,
      status: ProjectSiteStatus.COMPLETED,
      createdAt: now,
      updatedAt: now,
      project: projects[2],
      site: sites[3],
    },
    {
      id: uuidv4(),
      projectId: projects[2].id,
      siteId: sites[4].id,
      targetEnrollment: 15,
      currentEnrollment: 15,
      status: ProjectSiteStatus.COMPLETED,
      createdAt: now,
      updatedAt: now,
      project: projects[2],
      site: sites[4],
    },
  ];
};

const firstNames = ['王', '李', '张', '刘', '陈', '杨', '黄', '赵', '周', '吴'];
const lastNames = ['伟', '芳', '娜', '敏', '静', '强', '磊', '洋', '艳', '涛'];

const generateRandomName = (): string => {
  const firstName = firstNames[Math.floor(Math.random() * firstNames.length)];
  const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
  return firstName + lastName;
};

const generatePhone = (): string => {
  const prefix = ['138', '139', '158', '159', '188', '189'];
  const pre = prefix[Math.floor(Math.random() * prefix.length)];
  const suffix = Math.floor(Math.random() * 100000000).toString().padStart(8, '0');
  return pre + suffix;
};

const generateBirthDate = (minAge: number = 18, maxAge: number = 75): Date => {
  const age = Math.floor(Math.random() * (maxAge - minAge + 1)) + minAge;
  return dayjs().subtract(age, 'year').subtract(Math.floor(Math.random() * 365), 'day').toDate();
};

const calculateAge = (birthDate: Date): number => {
  return dayjs().diff(birthDate, 'year');
};

export const generateSubjects = (projects: Project[], sites: Site[], projectSites: ProjectSite[]): Subject[] => {
  const now = new Date();
  const subjects: Subject[] = [];
  
  const subjectDistribution = [
    { projectIndex: 0, siteIndex: 0, count: 4 },
    { projectIndex: 0, siteIndex: 1, count: 3 },
    { projectIndex: 1, siteIndex: 0, count: 3 },
  ];

  let patientIdCounter = 1;

  subjectDistribution.forEach(dist => {
    const project = projects[dist.projectIndex];
    const site = sites[dist.siteIndex];
    
    for (let i = 0; i < dist.count; i++) {
      const gender = Math.random() > 0.5 ? Gender.MALE : Gender.FEMALE;
      const birthDate = generateBirthDate();
      const screeningDate = dayjs(project.startDate).add(Math.floor(Math.random() * 120), 'day').toDate();
      const isEnrolled = Math.random() > 0.2;
      const enrollmentDate = isEnrolled ? dayjs(screeningDate).add(7 + Math.floor(Math.random() * 14), 'day').toDate() : null;
      
      subjects.push({
        id: uuidv4(),
        patientId: `P${String(patientIdCounter++).padStart(4, '0')}`,
        name: generateRandomName(),
        gender,
        birthDate,
        age: calculateAge(birthDate),
        phone: generatePhone(),
        projectId: project.id,
        siteId: site.id,
        status: isEnrolled ? (Math.random() > 0.3 ? SubjectStatus.ACTIVE : SubjectStatus.COMPLETED) : SubjectStatus.SCREENING,
        screeningDate,
        enrollmentDate,
        randomizationId: null,
        treatmentGroup: null,
        matchScore: parseFloat((0.7 + Math.random() * 0.3).toFixed(2)),
        createdAt: now,
        updatedAt: now,
        project,
        site,
        visits: [],
        crfData: [],
        adverseEvents: [],
        informedConsent: {} as InformedConsent,
        randomization: {} as Randomization,
      } as Subject);
    }
  });

  return subjects;
};

export const generateInformedConsents = (subjects: Subject[], projects: Project[]): InformedConsent[] => {
  const now = new Date();
  
  return subjects.map(subject => {
    const project = projects.find(p => p.id === subject.projectId)!;
    const signedDate = subject.screeningDate 
      ? dayjs(subject.screeningDate).add(Math.floor(Math.random() * 3), 'day').toDate()
      : null;
    
    return {
      id: uuidv4(),
      subjectId: subject.id,
      projectId: project.id,
      templateVersion: 'v1.0',
      signedDate,
      witness: '护士' + generateRandomName(),
      status: signedDate ? ConsentStatus.SIGNED : ConsentStatus.PENDING,
      documentUrl: `/documents/icf/${subject.id}.pdf`,
      createdAt: now,
      updatedAt: now,
      subject,
      project,
    } as InformedConsent;
  });
};

export const generateRandomizations = (subjects: Subject[], projects: Project[], sites: Site[], drugBatches: DrugBatch[]): Randomization[] => {
  const now = new Date();
  const randomizations: Randomization[] = [];
  
  const enrolledSubjects = subjects.filter(s => s.status !== SubjectStatus.SCREENING);
  
  const blockSize = 4;
  let blockNumber = 1;
  let positionInBlock = 0;
  const blockSequence: TreatmentGroup[] = [];

  enrolledSubjects.forEach((subject, index) => {
    if (positionInBlock === 0 || positionInBlock >= blockSize) {
      const experimental = Array(blockSize / 2).fill(TreatmentGroup.EXPERIMENTAL);
      const control = Array(blockSize / 2).fill(TreatmentGroup.CONTROL);
      const shuffled = [...experimental, ...control].sort(() => Math.random() - 0.5);
      blockSequence.length = 0;
      blockSequence.push(...shuffled);
      blockNumber = Math.floor(index / blockSize) + 1;
      positionInBlock = 0;
    }

    const treatmentGroup = blockSequence[positionInBlock];
    const projectDrugBatches = drugBatches.filter(db => 
      db.projectId === subject.projectId && 
      db.drugName.includes(treatmentGroup === TreatmentGroup.EXPERIMENTAL ? '试验' : '对照')
    );
    const assignedBatch = projectDrugBatches.length > 0 ? projectDrugBatches[positionInBlock % projectDrugBatches.length] : null;

    const randomization: Randomization = {
      id: uuidv4(),
      subjectId: subject.id,
      projectId: subject.projectId,
      siteId: subject.siteId,
      randomNumber: `R${String(index + 1).padStart(6, '0')}`,
      treatmentGroup,
      blockNumber,
      randomizationDate: subject.enrollmentDate 
        ? dayjs(subject.enrollmentDate).add(1, 'day').toDate()
        : new Date(),
      drugBatchId: assignedBatch ? assignedBatch.id : null,
      createdAt: now,
      updatedAt: now,
      subject,
      project: projects.find(p => p.id === subject.projectId)!,
      site: sites.find(s => s.id === subject.siteId)!,
      drugBatch: assignedBatch,
    };

    subject.randomizationId = randomization.id;
    subject.treatmentGroup = treatmentGroup;
    randomizations.push(randomization);
    positionInBlock++;
  });

  return randomizations;
};

export const generateVisits = (subjects: Subject[], projects: Project[]): Visit[] => {
  const now = new Date();
  const visits: Visit[] = [];
  
  const visitTypes = [
    { type: VisitType.SCREENING, name: '筛查期', number: 0 },
    { type: VisitType.BASELINE, name: '基线期', number: 1 },
    { type: VisitType.TREATMENT, name: '治疗期1', number: 2 },
  ];

  subjects.forEach(subject => {
    const project = projects.find(p => p.id === subject.projectId)!;
    const baseDate = subject.screeningDate || project.startDate;

    visitTypes.forEach((visitInfo, index) => {
      const plannedDate = dayjs(baseDate).add(index * 14, 'day').toDate();
      const isCompleted = subject.status !== SubjectStatus.SCREENING || index === 0;
      const actualDate = isCompleted ? plannedDate : null;

      visits.push({
        id: uuidv4(),
        subjectId: subject.id,
        projectId: project.id,
        visitNumber: visitInfo.number,
        visitName: visitInfo.name,
        plannedDate,
        actualDate,
        status: isCompleted ? VisitStatus.COMPLETED : VisitStatus.SCHEDULED,
        visitType: visitInfo.type,
        createdAt: now,
        updatedAt: now,
        subject,
        project,
        drugDispenses: [],
        crfData: [],
      } as Visit);
    });
  });

  return visits;
};

export const generateDrugBatches = (projects: Project[]): DrugBatch[] => {
  const now = new Date();
  const batches: DrugBatch[] = [];

  const batchConfigs = [
    { projectIdx: 0, type: '试验药', prefix: 'EXP', expiryDays: 365, quantity: 200 },
    { projectIdx: 0, type: '试验药', prefix: 'EXP', expiryDays: 180, quantity: 150 },
    { projectIdx: 0, type: '试验药', prefix: 'EXP', expiryDays: 30, quantity: 50 },
    { projectIdx: 0, type: '对照药', prefix: 'CTL', expiryDays: 365, quantity: 200 },
    { projectIdx: 0, type: '对照药', prefix: 'CTL', expiryDays: 180, quantity: 150 },
    { projectIdx: 0, type: '对照药', prefix: 'CTL', expiryDays: 30, quantity: 50 },
  ];

  batchConfigs.forEach((config, index) => {
    const project = projects[config.projectIdx];
    const productionDate = dayjs().subtract(60 + index * 30, 'day').toDate();
    const expiryDate = dayjs(productionDate).add(config.expiryDays, 'day').toDate();
    const isExpiringSoon = config.expiryDays <= 60;
    const isExpired = config.expiryDays <= 0;

    batches.push({
      id: uuidv4(),
      batchNumber: `${config.prefix}-${String(index + 1).padStart(3, '0')}`,
      drugName: `${project.code} ${config.type}`,
      manufacturer: config.type === '试验药' ? '创新药业' : '仿制药厂',
      productionDate,
      expiryDate,
      quantity: config.quantity,
      availableQuantity: Math.floor(config.quantity * (0.4 + Math.random() * 0.5)),
      unit: '片',
      storageCondition: '2-8℃冷藏',
      status: isExpired ? DrugStatus.EXPIRED : (isExpiringSoon ? DrugStatus.LOW_STOCK : DrugStatus.AVAILABLE),
      projectId: project.id,
      createdAt: now,
      updatedAt: now,
      project,
      drugDispenses: [],
      restockRequests: [],
      randomizations: [],
    } as DrugBatch);
  });

  return batches;
};

export const generateDrugDispenses = (
  visits: Visit[],
  subjects: Subject[],
  drugBatches: DrugBatch[],
  users: User[]
): DrugDispense[] => {
  const now = new Date();
  const dispenses: DrugDispense[] = [];
  
  const investigator = users.find(u => u.role === UserRole.INVESTIGATOR)!;
  const treatmentVisits = visits.filter(v => v.visitType === VisitType.TREATMENT && v.status === VisitStatus.COMPLETED);

  treatmentVisits.forEach((visit, index) => {
    const subject = subjects.find(s => s.id === visit.subjectId)!;
    if (!subject.treatmentGroup) return;

    const matchingBatches = drugBatches.filter(db => 
      db.projectId === subject.projectId &&
      db.status === DrugStatus.AVAILABLE &&
      db.drugName.includes(subject.treatmentGroup === TreatmentGroup.EXPERIMENTAL ? '试验' : '对照')
    );

    if (matchingBatches.length === 0) return;

    const batch = matchingBatches[index % matchingBatches.length];

    dispenses.push({
      id: uuidv4(),
      visitId: visit.id,
      subjectId: subject.id,
      drugBatchId: batch.id,
      quantity: 28,
      dispensedBy: investigator.id,
      dispenseDate: visit.actualDate || new Date(),
      status: Math.random() > 0.9 ? DispenseStatus.RETURNED : DispenseStatus.DISPENSED,
      notes: Math.random() > 0.7 ? '患者按时取药，依从性良好' : null,
      createdAt: now,
      updatedAt: now,
      visit,
      subject,
      drugBatch: batch,
    } as DrugDispense);
  });

  return dispenses;
};

export const generateRestockRequests = (
  sites: Site[],
  drugBatches: DrugBatch[],
  users: User[]
): RestockRequest[] => {
  const now = new Date();
  const investigator = users.find(u => u.role === UserRole.INVESTIGATOR)!;
  const admin = users.find(u => u.role === UserRole.ADMIN)!;
  
  const lowStockBatches = drugBatches.filter(db => db.status === DrugStatus.LOW_STOCK);
  
  return lowStockBatches.slice(0, 3).map((batch, index) => {
    const site = sites[index % sites.length];
    const isApproved = index < 2;
    
    return {
      id: uuidv4(),
      drugBatchId: batch.id,
      siteId: site.id,
      requestedQuantity: 100,
      reason: '库存不足，预计1周内耗尽',
      status: isApproved ? RequestStatus.APPROVED : RequestStatus.PENDING,
      requestedBy: investigator.id,
      approvedBy: isApproved ? admin.id : null,
      requestedAt: dayjs().subtract(5 - index, 'day').toDate(),
      approvedAt: isApproved ? dayjs().subtract(3 - index, 'day').toDate() : null,
      createdAt: now,
      updatedAt: now,
      drugBatch: batch,
      site,
    } as RestockRequest;
  });
};

export const generateCRFData = (
  visits: Visit[],
  subjects: Subject[],
  projects: Project[],
  users: User[]
): { crfData: CRFData[]; baselineData: Map<string, CRFFormData> } => {
  const now = new Date();
  const crfDataList: CRFData[] = [];
  const baselineData = new Map<string, CRFFormData>();
  
  const investigator = users.find(u => u.role === UserRole.INVESTIGATOR)!;
  const monitor = users.find(u => u.role === UserRole.MONITOR)!;

  const relevantVisits = visits.filter(v => 
    v.visitType === VisitType.BASELINE || v.visitType === VisitType.TREATMENT
  );

  relevantVisits.forEach((visit, index) => {
    const subject = subjects.find(s => s.id === visit.subjectId)!;
    const project = projects.find(p => p.id === subject.projectId)!;
    
    const isBaseline = visit.visitType === VisitType.BASELINE;
    const treatmentGroup = subject.treatmentGroup ?? undefined;
    
    const formData = generateCompleteCRFData(isBaseline, treatmentGroup);
    
    if (isBaseline) {
      baselineData.set(subject.id, formData);
    }

    let baselineDiff = null;
    if (!isBaseline && baselineData.has(subject.id)) {
      baselineDiff = calculateBaselineDiff(baselineData.get(subject.id)!, formData);
    }

    const hasQueries = !isBaseline && Math.random() < 0.5;
    const isLocked = Math.random() < 0.3;

    const crfData: CRFData = {
      id: uuidv4(),
      subjectId: subject.id,
      visitId: visit.id,
      projectId: project.id,
      formName: isBaseline ? '基线CRF' : '治疗期1 CRF',
      formData,
      baselineDiff,
      hasQueries,
      status: isLocked ? CRFStatus.LOCKED : (Math.random() > 0.3 ? CRFStatus.VERIFIED : CRFStatus.SUBMITTED),
      submittedBy: investigator.id,
      submittedAt: visit.actualDate || new Date(),
      verifiedBy: Math.random() > 0.3 ? monitor.id : null,
      verifiedAt: Math.random() > 0.3 ? dayjs(visit.actualDate || new Date()).add(3, 'day').toDate() : null,
      isLocked,
      createdAt: now,
      updatedAt: now,
      subject,
      visit,
      project,
      queries: [],
    };

    crfDataList.push(crfData);
  });

  return { crfData: crfDataList, baselineData };
};

export const generateDataQueries = (
  crfDataList: CRFData[],
  users: User[]
): DataQuery[] => {
  const now = new Date();
  const queries: DataQuery[] = [];
  
  const monitor = users.find(u => u.role === UserRole.MONITOR)!;
  const investigator = users.find(u => u.role === UserRole.INVESTIGATOR)!;

  const crfWithQueries = crfDataList.filter(crf => crf.hasQueries);

  const queryTemplates = [
    { field: 'vitalSigns.bloodPressureSystolic', question: '血压值偏高，请确认是否正确，是否需要记录为不良事件？' },
    { field: 'labResults.chemistry.谷丙转氨酶(ALT)', question: 'ALT值超出参考范围，请提供临床解释' },
    { field: 'vitalSigns.heartRate', question: '心率异常，请确认测量条件是否正确' },
    { field: 'efficacyAssessment.primaryEndpointValue', question: '疗效评估数值与上次差异较大，请复核' },
    { field: 'safetyAssessment.adverseEvents', question: '此处记录了不良事件，请填写AE报告表' },
  ];

  crfWithQueries.forEach((crf, crfIndex) => {
    const queryCount = Math.floor(Math.random() * 2) + 1;
    
    for (let i = 0; i < queryCount; i++) {
      const template = queryTemplates[(crfIndex + i) % queryTemplates.length];
      const isAutoGenerated = Math.random() < 0.4;
      const isOverdue = Math.random() < 0.3;
      
      const queryCreatedAt = dayjs(crf.submittedAt)
        .add(isAutoGenerated ? 0 : 1 + Math.floor(Math.random() * 3), 'day')
        .toDate();
      
      const deadline = dayjs(queryCreatedAt).add(48, 'hour').toDate();
      const isResponded = Math.random() > 0.4;
      
      let respondedAt = null;
      let resolvedAt = null;
      let status = QueryStatus.PENDING;
      let response = null;

      if (isResponded) {
        respondedAt = dayjs(queryCreatedAt).add(12 + Math.floor(Math.random() * 24), 'hour').toDate();
        response = '已复核，数据正确，为患者基础疾病导致的波动';
        
        if (Math.random() > 0.5) {
          resolvedAt = dayjs(respondedAt).add(6 + Math.floor(Math.random() * 12), 'hour').toDate();
          status = QueryStatus.RESOLVED;
        } else {
          status = QueryStatus.RESPONDED;
        }
      }

      if (isOverdue) {
        status = QueryStatus.PENDING;
        respondedAt = null;
        resolvedAt = null;
      }

      queries.push({
        id: uuidv4(),
        crfDataId: crf.id,
        fieldName: template.field,
        question: template.question,
        response,
        status,
        queryCreatedAt,
        respondedAt,
        resolvedAt,
        deadline,
        createdBy: isAutoGenerated ? 'system' : monitor.id,
        createdAt: now,
        updatedAt: now,
        crfData: crf,
      } as DataQuery);
    }
  });

  return queries;
};

export const generateAdverseEvents = (
  subjects: Subject[],
  projects: Project[],
  sites: Site[],
  users: User[],
  crfDataList: CRFData[]
): AdverseEvent[] => {
  const now = new Date();
  const adverseEvents: AdverseEvent[] = [];
  
  const investigator = users.find(u => u.role === UserRole.INVESTIGATOR)!;

  const aeTemplates = [
    { name: '恶心', severity: AESeverity.MILD, description: '轻度恶心，服药后出现，持续约2小时', action: '无需特殊处理，继续观察', outcome: '症状自行缓解', related: true },
    { name: '头痛', severity: AESeverity.MILD, description: '轻度头痛，VAS评分3分', action: '给予对乙酰氨基酚500mg口服', outcome: '症状缓解', related: true },
    { name: '腹泻', severity: AESeverity.MODERATE, description: '每日3-4次稀便，无脱水症状', action: '给予蒙脱石散口服，补液支持', outcome: '症状改善', related: true },
    { name: '皮疹', severity: AESeverity.MODERATE, description: '躯干散在斑丘疹，伴轻度瘙痒', action: '给予抗组胺药，局部外用糖皮质激素', outcome: '皮疹消退', related: true },
    { name: '肝功能异常', severity: AESeverity.MODERATE, description: 'ALT升高至正常值上限2.5倍', action: '给予保肝治疗，密切监测肝功能', outcome: '肝功能逐渐恢复正常', related: true },
    { name: '白细胞减少', severity: AESeverity.SEVERE, description: '白细胞计数降至2.5×10^9/L', action: '给予G-CSF治疗，暂停试验药物', outcome: '血象恢复，已重新给药', related: true },
    { name: '过敏性休克', severity: AESeverity.SERIOUS, description: '给药后30分钟出现呼吸困难、血压下降、意识模糊', action: '立即停药，给予肾上腺素、糖皮质激素、升压药，转入ICU', outcome: '患者已抢救成功，生命体征稳定，已退出试验', related: true, seriousness: '危及生命，需住院治疗' },
    { name: '急性心肌梗死', severity: AESeverity.SERIOUS, description: '患者突发胸痛，心电图示ST段抬高，肌钙蛋白升高', action: '紧急冠脉造影+PCI治疗，转入CCU', outcome: '患者病情稳定，已出院，继续康复治疗', related: false, seriousness: '需住院治疗，延长住院时间' },
  ];

  const subjectsWithAE = subjects.filter(s => s.status !== SubjectStatus.SCREENING).slice(0, 8);
  
  subjectsWithAE.forEach((subject, index) => {
    const template = aeTemplates[index % aeTemplates.length];
    const project = projects.find(p => p.id === subject.projectId)!;
    const site = sites.find(s => s.id === subject.siteId)!;
    
    const eventDate = subject.enrollmentDate 
      ? dayjs(subject.enrollmentDate).add(14 + index * 7, 'day').toDate()
      : new Date();
    
    const isSerious = template.severity === AESeverity.SERIOUS;
    const isLocked = isSerious;
    
    const ae: AdverseEvent = {
      id: uuidv4(),
      subjectId: subject.id,
      projectId: project.id,
      siteId: site.id,
      eventName: template.name,
      eventDate,
      severity: template.severity,
      seriousness: isSerious ? (template.seriousness ?? null) : null,
      description: template.description,
      actionTaken: template.action,
      outcome: template.outcome,
      relatedToStudyDrug: template.related,
      status: index < 6 ? AEStatus.RESOLVED : (index === 6 ? AEStatus.ONGOING : AEStatus.RESOLVED),
      reportedBy: investigator.id,
      reportedAt: dayjs(eventDate).add(2, 'hour').toDate(),
      isLocked,
      createdAt: now,
      updatedAt: now,
      subject,
      project,
      site,
      ethicsReview: null,
    };

    if (isLocked) {
      const subjectCRFs = crfDataList.filter(crf => crf.subjectId === subject.id);
      subjectCRFs.forEach(crf => {
        crf.isLocked = true;
        crf.status = CRFStatus.LOCKED;
      });
    }

    adverseEvents.push(ae);
  });

  return adverseEvents;
};

export const generateEthicsReviews = (
  adverseEvents: AdverseEvent[],
  users: User[]
): EthicsReview[] => {
  const now = new Date();
  const ethicsReviews: EthicsReview[] = [];
  
  const ethicsMember = users.find(u => u.role === UserRole.ETHICS)!;
  const seriousAEs = adverseEvents.filter(ae => ae.severity === AESeverity.SERIOUS);

  seriousAEs.forEach((ae, index) => {
    const isApproved = index === 0;
    
    const review: EthicsReview = {
      id: uuidv4(),
      adverseEventId: ae.id,
      reviewer: ethicsMember.id,
      comments: isApproved 
        ? '经伦理委员会审查，该严重不良事件与试验药物相关性明确，已采取适当处理措施，患者预后良好。同意继续试验，建议加强同类患者监测。'
        : '经伦理委员会审查，该严重不良事件需进一步调查，要求提供更多临床资料和相关性分析。',
      decision: isApproved ? ReviewDecision.APPROVED : ReviewDecision.MORE_INFO,
      reviewDate: dayjs(ae.reportedAt).add(2, 'day').toDate(),
      unlockRequest: true,
      unlockApproved: isApproved,
      createdAt: now,
      updatedAt: now,
      adverseEvent: ae,
    };

    if (isApproved) {
      ae.isLocked = false;
    }

    ethicsReviews.push(review);
  });

  return ethicsReviews;
};

const logActions = [
  '用户登录',
  '用户登出',
  '创建受试者',
  '更新受试者信息',
  '签署知情同意书',
  '随机化分配',
  '创建访视记录',
  '更新访视状态',
  '创建CRF记录',
  '提交CRF',
  '审核CRF',
  '锁定CRF',
  '创建数据质疑',
  '回复数据质疑',
  '解决数据质疑',
  '发药',
  '创建补货申请',
  '审批补货申请',
  '报告不良事件',
  '更新不良事件',
  '创建伦理审查',
  '导出数据',
  '修改系统设置',
];

const entityTypes = [
  'User',
  'Subject',
  'InformedConsent',
  'Randomization',
  'Visit',
  'CRFData',
  'DataQuery',
  'DrugBatch',
  'DrugDispense',
  'RestockRequest',
  'AdverseEvent',
  'EthicsReview',
  'Project',
  'Site',
];

export const generateSystemLogs = (users: User[]): SystemLog[] => {
  const logs: SystemLog[] = [];
  
  for (let i = 0; i < 50; i++) {
    const user = users[Math.floor(Math.random() * users.length)];
    const action = logActions[Math.floor(Math.random() * logActions.length)];
    const entityType = entityTypes[Math.floor(Math.random() * entityTypes.length)];
    
    logs.push({
      id: uuidv4(),
      userId: user.id,
      action,
      entityType,
      entityId: uuidv4(),
      details: `${user.name}执行了${action}操作`,
      ipAddress: `192.168.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`,
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      createdAt: dayjs().subtract(Math.floor(Math.random() * 7 * 24), 'hour').toDate(),
    });
  }

  return logs.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
};

export const generateAllMockData = async (): Promise<SeedData> => {
  const users = await generateUsers();
  const sites = generateSites();
  const projects = generateProjects();
  
  users[0].assignedSites = [sites[0]];
  users[0].siteId = sites[0].id;
  projects[0].primaryInvestigatorId = users[0].id;
  projects[1].primaryInvestigatorId = users[0].id;
  
  const projectSites = generateProjectSites(projects, sites);
  const subjects = generateSubjects(projects, sites, projectSites);
  const informedConsents = generateInformedConsents(subjects, projects);
  const drugBatches = generateDrugBatches(projects);
  const randomizations = generateRandomizations(subjects, projects, sites, drugBatches);
  const visits = generateVisits(subjects, projects);
  const drugDispenses = generateDrugDispenses(visits, subjects, drugBatches, users);
  const restockRequests = generateRestockRequests(sites, drugBatches, users);
  const { crfData } = generateCRFData(visits, subjects, projects, users);
  const dataQueries = generateDataQueries(crfData, users);
  const adverseEvents = generateAdverseEvents(subjects, projects, sites, users, crfData);
  const ethicsReviews = generateEthicsReviews(adverseEvents, users);
  const systemLogs = generateSystemLogs(users);

  return {
    users,
    sites,
    projects,
    projectSites,
    subjects,
    informedConsents,
    randomizations,
    visits,
    drugBatches,
    drugDispenses,
    restockRequests,
    crfData,
    dataQueries,
    adverseEvents,
    ethicsReviews,
    systemLogs,
  };
};
