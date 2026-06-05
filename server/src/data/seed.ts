import 'reflect-metadata';
import * as dotenv from 'dotenv';
import { Repository, ObjectLiteral } from 'typeorm';

import { AppDataSource } from '../../ormconfig';
import { logger } from '../utils/logger';
import { generateAllMockData } from './mockData';
import { User } from '../entities/User';
import { Site } from '../entities/Site';
import { Project } from '../entities/Project';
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
import { SystemLog, LogAction, LogModule } from '../entities/SystemLog';
import { AESeverity, CRFStatus, SubjectStatus } from '../entities/enums';

dotenv.config();

const truncateTable = async <T extends ObjectLiteral>(
  repository: Repository<T>,
  tableName: string
): Promise<void> => {
  await repository.query('DELETE FROM ' + tableName);
  logger.info('已清空表: ' + tableName);
};

const clearAllTables = async (): Promise<void> => {
  logger.info('开始清空所有表数据...');

  const tables = [
    { repo: AppDataSource.getRepository(DataQuery), name: 'data_queries' },
    { repo: AppDataSource.getRepository(EthicsReview), name: 'ethics_reviews' },
    { repo: AppDataSource.getRepository(AdverseEvent), name: 'adverse_events' },
    { repo: AppDataSource.getRepository(DrugDispense), name: 'drug_dispenses' },
    { repo: AppDataSource.getRepository(RestockRequest), name: 'restock_requests' },
    { repo: AppDataSource.getRepository(CRFData), name: 'crf_data' },
    { repo: AppDataSource.getRepository(Randomization), name: 'randomizations' },
    { repo: AppDataSource.getRepository(InformedConsent), name: 'informed_consents' },
    { repo: AppDataSource.getRepository(Visit), name: 'visits' },
    { repo: AppDataSource.getRepository(Subject), name: 'subjects' },
    { repo: AppDataSource.getRepository(DrugBatch), name: 'drug_batches' },
    { repo: AppDataSource.getRepository(ProjectSite), name: 'project_sites' },
    { repo: AppDataSource.getRepository(Project), name: 'projects' },
    { repo: AppDataSource.getRepository(SystemLog), name: 'system_logs' },
    { repo: AppDataSource.getRepository('user_sites'), name: 'user_sites' },
    { repo: AppDataSource.getRepository('user_projects'), name: 'user_projects' },
    { repo: AppDataSource.getRepository(Site), name: 'sites' },
    { repo: AppDataSource.getRepository(User), name: 'users' },
  ];

  for (const table of tables) {
    await truncateTable(table.repo, table.name);
  }

  logger.success('所有表数据已清空');
};

