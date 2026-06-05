import { Repository } from 'typeorm';
import { InformedConsent, Project, Subject } from '../entities';
import { ConsentStatus, SubjectStatus } from '../entities/enums';
import {
  NotFoundError,
  ConflictError,
  BadRequestError,
  ForbiddenError,
} from '../utils/asyncHandler';
import { logger } from '../utils/logger';

export interface ConsentTemplate {
  version: string;
  title: string;
  content: string;
  sections: ConsentSection[];
  language: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  requiredSignatures: string[];
}

export interface ConsentSection {
  id: string;
  title: string;
  content: string;
  order: number;
  isRequired: boolean;
}

export interface PushTemplateResult {
  consent: InformedConsent;
  template: ConsentTemplate;
  pushedAt: Date;
}

export interface SignConsentResult {
  consent: InformedConsent;
  signedAt: Date;
}

const DEFAULT_TEMPLATES: Record<string, ConsentTemplate> = {
  'v1.0': {
    version: 'v1.0',
    title: '临床试验知情同意书',
    content: '本知情同意书旨在向您介绍本临床试验的相关信息...',
    language: 'zh-CN',
    createdAt: '2024-01-01T00:00:00.000Z',
    updatedAt: '2024-01-01T00:00:00.000Z',
    createdBy: 'system',
    requiredSignatures: ['subject', 'investigator', 'witness'],
    sections: [
      {
        id: 'intro',
        title: '一、试验介绍',
        content: '本试验是一项随机、双盲、安慰剂对照的临床试验...',
        order: 1,
        isRequired: true,
      },
      {
        id: 'purpose',
        title: '二、试验目的',
        content: '本试验的主要目的是评估试验药物的有效性和安全性...',
        order: 2,
        isRequired: true,
      },
      {
        id: 'procedure',
        title: '三、试验流程',
        content: '如果您同意参加本试验，将需要进行以下流程...',
        order: 3,
        isRequired: true,
      },
      {
        id: 'risks',
        title: '四、可能的风险',
        content: '参加本试验可能存在以下风险...',
        order: 4,
        isRequired: true,
      },
      {
        id: 'benefits',
        title: '五、可能的获益',
        content: '参加本试验可能获得以下获益...',
        order: 5,
        isRequired: true,
      },
      {
        id: 'rights',
        title: '六、您的权利',
        content: '您享有以下权利...',
        order: 6,
        isRequired: true,
      },
      {
        id: 'confidentiality',
        title: '七、信息保密',
        content: '您的个人信息将被严格保密...',
        order: 7,
        isRequired: true,
      },
      {
        id: 'contact',
        title: '八、联系方式',
        content: '如有疑问，请联系以下人员...',
        order: 8,
        isRequired: true,
      },
    ],
  },
};

export class InformedConsentService {
  private consentRepository: Repository<InformedConsent>;
  private projectRepository: Repository<Project>;
  private subjectRepository: Repository<Subject>;
  private templates: Map<string, ConsentTemplate>;

  constructor(
    consentRepository: Repository<InformedConsent>,
    projectRepository: Repository<Project>,
    subjectRepository: Repository<Subject>
  ) {
    this.consentRepository = consentRepository;
    this.projectRepository = projectRepository;
    this.subjectRepository = subjectRepository;
    this.templates = new Map(Object.entries(DEFAULT_TEMPLATES));
  }

  public getTemplate(projectId: string, version?: string): ConsentTemplate {
    const templateVersion = version || this.getLatestVersion();
    const template = this.templates.get(templateVersion);

    if (!template) {
      throw new NotFoundError(`知情同意书模板版本 ${templateVersion} 不存在`, {
        projectId,
        requestedVersion: templateVersion,
        availableVersions: Array.from(this.templates.keys()),
      });
    }

    return template;
  }

  public getLatestVersion(): string {
    const versions = Array.from(this.templates.keys()).sort((a, b) =>
      b.localeCompare(a, undefined, { numeric: true, sensitivity: 'base' })
    );
    return versions[0] || 'v1.0';
  }

