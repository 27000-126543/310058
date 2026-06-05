import * as XLSX from 'xlsx';
import { Response } from 'express';
import dayjs from 'dayjs';

export interface ExportColumn {
  key: string;
  header: string;
  width?: number;
  format?: (value: any) => string;
}

export const formatDate = (value: any): string => {
  if (!value) return '';
  return dayjs(value).format('YYYY-MM-DD HH:mm:ss');
};

export const formatDateOnly = (value: any): string => {
  if (!value) return '';
  return dayjs(value).format('YYYY-MM-DD');
};

export const formatEnum = (value: string): string => {
  if (!value) return '';
  const translations: Record<string, string> = {
    active: '活跃',
    inactive: '未激活',
    completed: '已完成',
    screening: '筛查中',
    enrolled: '已入组',
    withdrawn: '已退出',
    experimental: '试验组',
    control: '对照组',
    signed: '已签署',
    pending: '待处理',
    rejected: '已拒绝',
    scheduled: '已预约',
    completed_visit: '已完成',
    missed: '未到',
    cancelled: '已取消',
    available: '可用',
    low_stock: '库存不足',
    expired: '已过期',
    used_up: '已用完',
    dispensed: '已发放',
    returned: '已退回',
    lost: '已丢失',
    approved: '已批准',
    more_info: '需补充信息',
    draft: '草稿',
    submitted: '已提交',
    verified: '已审核',
    locked: '已锁定',
    resolved: '已解决',
    responded: '已回复',
    closed: '已关闭',
    mild: '轻度',
    moderate: '中度',
    severe: '重度',
    serious: '严重',
    ongoing: '进行中',
    fatal: '致命',
    investigator: '研究者',
    monitor: '监查员',
    ethics: '伦理委员',
    admin: '管理员',
  };
  return translations[value.toLowerCase()] || value;
};

export const exportToExcel = <T extends Record<string, any>>(
  data: T[],
  columns: ExportColumn[],
  sheetName: string = 'Sheet1'
): Buffer => {
  const formattedData = data.map(row => {
    const formattedRow: Record<string, any> = {};
    columns.forEach(col => {
      const value = row[col.key];
      formattedRow[col.header] = col.format ? col.format(value) : (value ?? '');
    });
    return formattedRow;
  });

  const worksheet = XLSX.utils.json_to_sheet(formattedData);
  
  const colWidths = columns.map(col => ({
    wch: col.width || Math.max(col.header.length * 2, 15),
  }));
  worksheet['!cols'] = colWidths;

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
};

export const exportToCSV = <T extends Record<string, any>>(
  data: T[],
  columns: ExportColumn[]
): string => {
  const headers = columns.map(col => col.header).join(',');
  
  const rows = data.map(row => {
    return columns.map(col => {
      let value = row[col.key];
      if (col.format) {
        value = col.format(value);
      }
      if (value === null || value === undefined) {
        value = '';
      }
      const strValue = String(value);
      if (strValue.includes(',') || strValue.includes('"') || strValue.includes('\n')) {
        return `"${strValue.replace(/"/g, '""')}"`;
      }
      return strValue;
    }).join(',');
  });

  return [headers, ...rows].join('\n');
};

export const setExcelResponseHeaders = (res: Response, filename: string): void => {
  const safeFilename = encodeURIComponent(filename);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${safeFilename}.xlsx`);
  res.setHeader('Cache-Control', 'max-age=0');
  res.setHeader('Pragma', 'public');
};

export const setCSVResponseHeaders = (res: Response, filename: string): void => {
  const safeFilename = encodeURIComponent(filename);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${safeFilename}.csv`);
  res.setHeader('Cache-Control', 'max-age=0');
  res.setHeader('Pragma', 'public');
};

export const generateTimestamp = (): string => {
  return dayjs().format('YYYYMMDD_HHmmss');
};

export const getSubjectExportColumns = (): ExportColumn[] => [
  { key: 'patientId', header: '受试者编号', width: 15 },
  { key: 'name', header: '姓名', width: 12 },
  { key: 'gender', header: '性别', width: 8, format: formatEnum },
  { key: 'age', header: '年龄', width: 8 },
  { key: 'birthDate', header: '出生日期', width: 15, format: formatDateOnly },
  { key: 'projectName', header: '项目名称', width: 30 },
  { key: 'siteName', header: '研究中心', width: 25 },
  { key: 'status', header: '状态', width: 12, format: formatEnum },
  { key: 'screeningDate', header: '筛查日期', width: 15, format: formatDateOnly },
  { key: 'enrollmentDate', header: '入组日期', width: 15, format: formatDateOnly },
  { key: 'treatmentGroup', header: '治疗组', width: 12, format: formatEnum },
  { key: 'matchScore', header: '匹配度', width: 10, format: (v) => v ? `${(v * 100).toFixed(1)}%` : '' },
  { key: 'createdAt', header: '创建时间', width: 20, format: formatDate },
];

