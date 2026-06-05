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
  OneToOne,
} from 'typeorm';
import { SubjectStatus, Gender, TreatmentGroup } from './enums';
import { Project } from './Project';
import { Site } from './Site';
import { Visit } from './Visit';
import { CRFData } from './CRFData';
import { AdverseEvent } from './AdverseEvent';
import { InformedConsent } from './InformedConsent';
import { Randomization } from './Randomization';

@Entity('subjects')
@Index(['patientId'], { unique: true })
@Index(['projectId'])
@Index(['siteId'])
@Index(['status'])
@Index(['gender'])
@Index(['screeningDate'])
@Index(['enrollmentDate'])
export class Subject {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 100, unique: true })
  patientId: string;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({
    type: 'varchar',
    length: 50,
    enum: Gender,
  })
  gender: Gender;

  @Column({ type: 'date' })
  birthDate: Date;

  @Column({ type: 'int' })
  age: number;

  @Column({ type: 'varchar', length: 20 })
  phone: string;

  @Column({ type: 'varchar', length: 36 })
  projectId: string;

  @Column({ type: 'varchar', length: 36 })
  siteId: string;

  @Column({
    type: 'varchar',
    length: 50,
    enum: SubjectStatus,
    default: SubjectStatus.SCREENING,
  })
  status: SubjectStatus;

  @Column({ type: 'date', nullable: true })
  screeningDate: Date | null;

  @Column({ type: 'date', nullable: true })
  enrollmentDate: Date | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  randomizationId: string | null;

  @Column({
    type: 'varchar',
    length: 50,
    enum: TreatmentGroup,
    nullable: true,
  })
  treatmentGroup: TreatmentGroup | null;

  @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
  matchScore: number | null;

  @CreateDateColumn({ type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'datetime' })
  updatedAt: Date;

  @ManyToOne(() => Project, (project) => project.subjects, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'projectId' })
  project: Project;

  @ManyToOne(() => Site, (site) => site.subjects, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'siteId' })
  site: Site;

  @OneToMany(() => Visit, (visit) => visit.subject)
  visits: Visit[];

  @OneToMany(() => CRFData, (crfData) => crfData.subject)
  crfData: CRFData[];

  @OneToMany(() => AdverseEvent, (adverseEvent) => adverseEvent.subject)
  adverseEvents: AdverseEvent[];

  @OneToOne(() => InformedConsent, (informedConsent) => informedConsent.subject)
  informedConsent: InformedConsent;

  @OneToOne(() => Randomization, (randomization) => randomization.subject)
  randomization: Randomization;
}
