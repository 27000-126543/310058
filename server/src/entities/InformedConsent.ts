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
import { ConsentStatus } from './enums';
import { Subject } from './Subject';
import { Project } from './Project';

@Entity('informed_consents')
@Index(['subjectId'], { unique: true })
@Index(['projectId'])
@Index(['status'])
export class InformedConsent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 36, unique: true })
  subjectId: string;

  @Column({ type: 'varchar', length: 36 })
  projectId: string;

  @Column({ type: 'varchar', length: 50 })
  templateVersion: string;

  @Column({ type: 'date', nullable: true })
  signedDate: Date | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  witness: string | null;

  @Column({
    type: 'varchar',
    length: 50,
    enum: ConsentStatus,
    default: ConsentStatus.PENDING,
  })
  status: ConsentStatus;

  @Column({ type: 'varchar', length: 500, nullable: true })
  documentUrl: string | null;

  @CreateDateColumn({ type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'datetime' })
  updatedAt: Date;

  @OneToOne(() => Subject, (subject) => subject.informedConsent, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'subjectId' })
  subject: Subject;

  @ManyToOne(() => Project, (project) => project.informedConsents, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'projectId' })
  project: Project;
}