export const getProjectExportColumns = (): ExportColumn[] => [
  { key: 'code', header: '项目编号', width: 20 },
  { key: 'name', header: '项目名称', width: 35 },
  { key: 'sponsor', header: '申办方', width: 25 },
  { key: 'trialPhase', header: '试验阶段', width: 12 },
  { key: 'status', header: '状态', width: 12, format: formatEnum },
  { key: 'startDate', header: '开始日期', width: 15, format: formatDateOnly },
  { key: 'endDate', header: '结束日期', width: 15, format: formatDateOnly },
  { key: 'targetEnrollment', header: '目标入组', width: 12 },
  { key: 'currentEnrollment', header: '当前入组', width: 12 },
  { key: 'enrollmentRate', header: '入组率', width: 12, format: (v) => `${v.toFixed(1)}%` },
  { key: 'budget', header: '预算(元)', width: 15, format: (v) => v?.toLocaleString() },
  { key: 'budgetUsed', header: '已使用(元)', width: 15, format: (v) => v?.toLocaleString() },
  { key: 'createdAt', header: '创建时间', width: 20, format: formatDate },
];

export const getAEExportColumns = (): ExportColumn[] => [
  { key: 'id', header: 'AE编号', width: 15 },
  { key: 'patientId', header: '受试者编号', width: 15 },
  { key: 'subjectName', header: '受试者姓名', width: 12 },
  { key: 'eventName', header: '不良事件名称', width: 20 },
  { key: 'severity', header: '严重程度', width: 12, format: formatEnum },
  { key: 'seriousness', header: '严重性说明', width: 30 },
  { key: 'eventDate', header: '发生日期', width: 15, format: formatDateOnly },
  { key: 'description', header: '描述', width: 40 },
  { key: 'actionTaken', header: '采取措施', width: 30 },
  { key: 'outcome', header: '结局', width: 25 },
  { key: 'relatedToStudyDrug', header: '与试验药相关', width: 15, format: (v) => v ? '是' : '否' },
  { key: 'status', header: '状态', width: 12, format: formatEnum },
  { key: 'reportedBy', header: '报告人', width: 12 },
  { key: 'reportedAt', header: '报告时间', width: 20, format: formatDate },
  { key: 'isLocked', header: '是否锁定', width: 12, format: (v) => v ? '是' : '否' },
];

export const getQueryExportColumns = (): ExportColumn[] => [
  { key: 'id', header: '质疑编号', width: 15 },
  { key: 'patientId', header: '受试者编号', width: 15 },
  { key: 'formName', header: '表单名称', width: 20 },
  { key: 'fieldName', header: '字段名称', width: 25 },
  { key: 'question', header: '质疑问题', width: 50 },
  { key: 'response', header: '回复内容', width: 50 },
  { key: 'status', header: '状态', width: 12, format: formatEnum },
  { key: 'queryCreatedAt', header: '质疑时间', width: 20, format: formatDate },
  { key: 'respondedAt', header: '回复时间', width: 20, format: formatDate },
  { key: 'resolvedAt', header: '解决时间', width: 20, format: formatDate },
  { key: 'deadline', header: '截止时间', width: 20, format: formatDate },
  { key: 'createdBy', header: '创建人', width: 12 },
];

export const downloadExcel = <T extends Record<string, any>>(
  res: Response,
  data: T[],
  columns: ExportColumn[],
  filename: string,
  sheetName: string = 'Data'
): void => {
  const buffer = exportToExcel(data, columns, sheetName);
  setExcelResponseHeaders(res, `${filename}_${generateTimestamp()}`);
  res.send(buffer);
};

export const downloadCSV = <T extends Record<string, any>>(
  res: Response,
  data: T[],
  columns: ExportColumn[],
  filename: string
): void => {
  const csv = exportToCSV(data, columns);
  setCSVResponseHeaders(res, `${filename}_${generateTimestamp()}`);
  res.send('\uFEFF' + csv);
};
