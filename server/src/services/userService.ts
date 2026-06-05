import { Repository, DataSource } from 'typeorm';
import { User } from '../entities/User';
import { Project } from '../entities/Project';
import { SystemLog, LogAction, LogModule } from '../entities/SystemLog';
import { UserRole, UserStatus } from '../entities/enums';
import { NotFoundError, ForbiddenError, ConflictError, BadRequestError, UnauthorizedError } from '../utils/asyncHandler';
import { logger } from '../utils/logger';
import { isAdmin } from '../utils/permission';
import { hashPassword, verifyPassword } from './authService';

export interface UserFilters {
  role?: UserRole;
  status?: UserStatus;
  siteId?: string;
  projectId?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface CreateUserData {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  siteId?: string;
  status?: UserStatus;
}

export interface UpdateUserData {
  name?: string;
  email?: string;
  role?: UserRole;
  siteId?: string;
  status?: UserStatus;
}

export class UserService {
  private userRepository: Repository<User>;
  private projectRepository: Repository<Project>;
  private systemLogRepository: Repository<SystemLog>;
  private dataSource: DataSource;

  constructor(
    userRepository: Repository<User>,
    projectRepository: Repository<Project>,
    systemLogRepository: Repository<SystemLog>,
    dataSource: DataSource
  ) {
    this.userRepository = userRepository;
    this.projectRepository = projectRepository;
    this.systemLogRepository = systemLogRepository;
    this.dataSource = dataSource;
  }

  private checkAdminPermission(user: { role: UserRole }): void {
    if (!isAdmin(user.role)) {
      throw new ForbiddenError('只有管理员可以执行此操作');
    }
  }

  private async createSystemLog(
    action: LogAction,
    module: LogModule,
    description: string,
    targetId: string | null,
    user: { id: string; name?: string },
    details?: Record<string, any>
  ): Promise<void> {
    const log = this.systemLogRepository.create({
      userId: user.id,
      userName: user.name || null,
      action,
      module,
      description,
      targetId,
      details: details || null,
    });
    await this.systemLogRepository.save(log);
  }

  private async findUserByEmail(email: string, includePassword: boolean = false): Promise<User | null> {
    const queryBuilder = this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.projects', 'projects')
      .leftJoinAndSelect('user.assignedSites', 'assignedSites')
      .where('user.email = :email', { email });

    if (includePassword) {
      queryBuilder.addSelect('user.password');
    }

    return queryBuilder.getOne();
  }

  async getUsers(
    filters: UserFilters,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[] }
  ): Promise<{ data: Omit<User, 'password'>[]; total: number; page: number; pageSize: number }> {
    this.checkAdminPermission(user);

    const queryBuilder = this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.projects', 'projects')
      .leftJoinAndSelect('user.assignedSites', 'assignedSites');

    if (filters.role) {
      queryBuilder.andWhere('user.role = :role', { role: filters.role });
    }

    if (filters.status) {
      queryBuilder.andWhere('user.status = :status', { status: filters.status });
    }

    if (filters.siteId) {
      queryBuilder.andWhere('user.siteId = :siteId', { siteId: filters.siteId });
    }

    if (filters.projectId) {
      queryBuilder.leftJoin('user.projects', 'p');
      queryBuilder.andWhere('p.id = :projectId', { projectId: filters.projectId });
    }

    if (filters.search) {
      queryBuilder.andWhere(
        '(user.name LIKE :search OR user.email LIKE :search)',
        { search: `%${filters.search}%` }
      );
    }

    const page = filters.page || 1;
    const pageSize = filters.pageSize || 20;
    const skip = (page - 1) * pageSize;

    const [data, total] = await queryBuilder
      .orderBy('user.createdAt', 'DESC')
      .skip(skip)
      .take(pageSize)
      .getManyAndCount();

    const usersWithoutPassword = data.map((u) => {
      const { password, ...userWithoutPassword } = u;
      return userWithoutPassword as Omit<User, 'password'>;
    });

    return { data: usersWithoutPassword, total, page, pageSize };
  }

