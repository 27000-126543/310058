import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
  OneToOne,
} from 'typeorm';
import { AESeverity, AEStatus } from './enums';
import { Subject } from './Subject';
import { Project } from './Project';
import { Site } from './Site';
import { EthicsReview } from './EthicsReview';

@Entity('adverse_events')
@Index(['subjectId'])
@Index(['projectId'])
@Index(['siteId'])
@Index(['severity'])
@Index(['status'])
@Index(['eventDate'])
@Index(['relatedToStudyDrug'])
@Index(['isLocked'])
export class AdverseEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 36 })
  subjectId: string;

  @Column({ type: 'varchar', length: 36 })
  projectId: string;

  @Column({ type: 'varchar', length: 36 })
  siteId: string;

  @Column({ type: 'varchar', length: 255 })
  eventName: string;

  @Column({ type: 'date' })
  eventDate: Date;

  @Column({
    type: 'varchar',
    length: 50,
    enum: AESeverity,
  })
  severity: AESeverity;

  @Column({ type: 'varchar', length: 255, nullable: true })
  seriousness: string | null;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'text' })
  actionTaken: string;

  @Column({ type: 'text' })
  outcome: string;

  @Column({ type: 'boolean', default: false })
  relatedToStudyDrug: boolean;

  @Column({
    type: 'varchar',
    length: 50,
    enum: AEStatus,
    default: AEStatus.ACTIVE,
  })
  status: AEStatus;

  @Column({ type: 'varchar', length: 36 })
  reportedBy: string;

  @Column({ type: 'datetime' })
  reportedAt: Date;

  @Column({ type: 'boolean', default: false })
  isLocked: boolean;

  @CreateDateColumn({ type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'datetime' })
  updatedAt: Date;

  @ManyToOne(() => Subject, (subject) => subject.adverseEvents, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'subjectId' })
  subject: Subject;

  @ManyToOne(() => Project, (project) => project.adverseEvents, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'projectId' })
  project: Project;

  @ManyToOne(() => Site, (site) => site.adverseEvents, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'siteId' })
  site: Site;

  @OneToOne(() => EthicsReview, (ethicsReview) => ethicsReview.adverseEvent, {
    nullable: true,
  })
  ethicsReview: EthicsReview | null;
}
