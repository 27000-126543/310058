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
import { ProjectSiteStatus } from './enums';
import { Project } from './Project';
import { Site } from './Site';

@Entity('project_sites')
@Index(['projectId', 'siteId'], { unique: true })
@Index(['status'])
export class ProjectSite {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 36 })
  projectId: string;

  @Column({ type: 'varchar', length: 36 })
  siteId: string;

  @Column({ type: 'int', default: 0 })
  targetEnrollment: number;

  @Column({ type: 'int', default: 0 })
  currentEnrollment: number;

  @Column({
    type: 'varchar',
    length: 50,
    enum: ProjectSiteStatus,
    default: ProjectSiteStatus.ACTIVE,
  })
  status: ProjectSiteStatus;

  @CreateDateColumn({ type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'datetime' })
  updatedAt: Date;

  @ManyToOne(() => Project, (project) => project.projectSites, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'projectId' })
  project: Project;

  @ManyToOne(() => Site, (site) => site.projectSites, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'siteId' })
  site: Site;
}
