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
import { RequestStatus } from './enums';
import { DrugBatch } from './DrugBatch';
import { Site } from './Site';

@Entity('restock_requests')
@Index(['drugBatchId'])
@Index(['siteId'])
@Index(['status'])
@Index(['requestedAt'])
export class RestockRequest {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 36 })
  drugBatchId: string;

  @Column({ type: 'varchar', length: 36 })
  siteId: string;

  @Column({ type: 'int' })
  requestedQuantity: number;

  @Column({ type: 'text' })
  reason: string;

  @Column({
    type: 'varchar',
    length: 50,
    enum: RequestStatus,
    default: RequestStatus.PENDING,
  })
  status: RequestStatus;

  @Column({ type: 'varchar', length: 36 })
  requestedBy: string;

  @Column({ type: 'varchar', length: 36, nullable: true })
  approvedBy: string | null;

  @Column({ type: 'datetime' })
  requestedAt: Date;

  @Column({ type: 'datetime', nullable: true })
  approvedAt: Date | null;

  @CreateDateColumn({ type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'datetime' })
  updatedAt: Date;

  @ManyToOne(() => DrugBatch, (drugBatch) => drugBatch.restockRequests, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'drugBatchId' })
  drugBatch: DrugBatch;

  @ManyToOne(() => Site, (site) => site.restockRequests, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'siteId' })
  site: Site;
}
