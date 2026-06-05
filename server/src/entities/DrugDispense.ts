import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { DispenseStatus } from './enums';
import { Visit } from './Visit';
import { Subject } from './Subject';
import { DrugBatch } from './DrugBatch';

@Entity('drug_dispenses')
@Index(['visitId'])
@Index(['subjectId'])
@Index(['drugBatchId'])
@Index(['status'])
@Index(['dispenseDate'])
@Index(['isLocked'])
export class DrugDispense {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 36 })
  visitId: string;

  @Column({ type: 'varchar', length: 36 })
  subjectId: string;

  @Column({ type: 'varchar', length: 36 })
  drugBatchId: string;

  @Column({ type: 'int' })
  quantity: number;

  @Column({ type: 'varchar', length: 36 })
  dispensedBy: string;

  @Column({ type: 'datetime' })
  dispenseDate: Date;

  @Column({
    type: 'varchar',
    length: 50,
    enum: DispenseStatus,
    default: DispenseStatus.DISPENSED,
  })
  status: DispenseStatus;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @Column({ type: 'boolean', default: false })
  isLocked: boolean;

  @CreateDateColumn({ type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'datetime' })
  updatedAt: Date;

  @ManyToOne(() => Visit, (visit) => visit.drugDispenses, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'visitId' })
  visit: Visit;

  @ManyToOne(() => Subject, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'subjectId' })
  subject: Subject;

  @ManyToOne(() => DrugBatch, (drugBatch) => drugBatch.drugDispenses, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'drugBatchId' })
  drugBatch: DrugBatch;
}
