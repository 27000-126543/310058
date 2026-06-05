import { Request, Response } from 'express';
import {
  successResponse,
  errorResponse,
} from '../utils/asyncHandler';
import { SubjectStatus, Gender, UserRole } from '../entities/enums';
import { logger } from '../utils/logger';
import { SubjectService, SubjectFilters, EnrollSubjectData } from '../services/subjectService';
import { InformedConsentService } from '../services/informedConsentService';


export class SubjectController {
  private subjectService: SubjectService;
  private informedConsentService: InformedConsentService;

  constructor(
    subjectService: SubjectService,
    informedConsentService: InformedConsentService
  ) {
    this.subjectService = subjectService;
    this.informedConsentService = informedConsentService;
  }

  async getSubjects(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
        return;
      }

      const filters: SubjectFilters = {
        projectId: req.query.projectId as string,
        siteId: req.query.siteId as string,
        status: req.query.status as SubjectStatus,
        gender: req.query.gender as string,
        ageMin: req.query.ageMin ? parseInt(req.query.ageMin as string, 10) : undefined,
        ageMax: req.query.ageMax ? parseInt(req.query.ageMax as string, 10) : undefined,
        search: req.query.search as string,
        page: req.query.page ? parseInt(req.query.page as string, 10) : 1,
        pageSize: req.query.pageSize ? parseInt(req.query.pageSize as string, 10) : 20,
      };

      const result = await this.subjectService.getSubjects(filters, req.user);

