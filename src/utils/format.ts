import dayjs from 'dayjs';
import type { 
  ProjectStatus, 
  SubjectStatus, 
  AESeverity, 
  AEStatus,
  DrugStatus,
  UserRole,
  ExpenseCategory,
  ProjectPhase,
} from '../types';

export function formatDate(date: string | Date | undefined | null, format: string = 'YYYY-MM-DD'): string {
  if (!date) return '-';
  return dayjs(date).format(format);
}

export function formatDateTime(date: string | Date | undefined | null, format: string = 'YYYY-MM-DD HH:mm:ss'): string {
  if (!date) return '-';
  return dayjs(date).format(format);
}

export function formatRelativeTime(date: string | Date | undefined | null): string {
  if (!date) return '-';
  const now = dayjs();
  const target = dayjs(date);
  const diffDays = now.diff(target, 'day');
  
  if (diffDays === 0) {
    const diffHours = now.diff(target, 'hour');
    if (diffHours === 0) {
      const diffMinutes = now.diff(target, 'minute');
      return diffMinutes <= 1 ? '刚刚' : `${diffMinutes}分钟前`;
    }
    return `${diffHours}小时前`;
  }
  if (diffDays === 1) return '昨天';
  if (diffDays < 7) return `${diffDays}天前`;
  return formatDate(date);
}

export function formatCurrency(
  amount: number | undefined | null, 
  currency: string = 'CNY',
  minimumFractionDigits: number = 2
): string {
  if (amount === undefined || amount === null) return '-';
  return new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency,
    minimumFractionDigits,
  }).format(amount);
}

export function formatPercent(
  value: number | undefined | null, 
  total: number = 100,
  decimalPlaces: number = 2
): string {
  if (value === undefined || value === null) return '-';
  const percent = (value / total) * 100;
  return `${percent.toFixed(decimalPlaces)}%`;
}

export function formatNumber(
  value: number | undefined | null,
  decimalPlaces: number = 2
): string {
  if (value === undefined || value === null) return '-';
  return new Intl.NumberFormat('zh-CN', {
    minimumFractionDigits: decimalPlaces,
    maximumFractionDigits: decimalPlaces,
  }).format(value);
}

export function formatPhone(phone: string | undefined | null): string {
  if (!phone) return '-';
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.length === 11) {
    return cleaned.replace(/(\d{3})(\d{4})(\d{4})/, '$1****$3');
  }
  return phone;
}

export function formatIdCard(idCard: string | undefined | null): string {
  if (!idCard) return '-';
  if (idCard.length >= 15) {
    return `${idCard.slice(0, 6)}********${idCard.slice(-4)}`;
  }
  return idCard;
}

export const PROJECT_STATUS_MAP: Record<ProjectStatus, { label: string; color: string }> = {
  draft: { label: '草稿', color: 'default' },
  recruiting: { label: '招募中', color: 'processing' },
  active: { label: '进行中', color: 'success' },
  completed: { label: '已完成', color: 'success' },
  suspended: { label: '已暂停', color: 'warning' },
};

export function formatProjectStatus(status: ProjectStatus | undefined | null): string {
  if (!status) return '-';
  return PROJECT_STATUS_MAP[status]?.label || status;
}

export const SUBJECT_STATUS_MAP: Record<SubjectStatus, { label: string; color: string }> = {
  screening: { label: '筛选中', color: 'warning' },
  enrolled: { label: '已入组', color: 'processing' },
  active: { label: '活跃', color: 'success' },
  withdrawn: { label: '退出', color: 'error' },
  completed: { label: '完成', color: 'default' },
};

export function formatSubjectStatus(status: SubjectStatus | undefined | null): string {
  if (!status) return '-';
  return SUBJECT_STATUS_MAP[status]?.label || status;
}

export const AE_SEVERITY_MAP: Record<AESeverity, { label: string; color: string }> = {
  mild: { label: '轻度', color: 'default' },
  moderate: { label: '中度', color: 'warning' },
  severe: { label: '重度', color: 'error' },
};

export function formatAESeverity(severity: AESeverity | undefined | null): string {
  if (!severity) return '-';
  return AE_SEVERITY_MAP[severity]?.label || severity;
}

export function getAESeverityText(severity: AESeverity | undefined | null): string {
  return formatAESeverity(severity);
}

export const AE_STATUS_MAP: Record<AEStatus, { label: string; color: string }> = {
  reported: { label: '已报告', color: 'processing' },
  reviewing: { label: '审核中', color: 'processing' },
  approved: { label: '已批准', color: 'success' },
  resolved: { label: '已解决', color: 'success' },
};

export function formatAEStatus(status: AEStatus | undefined | null): string {
  if (!status) return '-';
  return AE_STATUS_MAP[status]?.label || status;
}

