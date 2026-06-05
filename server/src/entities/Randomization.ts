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
import { TreatmentGroup } from './enums';
import { Subject } from './Subject';
import { Project } from './Project';
import { Site } from './Site';
import { DrugBatch } from './DrugBatch';

@Entity('randomizations')
@Index(['subjectId'], { unique: true })
@Index(['randomNumber'], { unique: true })
@Index(['projectId'])
@Index(['siteId'])
@Index(['treatmentGroup'])
@Index(['blockNumber'])
export class Randomization {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 36, unique: true })
  subjectId: string;

  @Column({ type: 'varchar', length: 36 })
  projectId: string;

  @Column({ type: 'varchar', length: 36 })
  siteId: string;

  @Column({ type: 'varchar', length: 100, unique: true })
  randomNumber: string;

  @Column({
    type: 'varchar',
    length: 50,
    enum: TreatmentGroup,
  })
  treatmentGroup: TreatmentGroup;

  @Column({ type: 'int' })
  blockNumber: number;

  @Column({ type: 'datetime' })
  randomizationDate: Date;

  @Column({ type: 'varchar', length: 36, nullable: true })
  drugBatchId: string | null;

  @CreateDateColumn({ type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'datetime' })
  updatedAt: Date;

  @OneToOne(() => Subject, (subject) => subject.randomization, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'subjectId' })
  subject: Subject;

  @ManyToOne(() => Project, (project) => project.randomizations, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'projectId' })
  project: Project;

  @ManyToOne(() => Site, (site) => site.randomizations, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'siteId' })
  site: Site;

  @ManyToOne(() => DrugBatch, (drugBatch) => drugBatch.randomizations, {
    onDelete: 'SET NULL',
    nullable: true,
  })
  @JoinColumn({ name: 'drugBatchId' })
  drugBatch: DrugBatch | null;
}
