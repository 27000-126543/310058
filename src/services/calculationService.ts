import dayjs from 'dayjs';
import type { BaselineData, Criterion, Subject, DrugBatch, DrugStatus, CRFData } from '../types';

export interface BaselineDiffResult {
  [key: string]: {
    diff: number;
    percentChange: number;
    isAbnormal: boolean;
  };
}

export interface MatchScoreResult {
  score: number;
  details: {
    criterion: string;
    passed: boolean;
    weight: number;
    score: number;
  }[];
}

export interface RandomizationResult {
  randomNumber: string;
  group: 'experimental' | 'control';
  blockNumber: number;
  positionInBlock: number;
}

export interface DrugStockCheckResult {
  batchId: string;
  drugName: string;
  batchNo: string;
  currentQuantity: number;
  warningThreshold: number;
  expiryDate: string;
  daysToExpiry: number;
  status: DrugStatus;
  needsRestock: boolean;
  isExpired: boolean;
  isExpiringSoon: boolean;
  canDispense: boolean;
  message: string;
}

export function calculateBaselineDiff(
  currentData: Record<string, any>,
  baselineData: Record<string, any> | BaselineData,
  abnormalThreshold: number = 20
): BaselineDiffResult {
  const result: BaselineDiffResult = {};
  const baselineValues: Record<string, number> = {
    weight: baselineData.weight,
    height: baselineData.height,
    heartRate: baselineData.heartRate,
    temperature: baselineData.temperature,
    ...(baselineData.labTests || {}),
  };

  Object.entries(currentData).forEach(([key, currentValue]) => {
    const baselineValue = baselineValues[key];
    
    if (baselineValue === undefined || baselineValue === 0) {
      result[key] = {
        diff: 0,
        percentChange: 0,
        isAbnormal: false,
      };
      return;
    }

    const diff = currentValue - baselineValue;
    const percentChange = (diff / baselineValue) * 100;
    const isAbnormal = Math.abs(percentChange) > abnormalThreshold;

    result[key] = {
      diff: Math.round(diff * 100) / 100,
      percentChange: Math.round(percentChange * 100) / 100,
      isAbnormal,
    };
  });

  return result;
}

export function calculateMatchScore(
  subject: Partial<Subject>,
  inclusionCriteria: Criterion[],
  exclusionCriteria: Criterion[]
): MatchScoreResult {
  const details: MatchScoreResult['details'] = [];
  let totalScore = 0;
  let totalWeight = 0;

  const subjectData: Record<string, any> = {
    age: subject.age,
    gender: subject.gender,
    weight: subject.baselineData?.weight,
    height: subject.baselineData?.height,
    heartRate: subject.baselineData?.heartRate,
    temperature: subject.baselineData?.temperature,
    ...subject.baselineData?.labTests,
  };

  function evaluateCriterion(criterion: Criterion, data: Record<string, any>): boolean {
    const value = data[criterion.field];
    if (value === undefined || value === null) return false;

    const criterionValue = criterion.value;

    switch (criterion.operator) {
      case 'eq':
        return value === criterionValue;
      case 'gt':
        return typeof value === 'number' && typeof criterionValue === 'number' && value > criterionValue;
      case 'lt':
        return typeof value === 'number' && typeof criterionValue === 'number' && value < criterionValue;
      case 'gte':
        return typeof value === 'number' && typeof criterionValue === 'number' && value >= criterionValue;
      case 'lte':
        return typeof value === 'number' && typeof criterionValue === 'number' && value <= criterionValue;
      case 'contains':
        return typeof value === 'string' && typeof criterionValue === 'string' && value.includes(criterionValue);
      case 'between':
        if (typeof value !== 'number' || !Array.isArray(criterionValue)) return false;
        return value >= criterionValue[0] && value <= criterionValue[1];
      default:
        return false;
    }
  }

  const inclusionWeight = 60 / inclusionCriteria.length;
  inclusionCriteria.forEach(criterion => {
    const passed = evaluateCriterion(criterion, subjectData);
    const score = passed ? inclusionWeight : 0;
    totalScore += score;
    totalWeight += inclusionWeight;
    details.push({
      criterion: criterion.description,
      passed,
      weight: inclusionWeight,
      score: Math.round(score * 10) / 10,
    });
  });

  const exclusionWeight = 40 / exclusionCriteria.length;
  exclusionCriteria.forEach(criterion => {
    const violatesExclusion = evaluateCriterion(criterion, subjectData);
    const passed = !violatesExclusion;
    const score = passed ? exclusionWeight : 0;
    totalScore += score;
    totalWeight += exclusionWeight;
    details.push({
      criterion: criterion.description,
      passed,
      weight: exclusionWeight,
      score: Math.round(score * 10) / 10,
    });
  });

  return {
    score: Math.round((totalScore / totalWeight) * 100),
    details,
  };
}

export class BlockRandomization {
  private blockSize: number;
  private currentBlock: number[] = [];
  private blockCounter: number = 0;
  private usedNumbers: Set<string> = new Set();
  private projectPrefix: string;

  constructor(blockSize: number = 4, projectPrefix: string = 'R') {
    if (blockSize % 2 !== 0) {
      throw new Error('区组大小必须为偶数，以保证组间平衡');
    }
    this.blockSize = blockSize;
    this.projectPrefix = projectPrefix;
  }

  private generateBlock(): number[] {
    const halfSize = this.blockSize / 2;
    const block: number[] = [];
    
    for (let i = 0; i < halfSize; i++) {
      block.push(0);
    }
    for (let i = 0; i < halfSize; i++) {
      block.push(1);
    }

    for (let i = block.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [block[i], block[j]] = [block[j], block[i]];
    }

    return block;
  }

