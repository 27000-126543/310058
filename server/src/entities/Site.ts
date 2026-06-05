import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  OneToMany,
} from 'typeorm';
import { SiteStatus } from './enums';
import { ProjectSite } from './ProjectSite';
import { Subject } from './Subject';
import { RestockRequest } from './RestockRequest';
import { AdverseEvent } from './AdverseEvent';
import { Randomization } from './Randomization';

@Entity('sites')
@Index(['code'], { unique: true })
@Index(['status'])
export class Site {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'varchar', length: 50, unique: true })
  code: string;

  @Column({ type: 'varchar', length: 500 })
  address: string;

  @Column({ type: 'varchar', length: 100 })
  contact: string;

  @Column({ type: 'varchar', length: 20 })
  phone: string;

  @Column({
    type: 'varchar',
    length: 50,
    enum: SiteStatus,
    default: SiteStatus.ACTIVE,
  })
  status: SiteStatus;

  @CreateDateColumn({ type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'datetime' })
  updatedAt: Date;

  @OneToMany(() => ProjectSite, (projectSite) => projectSite.site)
  projectSites: ProjectSite[];

  @OneToMany(() => Subject, (subject) => subject.site)
  subjects: Subject[];

  @OneToMany(() => RestockRequest, (restockRequest) => restockRequest.site)
  restockRequests: RestockRequest[];

  @OneToMany(() => AdverseEvent, (adverseEvent) => adverseEvent.site)
  adverseEvents: AdverseEvent[];

  @OneToMany(() => Randomization, (randomization) => randomization.site)
  randomizations: Randomization[];
}
