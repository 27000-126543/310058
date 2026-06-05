import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  OneToOne,
  JoinColumn,
} from 'typeorm';
import { ReviewDecision } from './enums';
import { AdverseEvent } from './AdverseEvent';

@Entity('ethics_reviews')
@Index(['adverseEventId'], { unique: true })
@Index(['reviewer'])
@Index(['decision'])
@Index(['reviewDate'])
export class EthicsReview {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 36, unique: true })
  adverseEventId: string;

  @Column({ type: 'varchar', length: 36 })
  reviewer: string;

  @Column({ type: 'text' })
  comments: string;

  @Column({
    type: 'varchar',
    length: 50,
    enum: ReviewDecision,
  })
  decision: ReviewDecision;

  @Column({ type: 'datetime' })
  reviewDate: Date;

  @Column({ type: 'boolean', default: false })
  unlockRequest: boolean;

  @Column({ type: 'boolean', default: false })
  unlockApproved: boolean;

  @CreateDateColumn({ type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'datetime' })
  updatedAt: Date;

  @OneToOne(() => AdverseEvent, (adverseEvent) => adverseEvent.ethicsReview, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'adverseEventId' })
  adverseEvent: AdverseEvent;
}
