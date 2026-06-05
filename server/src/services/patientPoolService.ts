import { Gender } from '../entities/enums';
import type { PatientRecord } from '../entities/types';
import { logger } from '../utils/logger';

const surnames = ['张', '李', '王', '刘', '陈', '杨', '黄', '赵', '周', '吴', '徐', '孙', '马', '朱', '胡', '林', '郭', '何', '高', '罗'];
const givenNames = ['伟', '芳', '娜', '秀英', '敏', '静', '丽', '强', '磊', '军', '洋', '勇', '艳', '杰', '娟', '涛', '明', '超', '秀兰', '霞'];

const diagnoses = [
  '2型糖尿病', '高血压病', '冠心病', '慢性支气管炎', '慢性胃炎',
  '高脂血症', '脂肪肝', '甲状腺功能亢进', '类风湿性关节炎', '系统性红斑狼疮',
  '帕金森病', '阿尔茨海默病', '多发性硬化症', '哮喘', '慢性阻塞性肺疾病',
  '肾小球肾炎', '肾病综合征', '肝硬化', '消化性溃疡', '溃疡性结肠炎',
  '乳腺癌', '肺癌', '胃癌', '结肠癌', '前列腺癌',
  '淋巴瘤', '白血病', '黑色素瘤', '胰腺癌', '卵巢癌'
];

const departments = [
  '内分泌科', '心血管内科', '呼吸内科', '消化内科', '神经内科',
  '肾内科', '血液内科', '肿瘤科', '风湿免疫科', '老年病科',
  '普外科', '骨科', '泌尿外科', '妇产科', '儿科',
  '皮肤科', '眼科', '耳鼻喉科', '口腔科', '康复医学科'
];

const physicians = [
  '张医生', '李医生', '王医生', '刘医生', '陈医生',
  '杨医生', '黄医生', '赵医生', '周医生', '吴医生',
  '徐主任', '孙主任', '马主任', '朱主任', '胡主任'
];

const medicalHistoryOptions = [
  '高血压病史', '糖尿病病史', '冠心病病史', '脑血管病史', '手术史',
  '过敏史', '吸烟史', '饮酒史', '家族遗传病史', '甲状腺疾病史',
  '肝病病史', '肾病病史', '呼吸系统疾病史', '消化系统疾病史', '血液系统疾病史'
];

const medicationOptions = [
  '二甲双胍', '格列美脲', '胰岛素', '氨氯地平', '硝苯地平',
  '缬沙坦', '氯沙坦', '美托洛尔', '阿司匹林', '氯吡格雷',
  '阿托伐他汀', '瑞舒伐他汀', '奥美拉唑', '雷贝拉唑', '泼尼松',
  '甲泼尼龙', '甲氨蝶呤', '环磷酰胺', '左旋甲状腺素', '丙硫氧嘧啶'
];

function randomItem<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomPhone(): string {
  const prefixes = ['138', '139', '158', '159', '188', '189', '136', '137', '150', '151'];
  return randomItem(prefixes) + String(randomInt(1000, 9999)) + String(randomInt(1000, 9999));
}

function generatePatientRecord(id: number): PatientRecord {
  const gender = randomItem([Gender.MALE, Gender.FEMALE]);
  const surname = randomItem(surnames);
  const givenName = gender === Gender.MALE ? randomItem(givenNames.slice(0, 10)) : randomItem(givenNames.slice(5, 15));
  
  const numMedicalHistory = randomInt(0, 5);
  const shuffledHistory = [...medicalHistoryOptions].sort(() => Math.random() - 0.5);
  const patientMedicalHistory = shuffledHistory.slice(0, numMedicalHistory);
  
  const numMedications = randomInt(0, 6);
  const shuffledMeds = [...medicationOptions].sort(() => Math.random() - 0.5);
  const patientMedications = shuffledMeds.slice(0, numMedications);
  
  const visitDate = new Date();
  visitDate.setDate(visitDate.getDate() - randomInt(0, 180));
  
  return {
    id: `PAT-${String(id).padStart(6, '0')}`,
    name: surname + givenName,
    age: randomInt(18, 85),
    gender,
    diagnosis: randomItem(diagnoses),
    medicalHistory: patientMedicalHistory,
    medicationHistory: patientMedications,
    labResults: {
      glucose: +(randomInt(70, 300) / 10).toFixed(1),
      hemoglobin: +(randomInt(80, 170) / 10).toFixed(1),
      wbc: +(randomInt(40, 150) / 10).toFixed(1),
      plt: +(randomInt(100, 400)).toFixed(0),
      creatinine: +(randomInt(50, 150) / 10).toFixed(1),
      alt: +(randomInt(10, 100)).toFixed(0),
      ast: +(randomInt(10, 100)).toFixed(0),
      cholesterol: +(randomInt(35, 80) / 10).toFixed(1),
      triglyceride: +(randomInt(50, 500) / 10).toFixed(1),
      hba1c: +(randomInt(45, 120) / 10).toFixed(1),
    },
    vitalSigns: {
      bloodPressure: `${randomInt(90, 160)}/${randomInt(60, 100)}`,
      heartRate: randomInt(60, 100),
      temperature: +(randomInt(360, 380) / 10).toFixed(1),
      weight: +(randomInt(45, 100)).toFixed(1),
      height: +(randomInt(150, 190)).toFixed(1),
    },
    visitDate,
    department: randomItem(departments),
    attendingPhysician: randomItem(physicians),
    contactPhone: randomPhone(),
  };
}

