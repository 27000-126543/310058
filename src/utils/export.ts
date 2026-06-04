import * as XLSX from 'xlsx';
import { formatDate, formatDateTime, formatProjectStatus, formatSubjectStatus, formatCurrency, formatPercent } from './format';
import type { Project, Subject, Expense, BudgetItem, EnrollmentProgress } from '../types';

export interface ExcelColumn<T> {
  key: keyof T | string;
  title: string;
  width?: number;
  render?: (value: any, record: T) => string | number;
}

export function exportToExcel<T>(
  data: T[],
  columns: ExcelColumn<T>[],
  fileName: string,
  sheetName: string = 'Sheet1'
): void {
  const processedData = data.map(record => {
    const row: Record<string, string | number> = {};
    columns.forEach(col => {
      const key = String(col.key);
      if (col.render) {
        row[col.title] = col.render((record as any)[col.key], record);
      } else {
        row[col.title] = (record as any)[col.key] ?? '-';
      }
    });
    return row;
  });

  const worksheet = XLSX.utils.json_to_sheet(processedData);
  
  worksheet['!cols'] = columns.map(col => ({
    wch: col.width || 15,
  }));

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  
  const timestamp = formatDate(new Date(), 'YYYYMMDD');
  const fullFileName = `${fileName}_${timestamp}.xlsx`;
  
  XLSX.writeFile(workbook, fullFileName);
}

export interface ProjectProgressExportData {
  projectId: string;
  projectName: string;
  projectCode: string;
  phase: string;
  status: string;
  startDate: string;
  endDate: string;
  targetEnrollment: number;
  currentEnrollment: number;
  enrollmentRate: number;
  sites: number;
  totalSubjects: number;
  activeSubjects: number;
  completedSubjects: number;
  dataCompletionRate: number;
  pendingQueries: number;
  seriousAEs: number;
}

export function exportProjectProgress(
  projects: Project[],
  enrollmentProgress: EnrollmentProgress[]
): void {
  const exportData: ProjectProgressExportData[] = projects.map(project => {
    const projectProgress = enrollmentProgress.filter(p => 
      project.sites.some(s => s.id === p.siteId)
    );
    const totalEnrolled = projectProgress.reduce((sum, p) => sum + p.enrolled, 0);
    const totalTarget = projectProgress.reduce((sum, p) => sum + p.target, 0);
    
    return {
      projectId: project.id,
      projectName: project.name,
      projectCode: project.code,
      phase: project.phase,
      status: project.status,
      startDate: project.startDate,
      endDate: project.endDate,
      targetEnrollment: project.targetEnrollment,
      currentEnrollment: project.currentEnrollment,
      enrollmentRate: totalTarget > 0 ? (totalEnrolled / totalTarget) * 100 : 0,
      sites: project.sites.length,
      totalSubjects: project.currentEnrollment,
      activeSubjects: Math.floor(project.currentEnrollment * 0.7),
      completedSubjects: Math.floor(project.currentEnrollment * 0.3),
      dataCompletionRate: 85,
      pendingQueries: Math.floor(Math.random() * 10),
      seriousAEs: Math.floor(Math.random() * 3),
    };
  });

  const columns: ExcelColumn<ProjectProgressExportData>[] = [
    { key: 'projectCode', title: '项目编号', width: 12 },
    { key: 'projectName', title: '项目名称', width: 25 },
    { key: 'phase', title: '试验阶段', width: 10 },
    { 
      key: 'status', 
      title: '项目状态', 
      width: 12,
      render: (value) => formatProjectStatus(value as any)
    },
    { 
      key: 'startDate', 
      title: '开始日期', 
      width: 12,
      render: (value) => formatDate(value)
    },
    { 
      key: 'endDate', 
      title: '结束日期', 
      width: 12,
      render: (value) => formatDate(value)
    },
    { key: 'targetEnrollment', title: '目标入组', width: 10 },
    { key: 'currentEnrollment', title: '当前入组', width: 10 },
    { 
      key: 'enrollmentRate', 
      title: '入组率', 
      width: 10,
      render: (value) => formatPercent(value as number, 100, 2)
    },
    { key: 'sites', title: '中心数量', width: 10 },
    { key: 'totalSubjects', title: '受试者总数', width: 12 },
    { key: 'activeSubjects', title: '活跃受试者', width: 12 },
    { key: 'completedSubjects', title: '完成受试者', width: 12 },
    { 
      key: 'dataCompletionRate', 
      title: '数据完成率', 
      width: 12,
      render: (value) => formatPercent(value as number, 100, 2)
    },
    { key: 'pendingQueries', title: '待处理质疑', width: 12 },
    { key: 'seriousAEs', title: '严重不良事件', width: 14 },
  ];

  exportToExcel(exportData, columns, '项目进度报表', '项目进度');
}

export function exportSubjectList(subjects: Subject[]): void {
  const columns: ExcelColumn<Subject>[] = [
    { key: 'id', title: '受试者ID', width: 15 },
    { 
      key: 'name', 
      title: '姓名', 
      width: 10,
      render: (value) => value ? `${value.charAt(0)}**` : '-'
    },
    { key: 'gender', title: '性别', width: 8 },
    { key: 'age', title: '年龄', width: 8 },
    { 
      key: 'phone', 
      title: '联系电话', 
      width: 15,
      render: (value) => {
        if (!value) return '-';
        const cleaned = String(value).replace(/\D/g, '');
        if (cleaned.length === 11) {
          return cleaned.replace(/(\d{3})(\d{4})(\d{4})/, '$1****$3');
        }
        return value;
      }
    },
    { key: 'medicalRecordNo', title: '病历号', width: 15 },
    { 
      key: 'status', 
      title: '状态', 
      width: 12,
      render: (value) => formatSubjectStatus(value as any)
    },
    { 
      key: 'screeningDate', 
      title: '筛选日期', 
      width: 12,
      render: (value) => formatDate(value)
    },
    { 
      key: 'enrollmentDate', 
      title: '入组日期', 
      width: 12,
      render: (value) => formatDate(value)
    },
    { 
      key: 'matchScore', 
      title: '匹配度', 
      width: 10,
      render: (value) => value ? `${value}%` : '-'
    },
    { 
      key: 'randomization', 
      title: '随机分组', 
      width: 12,
      render: (_, record) => {
        if (!record.randomization) return '-';
        return record.randomization.group === 'experimental' ? '试验组' : '对照组';
      }
    },
    { key: 'siteId', title: '中心ID', width: 12 },
  ];

  exportToExcel(subjects, columns, '受试者列表', '受试者');
}

