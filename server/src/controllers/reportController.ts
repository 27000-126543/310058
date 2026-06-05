import { Request, Response } from 'express';
import { IsString, IsOptional, IsEnum, IsDateString, IsArray, IsUUID } from 'class-validator';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { asyncHandler, errorResponse, ValidationError } from '../utils/asyncHandler';
import { ProjectStatus } from '../entities/enums';
import { logger } from '../utils/logger';

class ReportFiltersDto {
  @IsOptional()
  @IsUUID('4', { message: '项目ID格式无效' })
  projectId?: string;

  @IsOptional()
  @IsArray({ message: '项目ID列表必须是数组' })
  @IsUUID('4', { each: true, message: '项目ID格式无效' })
  projectIds?: string[];

  @IsOptional()
  @IsUUID('4', { message: '中心ID格式无效' })
  siteId?: string;

  @IsOptional()
  @IsArray({ message: '中心ID列表必须是数组' })
  @IsUUID('4', { each: true, message: '中心ID格式无效' })
  siteIds?: string[];

  @IsOptional()
  @IsEnum(ProjectStatus, { message: '无效的项目状态' })
  status?: ProjectStatus;

  @IsOptional()
  @IsDateString({}, { message: '开始日期格式无效' })
  startDate?: string;

  @IsOptional()
  @IsDateString({}, { message: '结束日期格式无效' })
  endDate?: string;
}

class CustomReportDto extends ReportFiltersDto {
  @IsString({ message: '报表类型不能为空' })
  reportType!: string;
}

async function validateFilters(req: Request): Promise<ReportFiltersDto> {
  const filtersDto = plainToInstance(ReportFiltersDto, { ...req.query, ...req.body });
  const errors = await validate(filtersDto, {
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

  return filtersDto;
}

function sendExcelResponse(res: Response, buffer: Buffer, filename: string): void {
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}"`);
  res.setHeader('Content-Length', buffer.length);
  res.send(buffer);
}

export const generateProjectProgressReport = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const filters = await validateFilters(req);
  const reportService = req.app.get('reportService');

  const buffer = await reportService.generateProjectProgressReport(filters, req.user);
  const filename = `研究进度报表_${new Date().toISOString().slice(0, 10)}.xlsx`;

  logger.success(`用户 ${req.user.email} 导出研究进度报表`);
  sendExcelResponse(res, buffer, filename);
});

export const generateBudgetReport = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const filters = await validateFilters(req);
  const reportService = req.app.get('reportService');

  const buffer = await reportService.generateBudgetReport(filters, req.user);
  const filename = `经费使用明细报表_${new Date().toISOString().slice(0, 10)}.xlsx`;

  logger.success(`用户 ${req.user.email} 导出经费使用明细报表`);
  sendExcelResponse(res, buffer, filename);
});

export const generateDataQualityReport = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const filters = await validateFilters(req);
  const reportService = req.app.get('reportService');

  const buffer = await reportService.generateDataQualityReport(filters, req.user);
  const filename = `数据质量报表_${new Date().toISOString().slice(0, 10)}.xlsx`;

  logger.success(`用户 ${req.user.email} 导出数据质量报表`);
  sendExcelResponse(res, buffer, filename);
});

export const generateAEReport = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const filters = await validateFilters(req);
  const reportService = req.app.get('reportService');

  const buffer = await reportService.generateAEReport(filters, req.user);
  const filename = `不良事件报表_${new Date().toISOString().slice(0, 10)}.xlsx`;

  logger.success(`用户 ${req.user.email} 导出不良事件报表`);
  sendExcelResponse(res, buffer, filename);
});

export const generateCustomReport = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    res.status(401).json(errorResponse('用户未认证', 'UNAUTHORIZED'));
    return;
  }

  const customDto = plainToInstance(CustomReportDto, req.body);
  const errors = await validate(customDto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });

  if (errors.length > 0) {
    const errorDetails = errors.map(err => ({
      field: err.property,
      constraints: Object.values(err.constraints || {}),
    }));
    res.status(422).json(errorResponse('参数校验失败', 'VALIDATION_ERROR', errorDetails));
    return;
  }

  const reportService = req.app.get('reportService');

  const { reportType, ...filters } = customDto;
  const buffer = await reportService.generateCustomReport(reportType, filters, req.user);

  const filenameMap: Record<string, string> = {
    'project-progress': `研究进度报表_${new Date().toISOString().slice(0, 10)}.xlsx`,
    'budget': `经费使用明细报表_${new Date().toISOString().slice(0, 10)}.xlsx`,
    'data-quality': `数据质量报表_${new Date().toISOString().slice(0, 10)}.xlsx`,
    'adverse-events': `不良事件报表_${new Date().toISOString().slice(0, 10)}.xlsx`,
  };

  const filename = filenameMap[reportType] || `自定义报表_${new Date().toISOString().slice(0, 10)}.xlsx`;

  logger.success(`用户 ${req.user.email} 导出自定义报表: ${reportType}`);
  sendExcelResponse(res, buffer, filename);
});
