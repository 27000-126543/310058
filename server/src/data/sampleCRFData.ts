export interface VitalSigns {
  temperature: number;
  bloodPressureSystolic: number;
  bloodPressureDiastolic: number;
  heartRate: number;
  respiratoryRate: number;
  weight: number;
  height: number;
  bmi: number;
}

export interface LabResult {
  testName: string;
  value: number;
  unit: string;
  referenceRange: string;
  isAbnormal: boolean;
}

export interface LabResults {
  completeBloodCount: LabResult[];
  chemistry: LabResult[];
  urinalysis: LabResult[];
}

export interface ECG {
  heartRate: number;
  rhythm: string;
  prInterval: number;
  qrsDuration: number;
  qtInterval: number;
  qtcInterval: number;
  interpretation: string;
  isAbnormal: boolean;
}

export interface EfficacyAssessment {
  primaryEndpoint: string;
  primaryEndpointValue: number;
  secondaryEndpoints: {
    name: string;
    value: number;
  }[];
  overallResponse: string;
  clinicalImprovement: string;
}

export interface SafetyAssessment {
  adverseEvents: string;
  clinicalLaboratoryAbnormalities: string;
  vitalSignAbnormalities: string;
  ecgAbnormalities: string;
  overallSafety: string;
}

export interface CRFFormData {
  vitalSigns: VitalSigns;
  labResults: LabResults;
  ecg: ECG;
  efficacyAssessment: EfficacyAssessment;
  safetyAssessment: SafetyAssessment;
}

export const generateVitalSigns = (isBaseline: boolean = false): VitalSigns => {
  const weight = 60 + Math.random() * 30;
  const height = 155 + Math.random() * 25;
  const bmi = weight / ((height / 100) ** 2);
  
  const baseTemp = 36.5 + Math.random() * 0.8;
  const baseSystolic = 110 + Math.random() * 20;
  const baseDiastolic = 70 + Math.random() * 15;
  const baseHeartRate = 65 + Math.random() * 20;
  const baseRespiratory = 16 + Math.random() * 4;

  if (isBaseline) {
    return {
      temperature: parseFloat(baseTemp.toFixed(1)),
      bloodPressureSystolic: Math.round(baseSystolic),
      bloodPressureDiastolic: Math.round(baseDiastolic),
      heartRate: Math.round(baseHeartRate),
      respiratoryRate: Math.round(baseRespiratory),
      weight: parseFloat(weight.toFixed(1)),
      height: parseFloat(height.toFixed(1)),
      bmi: parseFloat(bmi.toFixed(1)),
    };
  }

  return {
    temperature: parseFloat((baseTemp + (Math.random() - 0.5) * 0.6).toFixed(1)),
    bloodPressureSystolic: Math.round(baseSystolic + (Math.random() - 0.5) * 15),
    bloodPressureDiastolic: Math.round(baseDiastolic + (Math.random() - 0.5) * 10),
    heartRate: Math.round(baseHeartRate + (Math.random() - 0.5) * 15),
    respiratoryRate: Math.round(baseRespiratory + (Math.random() - 0.5) * 3),
    weight: parseFloat((weight + (Math.random() - 0.5) * 2).toFixed(1)),
    height: parseFloat(height.toFixed(1)),
    bmi: parseFloat(((weight + (Math.random() - 0.5) * 2) / ((height / 100) ** 2)).toFixed(1)),
  };
};

