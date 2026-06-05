import { Repository } from 'typeorm';
import {
  Subject,
  Project,
  Visit,
  CRFData,
  AdverseEvent,
  InformedConsent,
  Randomization,
} from '../entities';
import {
  SubjectStatus,
  VisitType,
  VisitStatus,
  ConsentStatus,
  UserRole,
  CriterionType,
  Gender,
} from '../entities/enums';
import { Criterion } from '../entities/types';
import {
  NotFoundError,
  ConflictError,
  ForbiddenError,
  BadRequestError,
} from '../utils/asyncHandler';
import { logger } from '../utils/logger';
import {
  CalculationService,
  MatchResult,
  MatchDetail,
} from './calculationService';
import { RandomizationService } from './randomizationService';
import { InformedConsentService } from './informedConsentService';
import { canAccessSubject, canModifyProject } from '../utils/permission';

export interface SubjectFilters {
  projectId?: string;
  siteId?: string;
  status?: SubjectStatus;
  gender?: string;
  ageMin?: number;
  ageMax?: number;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface SubjectListResult {
  items: Subject[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface RecommendedSubject {
  patient: Record<string, any>;
  matchScore: number;
  matchDetails: MatchDetail[];
  isEligible: boolean;
  matchSummary: {
    matchedInclusion: number;
    totalInclusion: number;
    matchedExclusion: number;
    totalExclusion: number;
  };
}

export interface EnrollSubjectData {
  patientId: string;
  name: string;
  gender: Gender;
  birthDate: Date | string;
  age: number;
  phone: string;
  projectId: string;
  matchScore?: number;
  matchDetails?: MatchDetail[];
}

export interface EnrollResult {
  subject: Subject;
  randomization: Randomization | null;
  informedConsent: InformedConsent;
  baselineVisit: Visit;
}

export class SubjectService {
  private subjectRepository: Repository<Subject>;
  private projectRepository: Repository<Project>;
  private visitRepository: Repository<Visit>;
  private crfDataRepository: Repository<CRFData>;
  private adverseEventRepository: Repository<AdverseEvent>;
  private calculationService: CalculationService;
  private randomizationService: RandomizationService;
  private informedConsentService: InformedConsentService;

  constructor(
    subjectRepository: Repository<Subject>,
    projectRepository: Repository<Project>,
    visitRepository: Repository<Visit>,
    crfDataRepository: Repository<CRFData>,
    adverseEventRepository: Repository<AdverseEvent>,
    calculationService: CalculationService,
    randomizationService: RandomizationService,
    informedConsentService: InformedConsentService
  ) {
    this.subjectRepository = subjectRepository;
    this.projectRepository = projectRepository;
    this.visitRepository = visitRepository;
    this.crfDataRepository = crfDataRepository;
    this.adverseEventRepository = adverseEventRepository;
    this.calculationService = calculationService;
    this.randomizationService = randomizationService;
    this.informedConsentService = informedConsentService;
  }

  private applyPermissionFilter(
    queryBuilder: any,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): any {
    if (user.role === UserRole.ADMIN || user.role === UserRole.MONITOR || user.role === UserRole.ETHICS) {
      return queryBuilder;
    }

    const projectIds = user.projectIds || [];
    const siteIds = user.siteIds || [];

    if (projectIds.length > 0 || siteIds.length > 0) {
      queryBuilder.andWhere(
        '(subject.projectId IN (:...projectIds) OR subject.siteId IN (:...siteIds))',
        { projectIds: projectIds.length > 0 ? projectIds : [''], siteIds: siteIds.length > 0 ? siteIds : [''] }
      );
    } else {
      queryBuilder.andWhere('1 = 0');
    }

    return queryBuilder;
  }

  public async getSubjects(
    filters: SubjectFilters,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<SubjectListResult> {
    const {
      projectId,
      siteId,
      status,
      gender,
      ageMin,
      ageMax,
      search,
      page = 1,
      pageSize = 20,
    } = filters;

    const queryBuilder = this.subjectRepository
      .createQueryBuilder('subject')
      .leftJoinAndSelect('subject.project', 'project')
      .leftJoinAndSelect('subject.site', 'site');

    this.applyPermissionFilter(queryBuilder, user);

    if (projectId) {
      queryBuilder.andWhere('subject.projectId = :projectId', { projectId });
    }

    if (siteId) {
      queryBuilder.andWhere('subject.siteId = :siteId', { siteId });
    }

    if (status) {
      queryBuilder.andWhere('subject.status = :status', { status });
    }

    if (gender) {
      queryBuilder.andWhere('subject.gender = :gender', { gender });
    }

    if (ageMin !== undefined) {
      queryBuilder.andWhere('subject.age >= :ageMin', { ageMin });
    }

    if (ageMax !== undefined) {
      queryBuilder.andWhere('subject.age <= :ageMax', { ageMax });
    }

    if (search) {
      queryBuilder.andWhere(
        '(subject.name LIKE :search OR subject.patientId LIKE :search OR subject.phone LIKE :search)',
        { search: `%${search}%` }
      );
    }

    const [items, total] = await queryBuilder
      .orderBy('subject.createdAt', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();

    const totalPages = Math.ceil(total / pageSize);

    return {
      items,
      total,
      page,
      pageSize,
      totalPages,
    };
  }

  public async getSubjectById(
    id: string,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<Subject> {
    const subject = await this.subjectRepository
      .createQueryBuilder('subject')
      .leftJoinAndSelect('subject.project', 'project')
      .leftJoinAndSelect('subject.site', 'site')
      .leftJoinAndSelect('subject.informedConsent', 'informedConsent')
      .leftJoinAndSelect('subject.randomization', 'randomization')
      .leftJoinAndSelect('randomization.drugBatch', 'drugBatch')
      .where('subject.id = :id', { id })
      .getOne();

    if (!subject) {
      throw new NotFoundError('受试者不存在', { id });
    }

    if (!canAccessSubject(user, { projectId: subject.projectId, siteId: subject.siteId })) {
      throw new ForbiddenError('无权访问该受试者', { subjectId: id });
    }

    return subject;
  }

  public async getRecommendedSubjects(
    projectId: string,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<RecommendedSubject[]> {
    const project = await this.projectRepository.findOne({
      where: { id: projectId },
    });

    if (!project) {
      throw new NotFoundError('项目不存在', { projectId });
    }

    if (!canAccessSubject(user, { projectId, siteId: '' })) {
      throw new ForbiddenError('无权访问该项目的受试者推荐', { projectId });
    }

    const { inclusionCriteria, exclusionCriteria } = project;

    const candidatePatients = await this.getCandidatePatients(projectId);

    const results: RecommendedSubject[] = [];

    for (const patient of candidatePatients) {
      const matchResult = this.calculationService.calculateMatchScore(
        patient,
        inclusionCriteria,
        exclusionCriteria
      );

      if (matchResult.totalScore >= 60) {
        const matchedInclusion = matchResult.details.filter(
          d => d.type === CriterionType.INCLUSION && d.isMatched
        ).length;
        const totalInclusion = matchResult.details.filter(
          d => d.type === CriterionType.INCLUSION
        ).length;
        const matchedExclusion = matchResult.details.filter(
          d => d.type === CriterionType.EXCLUSION && d.isMatched
        ).length;
        const totalExclusion = matchResult.details.filter(
          d => d.type === CriterionType.EXCLUSION
        ).length;

        results.push({
          patient,
          matchScore: matchResult.totalScore,
          matchDetails: matchResult.details,
          isEligible: matchResult.isEligible,
          matchSummary: {
            matchedInclusion,
            totalInclusion,
            matchedExclusion,
            totalExclusion,
          },
        });
      }
    }

    results.sort((a, b) => b.matchScore - a.matchScore);

    logger.info(
      `Found ${results.length} recommended subjects for project ${projectId}`
    );

    return results;
  }

  private async getCandidatePatients(projectId: string): Promise<Record<string, any>[]> {
    const existingSubjects = await this.subjectRepository
      .createQueryBuilder('subject')
      .where('subject.projectId = :projectId', { projectId })
      .select('subject.patientId')
      .getRawMany();

    const existingPatientIds = existingSubjects.map(s => s.subject_patientId);

    const allSubjects = await this.subjectRepository
      .createQueryBuilder('subject')
      .where(existingPatientIds.length > 0
        ? 'subject.patientId NOT IN (:...existingPatientIds)'
        : '1=1',
        { existingPatientIds: existingPatientIds.length > 0 ? existingPatientIds : [''] }
      )
      .getMany();

    return allSubjects.map(s => ({
      id: s.id,
      patientId: s.patientId,
      name: s.name,
      gender: s.gender,
      birthDate: s.birthDate,
      age: s.age,
      phone: s.phone,
      projectId: s.projectId,
      siteId: s.siteId,
      status: s.status,
    }));
  }

  public validateEnrollmentCriteria(
    patient: Record<string, any>,
    inclusionCriteria: Criterion[],
    exclusionCriteria: Criterion[]
  ): { valid: boolean; matchResult: MatchResult; errors: string[] } {
    const matchResult = this.calculationService.calculateMatchScore(
      patient,
      inclusionCriteria,
      exclusionCriteria
    );

    const errors: string[] = [];

    if (!matchResult.isEligible) {
      const failedExclusions = matchResult.details.filter(
        d => d.type === CriterionType.EXCLUSION && d.isMatched
      );
      failedExclusions.forEach(d => {
        errors.push(`排除标准不满足: ${d.description}`);
      });
    }

    const failedInclusions = matchResult.details.filter(
      d => d.type === CriterionType.INCLUSION && !d.isMatched
    );
    failedInclusions.forEach(d => {
      errors.push(`纳入标准不满足: ${d.description}`);
    });

    return {
      valid: matchResult.isEligible && matchResult.totalScore >= 60,
      matchResult,
      errors,
    };
  }

  public async enrollSubject(
    subjectData: EnrollSubjectData,
    siteId: string,
    user: { id: string; role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<EnrollResult> {
    const { projectId } = subjectData;

    if (!canAccessSubject(user, { projectId, siteId }) || !canModifyProject(user, projectId)) {
      throw new ForbiddenError('无权执行受试者入组操作', { projectId, siteId });
    }

    const project = await this.projectRepository.findOne({
      where: { id: projectId },
    });

    if (!project) {
      throw new NotFoundError('项目不存在', { projectId });
    }

    const existingSubject = await this.subjectRepository.findOne({
      where: { patientId: subjectData.patientId, projectId },
    });

    if (existingSubject) {
      throw new ConflictError('该患者已在本项目中入组', {
        patientId: subjectData.patientId,
        projectId,
      });
    }

    const validation = this.validateEnrollmentCriteria(
      subjectData,
      project.inclusionCriteria,
      project.exclusionCriteria
    );

    if (!validation.valid) {
      throw new BadRequestError('受试者不满足入排标准', {
        patientId: subjectData.patientId,
        errors: validation.errors,
        matchScore: validation.matchResult.totalScore,
      });
    }

    const pushResult = await this.informedConsentService.pushTemplateToSubject(
      subjectData.patientId
    );

    const birthDate = subjectData.birthDate instanceof Date
      ? subjectData.birthDate
      : new Date(subjectData.birthDate);

    const subject = this.subjectRepository.create({
      patientId: subjectData.patientId,
      name: subjectData.name,
      gender: subjectData.gender,
      birthDate,
      age: subjectData.age,
      phone: subjectData.phone,
      projectId: subjectData.projectId,
      siteId,
      status: SubjectStatus.ENROLLED,
      enrollmentDate: new Date(),
      matchScore: validation.matchResult.totalScore,
    });

    const savedSubject = await this.subjectRepository.save(subject) as Subject;

    pushResult.consent.subjectId = savedSubject.id;
    await this.informedConsentService['consentRepository'].save(pushResult.consent);

    let randomizationResult = null;
    try {
      randomizationResult = await this.randomizationService.assignRandomization(
        savedSubject.id,
        projectId,
        siteId
      );

      savedSubject.randomizationId = randomizationResult.randomization.id;
      savedSubject.treatmentGroup = randomizationResult.randomization.treatmentGroup;
      await this.subjectRepository.save(savedSubject);
    } catch (error: any) {
      logger.warn(`Randomization failed for subject ${savedSubject.id}: ${error.message}`);
    }

    const baselineVisit = this.visitRepository.create({
      subjectId: savedSubject.id,
      projectId,
      visitNumber: 1,
      visitName: '基线访视',
      visitType: VisitType.BASELINE,
      plannedDate: new Date(),
      status: VisitStatus.SCHEDULED,
    });

    const savedBaselineVisit = await this.visitRepository.save(baselineVisit);

    project.currentEnrollment += 1;
    await this.projectRepository.save(project);

    logger.success(
      `Subject ${savedSubject.patientId} enrolled successfully into project ${projectId}`
    );

    return {
      subject: savedSubject,
      randomization: randomizationResult?.randomization || null,
      informedConsent: pushResult.consent,
      baselineVisit: savedBaselineVisit,
    };
  }

  public async updateSubject(
    id: string,
    data: Partial<Omit<Subject, 'id' | 'createdAt' | 'updatedAt'>>,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<Subject> {
    const subject = await this.getSubjectById(id, user);

    if (!canModifyProject(user, subject.projectId)) {
      throw new ForbiddenError('无权修改该受试者信息', { subjectId: id });
    }

    if (data.patientId && data.patientId !== subject.patientId) {
      const existingSubject = await this.subjectRepository.findOne({
        where: { patientId: data.patientId, projectId: subject.projectId },
      });

      if (existingSubject) {
        throw new ConflictError('该患者ID已在本项目中存在', {
          patientId: data.patientId,
          projectId: subject.projectId,
        });
      }
    }

    const updatedSubject = await this.subjectRepository.save({
      ...subject,
      ...data,
    });

    logger.success(`Subject ${id} updated successfully`);

    return updatedSubject;
  }

  public async updateSubjectStatus(
    id: string,
    status: SubjectStatus,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<Subject> {
    const subject = await this.getSubjectById(id, user);

    if (!canModifyProject(user, subject.projectId)) {
      throw new ForbiddenError('无权修改该受试者状态', { subjectId: id });
    }

    const validTransitions: Record<SubjectStatus, SubjectStatus[]> = {
      [SubjectStatus.SCREENING]: [SubjectStatus.ENROLLED, SubjectStatus.WITHDRAWN],
      [SubjectStatus.ENROLLED]: [SubjectStatus.ACTIVE, SubjectStatus.WITHDRAWN],
      [SubjectStatus.ACTIVE]: [SubjectStatus.COMPLETED, SubjectStatus.WITHDRAWN],
      [SubjectStatus.WITHDRAWN]: [],
      [SubjectStatus.COMPLETED]: [],
    };

    const allowedTransitions = validTransitions[subject.status];
    if (!allowedTransitions.includes(status)) {
      throw new BadRequestError('无效的状态转换', {
        subjectId: id,
        currentStatus: subject.status,
        requestedStatus: status,
        allowedTransitions,
      });
    }

    subject.status = status;

    if (status === SubjectStatus.COMPLETED) {
      const visits = await this.visitRepository.find({
        where: { subjectId: id },
      });

      const hasMissedVisits = visits.some(v => v.status === VisitStatus.MISSED);
      if (hasMissedVisits) {
        logger.warn(`Subject ${id} has missed visits but being marked as completed`);
      }
    }

    const updatedSubject = await this.subjectRepository.save(subject);

    logger.success(`Subject ${id} status updated to ${status}`);

    return updatedSubject;
  }

  public async getSubjectVisits(
    subjectId: string,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<Visit[]> {
    const subject = await this.getSubjectById(subjectId, user);

    return this.visitRepository
      .createQueryBuilder('visit')
      .leftJoinAndSelect('visit.drugDispenses', 'drugDispenses')
      .leftJoinAndSelect('visit.crfData', 'crfData')
      .where('visit.subjectId = :subjectId', { subjectId })
      .orderBy('visit.visitNumber', 'ASC')
      .getMany();
  }

  public async getSubjectCRFData(
    subjectId: string,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<CRFData[]> {
    const subject = await this.getSubjectById(subjectId, user);

    return this.crfDataRepository
      .createQueryBuilder('crf')
      .leftJoinAndSelect('crf.visit', 'visit')
      .leftJoinAndSelect('crf.queries', 'queries')
      .where('crf.subjectId = :subjectId', { subjectId })
      .orderBy('crf.createdAt', 'DESC')
      .getMany();
  }

  public async getSubjectAdverseEvents(
    subjectId: string,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<AdverseEvent[]> {
    const subject = await this.getSubjectById(subjectId, user);

    return this.adverseEventRepository
      .createQueryBuilder('ae')
      .leftJoinAndSelect('ae.ethicsReview', 'ethicsReview')
      .where('ae.subjectId = :subjectId', { subjectId })
      .orderBy('ae.eventDate', 'DESC')
      .getMany();
  }
}

export function calculateAge(birthDate: Date): number {
  const today = new Date();
  const birth = new Date(birthDate);
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();

  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }

  return age;
}
