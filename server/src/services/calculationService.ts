import { Repository } from 'typeorm';
import { Criterion, BaselineDiff } from '../entities/types';
import { CriterionType, DrugStatus } from '../entities/enums';
import { Project, DrugBatch } from '../entities';
import { CRF_QUERY_THRESHOLD, DRUG_WARNING_THRESHOLD } from '../config';
import { logger } from '../utils/logger';

export interface MatchDetail {
  criterionId: string;
  description: string;
  category: string;
  type: CriterionType;
  isMatched: boolean;
  weight: number;
  score: number;
  patientValue: any;
  expectedValue: any;
  operator: string;
}

export interface MatchResult {
  totalScore: number;
  details: MatchDetail[];
  isEligible: boolean;
}

export interface BaselineDiffResult {
  diffs: BaselineDiff;
  hasAbnormal: boolean;
  abnormalFields: string[];
}

export interface DrugStockResult {
  isAvailable: boolean;
  isExpired: boolean;
  isLowStock: boolean;
  availableQuantity: number;
  daysToExpiry: number;
  warnings: string[];
}

export interface EnrollmentProgress {
  target: number;
  current: number;
  percentage: number;
  isOnTrack: boolean;
  estimatedDaysToComplete: number | null;
}

export class CalculationService {
  private drugBatchRepository: Repository<DrugBatch>;

  constructor(drugBatchRepository: Repository<DrugBatch>) {
    this.drugBatchRepository = drugBatchRepository;
  }

  private evaluateCondition(patientValue: any, operator: string, expectedValue: any): boolean {
    if (patientValue === null || patientValue === undefined) {
      return false;
    }

    switch (operator) {
      case 'eq':
      case '==':
        return patientValue == expectedValue;
      case 'ne':
      case '!=':
        return patientValue != expectedValue;
      case 'gt':
      case '>':
        return patientValue > expectedValue;
      case 'gte':
      case '>=':
        return patientValue >= expectedValue;
      case 'lt':
      case '<':
        return patientValue < expectedValue;
      case 'lte':
      case '<=':
        return patientValue <= expectedValue;
      case 'in':
        return Array.isArray(expectedValue) && expectedValue.includes(patientValue);
      case 'nin':
        return Array.isArray(expectedValue) && !expectedValue.includes(patientValue);
      case 'contains':
        return String(patientValue).toLowerCase().includes(String(expectedValue).toLowerCase());
      case 'between':
        if (!Array.isArray(expectedValue) || expectedValue.length !== 2) return false;
        return patientValue >= expectedValue[0] && patientValue <= expectedValue[1];
      default:
        return false;
    }
  }

  private getPatientFieldValue(patient: Record<string, any>, field: string): any {
    const fields = field.split('.');
    let value: any = patient;
    for (const f of fields) {
      if (value === null || value === undefined) return null;
      value = value[f];
    }
    return value;
  }

  public calculateMatchScore(
    patient: Record<string, any>,
    inclusionCriteria: Criterion[],
    exclusionCriteria: Criterion[]
  ): MatchResult {
    const details: MatchDetail[] = [];
    let totalScore = 0;
    let isEligible = true;

    const exclusionTotalWeight = exclusionCriteria.reduce((sum, c) => sum + c.weight, 0);
    for (const criterion of exclusionCriteria) {
      const patientValue = this.getPatientFieldValue(patient, criterion.field);
      const isMatched = this.evaluateCondition(patientValue, criterion.operator, criterion.value);

      const detail: MatchDetail = {
        criterionId: criterion.id,
        description: criterion.description,
        category: criterion.category,
        type: CriterionType.EXCLUSION,
        isMatched,
        weight: criterion.weight,
        score: isMatched ? 0 : criterion.weight,
        patientValue,
        expectedValue: criterion.value,
        operator: criterion.operator,
      };
      details.push(detail);

      if (isMatched) {
        isEligible = false;
        totalScore = 0;
        logger.info(`Patient ${patient.patientId} fails exclusion criterion: ${criterion.description}`);
        break;
      }
    }

    if (isEligible) {
      const inclusionTotalWeight = inclusionCriteria.reduce((sum, c) => sum + c.weight, 0);
      for (const criterion of inclusionCriteria) {
        const patientValue = this.getPatientFieldValue(patient, criterion.field);
        const isMatched = this.evaluateCondition(patientValue, criterion.operator, criterion.value);

        const normalizedWeight = inclusionTotalWeight > 0
          ? (criterion.weight / inclusionTotalWeight) * 100
          : 0;
        const score = isMatched ? normalizedWeight : 0;
        totalScore += score;

        const detail: MatchDetail = {
          criterionId: criterion.id,
          description: criterion.description,
          category: criterion.category,
          type: CriterionType.INCLUSION,
          isMatched,
          weight: criterion.weight,
          score: Math.round(score * 100) / 100,
          patientValue,
          expectedValue: criterion.value,
          operator: criterion.operator,
        };
        details.push(detail);
      }
    }

    totalScore = Math.round(totalScore * 100) / 100;

    return {
      totalScore,
      details,
      isEligible,
    };
  }

