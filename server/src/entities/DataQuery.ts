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
import { QueryStatus } from './enums';
import { CRFData } from './CRFData';

@Entity('data_queries')
@Index(['crfDataId'])
@Index(['fieldName'])
@Index(['status'])
@Index(['queryCreatedAt'])
@Index(['deadline'])
export class DataQuery {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 36 })
  crfDataId: string;

  @Column({ type: 'varchar', length: 255 })
  fieldName: string;

  @Column({ type: 'text' })
  question: string;

  @Column({ type: 'text', nullable: true })
  response: string | null;

  @Column({
    type: 'varchar',
    length: 50,
    enum: QueryStatus,
    default: QueryStatus.PENDING,
  })
  status: QueryStatus;

  @Column({ type: 'datetime' })
  queryCreatedAt: Date;

  @Column({ type: 'datetime', nullable: true })
  respondedAt: Date | null;

  @Column({ type: 'datetime', nullable: true })
  resolvedAt: Date | null;

  @Column({ type: 'datetime' })
  deadline: Date;

  @Column({ type: 'varchar', length: 36 })
  createdBy: string;

  @CreateDateColumn({ type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'datetime' })
  updatedAt: Date;

  @ManyToOne(() => CRFData, (crfData) => crfData.queries, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'crfDataId' })
  crfData: CRFData;
}
