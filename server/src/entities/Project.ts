import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToMany,
  OneToMany,
} from 'typeorm';
import { TrialPhase, ProjectStatus } from './enums';
import { Criterion, RecruitmentPlan } from './types';
import { Site } from './Site';
import { User } from './User';
import { Subject } from './Subject';
import { ProjectSite } from './ProjectSite';
import { InformedConsent } from './InformedConsent';
import { Randomization } from './Randomization';
import { Visit } from './Visit';
import { DrugBatch } from './DrugBatch';
import { CRFData } from './CRFData';
import { AdverseEvent } from './AdverseEvent';

@Entity('projects')
@Index(['code'], { unique: true })
@Index(['status'])
@Index(['trialPhase'])
@Index(['startDate'])
@Index(['endDate'])
export class Project {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'varchar', length: 50, unique: true })
  code: string;

  @Column({ type: 'varchar', length: 255 })
  sponsor: string;

  @Column({
    type: 'varchar',
    length: 50,
    enum: TrialPhase,
  })
  trialPhase: TrialPhase;

  @Column({
    type: 'varchar',
    length: 50,
    enum: ProjectStatus,
    default: ProjectStatus.PLANNING,
  })
  status: ProjectStatus;

  @Column({ type: 'date' })
  startDate: Date;

  @Column({ type: 'date' })
  endDate: Date;

  @Column({ type: 'int' })
  targetEnrollment: number;

  @Column({ type: 'int', default: 0 })
  currentEnrollment: number;

  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  budget: number;

  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  budgetUsed: number;

  @Column({ type: 'simple-json' })
  inclusionCriteria: Criterion[];

  @Column({ type: 'simple-json' })
  exclusionCriteria: Criterion[];

  @Column({ type: 'simple-json', nullable: true })
  recruitmentPlan: RecruitmentPlan | null;

  @Column({ type: 'varchar', length: 36, nullable: true })
  primaryInvestigatorId: string | null;

  @CreateDateColumn({ type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'datetime' })
  updatedAt: Date;

  @ManyToMany(() => Site, (site) => site.projectSites)
  sites: Site[];

  @ManyToMany(() => User, (user) => user.projects)
  investigators: User[];

  @OneToMany(() => Subject, (subject) => subject.project)
  subjects: Subject[];

  @OneToMany(() => ProjectSite, (projectSite) => projectSite.project)
  projectSites: ProjectSite[];

  @OneToMany(() => InformedConsent, (informedConsent) => informedConsent.project)
  informedConsents: InformedConsent[];

  @OneToMany(() => Randomization, (randomization) => randomization.project)
  randomizations: Randomization[];

  @OneToMany(() => Visit, (visit) => visit.project)
  visits: Visit[];

  @OneToMany(() => DrugBatch, (drugBatch) => drugBatch.project)
  drugBatches: DrugBatch[];

  @OneToMany(() => CRFData, (crfData) => crfData.project)
  crfData: CRFData[];

  @OneToMany(() => AdverseEvent, (adverseEvent) => adverseEvent.project)
  adverseEvents: AdverseEvent[];
}