      res.json(successResponse(result, '获取受试者列表成功'));
    } catch (error: any) {
      logger.error('获取受试者列表失败:', error.message);
      res.status(error.statusCode || 500).json(
        errorResponse(error.message, error.code || 'GET_SUBJECTS_FAILED', error.details)
      );
    }
  }

  async getSubjectById(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
        return;
      }

      const { id } = req.params;

      const subject = await this.subjectService.getSubjectById(id, req.user);

      res.json(successResponse(subject, '获取受试者详情成功'));
    } catch (error: any) {
      logger.error('获取受试者详情失败:', error.message);
      res.status(error.statusCode || 500).json(
        errorResponse(error.message, error.code || 'GET_SUBJECT_FAILED', error.details)
      );
    }
  }

  async getRecommendedSubjects(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
        return;
      }

      const { projectId } = req.params;

      if (!projectId) {
        res.status(400).json(errorResponse('缺少项目ID参数', 'MISSING_PROJECT_ID'));
        return;
      }

      const recommendedSubjects = await this.subjectService.getRecommendedSubjects(
        projectId,
        req.user
      );

      res.json(successResponse(recommendedSubjects, '获取推荐受试者成功'));
    } catch (error: any) {
      logger.error('获取推荐受试者失败:', error.message);
      res.status(error.statusCode || 500).json(
        errorResponse(error.message, error.code || 'GET_RECOMMENDED_FAILED', error.details)
      );
    }
  }

  async enrollSubject(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
        return;
      }

      const subjectData: EnrollSubjectData = req.body;
      const { siteId } = req.body;

      if (!siteId) {
        res.status(400).json(errorResponse('缺少中心ID参数', 'MISSING_SITE_ID'));
        return;
      }

      const requiredFields = ['patientId', 'name', 'gender', 'birthDate', 'age', 'phone', 'projectId'];
      const missingFields = requiredFields.filter(field => !subjectData[field as keyof EnrollSubjectData]);

      if (missingFields.length > 0) {
        res.status(400).json(
          errorResponse('缺少必要的受试者信息', 'MISSING_SUBJECT_DATA', { missingFields })
        );
        return;
      }

      if (!Object.values(Gender).includes(subjectData.gender as Gender)) {
        res.status(400).json(
          errorResponse('性别参数无效', 'INVALID_GENDER', {
            validValues: Object.values(Gender),
          })
        );
        return;
      }

      const result = await this.subjectService.enrollSubject(
        subjectData,
        siteId,
        req.user
      );

      if (req.io) {
        req.io.emit('enrollment:update', {
          projectId: subjectData.projectId,
          subjectId: result.subject.id,
          status: result.subject.status,
          timestamp: new Date().toISOString(),
        });
      }

      res.status(201).json(successResponse(result, '受试者入组成功'));
    } catch (error: any) {
      logger.error('受试者入组失败:', error.message);
      res.status(error.statusCode || 500).json(
        errorResponse(error.message, error.code || 'ENROLL_SUBJECT_FAILED', error.details)
      );
    }
  }

  async updateSubject(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
        return;
      }

      const { id } = req.params;
      const data = req.body;

      if (data.gender && !Object.values(Gender).includes(data.gender)) {
        res.status(400).json(
          errorResponse('性别参数无效', 'INVALID_GENDER', {
            validValues: Object.values(Gender),
          })
        );
        return;
      }

      if (data.status && !Object.values(SubjectStatus).includes(data.status)) {
        res.status(400).json(
          errorResponse('状态参数无效', 'INVALID_STATUS', {
            validValues: Object.values(SubjectStatus),
          })
        );
        return;
      }

      const updatedSubject = await this.subjectService.updateSubject(id, data, req.user);

      res.json(successResponse(updatedSubject, '更新受试者信息成功'));
    } catch (error: any) {
      logger.error('更新受试者信息失败:', error.message);
      res.status(error.statusCode || 500).json(
        errorResponse(error.message, error.code || 'UPDATE_SUBJECT_FAILED', error.details)
      );
    }
  }

  async updateSubjectStatus(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
        return;
      }

      const { id } = req.params;
      const { status } = req.body;

      if (!status) {
        res.status(400).json(errorResponse('缺少状态参数', 'MISSING_STATUS'));
        return;
      }

      if (!Object.values(SubjectStatus).includes(status)) {
        res.status(400).json(
          errorResponse('状态参数无效', 'INVALID_STATUS', {
            validValues: Object.values(SubjectStatus),
          })
        );
        return;
      }

      const updatedSubject = await this.subjectService.updateSubjectStatus(id, status, req.user);

      if (req.io) {
        req.io.emit('subject:statusUpdate', {
          subjectId: id,
          status,
          timestamp: new Date().toISOString(),
        });
      }

      res.json(successResponse(updatedSubject, '更新受试者状态成功'));
    } catch (error: any) {
      logger.error('更新受试者状态失败:', error.message);
      res.status(error.statusCode || 500).json(
        errorResponse(error.message, error.code || 'UPDATE_SUBJECT_STATUS_FAILED', error.details)
      );
    }
  }

  async getSubjectVisits(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
        return;
      }

      const { id } = req.params;

      const visits = await this.subjectService.getSubjectVisits(id, req.user);

      res.json(successResponse(visits, '获取受试者访视列表成功'));
    } catch (error: any) {
      logger.error('获取受试者访视列表失败:', error.message);
      res.status(error.statusCode || 500).json(
        errorResponse(error.message, error.code || 'GET_SUBJECT_VISITS_FAILED', error.details)
      );
    }
  }

  async getSubjectCRFData(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
        return;
      }

      const { id } = req.params;

      const crfData = await this.subjectService.getSubjectCRFData(id, req.user);

      res.json(successResponse(crfData, '获取受试者CRF数据成功'));
    } catch (error: any) {
      logger.error('获取受试者CRF数据失败:', error.message);
      res.status(error.statusCode || 500).json(
        errorResponse(error.message, error.code || 'GET_SUBJECT_CRF_FAILED', error.details)
      );
    }
  }

  async getSubjectAdverseEvents(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
        return;
      }

      const { id } = req.params;

      const adverseEvents = await this.subjectService.getSubjectAdverseEvents(id, req.user);

      res.json(successResponse(adverseEvents, '获取受试者不良事件成功'));
    } catch (error: any) {
      logger.error('获取受试者不良事件失败:', error.message);
      res.status(error.statusCode || 500).json(
        errorResponse(error.message, error.code || 'GET_SUBJECT_AES_FAILED', error.details)
      );
    }
  }

  async signInformedConsent(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
        return;
      }

      const { id } = req.params;
      const { witness, documentUrl, investigatorId } = req.body;

      if (!witness || !witness.trim()) {
        res.status(400).json(errorResponse('见证人信息不能为空', 'MISSING_WITNESS'));
        return;
      }

      if (!documentUrl || !documentUrl.trim()) {
        res.status(400).json(errorResponse('签署文档URL不能为空', 'MISSING_DOCUMENT_URL'));
        return;
      }

      const result = await this.informedConsentService.signConsent(
        id,
        witness.trim(),
        documentUrl.trim(),
        investigatorId
      );

      res.json(successResponse(result, '知情同意书签署成功'));
    } catch (error: any) {
      logger.error('签署知情同意书失败:', error.message);
      res.status(error.statusCode || 500).json(
        errorResponse(error.message, error.code || 'SIGN_CONSENT_FAILED', error.details)
      );
    }
  }

  async pushInformedConsentTemplate(req: Request, res: Response): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
        return;
      }

      const { id } = req.params;
      const { templateVersion } = req.body;

      const result = await this.informedConsentService.pushTemplateToSubject(
        id,
        templateVersion
      );

      res.json(successResponse(result, '知情同意书模板推送成功'));
    } catch (error: any) {
      logger.error('推送知情同意书模板失败:', error.message);
      res.status(error.statusCode || 500).json(
        errorResponse(error.message, error.code || 'PUSH_TEMPLATE_FAILED', error.details)
      );
    }
  }
}

export default SubjectController;