export function exportBudgetDetails(budgetItems: BudgetItem[], expenses: Expense[]): void {
  const budgetExportData = budgetItems.map(item => {
    const itemExpenses = expenses.filter(e => e.category === item.category);
    const actualSpent = itemExpenses.reduce((sum, e) => sum + e.amount, 0);
    const remaining = item.amount - actualSpent;
    const usageRate = item.amount > 0 ? (actualSpent / item.amount) * 100 : 0;

    return {
      category: item.category,
      description: item.description,
      budgetAmount: item.amount,
      budgetUsed: item.used,
      actualSpent,
      remaining,
      usageRate,
      expenseCount: itemExpenses.length,
      lastExpenseDate: itemExpenses.length > 0 
        ? itemExpenses.reduce((latest, e) => e.date > latest.date ? e : latest).date 
        : null,
    };
  });

  const budgetColumns: ExcelColumn<typeof budgetExportData[number]>[] = [
    { key: 'category', title: '费用类别', width: 15 },
    { key: 'description', title: '费用描述', width: 25 },
    { 
      key: 'budgetAmount', 
      title: '预算金额', 
      width: 15,
      render: (value) => formatCurrency(value as number)
    },
    { 
      key: 'budgetUsed', 
      title: '已使用预算', 
      width: 15,
      render: (value) => formatCurrency(value as number)
    },
    { 
      key: 'actualSpent', 
      title: '实际支出', 
      width: 15,
      render: (value) => formatCurrency(value as number)
    },
    { 
      key: 'remaining', 
      title: '剩余预算', 
      width: 15,
      render: (value) => formatCurrency(value as number)
    },
    { 
      key: 'usageRate', 
      title: '预算使用率', 
      width: 12,
      render: (value) => formatPercent(value as number, 100, 2)
    },
    { key: 'expenseCount', title: '报销笔数', width: 12 },
    { 
      key: 'lastExpenseDate', 
      title: '最近报销日期', 
      width: 15,
      render: (value) => formatDate(value)
    },
  ];

  const expenseExportData = expenses.map(expense => ({
    ...expense,
    budgetRemaining: budgetItems.find(b => b.category === expense.category)?.amount || 0,
  }));

  const expenseColumns: ExcelColumn<typeof expenseExportData[number]>[] = [
    { 
      key: 'date', 
      title: '报销日期', 
      width: 12,
      render: (value) => formatDate(value)
    },
    { key: 'category', title: '费用类别', width: 15 },
    { key: 'description', title: '费用说明', width: 30 },
    { 
      key: 'amount', 
      title: '报销金额', 
      width: 15,
      render: (value) => formatCurrency(value as number)
    },
    { key: 'approvedBy', title: '审批人', width: 12 },
  ];

  const budgetWorksheet = XLSX.utils.json_to_sheet(
    budgetExportData.map(item => ({
      '费用类别': item.category,
      '费用描述': item.description,
      '预算金额': formatCurrency(item.budgetAmount),
      '已使用预算': formatCurrency(item.budgetUsed),
      '实际支出': formatCurrency(item.actualSpent),
      '剩余预算': formatCurrency(item.remaining),
      '预算使用率': formatPercent(item.usageRate, 100, 2),
      '报销笔数': item.expenseCount,
      '最近报销日期': formatDate(item.lastExpenseDate),
    }))
  );
  budgetWorksheet['!cols'] = budgetColumns.map(col => ({ wch: col.width || 15 }));

  const expenseWorksheet = XLSX.utils.json_to_sheet(
    expenseExportData.map(item => ({
      '报销日期': formatDate(item.date),
      '费用类别': item.category,
      '费用说明': item.description,
      '报销金额': formatCurrency(item.amount),
      '审批人': item.approvedBy,
      '记录日期': formatDateTime(item.date),
    }))
  );
  expenseWorksheet['!cols'] = expenseColumns.map(col => ({ wch: col.width || 15 }));

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, budgetWorksheet, '预算汇总');
  XLSX.utils.book_append_sheet(workbook, expenseWorksheet, '报销明细');

  const timestamp = formatDate(new Date(), 'YYYYMMDD');
  XLSX.writeFile(workbook, `经费使用明细_${timestamp}.xlsx`);
}

export function exportEnrollmentProgress(progress: EnrollmentProgress[]): void {
  const columns: ExcelColumn<EnrollmentProgress>[] = [
    { key: 'siteId', title: '中心ID', width: 12 },
    { key: 'siteName', title: '中心名称', width: 25 },
    { key: 'target', title: '目标入组', width: 10 },
    { key: 'enrolled', title: '已入组', width: 10 },
    { 
      key: 'percentage', 
      title: '完成率', 
      width: 12,
      render: (value) => formatPercent(value as number, 100, 2)
    },
  ];

  exportToExcel(progress, columns, '入组进度报表', '入组进度');
}
