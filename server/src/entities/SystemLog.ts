import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

export enum LogAction {
  LOGIN = 'login',
  LOGOUT = 'logout',
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LOCK = 'lock',
  UNLOCK = 'unlock',
  SUBMIT = 'submit',
  REVIEW = 'review',
  APPROVE = 'approve',
  REJECT = 'reject',
  EXPORT = 'export',
  REPORT_AE = 'report_ae',
  UPDATE_AE = 'update_ae',
  LOCK_DATA = 'lock_data',
  UNLOCK_DATA = 'unlock_data',
  ETHICS_REVIEW = 'ethics_review',
  REQUEST_UNLOCK = 'request_unlock',
  USER_CREATE = 'user_create',
  USER_UPDATE = 'user_update',
  USER_DELETE = 'user_delete',
  USER_STATUS_CHANGE = 'user_status_change',
  PASSWORD_RESET = 'password_reset',
  PASSWORD_CHANGE = 'password_change',
  PROJECT_ASSIGN = 'project_assign',
  PROJECT_REMOVE = 'project_remove',
  SETTINGS_UPDATE = 'settings_update',
  LOG_EXPORT = 'log_export',
}

export enum LogModule {
  AUTH = 'auth',
  USER = 'user',
  PROJECT = 'project',
  SUBJECT = 'subject',
  CRF = 'crf',
  AE = 'adverse_event',
  ETHICS = 'ethics',
  DRUG = 'drug',
  QUERY = 'query',
  SYSTEM = 'system',
}

@Entity('system_logs')
@Index(['userId'])
@Index(['action'])
@Index(['module'])
@Index(['createdAt'])
@Index(['targetId'])
export class SystemLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 36, nullable: true })
  userId: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  userName: string | null;

  @Column({
    type: 'varchar',
    length: 50,
    enum: LogAction,
  })
  action: LogAction;

  @Column({
    type: 'varchar',
    length: 50,
    enum: LogModule,
  })
  module: LogModule;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'varchar', length: 36, nullable: true })
  targetId: string | null;

  @Column({ type: 'simple-json', nullable: true })
  details: Record<string, any> | null;

  @Column({ type: 'varchar', length: 45, nullable: true })
  ipAddress: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  userAgent: string | null;

  @CreateDateColumn({ type: 'datetime' })
  createdAt: Date;
}