  generateRandomNumber(): RandomizationResult {
    if (this.currentBlock.length === 0) {
      this.currentBlock = this.generateBlock();
      this.blockCounter++;
    }

    const groupValue = this.currentBlock.shift()!;
    const positionInBlock = this.blockSize - this.currentBlock.length;

    let randomNumber: string;
    do {
      const sequenceNumber = (this.blockCounter - 1) * this.blockSize + positionInBlock;
      randomNumber = `${this.projectPrefix}${String(sequenceNumber).padStart(6, '0')}`;
    } while (this.usedNumbers.has(randomNumber));

    this.usedNumbers.add(randomNumber);

    return {
      randomNumber,
      group: groupValue === 0 ? 'experimental' : 'control',
      blockNumber: this.blockCounter,
      positionInBlock,
    };
  }

  reset(): void {
    this.currentBlock = [];
    this.blockCounter = 0;
    this.usedNumbers.clear();
  }

  getUsedCount(): number {
    return this.usedNumbers.size;
  }

  getCurrentBlockNumber(): number {
    return this.blockCounter;
  }
}

export function generateRandomNumber(
  projectPrefix: string = 'R',
  blockSize: number = 4,
  existingNumbers: string[] = []
): RandomizationResult {
  const randomization = new BlockRandomization(blockSize, projectPrefix);
  existingNumbers.forEach(num => randomization['usedNumbers'].add(num));
  
  for (let i = 0; i < existingNumbers.length; i++) {
    randomization.generateRandomNumber();
  }

  return randomization.generateRandomNumber();
}

export function checkDrugStock(
  drugBatch: DrugBatch,
  dispensedQuantity: number = 0,
  expiryWarningDays: number = 30
): DrugStockCheckResult {
  const currentQuantity = drugBatch.quantity - dispensedQuantity;
  const today = dayjs();
  const expiryDate = dayjs(drugBatch.expiryDate);
  const daysToExpiry = expiryDate.diff(today, 'day');

  const isExpired = daysToExpiry <= 0;
  const isExpiringSoon = daysToExpiry > 0 && daysToExpiry <= expiryWarningDays;
  const needsRestock = currentQuantity <= drugBatch.warningThreshold;

  let status: DrugStatus = 'normal';
  if (isExpired) {
    status = 'expired';
  } else if (isExpiringSoon || needsRestock) {
    status = 'warning';
  }

  let canDispense = true;
  let message = '库存正常，可以发药';

  if (isExpired) {
    canDispense = false;
    message = '药物已过期，无法发药';
  } else if (isExpiringSoon) {
    canDispense = true;
    message = `药物即将在 ${daysToExpiry} 天后过期`;
  } else if (needsRestock) {
    canDispense = true;
    message = '库存低于预警值，建议及时补货';
  }

  if (currentQuantity <= 0) {
    canDispense = false;
    message = '库存不足，无法发药';
  }

  return {
    batchId: drugBatch.id,
    drugName: drugBatch.drugName,
    batchNo: drugBatch.batchNo,
    currentQuantity,
    warningThreshold: drugBatch.warningThreshold,
    expiryDate: drugBatch.expiryDate,
    daysToExpiry,
    status,
    needsRestock,
    isExpired,
    isExpiringSoon,
    canDispense,
    message,
  };
}

export function checkAllDrugStocks(
  drugBatches: DrugBatch[],
  dispensedQuantities: Record<string, number> = {},
  expiryWarningDays: number = 30
): DrugStockCheckResult[] {
  return drugBatches.map(batch => 
    checkDrugStock(batch, dispensedQuantities[batch.id] || 0, expiryWarningDays)
  );
}

export function calculateEnrollmentRate(
  currentEnrollment: number,
  targetEnrollment: number
): number {
  if (targetEnrollment <= 0) return 0;
  return Math.round((currentEnrollment / targetEnrollment) * 100 * 100) / 100;
}

export function calculateDataCompletionRate(
  completedForms: number,
  totalForms: number
): number {
  if (totalForms <= 0) return 100;
  return Math.round((completedForms / totalForms) * 100 * 100) / 100;
}

export function calculateBudgetUsage(
  usedAmount: number,
  totalBudget: number
): { used: number; remaining: number; percentage: number } {
  const percentage = totalBudget > 0 ? Math.round((usedAmount / totalBudget) * 100 * 100) / 100 : 0;
  return {
    used: usedAmount,
    remaining: totalBudget - usedAmount,
    percentage,
  };
}

export function calculateSiteEnrollmentProgress(
  siteId: string,
  siteName: string,
  targetEnrollment: number,
  currentEnrollment: number
): { siteId: string; siteName: string; target: number; enrolled: number; percentage: number } {
  const percentage = targetEnrollment > 0 
    ? Math.round((currentEnrollment / targetEnrollment) * 100 * 100) / 100 
    : 0;
  
  return {
    siteId,
    siteName,
    target: targetEnrollment,
    enrolled: currentEnrollment,
    percentage,
  };
}

export function hasAbnormalChanges(crfData: CRFData, threshold: number = 30): boolean {
  return Object.values(crfData.baselineDiff).some(
    diff => Math.abs(diff.percentChange) > threshold
  );
}

export function getAbnormalFields(crfData: CRFData): string[] {
  return Object.entries(crfData.baselineDiff)
    .filter(([_, diff]) => diff.isAbnormal)
    .map(([field]) => field);
}
