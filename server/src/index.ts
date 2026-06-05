import 'reflect-metadata';
import * as dotenv from 'dotenv';
import express, { Application, Request, Response, NextFunction } from 'express';
import { createServer, Server as HTTPServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';

import { AppDataSource } from '../ormconfig';
import { logger } from './utils/logger';
import { initializeDatabase, isDatabaseEmpty } from './data/seed';
import { getScheduler } from './utils/scheduler';
import { cache } from './utils/cache';
import {
  PORT,
  NODE_ENV,
  CORS_ORIGIN,
  SOCKET_EVENTS,
  REFRESH_INTERVAL,
  UserRole,
  ROLE_PERMISSIONS,
} from './config';
import {
  AppError,
  errorResponse,
  NotFoundError,
} from './utils/asyncHandler';
import { AuthService } from './services/authService';
import { ProjectService } from './services/projectService';
import { RecruitmentService } from './services/recruitmentService';
import { PatientPoolService } from './services/patientPoolService';
import { CalculationService } from './services/calculationService';
import { RandomizationService } from './services/randomizationService';
import { InformedConsentService } from './services/informedConsentService';
import { SubjectService } from './services/subjectService';
import { SubjectController } from './controllers/subjectController';
import { User } from './entities/User';
import { Project } from './entities/Project';
import { Subject } from './entities/Subject';
import { CRFData } from './entities/CRFData';
import { DataQuery } from './entities/DataQuery';
import { AdverseEvent } from './entities/AdverseEvent';
import { Site } from './entities/Site';
import { ProjectSite } from './entities/ProjectSite';
import { Visit } from './entities/Visit';
import { Randomization } from './entities/Randomization';
import { DrugBatch } from './entities/DrugBatch';
import { DrugDispense } from './entities/DrugDispense';
import { RestockRequest } from './entities/RestockRequest';
import { InformedConsent } from './entities/InformedConsent';
import { SystemLog } from './entities/SystemLog';
import { EthicsReview } from './entities/EthicsReview';
import { createSocketAuthMiddleware } from './middleware/socketAuth';
import { DrugService } from './services/drugService';
import { QueryService } from './services/queryService';
import { CRFService } from './services/crfService';
import { DashboardService } from './services/dashboardService';
import { ReportService } from './services/reportService';
import { RealtimeService } from './services/realtimeService';
import { AdverseEventService } from './services/adverseEventService';
import { EthicsReviewService } from './services/ethicsReviewService';
import { UserService } from './services/userService';
import { SystemService } from './services/systemService';
import authRoutes from './routes/auth.routes';
import projectRoutes from './routes/project.routes';
import subjectRoutes from './routes/subject.routes';
import drugRoutes from './routes/drug.routes';
import crfRoutes from './routes/crf.routes';
import adverseEventRoutes from './routes/adverseEvent.routes';
import userRoutes from './routes/user.routes';
import dashboardRoutes from './routes/dashboard.routes';
import reportRoutes from './routes/report.routes';

dotenv.config();

class Server {
  private app: Application;
  private httpServer: HTTPServer;
  private io: SocketIOServer;
  private realtimeServiceInst: RealtimeService | null = null;

  constructor() {
    this.app = express();
    this.httpServer = createServer(this.app);
    this.io = new SocketIOServer(this.httpServer, {
      cors: {
        origin: CORS_ORIGIN,
        methods: ['GET', 'POST'],
        credentials: true,
      },
    });
    this.initializeMiddlewares();
    this.initializeErrorHandling();
    this.startServer();
  }

  private async startServer(): Promise<void> {
    try {
      await this.initializeDatabase();
      this.initializeRoutes();
      this.initializeSocketIO();
      this.start();
    } catch (error) {
      logger.error('服务器启动失败:', (error as Error).message);
      process.exit(1);
    }
  }

  private async initializeDatabase(): Promise<void> {
    try {
      await AppDataSource.initialize();
      logger.success('数据库连接成功');

      const isDev = NODE_ENV === 'development';
      const empty = await isDatabaseEmpty();

      if (isDev && empty) {
        logger.info('开发环境检测到数据库为空，开始自动初始化种子数据...');
        try {
          const { seedDatabase } = await import('./data/seed');
          await seedDatabase();
          logger.success('种子数据初始化完成');
        } catch (seedError) {
          logger.error('种子数据初始化失败:', seedError);
        }
      } else if (!isDev && empty) {
        logger.warn('生产环境检测到数据库为空，请手动执行 npm run seed 初始化数据');
      } else {
        logger.info('数据库已有数据，跳过初始化');
      }

      this.initializeServices();
      this.initializeScheduler();
    } catch (error) {
      logger.error('数据库连接失败:', (error as Error).message);
      throw error;
    }
  }

  private initializeScheduler(): void {
    if (NODE_ENV !== 'test') {
      const scheduler = getScheduler(AppDataSource);
      scheduler.start();
      this.app.set('scheduler', scheduler);
      logger.success('定时任务调度器已初始化');
    }
  }

  private initializeServices(): void {
    const userRepository = AppDataSource.getRepository(User);
    const authService = new AuthService(userRepository);
    this.app.set('authService', authService);

    const siteRepository = AppDataSource.getRepository(Site);
    const recruitmentService = new RecruitmentService(siteRepository);
    this.app.set('recruitmentService', recruitmentService);

    const projectRepository = AppDataSource.getRepository(Project);
    const subjectRepository = AppDataSource.getRepository(Subject);
    const crfDataRepository = AppDataSource.getRepository(CRFData);
    const dataQueryRepository = AppDataSource.getRepository(DataQuery);
    const adverseEventRepository = AppDataSource.getRepository(AdverseEvent);
    const projectSiteRepository = AppDataSource.getRepository(ProjectSite);
    const visitRepository = AppDataSource.getRepository(Visit);
    const randomizationRepository = AppDataSource.getRepository(Randomization);
    const drugBatchRepository = AppDataSource.getRepository(DrugBatch);
    const consentRepository = AppDataSource.getRepository(InformedConsent);

    const projectService = new ProjectService(
      projectRepository,
      subjectRepository,
      crfDataRepository,
      dataQueryRepository,
      adverseEventRepository,
      siteRepository,
      projectSiteRepository,
      recruitmentService
    );
    this.app.set('projectService', projectService);

    const patientPoolService = new PatientPoolService(200);
    this.app.set('patientPoolService', patientPoolService);

    const calculationService = new CalculationService(drugBatchRepository);
    this.app.set('calculationService', calculationService);

    const randomizationService = new RandomizationService(
      randomizationRepository,
      drugBatchRepository,
      projectRepository
    );
    this.app.set('randomizationService', randomizationService);

    const informedConsentService = new InformedConsentService(
      consentRepository,
      projectRepository,
      subjectRepository
    );
    this.app.set('informedConsentService', informedConsentService);

    const subjectService = new SubjectService(
      subjectRepository,
      projectRepository,
      visitRepository,
      crfDataRepository,
      adverseEventRepository,
      calculationService,
      randomizationService,
      informedConsentService
    );
    this.app.set('subjectService', subjectService);

    const subjectController = new SubjectController(
      subjectService,
      informedConsentService
    );
    this.app.set('subjectController', subjectController);

    const drugDispenseRepository = AppDataSource.getRepository(DrugDispense);
    const restockRequestRepository = AppDataSource.getRepository(RestockRequest);

    const drugService = new DrugService(
      drugBatchRepository,
      drugDispenseRepository,
      restockRequestRepository,
      visitRepository,
      subjectRepository,
      AppDataSource
    );
    this.app.set('drugService', drugService);

    const queryService = new QueryService(
      dataQueryRepository,
      crfDataRepository
    );
    this.app.set('queryService', queryService);

    const crfService = new CRFService(
      crfDataRepository,
      subjectRepository,
      visitRepository,
      queryService,
      AppDataSource
    );
    this.app.set('crfService', crfService);

    const dashboardService = new DashboardService(
      projectRepository,
      subjectRepository,
      crfDataRepository,
      adverseEventRepository,
      siteRepository,
      projectSiteRepository,
      dataQueryRepository
    );
    this.app.set('dashboardService', dashboardService);

    const reportService = new ReportService(
      projectRepository,
      subjectRepository,
      crfDataRepository,
      adverseEventRepository,
      siteRepository,
      projectSiteRepository,
      dataQueryRepository,
      visitRepository
    );
    this.app.set('reportService', reportService);

    this.realtimeServiceInst = new RealtimeService(projectRepository);
    this.app.set('realtimeService', this.realtimeServiceInst);

    this.realtimeServiceInst.addStatsRefreshListener(async () => {
      await dashboardService.refreshAllStats();
    });

    const ethicsReviewRepository = AppDataSource.getRepository(EthicsReview);
    const systemLogRepository = AppDataSource.getRepository(SystemLog);

    const aeService = new AdverseEventService(
      adverseEventRepository,
      ethicsReviewRepository,
      subjectRepository,
      crfDataRepository,
      drugDispenseRepository,
      systemLogRepository,
      AppDataSource
    );
    this.app.set('aeService', aeService);

    const ethicsReviewService = new EthicsReviewService(
      ethicsReviewRepository,
      adverseEventRepository,
      userRepository,
      systemLogRepository,
      aeService,
      AppDataSource
    );
    this.app.set('ethicsReviewService', ethicsReviewService);

    const userService = new UserService(
      userRepository,
      projectRepository,
      systemLogRepository,
      AppDataSource
    );
    this.app.set('userService', userService);

    const systemService = new SystemService(systemLogRepository);
    this.app.set('systemService', systemService);

    logger.success('服务初始化完成');
  }

  private initializeMiddlewares(): void {
    this.app.use(helmet());

    this.app.use(cors({
      origin: CORS_ORIGIN,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }));

    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    this.app.use(morgan('combined', {
      stream: {
        write: (message: string) => {
          logger.info(message.trim());
        },
      },
    }));

    this.app.use((req: Request, res: Response, next: NextFunction) => {
      req.io = this.io;
      next();
    });
  }

  private initializeRoutes(): void {
    this.app.get('/health', async (req: Request, res: Response) => {
      try {
        const userRepository = AppDataSource.getRepository(User);
        const subjectRepository = AppDataSource.getRepository(Subject);
        const projectRepository = AppDataSource.getRepository(Project);
        const queryRepository = AppDataSource.getRepository(DataQuery);
        const aeRepository = AppDataSource.getRepository(AdverseEvent);
        const drugBatchRepository = AppDataSource.getRepository(DrugBatch);

        const [
          userCount,
          subjectCount,
          projectCount,
          queryCount,
          aeCount,
          drugBatchCount,
        ] = await Promise.all([
          userRepository.count(),
          subjectRepository.count(),
          projectRepository.count(),
          queryRepository.count(),
          aeRepository.count(),
          drugBatchRepository.count(),
        ]);

        const cacheStats = cache.getStats();
        const scheduler = this.app.get('scheduler');
        const schedulerStatus = scheduler ? scheduler.getTaskStatus() : null;
        const dbEmpty = await isDatabaseEmpty();

        res.json({
          success: true,
          message: '临床试验管理平台后端服务运行正常',
          timestamp: new Date().toISOString(),
          data: {
            status: 'healthy',
            environment: NODE_ENV,
            database: {
              connected: AppDataSource.isInitialized,
              isEmpty: dbEmpty,
              stats: {
                users: userCount,
                subjects: subjectCount,
                projects: projectCount,
                queries: queryCount,
                adverseEvents: aeCount,
                drugBatches: drugBatchCount,
              },
            },
            cache: {
              size: cacheStats.size,
              keys: cacheStats.keys.length,
            },
            scheduler: {
              running: scheduler ? scheduler.isSchedulerStarted() : false,
              tasks: schedulerStatus,
            },
            seed: {
              command: 'npm run seed',
              autoSeed: NODE_ENV === 'development',
            },
          },
        });
      } catch (error) {
        res.status(500).json({
          success: false,
          message: '健康检查失败',
          timestamp: new Date().toISOString(),
          error: (error as Error).message,
        });
      }
    });

    this.app.get('/api/config', (req: Request, res: Response) => {
      res.json({
        success: true,
        message: '配置信息',
        data: {
          refreshInterval: REFRESH_INTERVAL,
          roles: Object.keys(ROLE_PERMISSIONS) as UserRole[],
        },
      });
    });

    this.app.use('/api/auth', authRoutes);
    this.app.use('/api/projects', projectRoutes);
    this.app.use('/api/subjects', subjectRoutes);
    this.app.use('/api/drugs', drugRoutes);
    this.app.use('/api/crf', crfRoutes);
    this.app.use('/api/adverse-events', adverseEventRoutes);
    this.app.use('/api/users', userRoutes);
    this.app.use('/api/dashboard', dashboardRoutes);
    this.app.use('/api/reports', reportRoutes);

    this.app.all('*', (req: Request, res: Response, next: NextFunction) => {
      next(new NotFoundError(`路由 ${req.originalUrl} 不存在`));
    });
  }

  private initializeSocketIO(): void {
    const userRepository = AppDataSource.getRepository(User);
    const socketAuthMiddleware = createSocketAuthMiddleware(userRepository);
    this.io.use(socketAuthMiddleware);

    this.io.on(SOCKET_EVENTS.CONNECTION, (socket) => {
      const authSocket = socket as any;
      const userEmail = authSocket.user?.email || '未知用户';
      logger.info(`Socket.IO 客户端连接: ${socket.id} (用户: ${userEmail})`);

      socket.on('join:subscribe', (room: string) => {
        socket.join(room);
        logger.debug(`客户端 ${socket.id} 加入房间: ${room}`);
      });

      socket.on('leave:unsubscribe', (room: string) => {
        socket.leave(room);
        logger.debug(`客户端 ${socket.id} 离开房间: ${room}`);
      });

      socket.on(SOCKET_EVENTS.DISCONNECT, () => {
        logger.info(`Socket.IO 客户端断开连接: ${socket.id} (用户: ${userEmail})`);
      });
    });

    if (this.realtimeServiceInst) {
      this.realtimeServiceInst.initialize(this.io);
      this.realtimeServiceInst.scheduleStatsRefresh(REFRESH_INTERVAL);
    }
  }

  private initializeErrorHandling(): void {
    this.app.use((error: Error, req: Request, res: Response, next: NextFunction) => {
      logger.error(`错误: ${error.message}`);

      if (error instanceof AppError) {
        return res.status(error.statusCode).json(
          errorResponse(error.message, error.code, error.details)
        );
      }

      if ((error as any).name === 'SyntaxError' && (error as any).type === 'entity.parse.failed') {
        return res.status(400).json(
          errorResponse('请求体格式错误', 'BAD_REQUEST', {
            details: 'JSON 解析失败，请检查请求体格式',
          })
        );
      }

      return res.status(500).json(
        errorResponse(
          NODE_ENV === 'development' ? error.message : '服务器内部错误',
          'INTERNAL_ERROR',
          NODE_ENV === 'development' ? { stack: error.stack } : undefined
        )
      );
    });
  }

  public getIO(): SocketIOServer {
    return this.io;
  }

  public getApp(): Application {
    return this.app;
  }

  public start(): void {
    this.httpServer.listen(PORT, () => {
      logger.success(`服务器启动成功，监听端口: ${PORT}`);
      logger.info(`环境: ${NODE_ENV}`);
      logger.info(`健康检查: http://localhost:${PORT}/health`);
    });
  }
}

const server = new Server();

export default server;
