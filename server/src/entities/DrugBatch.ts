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
import { DrugStatus } from './enums';
import { Project } from './Project';
import { DrugDispense } from './DrugDispense';
import { RestockRequest } from './RestockRequest';
import { Randomization } from './Randomization';

@Entity('drug_batches')
@Index(['batchNumber'], { unique: true })
@Index(['projectId'])
@Index(['status'])
@Index(['expiryDate'])
export class DrugBatch {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 100, unique: true })
  batchNumber: string;

  @Column({ type: 'varchar', length: 255 })
  drugName: string;

  @Column({ type: 'varchar', length: 255 })
  manufacturer: string;

  @Column({ type: 'date' })
  productionDate: Date;

  @Column({ type: 'date' })
  expiryDate: Date;

  @Column({ type: 'int' })
  quantity: number;

  @Column({ type: 'int' })
  availableQuantity: number;

  @Column({ type: 'varchar', length: 20 })
  unit: string;

  @Column({ type: 'varchar', length: 255 })
  storageCondition: string;

  @Column({
    type: 'varchar',
    length: 50,
    enum: DrugStatus,
    default: DrugStatus.AVAILABLE,
  })
  status: DrugStatus;

  @Column({ type: 'varchar', length: 36, nullable: true })
  projectId: string | null;

  @CreateDateColumn({ type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'datetime' })
  updatedAt: Date;

  @ManyToOne(() => Project, (project) => project.drugBatches, {
    onDelete: 'SET NULL',
    nullable: true,
  })
  @JoinColumn({ name: 'projectId' })
  project: Project | null;

  @OneToMany(() => DrugDispense, (drugDispense) => drugDispense.drugBatch)
  drugDispenses: DrugDispense[];

  @OneToMany(() => RestockRequest, (restockRequest) => restockRequest.drugBatch)
  restockRequests: RestockRequest[];

  @OneToMany(() => Randomization, (randomization) => randomization.drugBatch)
  randomizations: Randomization[];
}