export const DRUG_STATUS_MAP: Record<DrugStatus, { label: string; color: string }> = {
  normal: { label: '正常', color: 'success' },
  warning: { label: '预警', color: 'warning' },
  expired: { label: '已过期', color: 'error' },
};

export function formatDrugStatus(status: DrugStatus | undefined | null): string {
  if (!status) return '-';
  return DRUG_STATUS_MAP[status]?.label || status;
}

export const USER_ROLE_MAP: Record<UserRole, { label: string; color: string }> = {
  investigator: { label: '研究者', color: 'blue' },
  monitor: { label: '监查员', color: 'green' },
  ethics: { label: '伦理委员', color: 'purple' },
  admin: { label: '管理员', color: 'red' },
};

export function formatUserRole(role: UserRole | undefined | null): string {
  if (!role) return '-';
  return USER_ROLE_MAP[role]?.label || role;
}

export function getRoleText(role: UserRole | undefined | null): string {
  return formatUserRole(role);
}

export const EXPENSE_CATEGORY_MAP: Record<ExpenseCategory, { label: string; color: string }> = {
  personnel: { label: '人员费用', color: 'blue' },
  drugs: { label: '药物费用', color: 'green' },
  equipment: { label: '设备费用', color: 'purple' },
  laboratory: { label: '实验室费用', color: 'cyan' },
  travel: { label: '差旅费用', color: 'orange' },
  other: { label: '其他费用', color: 'default' },
};

export function formatExpenseCategory(category: ExpenseCategory | undefined | null): string {
  if (!category) return '-';
  return EXPENSE_CATEGORY_MAP[category]?.label || category;
}

export const PROJECT_PHASE_MAP: Record<ProjectPhase, { label: string; color: string }> = {
  I: { label: 'I期', color: 'blue' },
  II: { label: 'II期', color: 'purple' },
  III: { label: 'III期', color: 'orange' },
  IV: { label: 'IV期', color: 'green' },
};

export function formatProjectPhase(phase: ProjectPhase | undefined | null): string {
  if (!phase) return '-';
  return PROJECT_PHASE_MAP[phase]?.label || phase;
}

export const VISIT_STATUS_MAP: Record<string, { label: string; color: string }> = {
  scheduled: { label: '已预约', color: 'processing' },
  completed: { label: '已完成', color: 'success' },
  missed: { label: '未到访', color: 'error' },
  cancelled: { label: '已取消', color: 'default' },
};

export function formatVisitStatus(status: string | undefined | null): string {
  if (!status) return '-';
  return VISIT_STATUS_MAP[status]?.label || status;
}

export const VISIT_TYPE_MAP: Record<string, { label: string; color: string }> = {
  screening: { label: '筛选访视', color: 'blue' },
  baseline: { label: '基线访视', color: 'purple' },
  'follow-up': { label: '随访', color: 'cyan' },
  'end-of-study': { label: '结束访视', color: 'green' },
};

export function formatVisitType(type: string | undefined | null): string {
  if (!type) return '-';
  return VISIT_TYPE_MAP[type]?.label || type;
}

export const QUERY_STATUS_MAP: Record<string, { label: string; color: string }> = {
  open: { label: '待处理', color: 'error' },
  responded: { label: '已回复', color: 'processing' },
  resolved: { label: '已解决', color: 'success' },
  closed: { label: '已关闭', color: 'default' },
};

export function formatQueryStatus(status: string | undefined | null): string {
  if (!status) return '-';
  return QUERY_STATUS_MAP[status]?.label || status;
}

export const RESTOCK_STATUS_MAP: Record<string, { label: string; color: string }> = {
  pending: { label: '待审批', color: 'processing' },
  approved: { label: '已批准', color: 'success' },
  rejected: { label: '已拒绝', color: 'error' },
  completed: { label: '已完成', color: 'success' },
};

export function formatRestockStatus(status: string | undefined | null): string {
  if (!status) return '-';
  return RESTOCK_STATUS_MAP[status]?.label || status;
}

export function formatDays(days: number | undefined | null): string {
  if (days === undefined || days === null) return '-';
  if (days === 0) return '今天';
  if (days === 1) return '1天';
  if (days > 0) return `${days}天后`;
  return `${Math.abs(days)}天前`;
}

export function formatDuration(minutes: number | undefined | null): string {
  if (minutes === undefined || minutes === null) return '-';
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return `${mins}分钟`;
  if (mins === 0) return `${hours}小时`;
  return `${hours}小时${mins}分钟`;
}

export function truncateText(text: string | undefined | null, maxLength: number = 50): string {
  if (!text) return '-';
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength)}...`;
}