  public getAllVersions(): string[] {
    return Array.from(this.templates.keys()).sort((a, b) =>
      b.localeCompare(a, undefined, { numeric: true, sensitivity: 'base' })
    );
  }

  public async pushTemplateToSubject(
    subjectId: string,
    templateVersion?: string
  ): Promise<PushTemplateResult> {
    const subject = await this.subjectRepository.findOne({
      where: { id: subjectId },
      relations: ['project'],
    });

    if (!subject) {
      throw new NotFoundError('受试者不存在', { subjectId });
    }

    const existingConsent = await this.consentRepository.findOne({
      where: { subjectId },
    });

    if (existingConsent && existingConsent.status === ConsentStatus.SIGNED) {
      throw new ConflictError('该受试者已签署知情同意书，无法重新推送模板', {
        subjectId,
        currentStatus: existingConsent.status,
      });
    }

    const version = templateVersion || this.getLatestVersion();
    const template = this.getTemplate(subject.projectId, version);

    let consent: InformedConsent;
    if (existingConsent) {
      existingConsent.templateVersion = version;
      existingConsent.status = ConsentStatus.PENDING;
      existingConsent.signedDate = null;
      existingConsent.witness = null;
      existingConsent.documentUrl = null;
      consent = await this.consentRepository.save(existingConsent);
    } else {
      consent = this.consentRepository.create({
        subjectId,
        projectId: subject.projectId,
        templateVersion: version,
        status: ConsentStatus.PENDING,
      });
      consent = await this.consentRepository.save(consent);
    }

    logger.success(
      `Informed consent template v${version} pushed to subject ${subjectId}`
    );

    return {
      consent,
      template,
      pushedAt: new Date(),
    };
  }

  public async signConsent(
    subjectId: string,
    witness: string,
    documentUrl: string,
    investigatorId?: string
  ): Promise<SignConsentResult> {
    const subject = await this.subjectRepository.findOne({
      where: { id: subjectId },
    });

    if (!subject) {
      throw new NotFoundError('受试者不存在', { subjectId });
    }

    if (subject.status !== SubjectStatus.SCREENING) {
      throw new BadRequestError('只能在筛选期签署知情同意书', {
        subjectId,
        currentStatus: subject.status,
        requiredStatus: SubjectStatus.SCREENING,
      });
    }

    const consent = await this.consentRepository.findOne({
      where: { subjectId },
    });

    if (!consent) {
      throw new NotFoundError('该受试者的知情同意书记录不存在，请先推送模板', {
        subjectId,
      });
    }

    if (consent.status === ConsentStatus.SIGNED) {
      throw new ConflictError('该知情同意书已签署，无需重复签署', {
        subjectId,
        signedDate: consent.signedDate,
      });
    }

    if (consent.status === ConsentStatus.REJECTED) {
      throw new ConflictError('该知情同意书已被拒绝，如需签署请重新推送模板', {
        subjectId,
      });
    }

    if (!witness || !witness.trim()) {
      throw new BadRequestError('见证人信息不能为空');
    }

    if (!documentUrl || !documentUrl.trim()) {
      throw new BadRequestError('签署文档URL不能为空');
    }

    consent.status = ConsentStatus.SIGNED;
    consent.signedDate = new Date();
    consent.witness = witness.trim();
    consent.documentUrl = documentUrl.trim();

    const savedConsent = await this.consentRepository.save(consent);

    logger.success(
      `Informed consent signed for subject ${subjectId} by witness ${witness}`
    );

    return {
      consent: savedConsent,
      signedAt: savedConsent.signedDate!,
    };
  }

