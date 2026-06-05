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
import { VisitStatus, VisitType } from './enums';
import { Subject } from './Subject';
import { Project } from './Project';
import { DrugDispense } from './DrugDispense';
import { CRFData } from './CRFData';

@Entity('visits')
@Index(['subjectId'])
@Index(['projectId'])
@Index(['visitNumber'])
@Index(['status'])
@Index(['visitType'])
@Index(['plannedDate'])
@Index(['actualDate'])
export class Visit {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 36 })
  subjectId: string;

  @Column({ type: 'varchar', length: 36 })
  projectId: string;

  @Column({ type: 'int' })
  visitNumber: number;

  @Column({ type: 'varchar', length: 100 })
  visitName: string;

  @Column({ type: 'date' })
  plannedDate: Date;

  @Column({ type: 'date', nullable: true })
  actualDate: Date | null;

  @Column({
    type: 'varchar',
    length: 50,
    enum: VisitStatus,
    default: VisitStatus.SCHEDULED,
  })
  status: VisitStatus;

  @Column({
    type: 'varchar',
    length: 50,
    enum: VisitType,
  })
  visitType: VisitType;

  @CreateDateColumn({ type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'datetime' })
  updatedAt: Date;

  @ManyToOne(() => Subject, (subject) => subject.visits, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'subjectId' })
  subject: Subject;

  @ManyToOne(() => Project, (project) => project.visits, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'projectId' })
  project: Project;

  @OneToMany(() => DrugDispense, (drugDispense) => drugDispense.visit)
  drugDispenses: DrugDispense[];

  @OneToMany(() => CRFData, (crfData) => crfData.visit)
  crfData: CRFData[];
}