export class PatientPoolService {
  private patientPool: PatientRecord[];

  constructor(poolSize: number = 200) {
    this.patientPool = [];
    this.initializePool(poolSize);
    logger.info(`患者池服务初始化完成，共 ${poolSize} 条模拟患者记录`);
  }

  private initializePool(size: number): void {
    for (let i = 1; i <= size; i++) {
      this.patientPool.push(generatePatientRecord(i));
    }
  }

  getPatientPool(): PatientRecord[] {
    logger.debug(`获取患者池数据，共 ${this.patientPool.length} 条记录`);
    return [...this.patientPool];
  }

  getPatientById(id: string): PatientRecord | undefined {
    return this.patientPool.find(p => p.id === id);
  }

  filterPatients(criteria: {
    minAge?: number;
    maxAge?: number;
    gender?: Gender;
    diagnosis?: string;
    department?: string;
  }): PatientRecord[] {
    return this.patientPool.filter(patient => {
      if (criteria.minAge !== undefined && patient.age < criteria.minAge) return false;
      if (criteria.maxAge !== undefined && patient.age > criteria.maxAge) return false;
      if (criteria.gender !== undefined && patient.gender !== criteria.gender) return false;
      if (criteria.diagnosis !== undefined && !patient.diagnosis.includes(criteria.diagnosis)) return false;
      if (criteria.department !== undefined && patient.department !== criteria.department) return false;
      return true;
    });
  }

  getPatientsByDiagnosis(diagnosis: string): PatientRecord[] {
    return this.patientPool.filter(p => p.diagnosis.includes(diagnosis));
  }

  getStatistics(): {
    total: number;
    byGender: Record<Gender, number>;
    byAgeGroup: Record<string, number>;
    byDepartment: Record<string, number>;
    topDiagnoses: { diagnosis: string; count: number }[];
  } {
    const byGender: Record<Gender, number> = {
      [Gender.MALE]: 0,
      [Gender.FEMALE]: 0,
    };
    
    const byAgeGroup: Record<string, number> = {
      '18-30': 0,
      '31-45': 0,
      '46-60': 0,
      '61-75': 0,
      '76+': 0,
    };
    
    const byDepartment: Record<string, number> = {};
    const diagnosisCount: Record<string, number> = {};
    
    for (const patient of this.patientPool) {
      byGender[patient.gender]++;
      
      if (patient.age <= 30) byAgeGroup['18-30']++;
      else if (patient.age <= 45) byAgeGroup['31-45']++;
      else if (patient.age <= 60) byAgeGroup['46-60']++;
      else if (patient.age <= 75) byAgeGroup['61-75']++;
      else byAgeGroup['76+']++;
      
      byDepartment[patient.department] = (byDepartment[patient.department] || 0) + 1;
      diagnosisCount[patient.diagnosis] = (diagnosisCount[patient.diagnosis] || 0) + 1;
    }
    
    const topDiagnoses = Object.entries(diagnosisCount)
      .map(([diagnosis, count]) => ({ diagnosis, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
    
    return {
      total: this.patientPool.length,
      byGender,
      byAgeGroup,
      byDepartment,
      topDiagnoses,
    };
  }
}
