import { Repository } from 'typeorm';
import { Randomization, DrugBatch, Project } from '../entities';
import { TreatmentGroup, DrugStatus } from '../entities/enums';
import { NotFoundError, ConflictError, AppError } from '../utils/asyncHandler';
import { logger } from '../utils/logger';

export interface BalanceCheckResult {
  total: number;
  experimental: number;
  control: number;
  experimentalRatio: number;
  controlRatio: number;
  isBalanced: boolean;
  maxAllowedDeviation: number;
  actualDeviation: number;
}

export interface RandomizationResult {
  randomization: Randomization;
  drugBatch: DrugBatch | null;
}

export class BlockRandomization {
  private blockSize: number = 4;
  private seed: number;
  private experimentalRatio: number = 0.5;

  constructor(seed?: number) {
    this.seed = seed || Date.now();
  }

  private seededRandom(): number {
    this.seed = (this.seed * 9301 + 49297) % 233280;
    return this.seed / 233280;
  }

  private shuffleArray<T>(array: T[]): T[] {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(this.seededRandom() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  public generateBlock(blockNumber: number): TreatmentGroup[] {
    const experimentalCount = Math.round(this.blockSize * this.experimentalRatio);
    const controlCount = this.blockSize - experimentalCount;

    const block: TreatmentGroup[] = [];
    for (let i = 0; i < experimentalCount; i++) {
      block.push(TreatmentGroup.EXPERIMENTAL);
    }
    for (let i = 0; i < controlCount; i++) {
      block.push(TreatmentGroup.CONTROL);
    }

    const blockSeed = this.seed + blockNumber * 1000;
    const tempRandom = new BlockRandomization(blockSeed);
    return tempRandom.shuffleArray(block);
  }

  public getTreatmentForPosition(
    blockNumber: number,
    positionInBlock: number
  ): TreatmentGroup {
    const block = this.generateBlock(blockNumber);
    return block[positionInBlock % this.blockSize];
  }
}

export class RandomizationService {
  private randomizationRepository: Repository<Randomization>;
  private drugBatchRepository: Repository<DrugBatch>;
  private projectRepository: Repository<Project>;
  private blockRandomization: BlockRandomization;

  constructor(
    randomizationRepository: Repository<Randomization>,
    drugBatchRepository: Repository<DrugBatch>,
    projectRepository: Repository<Project>
  ) {
    this.randomizationRepository = randomizationRepository;
    this.drugBatchRepository = drugBatchRepository;
    this.projectRepository = projectRepository;
    this.blockRandomization = new BlockRandomization();
  }

  public generateRandomNumber(projectId: string, siteId: string, sequence: number): string {
    const projectShort = projectId.substring(0, 8).toUpperCase();
    const siteShort = siteId.substring(0, 8).toUpperCase();
    const sequenceStr = String(sequence).padStart(4, '0');
    return `P${projectShort}-S${siteShort}-${sequenceStr}`;
  }

  public async getNextRandomNumber(projectId: string, siteId: string): Promise<{ number: string; sequence: number; blockNumber: number; positionInBlock: number }> {
    const lastRandomization = await this.randomizationRepository
      .createQueryBuilder('r')
      .where('r.projectId = :projectId', { projectId })
      .andWhere('r.siteId = :siteId', { siteId })
      .orderBy('r.createdAt', 'DESC')
      .getOne();

    let sequence = 1;
    if (lastRandomization) {
      const match = lastRandomization.randomNumber.match(/-(\d{4})$/);
      if (match) {
        sequence = parseInt(match[1], 10) + 1;
      } else {
        sequence = await this.randomizationRepository
          .createQueryBuilder('r')
          .where('r.projectId = :projectId', { projectId })
          .andWhere('r.siteId = :siteId', { siteId })
          .getCount() + 1;
      }
    }

    const blockNumber = Math.floor((sequence - 1) / 4) + 1;
    const positionInBlock = (sequence - 1) % 4;
    const randomNumber = this.generateRandomNumber(projectId, siteId, sequence);

    return {
      number: randomNumber,
      sequence,
      blockNumber,
      positionInBlock,
    };
  }

  public async findAvailableDrugBatch(
    projectId: string,
    treatmentGroup: TreatmentGroup
  ): Promise<DrugBatch | null> {
    const drugNamePattern = treatmentGroup === TreatmentGroup.EXPERIMENTAL
      ? ['试验药', '实验药', '试验组', 'experimental', 'test']
      : ['对照药', '安慰剂', '对照组', 'control', 'placebo'];

    const batches = await this.drugBatchRepository
      .createQueryBuilder('batch')
      .where('batch.projectId = :projectId', { projectId })
      .andWhere('batch.status = :status', { status: DrugStatus.AVAILABLE })
      .andWhere('batch.availableQuantity > 0')
      .andWhere('batch.expiryDate > :today', { today: new Date() })
      .orderBy('batch.expiryDate', 'ASC')
      .addOrderBy('batch.availableQuantity', 'DESC')
      .getMany();

    for (const pattern of drugNamePattern) {
      const matchedBatch = batches.find(b =>
        b.drugName.toLowerCase().includes(pattern.toLowerCase())
      );
      if (matchedBatch) {
        return matchedBatch;
      }
    }

    const blockSize = Math.ceil(batches.length / 2);
    if (blockSize > 0) {
      const index = treatmentGroup === TreatmentGroup.EXPERIMENTAL ? 0 : Math.min(blockSize, batches.length - 1);
      return batches[index] || null;
    }

    return batches[0] || null;
  }

  public async assignRandomization(
    subjectId: string,
    projectId: string,
    siteId: string
  ): Promise<RandomizationResult> {
    const existingRandomization = await this.randomizationRepository.findOne({
      where: { subjectId },
    });

    if (existingRandomization) {
      throw new ConflictError('该受试者已分配随机号', {
        subjectId,
        randomNumber: existingRandomization.randomNumber,
      });
    }

    const { number: randomNumber, blockNumber, positionInBlock } = await this.getNextRandomNumber(
      projectId,
      siteId
    );

    const treatmentGroup = this.blockRandomization.getTreatmentForPosition(
      blockNumber,
      positionInBlock
    );

    const drugBatch = await this.findAvailableDrugBatch(projectId, treatmentGroup);

    if (!drugBatch) {
      logger.warn(`No drug batch available for project ${projectId}, group ${treatmentGroup}`);
    }

    const randomization = this.randomizationRepository.create({
      subjectId,
      projectId,
      siteId,
      randomNumber,
      treatmentGroup,
      blockNumber,
      randomizationDate: new Date(),
      drugBatchId: drugBatch?.id || null,
    });

    await this.randomizationRepository.save(randomization);

    if (drugBatch) {
      drugBatch.availableQuantity = Math.max(0, drugBatch.availableQuantity - 1);
      if (drugBatch.availableQuantity === 0) {
        drugBatch.status = DrugStatus.USED_UP;
      }
      await this.drugBatchRepository.save(drugBatch);
    }

    logger.success(
      `Randomization assigned for subject ${subjectId}: ${randomNumber}, group: ${treatmentGroup}, block: ${blockNumber}`
    );

    return {
      randomization,
      drugBatch,
    };
  }

  public async checkBalance(projectId: string): Promise<BalanceCheckResult> {
    const randomizations = await this.randomizationRepository
      .createQueryBuilder('r')
      .where('r.projectId = :projectId', { projectId })
      .getMany();

    const total = randomizations.length;
    const experimental = randomizations.filter(
      r => r.treatmentGroup === TreatmentGroup.EXPERIMENTAL
    ).length;
    const control = randomizations.filter(
      r => r.treatmentGroup === TreatmentGroup.CONTROL
    ).length;

    const experimentalRatio = total > 0 ? experimental / total : 0;
    const controlRatio = total > 0 ? control / total : 0;

    const maxAllowedDeviation = 0.2;
    const actualDeviation = Math.abs(experimentalRatio - 0.5);
    const isBalanced = actualDeviation <= maxAllowedDeviation;

    return {
      total,
      experimental,
      control,
      experimentalRatio: Math.round(experimentalRatio * 10000) / 100,
      controlRatio: Math.round(controlRatio * 10000) / 100,
      isBalanced,
      maxAllowedDeviation: maxAllowedDeviation * 100,
      actualDeviation: Math.round(actualDeviation * 10000) / 100,
    };
  }

  public async getRandomizationBySubject(subjectId: string): Promise<Randomization> {
    const randomization = await this.randomizationRepository.findOne({
      where: { subjectId },
      relations: ['drugBatch'],
    });

    if (!randomization) {
      throw new NotFoundError('该受试者的随机化记录不存在');
    }

    return randomization;
  }

  public async getAllRandomizations(projectId: string): Promise<Randomization[]> {
    return this.randomizationRepository
      .createQueryBuilder('r')
      .leftJoinAndSelect('r.drugBatch', 'drugBatch')
      .leftJoinAndSelect('r.subject', 'subject')
      .where('r.projectId = :projectId', { projectId })
      .orderBy('r.randomNumber', 'ASC')
      .getMany();
  }

  public setSeed(seed: number): void {
    this.blockRandomization = new BlockRandomization(seed);
  }

  public generateAllocationSequence(
    blockCount: number,
    seed?: number
  ): Array<{ blockNumber: number; treatmentGroup: TreatmentGroup; sequence: number }> {
    const randomization = seed ? new BlockRandomization(seed) : this.blockRandomization;
    const sequence: Array<{ blockNumber: number; treatmentGroup: TreatmentGroup; sequence: number }> = [];

    let seq = 1;
    for (let blockNum = 1; blockNum <= blockCount; blockNum++) {
      const block = randomization.generateBlock(blockNum);
      for (const treatmentGroup of block) {
        sequence.push({
          blockNumber: blockNum,
          treatmentGroup,
          sequence: seq++,
        });
      }
    }

    return sequence;
  }
}

export function validateRandomizationSequence(
  sequence: Array<{ blockNumber: number; treatmentGroup: TreatmentGroup }>,
  blockSize: number = 4
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const blocks = new Map<number, TreatmentGroup[]>();

  for (let i = 0; i < sequence.length; i++) {
    const item = sequence[i];
    if (!blocks.has(item.blockNumber)) {
      blocks.set(item.blockNumber, []);
    }
    blocks.get(item.blockNumber)!.push(item.treatmentGroup);
  }

  for (const [blockNumber, treatments] of blocks) {
    if (treatments.length !== blockSize) {
      errors.push(`区组 ${blockNumber} 大小不正确: 期望 ${blockSize}, 实际 ${treatments.length}`);
      continue;
    }

    const experimentalCount = treatments.filter(t => t === TreatmentGroup.EXPERIMENTAL).length;
    const controlCount = treatments.filter(t => t === TreatmentGroup.CONTROL).length;

    if (experimentalCount !== controlCount) {
      errors.push(`区组 ${blockNumber} 比例不平衡: 试验组 ${experimentalCount}, 对照组 ${controlCount}`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