  async getUserById(
    id: string,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[]; id: string }
  ): Promise<Omit<User, 'password'>> {
    if (!isAdmin(user.role) && user.id !== id) {
      throw new ForbiddenError('您无权查看其他用户的信息');
    }

    const queryBuilder = this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.projects', 'projects')
      .leftJoinAndSelect('user.assignedSites', 'assignedSites')
      .where('user.id = :id', { id });

    const foundUser = await queryBuilder.getOne();

    if (!foundUser) {
      throw new NotFoundError('用户不存在');
    }

    const { password, ...userWithoutPassword } = foundUser;
    return userWithoutPassword as Omit<User, 'password'>;
  }

  async createUser(
    userData: CreateUserData,
    user: { role: UserRole; id: string; name?: string }
  ): Promise<Omit<User, 'password'>> {
    this.checkAdminPermission(user);

    const existingUser = await this.findUserByEmail(userData.email);
    if (existingUser) {
      throw new ConflictError('该邮箱已被注册');
    }

    const hashedPassword = await hashPassword(userData.password);

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const newUser = queryRunner.manager.create(User, {
        name: userData.name.trim(),
        email: userData.email.trim().toLowerCase(),
        password: hashedPassword,
        role: userData.role,
        siteId: userData.siteId,
        status: userData.status || UserStatus.ACTIVE,
      });

      const savedUser = await queryRunner.manager.save(newUser);

      await this.createSystemLog(
        LogAction.USER_CREATE,
        LogModule.USER,
        `创建用户: ${savedUser.email}, 角色: ${savedUser.role}`,
        savedUser.id,
        user,
        { email: savedUser.email, role: savedUser.role }
      );

      await queryRunner.commitTransaction();

      const { password, ...userWithoutPassword } = savedUser;

      logger.success(
        `用户创建成功，用户ID: ${savedUser.id}, 邮箱: ${savedUser.email}, 操作人: ${user.id}`
      );

      return userWithoutPassword as Omit<User, 'password'>;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async updateUser(
    id: string,
    userData: UpdateUserData,
    user: { role: UserRole; projectIds?: string[]; siteIds?: string[]; id: string; name?: string }
  ): Promise<Omit<User, 'password'>> {
    if (!isAdmin(user.role) && user.id !== id) {
      throw new ForbiddenError('您无权修改其他用户的信息');
    }

    if (userData.role && !isAdmin(user.role)) {
      throw new ForbiddenError('只有管理员可以修改用户角色');
    }

    const foundUser = await this.userRepository.findOne({ where: { id } });
    if (!foundUser) {
      throw new NotFoundError('用户不存在');
    }

    if (userData.email && userData.email !== foundUser.email) {
      const existingUser = await this.findUserByEmail(userData.email);
      if (existingUser) {
        throw new ConflictError('该邮箱已被注册');
      }
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const updateData: Partial<User> = {};
      if (userData.name !== undefined) updateData.name = userData.name.trim();
      if (userData.email !== undefined) updateData.email = userData.email.trim().toLowerCase();
      if (userData.role !== undefined) updateData.role = userData.role;
      if (userData.siteId !== undefined) updateData.siteId = userData.siteId;
      if (userData.status !== undefined) updateData.status = userData.status;

      const updatedUser = await queryRunner.manager.save(User, {
        ...foundUser,
        ...updateData,
      });

      await this.createSystemLog(
        LogAction.USER_UPDATE,
        LogModule.USER,
        `更新用户信息: ${updatedUser.email}`,
        id,
        user,
        { changes: updateData }
      );

      await queryRunner.commitTransaction();

      const { password, ...userWithoutPassword } = updatedUser;

      logger.success(
        `用户更新成功，用户ID: ${id}, 操作人: ${user.id}`
      );

      return userWithoutPassword as Omit<User, 'password'>;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async deleteUser(
    id: string,
    user: { role: UserRole; id: string; name?: string }
  ): Promise<void> {
    this.checkAdminPermission(user);

    const foundUser = await this.userRepository.findOne({ where: { id } });
    if (!foundUser) {
      throw new NotFoundError('用户不存在');
    }

    if (foundUser.id === user.id) {
      throw new BadRequestError('不能删除自己的账户');
    }

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      await queryRunner.manager.delete(User, id);

      await this.createSystemLog(
        LogAction.USER_DELETE,
        LogModule.USER,
        `删除用户: ${foundUser.email}`,
        id,
        user,
        { email: foundUser.email }
      );

      await queryRunner.commitTransaction();

      logger.success(
        `用户删除成功，用户ID: ${id}, 邮箱: ${foundUser.email}, 操作人: ${user.id}`
      );
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async updateUserStatus(
    id: string,
    status: UserStatus,
    user: { role: UserRole; id: string; name?: string }
  ): Promise<Omit<User, 'password'>> {
    this.checkAdminPermission(user);

    const foundUser = await this.userRepository.findOne({ where: { id } });
    if (!foundUser) {
      throw new NotFoundError('用户不存在');
    }

    if (foundUser.id === user.id) {
      throw new BadRequestError('不能修改自己的账户状态');
    }

    const validStatuses = [UserStatus.ACTIVE, UserStatus.DISABLED];
    if (!validStatuses.includes(status)) {
      throw new BadRequestError(`状态必须是以下值之一: ${validStatuses.join(', ')}`);
    }

    foundUser.status = status;
    const updatedUser = await this.userRepository.save(foundUser);

    await this.createSystemLog(
      LogAction.USER_STATUS_CHANGE,
      LogModule.USER,
      `更新用户状态: ${foundUser.email} -> ${status}`,
      id,
      user,
      { oldStatus: foundUser.status, newStatus: status }
    );

    logger.success(
      `用户状态更新成功，用户ID: ${id}, 新状态: ${status}, 操作人: ${user.id}`
    );

    const { password, ...userWithoutPassword } = updatedUser;
    return userWithoutPassword as Omit<User, 'password'>;
  }

  async resetPassword(
    id: string,
    newPassword: string,
    user: { role: UserRole; id: string; name?: string }
  ): Promise<void> {
    this.checkAdminPermission(user);

    const foundUser = await this.findUserById(id);
    if (!foundUser) {
      throw new NotFoundError('用户不存在');
    }

    if (newPassword.length < 8) {
      throw new BadRequestError('密码长度至少为8位');
    }

    const hashedPassword = await hashPassword(newPassword);

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      await queryRunner.manager.update(User, id, { password: hashedPassword });

      await this.createSystemLog(
        LogAction.PASSWORD_RESET,
        LogModule.USER,
        `重置用户密码: ${foundUser.email}`,
        id,
        user
      );

      await queryRunner.commitTransaction();

      logger.success(
        `用户密码重置成功，用户ID: ${id}, 操作人: ${user.id}`
      );
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async changePassword(
    userId: string,
    oldPassword: string,
    newPassword: string,
    user: { role: UserRole; id: string; name?: string }
  ): Promise<void> {
    if (user.id !== userId) {
      throw new ForbiddenError('您只能修改自己的密码');
    }

    const foundUser = await this.findUserById(userId, true);
    if (!foundUser) {
      throw new NotFoundError('用户不存在');
    }

    const userWithPassword = await this.userRepository
      .createQueryBuilder('user')
      .addSelect('user.password')
      .where('user.id = :id', { id: userId })
      .getOne();

    if (!userWithPassword) {
      throw new NotFoundError('用户不存在');
    }

    const isPasswordValid = await verifyPassword(oldPassword, userWithPassword.password);
    if (!isPasswordValid) {
      throw new UnauthorizedError('原密码错误');
    }

    if (newPassword.length < 8) {
      throw new BadRequestError('新密码长度至少为8位');
    }

    if (newPassword === oldPassword) {
      throw new BadRequestError('新密码不能与原密码相同');
    }

    const hashedPassword = await hashPassword(newPassword);

    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      await queryRunner.manager.update(User, userId, { password: hashedPassword });

      await this.createSystemLog(
        LogAction.PASSWORD_CHANGE,
        LogModule.USER,
        `用户修改密码`,
        userId,
        user
      );

      await queryRunner.commitTransaction();

      logger.success(
        `用户密码修改成功，用户ID: ${userId}`
      );
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async assignProject(
    userId: string,
    projectId: string,
    user: { role: UserRole; id: string; name?: string }
  ): Promise<Omit<User, 'password'>> {
    this.checkAdminPermission(user);

    const foundUser = await this.userRepository.findOne({
      where: { id: userId },
      relations: ['projects'],
    });
    if (!foundUser) {
      throw new NotFoundError('用户不存在');
    }

    if (foundUser.role !== UserRole.INVESTIGATOR) {
      throw new BadRequestError('只能为研究者分配项目');
    }

    const project = await this.projectRepository.findOne({ where: { id: projectId } });
    if (!project) {
      throw new NotFoundError('项目不存在');
    }

    const alreadyAssigned = foundUser.projects.some((p) => p.id === projectId);
    if (alreadyAssigned) {
      throw new ConflictError('该用户已分配此项目');
    }

    foundUser.projects.push(project);
    const updatedUser = await this.userRepository.save(foundUser);

    await this.createSystemLog(
      LogAction.PROJECT_ASSIGN,
      LogModule.USER,
      `为用户分配项目: ${foundUser.email} -> ${project.name}`,
      userId,
      user,
      { projectId, projectName: project.name }
    );

    logger.success(
      `项目分配成功，用户ID: ${userId}, 项目ID: ${projectId}, 操作人: ${user.id}`
    );

    const { password, ...userWithoutPassword } = updatedUser;
    return userWithoutPassword as Omit<User, 'password'>;
  }

  async removeProject(
    userId: string,
    projectId: string,
    user: { role: UserRole; id: string; name?: string }
  ): Promise<Omit<User, 'password'>> {
    this.checkAdminPermission(user);

    const foundUser = await this.userRepository.findOne({
      where: { id: userId },
      relations: ['projects'],
    });
    if (!foundUser) {
      throw new NotFoundError('用户不存在');
    }

    const projectIndex = foundUser.projects.findIndex((p) => p.id === projectId);
    if (projectIndex === -1) {
      throw new ConflictError('该用户未分配此项目');
    }

    const removedProject = foundUser.projects[projectIndex];
    foundUser.projects.splice(projectIndex, 1);
    const updatedUser = await this.userRepository.save(foundUser);

    await this.createSystemLog(
      LogAction.PROJECT_REMOVE,
      LogModule.USER,
      `移除用户项目: ${foundUser.email} -> ${removedProject.name}`,
      userId,
      user,
      { projectId, projectName: removedProject.name }
    );

    logger.success(
      `项目移除成功，用户ID: ${userId}, 项目ID: ${projectId}, 操作人: ${user.id}`
    );

    const { password, ...userWithoutPassword } = updatedUser;
    return userWithoutPassword as Omit<User, 'password'>;
  }

  private async findUserById(id: string, includePassword: boolean = false): Promise<User | null> {
    const queryBuilder = this.userRepository
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.projects', 'projects')
      .leftJoinAndSelect('user.assignedSites', 'assignedSites')
      .where('user.id = :id', { id });

    if (includePassword) {
      queryBuilder.addSelect('user.password');
    }

    return queryBuilder.getOne();
  }
}
