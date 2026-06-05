import { Request, Response } from 'express';
import { IsString, IsNotEmpty, IsEnum, IsDateString, IsNumber, IsArray, IsOptional, Min, Max, ValidateNested, IsUUID } from 'class-validator';
import { Type } from 'class-transformer';
import { TrialPhase, ProjectStatus, CriterionType } from '../entities/enums';
import type { Criterion } from '../entities/types';
import { asyncHandler, successResponse, errorResponse, ValidationError } from '../utils/asyncHandler';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { logger } from '../utils/logger';

class CriterionDto {
  @IsString()
  @IsNotEmpty()
  id!: string;

  @IsEnum(CriterionType)
  type!: CriterionType;

  @IsString()
  @IsNotEmpty()
  category!: string;

  @IsString()
  @IsNotEmpty()
  description!: string;

  @IsString()
  @IsNotEmpty()
  field!: string;

  @IsString()
  @IsNotEmpty()
  operator!: string;

  value!: any;

  @IsNumber()
  weight!: number;
}

class CreateProjectDto {
  @IsString()
  @IsNotEmpty({ message: '项目名称不能为空' })
  name!: string;

  @IsString()
  @IsNotEmpty({ message: '项目编号不能为空' })
  code!: string;

  @IsString()
  @IsNotEmpty({ message: '申办方不能为空' })
  sponsor!: string;

  @IsEnum(TrialPhase, { message: '无效的试验阶段' })
  trialPhase!: TrialPhase;

  @IsDateString({}, { message: '开始日期格式无效' })
  startDate!: string;

  @IsDateString({}, { message: '结束日期格式无效' })
  endDate!: string;

  @IsNumber({}, { message: '目标入组人数必须是数字' })
  @Min(1, { message: '目标入组人数至少为1' })
  targetEnrollment!: number;

  @IsNumber({}, { message: '预算必须是数字' })
  @Min(0, { message: '预算不能为负数' })
  budget!: number;

  @IsArray({ message: '入组标准必须是数组' })
  @ValidateNested({ each: true })
  @Type(() => CriterionDto)
  inclusionCriteria!: CriterionDto[];

  @IsArray({ message: '排除标准必须是数组' })
  @ValidateNested({ each: true })
  @Type(() => CriterionDto)
  exclusionCriteria!: CriterionDto[];

  @IsOptional()
  @IsUUID('4', { message: '主要研究者ID格式无效' })
  primaryInvestigatorId?: string;

  @IsOptional()
  @IsArray({ message: '中心ID列表必须是数组' })
  @IsUUID('4', { each: true, message: '中心ID格式无效' })
  siteIds?: string[];
}

class UpdateProjectDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: '项目名称不能为空' })
  name?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: '项目编号不能为空' })
  code?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: '申办方不能为空' })
  sponsor?: string;

  @IsOptional()
  @IsEnum(TrialPhase, { message: '无效的试验阶段' })
  trialPhase?: TrialPhase;

  @IsOptional()
  @IsEnum(ProjectStatus, { message: '无效的项目状态' })
  status?: ProjectStatus;

  @IsOptional()
  @IsDateString({}, { message: '开始日期格式无效' })
  startDate?: string;

  @IsOptional()
  @IsDateString({}, { message: '结束日期格式无效' })
  endDate?: string;

  @IsOptional()
  @IsNumber({}, { message: '目标入组人数必须是数字' })
  @Min(1, { message: '目标入组人数至少为1' })
  targetEnrollment?: number;

  @IsOptional()
  @IsNumber({}, { message: '预算必须是数字' })
  @Min(0, { message: '预算不能为负数' })
  budget?: number;

  @IsOptional()
  @IsArray({ message: '入组标准必须是数组' })
  @ValidateNested({ each: true })
  @Type(() => CriterionDto)
  inclusionCriteria?: CriterionDto[];

  @IsOptional()
  @IsArray({ message: '排除标准必须是数组' })
  @ValidateNested({ each: true })
  @Type(() => CriterionDto)
  exclusionCriteria?: CriterionDto[];

  @IsOptional()
  @IsUUID('4', { message: '主要研究者ID格式无效' })
  primaryInvestigatorId?: string;

  @IsOptional()
  @IsArray({ message: '中心ID列表必须是数组' })
  @IsUUID('4', { each: true, message: '中心ID格式无效' })
  siteIds?: string[];
}