const insertSeedData = async (): Promise<void> => {
  logger.info('开始插入种子数据...');

  const mockData = await generateAllMockData();

  const userRepository = AppDataSource.getRepository(User);
  const siteRepository = AppDataSource.getRepository(Site);
  const projectRepository = AppDataSource.getRepository(Project);
  const projectSiteRepository = AppDataSource.getRepository(ProjectSite);
  const subjectRepository = AppDataSource.getRepository(Subject);
  const informedConsentRepository = AppDataSource.getRepository(InformedConsent);
  const randomizationRepository = AppDataSource.getRepository(Randomization);
  const visitRepository = AppDataSource.getRepository(Visit);
  const drugBatchRepository = AppDataSource.getRepository(DrugBatch);
  const drugDispenseRepository = AppDataSource.getRepository(DrugDispense);
  const restockRequestRepository = AppDataSource.getRepository(RestockRequest);
  const crfDataRepository = AppDataSource.getRepository(CRFData);
  const dataQueryRepository = AppDataSource.getRepository(DataQuery);
  const adverseEventRepository = AppDataSource.getRepository(AdverseEvent);
  const ethicsReviewRepository = AppDataSource.getRepository(EthicsReview);
  const systemLogRepository = AppDataSource.getRepository(SystemLog);

  const users = await userRepository.save(mockData.users);
  logger.success('已插入 ' + users.length + ' 个用户');

  const sites = await siteRepository.save(mockData.sites);
  logger.success('已插入 ' + sites.length + ' 个研究中心');

  const investigator = users.find(u => u.id === mockData.users[0].id);
  if (investigator) {
    investigator.assignedSites = [sites[0]];
    investigator.siteId = sites[0].id;
    await userRepository.save(investigator);
  }

  const projects = await projectRepository.save(mockData.projects);
  logger.success('已插入 ' + projects.length + ' 个项目');

  if (investigator) {
    projects[0].primaryInvestigatorId = investigator.id;
    projects[1].primaryInvestigatorId = investigator.id;
    projects[0].investigators = [investigator];
    projects[1].investigators = [investigator];
    await projectRepository.save(projects);
  }

  const projectSites = await projectSiteRepository.save(mockData.projectSites);
  logger.success('已插入 ' + projectSites.length + ' 个项目-中心关联');

  const subjects = await subjectRepository.save(mockData.subjects);
  logger.success('已插入 ' + subjects.length + ' 个受试者');

  const informedConsents = await informedConsentRepository.save(mockData.informedConsents);
  logger.success('已插入 ' + informedConsents.length + ' 条知情同意书记录');

  const drugBatches = await drugBatchRepository.save(mockData.drugBatches);
  logger.success('已插入 ' + drugBatches.length + ' 个药物批次');

  const randomizations = await randomizationRepository.save(mockData.randomizations);
  logger.success('已插入 ' + randomizations.length + ' 条随机化记录');

  const visits = await visitRepository.save(mockData.visits);
  logger.success('已插入 ' + visits.length + ' 条访视记录');

  const drugDispenses = await drugDispenseRepository.save(mockData.drugDispenses);
  logger.success('已插入 ' + drugDispenses.length + ' 条发药记录');

  const restockRequests = await restockRequestRepository.save(mockData.restockRequests);
  logger.success('已插入 ' + restockRequests.length + ' 条补货申请');

  const crfData = await crfDataRepository.save(mockData.crfData);
  logger.success('已插入 ' + crfData.length + ' 条CRF数据');

  const seriousAEs = mockData.adverseEvents.filter(ae => ae.severity === AESeverity.SERIOUS);
  seriousAEs.forEach(ae => {
    const subjectCRFs = crfData.filter(crf => crf.subjectId === ae.subjectId);
    subjectCRFs.forEach(crf => {
      crf.isLocked = true;
      crf.status = CRFStatus.LOCKED;
    });
  });

  const firstSeriousAE = seriousAEs[0];
  if (firstSeriousAE) {
    firstSeriousAE.isLocked = false;
    const unlockedCRFs = crfData.filter(crf => crf.subjectId === firstSeriousAE.subjectId);
    unlockedCRFs.forEach(crf => {
      crf.isLocked = false;
      crf.status = CRFStatus.VERIFIED;
    });
  }

  await crfDataRepository.save(crfData);

  const dataQueries = await dataQueryRepository.save(mockData.dataQueries);
  logger.success('已插入 ' + dataQueries.length + ' 条数据质疑');

  const adverseEvents = await adverseEventRepository.save(mockData.adverseEvents);
  logger.success('已插入 ' + adverseEvents.length + ' 条不良事件');

  const ethicsReviews = await ethicsReviewRepository.save(mockData.ethicsReviews);
  logger.success('已插入 ' + ethicsReviews.length + ' 条伦理审查记录');

  const systemLogs: SystemLog[] = [];
  const logActions = [
    LogAction.LOGIN, LogAction.CREATE, LogAction.UPDATE, LogAction.SUBMIT, 
    LogAction.REVIEW, LogAction.APPROVE, LogAction.EXPORT, LogAction.REPORT_AE
  ];
  const logModules = [
    LogModule.AUTH, LogModule.SUBJECT, LogModule.CRF, LogModule.AE,
    LogModule.DRUG, LogModule.QUERY, LogModule.SYSTEM, LogModule.PROJECT
  ];

  for (let i = 0; i < 50; i++) {
    const user = users[i % users.length];
    const action = logActions[i % logActions.length];
    const module = logModules[i % logModules.length];
    
    systemLogs.push({
      id: '',
      userId: user.id,
      userName: user.name,
      action,
      module,
      description: user.name + '执行了' + action + '操作',
      targetId: mockData.subjects[i % mockData.subjects.length].id,
      details: { timestamp: new Date().toISOString() },
      ipAddress: '192.168.' + Math.floor(Math.random() * 255) + '.' + Math.floor(Math.random() * 255),
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
      createdAt: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000),
    } as SystemLog);
  }

  await systemLogRepository.save(systemLogs);
  logger.success('已插入 ' + systemLogs.length + ' 条系统日志');

  logger.success('');
  logger.success('========== 种子数据统计 ==========');
  logger.success('用户: ' + users.length);
  logger.success('研究中心: ' + sites.length);
  logger.success('项目: ' + projects.length);
  logger.success('项目-中心关联: ' + projectSites.length);
  logger.success('受试者: ' + subjects.length);
  logger.success('知情同意书: ' + informedConsents.length);
  logger.success('随机化记录: ' + randomizations.length);
  logger.success('访视记录: ' + visits.length);
  logger.success('药物批次: ' + drugBatches.length);
  logger.success('发药记录: ' + drugDispenses.length);
  logger.success('补货申请: ' + restockRequests.length);
  logger.success('CRF数据: ' + crfData.length);
  logger.success('数据质疑: ' + dataQueries.length);
  logger.success('不良事件: ' + adverseEvents.length);
  logger.success('伦理审查: ' + ethicsReviews.length);
  logger.success('系统日志: ' + systemLogs.length);
  logger.success('================================');
  logger.success('');

  projects.forEach(project => {
    const percentage = (project.currentEnrollment / project.targetEnrollment) * 100;
    logger.info(project.name + ': 入组 ' + project.currentEnrollment + '/' + project.targetEnrollment + ' (' + percentage.toFixed(1) + '%)');
  });

  const enrolledSubjects = subjects.filter(s => s.status !== SubjectStatus.SCREENING);
  const experimentalGroup = enrolledSubjects.filter(s => s.treatmentGroup === 'experimental').length;
  const controlGroup = enrolledSubjects.filter(s => s.treatmentGroup === 'control').length;
  logger.info('试验组: ' + experimentalGroup + '人, 对照组: ' + controlGroup + '人');

  const seriousAECount = adverseEvents.filter(ae => ae.severity === AESeverity.SERIOUS).length;
  const aeSuffix = seriousAECount > 0 ? '(其中1条已通过伦理审批并解锁)' : '';
  logger.info('严重不良事件: ' + seriousAECount + '条 ' + aeSuffix);

  logger.success('');
  logger.success('种子数据初始化完成！');
  logger.info('默认账号密码: password123');
  logger.info('研究者: zhang.yisheng@hospital.com');
  logger.info('监查员: li.jiancha@cro.com');
  logger.info('伦理委员: wang.lunli@irb.com');
  logger.info('管理员: zhao.admin@hospital.com');
};