export const generateLabResults = (isBaseline: boolean = false): LabResults => {
  const cbcTests = [
    { name: '白细胞计数(WBC)', unit: '×10^9/L', ref: '4.0-10.0', base: 6.5 },
    { name: '红细胞计数(RBC)', unit: '×10^12/L', ref: '4.3-5.8', base: 4.9 },
    { name: '血红蛋白(Hb)', unit: 'g/L', ref: '130-175', base: 150 },
    { name: '血小板计数(PLT)', unit: '×10^9/L', ref: '125-350', base: 220 },
    { name: '中性粒细胞百分比(NE%)', unit: '%', ref: '40-75', base: 58 },
    { name: '淋巴细胞百分比(LY%)', unit: '%', ref: '20-50', base: 35 },
  ];

  const chemistryTests = [
    { name: '谷丙转氨酶(ALT)', unit: 'U/L', ref: '9-50', base: 28 },
    { name: '谷草转氨酶(AST)', unit: 'U/L', ref: '15-40', base: 25 },
    { name: '总胆红素(TBIL)', unit: 'μmol/L', ref: '5-21', base: 12 },
    { name: '肌酐(Cr)', unit: 'μmol/L', ref: '57-97', base: 75 },
    { name: '尿素氮(BUN)', unit: 'mmol/L', ref: '3.2-8.2', base: 5.5 },
    { name: '空腹血糖(GLU)', unit: 'mmol/L', ref: '3.9-6.1', base: 5.2 },
    { name: '总胆固醇(TC)', unit: 'mmol/L', ref: '<5.2', base: 4.5 },
    { name: '甘油三酯(TG)', unit: 'mmol/L', ref: '<1.7', base: 1.2 },
  ];

  const urinalysisTests = [
    { name: '尿蛋白(PRO)', unit: 'g/L', ref: '阴性', base: 0 },
    { name: '尿糖(GLU)', unit: 'mmol/L', ref: '阴性', base: 0 },
    { name: '尿潜血(BLD)', unit: '/μL', ref: '阴性', base: 0 },
    { name: '尿白细胞(LEU)', unit: '/μL', ref: '阴性', base: 0 },
    { name: '尿比重(SG)', unit: '', ref: '1.003-1.030', base: 1.018 },
    { name: '尿酸碱度(pH)', unit: '', ref: '5.0-8.0', base: 6.0 },
  ];

  const generateTestResults = (tests: any[], variation: number = 0.1): LabResult[] => {
    return tests.map(test => {
      const value = test.base * (1 + (Math.random() - 0.5) * variation);
      const isAbnormal = Math.random() < 0.1;
      return {
        testName: test.name,
        value: parseFloat(value.toFixed(2)),
        unit: test.unit,
        referenceRange: test.ref,
        isAbnormal,
      };
    });
  };

  return {
    completeBloodCount: generateTestResults(cbcTests, isBaseline ? 0.05 : 0.15),
    chemistry: generateTestResults(chemistryTests, isBaseline ? 0.05 : 0.15),
    urinalysis: generateTestResults(urinalysisTests, isBaseline ? 0.02 : 0.08),
  };
};

export const generateECG = (isBaseline: boolean = false): ECG => {
  const baseHeartRate = 68 + Math.random() * 15;
  const isAbnormal = Math.random() < 0.05;
  
  return {
    heartRate: Math.round(baseHeartRate),
    rhythm: isAbnormal ? '窦性心律不齐' : '窦性心律',
    prInterval: 160 + Math.round(Math.random() * 40),
    qrsDuration: 80 + Math.round(Math.random() * 20),
    qtInterval: 360 + Math.round(Math.random() * 40),
    qtcInterval: 380 + Math.round(Math.random() * 40),
    interpretation: isAbnormal ? '轻度异常，建议复查' : '正常心电图',
    isAbnormal,
  };
};

export const generateEfficacyAssessment = (isBaseline: boolean = false, treatmentGroup?: string): EfficacyAssessment => {
  const isExperimental = treatmentGroup === 'experimental';
  const improvementFactor = isBaseline ? 1 : (isExperimental ? 0.7 + Math.random() * 0.2 : 0.85 + Math.random() * 0.1);
  
  return {
    primaryEndpoint: isBaseline ? '肿瘤大小' : '肿瘤缩小率',
    primaryEndpointValue: isBaseline 
      ? parseFloat((40 + Math.random() * 30).toFixed(1))
      : parseFloat(((40 + Math.random() * 30) * improvementFactor).toFixed(1)),
    secondaryEndpoints: [
      { name: '无进展生存期(PFS)', value: parseFloat((6 + Math.random() * 12).toFixed(1)) },
      { name: '总生存期(OS)', value: parseFloat((12 + Math.random() * 24).toFixed(1)) },
      { name: '生活质量评分', value: Math.round(60 + Math.random() * 30) },
    ],
    overallResponse: isBaseline 
      ? '未评估' 
      : (isExperimental ? (Math.random() < 0.6 ? '部分缓解(PR)' : '疾病稳定(SD)') : (Math.random() < 0.3 ? '部分缓解(PR)' : '疾病稳定(SD)')),
    clinicalImprovement: isBaseline 
      ? '入组基线' 
      : (isExperimental ? (Math.random() < 0.7 ? '显著改善' : '稳定') : (Math.random() < 0.4 ? '改善' : '稳定')),
  };
};

export const generateSafetyAssessment = (): SafetyAssessment => {
  const hasAE = Math.random() < 0.3;
  
  return {
    adverseEvents: hasAE ? '报告轻度不良反应，已对症处理' : '无不良事件报告',
    clinicalLaboratoryAbnormalities: Math.random() < 0.2 ? '轻度异常，无临床意义' : '未见明显异常',
    vitalSignAbnormalities: Math.random() < 0.15 ? '血压轻度升高，继续观察' : '未见明显异常',
    ecgAbnormalities: Math.random() < 0.1 ? '窦性心律不齐，无需处理' : '未见明显异常',
    overallSafety: hasAE ? '基本安全，继续观察' : '安全性良好',
  };
};