  public calculateBaselineDiff(
    formData: Record<string, any>,
    baselineData: Record<string, any>
  ): BaselineDiffResult {
    const diffs: BaselineDiff = {};
    const abnormalFields: string[] = [];
    let hasAbnormal = false;

    for (const key of Object.keys(formData)) {
      const currentValue = formData[key];
      const baselineValue = baselineData[key];

      if (typeof currentValue === 'number' && typeof baselineValue === 'number') {
        const diff = currentValue - baselineValue;
        const percentChange = baselineValue !== 0
          ? (diff / Math.abs(baselineValue)) * 100
          : (currentValue !== 0 ? 100 : 0);
        const isAbnormal = Math.abs(percentChange) > CRF_QUERY_THRESHOLD.maxDiffPercent;

        diffs[key] = {
          diff: Math.round(diff * 100) / 100,
          percentChange: Math.round(percentChange * 100) / 100,
          isAbnormal,
        };

        if (isAbnormal) {
          hasAbnormal = true;
          abnormalFields.push(key);
        }
      }
    }

    return {
      diffs,
      hasAbnormal,
      abnormalFields,
    };
  }

  public async checkDrugStock(batchId: string, quantity: number): Promise<DrugStockResult> {
    const batch = await this.drugBatchRepository.findOne({
      where: { id: batchId },
    });

    if (!batch) {
      return {
        isAvailable: false,
        isExpired: false,
        isLowStock: false,
        availableQuantity: 0,
        daysToExpiry: 0,
        warnings: ['药物批次不存在'],
      };
    }

    const today = new Date();
    const expiryDate = new Date(batch.expiryDate);
    const daysToExpiry = Math.ceil(
      (expiryDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
    );

    const isExpired = daysToExpiry <= 0;
    const isLowStock = batch.availableQuantity <= DRUG_WARNING_THRESHOLD.quantity;
    const isExpiringSoon = daysToExpiry <= DRUG_WARNING_THRESHOLD.expiryDays;
    const hasEnoughQuantity = batch.availableQuantity >= quantity;

    const warnings: string[] = [];

    if (isExpired) {
      warnings.push('药物已过期');
    } else if (isExpiringSoon) {
      warnings.push(`药物将在 ${daysToExpiry} 天后过期`);
    }

    if (isLowStock) {
      warnings.push(`库存不足，当前库存: ${batch.availableQuantity} ${batch.unit}`);
    }

    if (!hasEnoughQuantity) {
      warnings.push(`库存不足以发放 ${quantity} ${batch.unit}`);
    }

    if (batch.status === DrugStatus.EXPIRED) {
      warnings.push('药物批次状态为已过期');
    } else if (batch.status === DrugStatus.USED_UP) {
      warnings.push('药物批次已用完');
    }

    const isAvailable = !isExpired && hasEnoughQuantity &&
      batch.status === DrugStatus.AVAILABLE;

    return {
      isAvailable,
      isExpired,
      isLowStock,
      availableQuantity: batch.availableQuantity,
      daysToExpiry,
      warnings,
    };
  }

  public calculateEnrollmentProgress(project: Project): EnrollmentProgress {
    const { targetEnrollment, currentEnrollment, startDate, endDate } = project;

    const percentage = targetEnrollment > 0
      ? Math.round((currentEnrollment / targetEnrollment) * 10000) / 100
      : 0;

    const today = new Date();
    const start = new Date(startDate);
    const end = new Date(endDate);

    const totalDays = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    const elapsedDays = Math.ceil((today.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));

    const expectedPercentage = totalDays > 0
      ? Math.min(100, Math.round((elapsedDays / totalDays) * 10000) / 100)
      : 0;

    const isOnTrack = percentage >= expectedPercentage;

    let estimatedDaysToComplete: number | null = null;
    if (currentEnrollment > 0 && elapsedDays > 0) {
      const remainingSubjects = targetEnrollment - currentEnrollment;
      const enrollmentRate = currentEnrollment / elapsedDays;
      if (enrollmentRate > 0 && remainingSubjects > 0) {
        estimatedDaysToComplete = Math.ceil(remainingSubjects / enrollmentRate);
      } else if (remainingSubjects <= 0) {
        estimatedDaysToComplete = 0;
      }
    }

    return {
      target: targetEnrollment,
      current: currentEnrollment,
      percentage,
      isOnTrack,
      estimatedDaysToComplete,
    };
  }
}

export function createMatchDetail(
  criterion: Criterion,
  isMatched: boolean,
  patientValue: any,
  score: number
): MatchDetail {
  return {
    criterionId: criterion.id,
    description: criterion.description,
    category: criterion.category,
    type: criterion.type,
    isMatched,
    weight: criterion.weight,
    score,
    patientValue,
    expectedValue: criterion.value,
    operator: criterion.operator,
  };
}

export function normalizeWeights(criteria: Criterion[]): Criterion[] {
  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  if (totalWeight === 0) return criteria;

  return criteria.map(c => ({
    ...c,
    weight: (c.weight / totalWeight) * 100,
  }));
}

export function calculateBaselineDiff(
  baselineData: Record<string, any>,
  formData: Record<string, any>
): BaselineDiff {
  const diffs: BaselineDiff = {};

  for (const key of Object.keys(formData)) {
    const currentValue = formData[key];
    const baselineValue = baselineData[key];

    if (typeof currentValue === 'number' && typeof baselineValue === 'number') {
      const diff = currentValue - baselineValue;
      const percentChange = baselineValue !== 0
        ? (diff / Math.abs(baselineValue)) * 100
        : (currentValue !== 0 ? 100 : 0);
      const isAbnormal = Math.abs(percentChange) > CRF_QUERY_THRESHOLD.maxDiffPercent;

      diffs[key] = {
        diff: Math.round(diff * 100) / 100,
        percentChange: Math.round(percentChange * 100) / 100,
        isAbnormal,
      };
    }
  }

  return diffs;
}

export function getAbnormalFields(baselineDiff: BaselineDiff): string[] {
  const abnormalFields: string[] = [];

  for (const [field, diff] of Object.entries(baselineDiff)) {
    if (diff.isAbnormal) {
      abnormalFields.push(field);
    }
  }

  return abnormalFields;
}