export const isDatabaseEmpty = async (): Promise<boolean> => {
  try {
    const userRepository = AppDataSource.getRepository(User);
    const count = await userRepository.count();
    return count === 0;
  } catch (error) {
    logger.error('检查数据库状态失败:', error);
    return true;
  }
};

export const seedDatabase = async (): Promise<void> => {
  try {
    if (!AppDataSource.isInitialized) {
      await AppDataSource.initialize();
    }
    
    logger.success('数据库连接成功，开始初始化种子数据...');

    await clearAllTables();
    await insertSeedData();
  } catch (error) {
    logger.error('种子数据初始化失败:', error);
    throw error;
  }
};

export const initializeDatabase = async (forceSeed: boolean = false): Promise<void> => {
  const isDev = process.env.NODE_ENV !== 'production';
  
  if (AppDataSource.isInitialized) {
    logger.info('数据库已连接');
  } else {
    await AppDataSource.initialize();
    logger.success('数据库连接成功');
  }

  const empty = await isDatabaseEmpty();
  
  if (empty || forceSeed) {
    if (empty) {
      logger.info('检测到数据库为空，开始初始化种子数据...');
    } else {
      logger.info('强制重新初始化种子数据...');
    }
    await seedDatabase();
  } else {
    logger.info('数据库已有数据，跳过初始化');
  }
};

if (require.main === module) {
  seedDatabase()
    .then(() => {
      process.exit(0);
    })
    .catch(() => {
      process.exit(1);
    });
}