export const generateCompleteCRFData = (isBaseline: boolean = false, treatmentGroup?: string): CRFFormData => {
  return {
    vitalSigns: generateVitalSigns(isBaseline),
    labResults: generateLabResults(isBaseline),
    ecg: generateECG(isBaseline),
    efficacyAssessment: generateEfficacyAssessment(isBaseline, treatmentGroup),
    safetyAssessment: generateSafetyAssessment(),
  };
};

export const calculateBaselineDiff = (baseline: CRFFormData, followup: CRFFormData) => {
  const diff: any = {};
  
  const calculateDiff = (baselineValue: number, followupValue: number, field: string) => {
    if (baselineValue === 0) return;
    const rawDiff = followupValue - baselineValue;
    const percentChange = (rawDiff / baselineValue) * 100;
    const isAbnormal = Math.abs(percentChange) > 20;
    
    diff[field] = {
      diff: parseFloat(rawDiff.toFixed(2)),
      percentChange: parseFloat(percentChange.toFixed(1)),
      isAbnormal,
    };
  };

  calculateDiff(baseline.vitalSigns.temperature, followup.vitalSigns.temperature, 'vitalSigns.temperature');
  calculateDiff(baseline.vitalSigns.bloodPressureSystolic, followup.vitalSigns.bloodPressureSystolic, 'vitalSigns.bloodPressureSystolic');
  calculateDiff(baseline.vitalSigns.bloodPressureDiastolic, followup.vitalSigns.bloodPressureDiastolic, 'vitalSigns.bloodPressureDiastolic');
  calculateDiff(baseline.vitalSigns.heartRate, followup.vitalSigns.heartRate, 'vitalSigns.heartRate');
  calculateDiff(baseline.vitalSigns.weight, followup.vitalSigns.weight, 'vitalSigns.weight');

  baseline.labResults.chemistry.forEach((bl, idx) => {
    const fu = followup.labResults.chemistry[idx];
    calculateDiff(bl.value, fu.value, `chemistry.${bl.testName}`);
  });

  return diff;
};

export const sampleBaselineCRF: CRFFormData = {
  vitalSigns: {
    temperature: 36.8,
    bloodPressureSystolic: 125,
    bloodPressureDiastolic: 82,
    heartRate: 72,
    respiratoryRate: 18,
    weight: 72.5,
    height: 175.0,
    bmi: 23.7,
  },
  labResults: {
    completeBloodCount: [
      { testName: '白细胞计数(WBC)', value: 6.8, unit: '×10^9/L', referenceRange: '4.0-10.0', isAbnormal: false },
      { testName: '红细胞计数(RBC)', value: 4.85, unit: '×10^12/L', referenceRange: '4.3-5.8', isAbnormal: false },
      { testName: '血红蛋白(Hb)', value: 152, unit: 'g/L', referenceRange: '130-175', isAbnormal: false },
      { testName: '血小板计数(PLT)', value: 235, unit: '×10^9/L', referenceRange: '125-350', isAbnormal: false },
    ],
    chemistry: [
      { testName: '谷丙转氨酶(ALT)', value: 28, unit: 'U/L', referenceRange: '9-50', isAbnormal: false },
      { testName: '谷草转氨酶(AST)', value: 22, unit: 'U/L', referenceRange: '15-40', isAbnormal: false },
      { testName: '肌酐(Cr)', value: 78, unit: 'μmol/L', referenceRange: '57-97', isAbnormal: false },
      { testName: '空腹血糖(GLU)', value: 5.4, unit: 'mmol/L', referenceRange: '3.9-6.1', isAbnormal: false },
    ],
    urinalysis: [
      { testName: '尿蛋白(PRO)', value: 0, unit: 'g/L', referenceRange: '阴性', isAbnormal: false },
      { testName: '尿比重(SG)', value: 1.018, unit: '', referenceRange: '1.003-1.030', isAbnormal: false },
    ],
  },
  ecg: {
    heartRate: 72,
    rhythm: '窦性心律',
    prInterval: 165,
    qrsDuration: 88,
    qtInterval: 385,
    qtcInterval: 405,
    interpretation: '正常心电图',
    isAbnormal: false,
  },
  efficacyAssessment: {
    primaryEndpoint: '肿瘤大小',
    primaryEndpointValue: 45.2,
    secondaryEndpoints: [
      { name: '无进展生存期(PFS)', value: 0 },
      { name: '总生存期(OS)', value: 0 },
      { name: '生活质量评分', value: 65 },
    ],
    overallResponse: '未评估',
    clinicalImprovement: '入组基线',
  },
  safetyAssessment: {
    adverseEvents: '无不良事件报告',
    clinicalLaboratoryAbnormalities: '未见明显异常',
    vitalSignAbnormalities: '未见明显异常',
    ecgAbnormalities: '未见明显异常',
    overallSafety: '安全性良好',
  },
};
