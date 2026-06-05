import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
  OneToMany,
} from 'typeorm';
import { CRFStatus } from './enums';
import { BaselineDiff } from './types';
import { Subject } from './Subject';
import { Visit } from './Visit';
import { Project } from './Project';
import { DataQuery } from './DataQuery';

@Entity('crf_data')
@Index(['subjectId'])
@Index(['visitId'])
@Index(['projectId'])
@Index(['formName'])
@Index(['status'])
@Index(['hasQueries'])
@Index(['submittedAt'])
@Index(['isLocked'])
export class CRFData {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 36 })
  subjectId: string;

  @Column({ type: 'varchar', length: 36 })
  visitId: string;

  @Column({ type: 'varchar', length: 36 })
  projectId: string;

  @Column({ type: 'varchar', length: 255 })
  formName: string;

  @Column({ type: 'simple-json' })
  formData: Record<string, any>;

  @Column({ type: 'simple-json', nullable: true })
  baselineDiff: BaselineDiff | null;

  @Column({ type: 'boolean', default: false })
  hasQueries: boolean;

  @Column({
    type: 'varchar',
    length: 50,
    enum: CRFStatus,
    default: CRFStatus.DRAFT,
  })
  status: CRFStatus;

  @Column({ type: 'varchar', length: 36 })
  submittedBy: string;

  @Column({ type: 'datetime' })
  submittedAt: Date;

  @Column({ type: 'varchar', length: 36, nullable: true })
  verifiedBy: string | null;

  @Column({ type: 'datetime', nullable: true })
  verifiedAt: Date | null;

  @Column({ type: 'boolean', default: false })
  isLocked: boolean;

  @CreateDateColumn({ type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'datetime' })
  updatedAt: Date;

  @ManyToOne(() => Subject, (subject) => subject.crfData, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'subjectId' })
  subject: Subject;

  @ManyToOne(() => Visit, (visit) => visit.crfData, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'visitId' })
  visit: Visit;

  @ManyToOne(() => Project, (project) => project.crfData, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'projectId' })
  project: Project;

  @OneToMany(() => DataQuery, (dataQuery) => dataQuery.crfData)
  queries: DataQuery[];
}