  public async rejectConsent(
    subjectId: string,
    reason: string
  ): Promise<InformedConsent> {
    if (!reason || !reason.trim()) {
      throw new BadRequestError('拒绝原因不能为空');
    }

    const subject = await this.subjectRepository.findOne({
      where: { id: subjectId },
    });

    if (!subject) {
      throw new NotFoundError('受试者不存在', { subjectId });
    }

    const consent = await this.consentRepository.findOne({
      where: { subjectId },
    });

    if (!consent) {
      throw new NotFoundError('该受试者的知情同意书记录不存在', {
        subjectId,
      });
    }

    if (consent.status === ConsentStatus.SIGNED) {
      throw new ConflictError('该知情同意书已签署，无法拒绝', {
        subjectId,
      });
    }

    if (consent.status === ConsentStatus.REJECTED) {
      throw new ConflictError('该知情同意书已被拒绝', {
        subjectId,
      });
    }

    consent.status = ConsentStatus.REJECTED;

    const savedConsent = await this.consentRepository.save(consent);

    logger.info(
      `Informed consent rejected for subject ${subjectId}, reason: ${reason}`
    );

    return savedConsent;
  }

  public async getConsentBySubject(subjectId: string): Promise<InformedConsent> {
    const consent = await this.consentRepository.findOne({
      where: { subjectId },
      relations: ['subject', 'project'],
    });

    if (!consent) {
      throw new NotFoundError('该受试者的知情同意书记录不存在', {
        subjectId,
      });
    }

    return consent;
  }

  public async getConsentsByProject(projectId: string): Promise<InformedConsent[]> {
    return this.consentRepository
      .createQueryBuilder('ic')
      .leftJoinAndSelect('ic.subject', 'subject')
      .where('ic.projectId = :projectId', { projectId })
      .orderBy('ic.updatedAt', 'DESC')
      .getMany();
  }

  public async validateConsentStatus(subjectId: string): Promise<{
    isValid: boolean;
    status: ConsentStatus;
    templateVersion: string;
    signedDate: Date | null;
    isExpired: boolean;
    daysUntilExpiry: number | null;
  }> {
    const consent = await this.consentRepository.findOne({
      where: { subjectId },
    });

    if (!consent) {
      return {
        isValid: false,
        status: ConsentStatus.PENDING,
        templateVersion: '',
        signedDate: null,
        isExpired: false,
        daysUntilExpiry: null,
      };
    }

    const latestVersion = this.getLatestVersion();
    const isLatestVersion = consent.templateVersion === latestVersion;

    let isExpired = false;
    let daysUntilExpiry: number | null = null;

    if (consent.signedDate) {
      const expiryPeriodDays = 365;
      const expiryDate = new Date(consent.signedDate);
      expiryDate.setDate(expiryDate.getDate() + expiryPeriodDays);

      const today = new Date();
      daysUntilExpiry = Math.ceil(
        (expiryDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
      );
      isExpired = daysUntilExpiry <= 0;
    }

    const isValid =
      consent.status === ConsentStatus.SIGNED &&
      isLatestVersion &&
      !isExpired;

    return {
      isValid,
      status: consent.status,
      templateVersion: consent.templateVersion,
      signedDate: consent.signedDate,
      isExpired,
      daysUntilExpiry,
    };
  }

  public addTemplate(template: ConsentTemplate): void {
    if (this.templates.has(template.version)) {
      throw new ConflictError(`模板版本 ${template.version} 已存在`);
    }
    this.templates.set(template.version, template);
    logger.success(`New consent template v${template.version} added`);
  }

  public updateTemplate(version: string, updates: Partial<ConsentTemplate>): ConsentTemplate {
    const template = this.templates.get(version);
    if (!template) {
      throw new NotFoundError(`模板版本 ${version} 不存在`);
    }

    const updatedTemplate = {
      ...template,
      ...updates,
      updatedAt: new Date().toISOString(),
    };

    this.templates.set(version, updatedTemplate);
    logger.success(`Consent template v${version} updated`);

    return updatedTemplate;
  }
}

export function isConsentValid(consent: InformedConsent, latestVersion: string): boolean {
  if (consent.status !== ConsentStatus.SIGNED) return false;
  if (consent.templateVersion !== latestVersion) return false;
  if (!consent.signedDate) return false;

  const expiryPeriodDays = 365;
  const expiryDate = new Date(consent.signedDate);
  expiryDate.setDate(expiryDate.getDate() + expiryPeriodDays);

  return new Date() <= expiryDate;
}