class GetProjectsQueryDto {
  @IsOptional()
  @IsEnum(ProjectStatus, { message: '无效的项目状态' })
  status?: ProjectStatus;

  @IsOptional()
  @IsEnum(TrialPhase, { message: '无效的试验阶段' })
  trialPhase?: TrialPhase;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsNumber({}, { message: '页码必须是数字' })
  @Min(1, { message: '页码至少为1' })
  @Type(() => Number)
  page?: number;

  @IsOptional()
  @IsNumber({}, { message: '每页数量必须是数字' })
  @Min(1, { message: '每页数量至少为1' })
  @Max(100, { message: '每页数量最多为100' })
  @Type(() => Number)
  pageSize?: number;

  @IsOptional()
  @IsString()
  sortBy?: string;

  @IsOptional()
  @IsEnum(['ASC', 'DESC'], { message: '排序顺序只能是ASC或DESC' })
  sortOrder?: 'ASC' | 'DESC';
}

async function validateDto<T extends object>(dto: new () => T, data: any): Promise<T> {
  const instance = plainToInstance(dto, data);
  const errors = await validate(instance, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });

  if (errors.length > 0) {
    const errorDetails = errors.map(err => ({
      field: err.property,
      constraints: Object.values(err.constraints || {}),
    }));
    throw new ValidationError('参数校验失败', errorDetails);
  }

  return instance;
}

export const getProjects = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const queryDto = await validateDto(GetProjectsQueryDto, req.query);

  const projectService = req.app.get('projectService');
  const result = await projectService.getAllProjects(queryDto, req.user);

  res.json(successResponse(result, '获取项目列表成功'));
});

export const getProject = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;

  if (!id) {
    res.status(400).json(errorResponse('缺少项目ID', 'MISSING_PROJECT_ID'));
    return;
  }

  const projectService = req.app.get('projectService');
  const project = await projectService.getProjectById(id, req.user);

  res.json(successResponse(project, '获取项目详情成功'));
});

export const createProject = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const createDto = await validateDto(CreateProjectDto, req.body);

  const projectService = req.app.get('projectService');
  const project = await projectService.createProject(
    {
      ...createDto,
      startDate: new Date(createDto.startDate),
      endDate: new Date(createDto.endDate),
      inclusionCriteria: createDto.inclusionCriteria as Criterion[],
      exclusionCriteria: createDto.exclusionCriteria as Criterion[],
    },
    req.user
  );

  logger.success(`项目创建成功: ${project.name}`);
  res.status(201).json(successResponse(project, '项目创建成功'));
});

export const updateProject = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;

  if (!id) {
    res.status(400).json(errorResponse('缺少项目ID', 'MISSING_PROJECT_ID'));
    return;
  }

  const updateDto = await validateDto(UpdateProjectDto, req.body);

  const projectService = req.app.get('projectService');
  const project = await projectService.updateProject(
    id,
    {
      ...updateDto,
      startDate: updateDto.startDate ? new Date(updateDto.startDate) : undefined,
      endDate: updateDto.endDate ? new Date(updateDto.endDate) : undefined,
      inclusionCriteria: updateDto.inclusionCriteria as Criterion[] | undefined,
      exclusionCriteria: updateDto.exclusionCriteria as Criterion[] | undefined,
    },
    req.user
  );

  logger.success(`项目更新成功: ${project.name}`);
  res.json(successResponse(project, '项目更新成功'));
});

export const deleteProject = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;

  if (!id) {
    res.status(400).json(errorResponse('缺少项目ID', 'MISSING_PROJECT_ID'));
    return;
  }

  const projectService = req.app.get('projectService');
  await projectService.deleteProject(id, req.user);

  res.json(successResponse(null, '项目删除成功'));
});

export const generateRecruitmentPlan = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;

  if (!id) {
    res.status(400).json(errorResponse('缺少项目ID', 'MISSING_PROJECT_ID'));
    return;
  }

  const projectService = req.app.get('projectService');
  const plan = await projectService.generateRecruitmentPlan(id, req.user);

  res.json(successResponse(plan, '招募方案生成成功'));
});

export const getProjectStats = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const { id } = req.params;

  if (!id) {
    res.status(400).json(errorResponse('缺少项目ID', 'MISSING_PROJECT_ID'));
    return;
  }

  const projectService = req.app.get('projectService');
  const stats = await projectService.getProjectStats(id, req.user);

  res.json(successResponse(stats, '获取项目统计成功'));
});
