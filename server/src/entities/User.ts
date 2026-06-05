import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToMany,
  JoinTable,
  OneToMany,
} from 'typeorm';
import { UserRole, UserStatus } from './enums';
import { Project } from './Project';
import { Site } from './Site';

@Entity('users')
@Index(['email'], { unique: true })
@Index(['role'])
@Index(['status'])
@Index(['siteId'])
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'varchar', length: 255, unique: true })
  email: string;

  @Column({ type: 'varchar', length: 255, select: false })
  password: string;

  @Column({
    type: 'varchar',
    length: 50,
    enum: UserRole,
  })
  role: UserRole;

  @Column({ type: 'varchar', length: 36, nullable: true })
  siteId: string | null;

  @Column({
    type: 'varchar',
    length: 50,
    enum: UserStatus,
    default: UserStatus.ACTIVE,
  })
  status: UserStatus;

  @CreateDateColumn({ type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'datetime' })
  updatedAt: Date;

  @ManyToMany(() => Project, (project) => project.investigators)
  @JoinTable({
    name: 'user_projects',
    joinColumn: { name: 'userId', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'projectId', referencedColumnName: 'id' },
  })
  projects: Project[];

  @ManyToMany(() => Site)
  @JoinTable({
    name: 'user_sites',
    joinColumn: { name: 'userId', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'siteId', referencedColumnName: 'id' },
  })
  assignedSites: Site[];
}
