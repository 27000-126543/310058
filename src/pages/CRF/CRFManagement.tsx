import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Tabs,
  Card,
  Table,
  Button,
  Tag,
  Badge,
  Input,
  Select,
  DatePicker,
  Space,
  Drawer,
  Modal,
  Form,
  InputNumber,
  Descriptions,
  message,
  Popconfirm,
  Row,
  Col,
  Typography,
  Alert,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  EyeOutlined,
  EditOutlined,
  LockOutlined,
  UnlockOutlined,
  MessageOutlined,
  CheckCircleOutlined,
  SearchOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { useCRFStore } from '../../store/useCRFStore';
import { useSubjectStore } from '../../store/useSubjectStore';
import { useProjectStore } from '../../store/useProjectStore';
import { calculateBaselineDiff } from '../../services/calculationService';
import { formatDateTime, formatRelativeTime } from '../../utils/format';
import type { CRFData, DataQuery, Subject, Project, Visit } from '../../types';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;
const { Option } = Select;
const { TextArea } = Input;

interface CRFFilterState {
  projectId: string | undefined;
  subjectId: string | undefined;
  visitType: string | undefined;
  status: string | undefined;
  dateRange: [dayjs.Dayjs, dayjs.Dayjs] | undefined;
}

interface QueryFilterState {
  projectId: string | undefined;
  subjectId: string | undefined;
  status: string | undefined;
}

interface CRFEntryFormData {
  weight: number;
  heartRate: number;
  temperature: number;
  WBC: number;
  RBC: number;
  Hb: number;
  PLT: number;
  ALT: number;
  AST: number;
  BUN: number;
  Cr: number;
  Glucose: number;
  symptoms: string;
  medicationCompliance: string;
}

const QUERY_STATUS_MAP: Record<string, { label: string; color: string }> = {
  open: { label: '待回复', color: 'orange' },
  responded: { label: '已回复', color: 'blue' },
  resolved: { label: '已解决', color: 'green' },
  closed: { label: '已关闭', color: 'default' },
};

const VISIT_TYPE_MAP: Record<string, string> = {
  screening: '筛选访视',
  baseline: '基线访视',
  'follow-up': '随访',
  'end-of-study': '结束访视',
};

const useCountdown = (deadline: string | undefined) => {
  const [timeLeft, setTimeLeft] = useState<{ hours: number; minutes: number; seconds: number; isUrgent: boolean; isOverdue: boolean }>({
    hours: 0,
    minutes: 0,
    seconds: 0,
    isUrgent: false,
    isOverdue: false,
  });

  useEffect(() => {
    if (!deadline) return;

    const calculateTimeLeft = () => {
      const now = dayjs();
      const target = dayjs(deadline);
      const diffMs = target.diff(now);

      if (diffMs <= 0) {
        return { hours: 0, minutes: 0, seconds: 0, isUrgent: false, isOverdue: true };
      }

      const totalHours = diffMs / (1000 * 60 * 60);
      const hours = Math.floor(totalHours);
      const minutes = Math.floor((totalHours - hours) * 60);
      const seconds = Math.floor(((totalHours - hours) * 60 - minutes) * 60);

      return {
        hours,
        minutes,
        seconds,
        isUrgent: totalHours < 24,
        isOverdue: false,
      };
    };

    setTimeLeft(calculateTimeLeft());
    const timer = setInterval(() => {
      setTimeLeft(calculateTimeLeft());
    }, 1000);

    return () => clearInterval(timer);
  }, [deadline]);

  return timeLeft;
};

const CountdownDisplay: React.FC<{ deadline: string | undefined }> = ({ deadline }) => {
  const { hours, minutes, seconds, isUrgent, isOverdue } = useCountdown(deadline);

  if (isOverdue) {
    return <Tag color="red" className="animate-pulse">已超时</Tag>;
  }

  const displayText = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

  return (
    <Tag
      color={isUrgent ? 'red' : 'blue'}
      className={isUrgent ? 'animate-pulse font-bold' : ''}
    >
      {displayText}
    </Tag>
  );
};

const CRFManagement: React.FC = () => {
  const [activeTab, setActiveTab] = useState<string>('list');
  const [crfFilters, setCrfFilters] = useState<CRFFilterState>({
    projectId: undefined,
    subjectId: undefined,
    visitType: undefined,
    status: undefined,
    dateRange: undefined,
  });
  const [queryFilters, setQueryFilters] = useState<QueryFilterState>({
    projectId: undefined,
    subjectId: undefined,
    status: undefined,
  });
  const [detailDrawerVisible, setDetailDrawerVisible] = useState(false);
  const [selectedCRF, setSelectedCRF] = useState<CRFData | null>(null);
  const [entryModalVisible, setEntryModalVisible] = useState(false);
  const [queryModalVisible, setQueryModalVisible] = useState(false);
  const [selectedQuery, setSelectedQuery] = useState<DataQuery | null>(null);
  const [entryForm] = Form.useForm<CRFEntryFormData>();
  const [queryForm] = Form.useForm<{ response: string }>();
  const [editingCRF, setEditingCRF] = useState<CRFData | null>(null);

  const {
    crfDataList,
    fetchCRFData,
    createCRFData,
    updateCRFData,
    respondToQuery,
    resolveQuery,
    lockCRFData,
    unlockCRFData,
    getOverdueQueries,
  } = useCRFStore();

  const { subjects, fetchSubjects } = useSubjectStore();
  const { projects, fetchProjects } = useProjectStore();

  useEffect(() => {
    fetchCRFData();
    fetchSubjects();
    fetchProjects();
  }, [fetchCRFData, fetchSubjects, fetchProjects]);

  const getSubjectById = useCallback((id: string): Subject | undefined => {
    return subjects.find(s => s.id === id);
  }, [subjects]);

  const getProjectById = useCallback((id: string): Project | undefined => {
    return projects.find(p => p.id === id);
  }, [projects]);

  const getVisitByCRF = useCallback((crf: CRFData): Visit | undefined => {
    const subject = getSubjectById(crf.subjectId);
    return subject?.visits.find(v => v.id === crf.visitId);
  }, [getSubjectById]);

  const getAbnormalCount = useCallback((crf: CRFData): number => {
    return Object.values(crf.baselineDiff).filter(d => d.isAbnormal).length;
  }, []);

  const getPendingQueriesCount = useCallback((crf: CRFData): number => {
    return crf.queries.filter(q => q.status === 'open').length;
  }, []);

  const overdueQueries = useMemo(() => getOverdueQueries(), [getOverdueQueries]);

  const filteredCRFList = useMemo(() => {
    return crfDataList.filter(crf => {
      const subject = getSubjectById(crf.subjectId);
      const visit = getVisitByCRF(crf);
      const project = subject ? getProjectById(subject.projectId) : undefined;

      if (crfFilters.projectId && subject?.projectId !== crfFilters.projectId) return false;
      if (crfFilters.subjectId && crf.subjectId !== crfFilters.subjectId) return false;
      if (crfFilters.visitType && visit?.visitType !== crfFilters.visitType) return false;
      if (crfFilters.status) {
        const isLocked = crf.isLocked;
        if (crfFilters.status === 'locked' && !isLocked) return false;
        if (crfFilters.status === 'unlocked' && isLocked) return false;
      }
      if (crfFilters.dateRange) {
        const submittedAt = dayjs(crf.submittedAt);
        if (submittedAt.isBefore(crfFilters.dateRange[0]) || submittedAt.isAfter(crfFilters.dateRange[1])) {
          return false;
        }
      }
      return true;
    });
  }, [crfDataList, crfFilters, getSubjectById, getProjectById, getVisitByCRF]);

  const allQueries = useMemo(() => {
    const queries: (DataQuery & { crfData: CRFData; subject: Subject | undefined; project: Project | undefined })[] = [];
    crfDataList.forEach(crf => {
      const subject = getSubjectById(crf.subjectId);
      const project = subject ? getProjectById(subject.projectId) : undefined;
      crf.queries.forEach(query => {
        queries.push({ ...query, crfData: crf, subject, project });
      });
    });
    return queries;
  }, [crfDataList, getSubjectById, getProjectById]);

  const filteredQueries = useMemo(() => {
    return allQueries.filter(item => {
      if (queryFilters.projectId && item.subject?.projectId !== queryFilters.projectId) return false;
      if (queryFilters.subjectId && item.crfData.subjectId !== queryFilters.subjectId) return false;
      if (queryFilters.status && item.status !== queryFilters.status) return false;
      return true;
    });
  }, [allQueries, queryFilters]);

  const handleViewDetail = (crf: CRFData) => {
    setSelectedCRF(crf);
    setDetailDrawerVisible(true);
  };

  const handleEditCRF = (crf: CRFData) => {
    if (crf.isLocked) {
      message.warning('数据已锁定，无法编辑');
      return;
    }
    setEditingCRF(crf);
    entryForm.setFieldsValue({
      weight: crf.formData.weight,
      heartRate: crf.formData.heartRate,
      temperature: crf.formData.temperature,
      WBC: crf.formData.WBC,
      RBC: crf.formData.RBC,
      Hb: crf.formData.Hb,
      PLT: crf.formData.PLT,
      ALT: crf.formData.ALT,
      AST: crf.formData.AST,
      BUN: crf.formData.BUN,
      Cr: crf.formData.Cr,
      Glucose: crf.formData.Glucose,
      symptoms: crf.formData.symptoms,
      medicationCompliance: crf.formData.medicationCompliance,
    });
    setEntryModalVisible(true);
  };

  const handleLockToggle = (crf: CRFData) => {
    if (crf.isLocked) {
      unlockCRFData(crf.id);
      message.success('数据已解锁');
    } else {
      lockCRFData(crf.id);
      message.success('数据已锁定');
    }
  };

  const handleRespondQuery = (query: DataQuery) => {
    if (query.status !== 'open') {
      message.warning('该质疑已处理');
      return;
    }
    setSelectedQuery(query);
    queryForm.resetFields();
    setQueryModalVisible(true);
  };

  const handleResolveQuery = (query: DataQuery) => {
    if (query.status !== 'responded') {
      message.warning('请先回复质疑');
      return;
    }
    resolveQuery(query.crfDataId, query.id);
    message.success('质疑已标记为解决');
  };

  const handleSubmitEntry = () => {
    entryForm.validateFields().then(values => {
      const subject = editingCRF
        ? getSubjectById(editingCRF.subjectId)
        : getSubjectById(crfFilters.subjectId || '');

      if (!subject) {
        message.error('请先选择受试者');
        return;
      }

      const baselineData = subject.baselineData;
      const formData: Record<string, any> = { ...values };

      if (editingCRF) {
        updateCRFData(editingCRF.id, formData, baselineData);
        message.success('CRF数据更新成功');
      } else {
        const visit = subject.visits.find(v => v.status === 'completed' && v.visitType !== 'screening' && v.visitType !== 'baseline');
        if (!visit) {
          message.error('没有可用的访视记录');
          return;
        }
        createCRFData(
          visit.id,
          subject.id,
          `f${Date.now()}`,
          `随访记录表-第${visit.visitNumber}次访视`,
          formData,
          baselineData,
          '当前用户'
        );
        message.success('CRF数据提交成功');
      }

      setEntryModalVisible(false);
      setEditingCRF(null);
      entryForm.resetFields();
    });
  };

  const handleSubmitQueryResponse = () => {
    queryForm.validateFields().then(values => {
      if (!selectedQuery) return;
      respondToQuery(selectedQuery.crfDataId, selectedQuery.id, values.response);
      message.success('质疑回复成功');
      setQueryModalVisible(false);
      setSelectedQuery(null);
      queryForm.resetFields();
    });
  };

  const handleResetCRFFilters = () => {
    setCrfFilters({
      projectId: undefined,
      subjectId: undefined,
      visitType: undefined,
      status: undefined,
      dateRange: undefined,
    });
  };

  const handleResetQueryFilters = () => {
    setQueryFilters({
      projectId: undefined,
      subjectId: undefined,
      status: undefined,
    });
  };

  const crfColumns: ColumnsType<CRFData> = [
    {
      title: '受试者',
      dataIndex: 'subjectId',
      key: 'subjectId',
      render: (id: string) => {
        const subject = getSubjectById(id);
        return subject?.name || '-';
      },
    },
    {
      title: '项目',
      key: 'project',
      render: (_, record) => {
        const subject = getSubjectById(record.subjectId);
        const project = subject ? getProjectById(subject.projectId) : undefined;
        return project?.name || '-';
      },
    },
    {
      title: '访视次数',
      key: 'visitNumber',
      render: (_, record) => {
        const visit = getVisitByCRF(record);
        return visit ? `第${visit.visitNumber}次` : '-';
      },
    },
    {
      title: '表单名称',
      dataIndex: 'formName',
      key: 'formName',
    },
    {
      title: '提交时间',
      dataIndex: 'submittedAt',
      key: 'submittedAt',
      render: (date: string) => formatDateTime(date),
    },
    {
      title: '提交人',
      dataIndex: 'submittedBy',
      key: 'submittedBy',
    },
    {
      title: '基线异常数',
      key: 'abnormalCount',
      render: (_, record) => {
        const count = getAbnormalCount(record);
        return <Badge count={count} color={count > 0 ? 'red' : 'green'} />;
      },
    },
    {
      title: '质疑数',
      key: 'queryCount',
      render: (_, record) => {
        const count = getPendingQueriesCount(record);
        return <Badge count={count} color={count > 0 ? 'red' : 'green'} />;
      },
    },
    {
      title: '状态',
      dataIndex: 'isLocked',
      key: 'status',
      render: (isLocked: boolean) => (
        <Tag color={isLocked ? 'blue' : 'default'}>
          {isLocked ? '已锁定' : '未锁定'}
        </Tag>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      render: (_, record) => (
        <Space size="small">
          <Button
            type="link"
            icon={<EyeOutlined />}
            onClick={() => handleViewDetail(record)}
          >
            查看详情
          </Button>
          <Button
            type="link"
            icon={<EditOutlined />}
            disabled={record.isLocked}
            onClick={() => handleEditCRF(record)}
          >
            编辑
          </Button>
          <Button
            type="link"
            icon={record.isLocked ? <UnlockOutlined /> : <LockOutlined />}
            onClick={() => handleLockToggle(record)}
          >
            {record.isLocked ? '解锁' : '锁定'}
          </Button>
        </Space>
      ),
    },
  ];

  const queryColumns: ColumnsType<typeof allQueries[0]> = [
    {
      title: '受试者',
      key: 'subject',
      render: (_, record) => record.subject?.name || '-',
    },
    {
      title: '项目',
      key: 'project',
      render: (_, record) => record.project?.name || '-',
    },
    {
      title: '指标',
      dataIndex: 'fieldName',
      key: 'fieldName',
    },
    {
      title: '质疑内容',
      dataIndex: 'question',
      key: 'question',
      ellipsis: true,
      width: 250,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status: string) => {
        const config = QUERY_STATUS_MAP[status] || { label: status, color: 'default' };
        return <Tag color={config.color}>{config.label}</Tag>;
      },
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (date: string) => formatDateTime(date),
    },
    {
      title: '回复时间',
      dataIndex: 'respondedAt',
      key: 'respondedAt',
      render: (date: string | undefined) => date ? formatDateTime(date) : '-',
    },
    {
      title: '剩余时间',
      dataIndex: 'deadline',
      key: 'deadline',
      render: (deadline: string, record) => {
        if (record.status !== 'open') return '-';
        return <CountdownDisplay deadline={deadline} />;
      },
    },
    {
      title: '操作',
      key: 'actions',
      render: (_, record) => (
        <Space size="small">
          {record.status === 'open' && (
            <Button
              type="link"
              icon={<MessageOutlined />}
              onClick={() => handleRespondQuery(record)}
            >
              回复
            </Button>
          )}
          {record.status === 'responded' && (
            <Button
              type="link"
              icon={<CheckCircleOutlined />}
              onClick={() => handleResolveQuery(record)}
            >
              标记解决
            </Button>
          )}
        </Space>
      ),
    },
  ];

  const renderDetailDrawer = () => {
    if (!selectedCRF) return null;

    const subject = getSubjectById(selectedCRF.subjectId);
    const project = subject ? getProjectById(subject.projectId) : undefined;
    const visit = getVisitByCRF(selectedCRF);
    const abnormalCount = getAbnormalCount(selectedCRF);

    interface BaselineDiffRow {
      key: string;
      field: string;
      baseline: number;
      current: number;
      diff: number;
      percentChange: number;
      isAbnormal: boolean;
    }

    const baselineDiffColumns: ColumnsType<BaselineDiffRow> = [
      {
        title: '指标',
        dataIndex: 'field',
        key: 'field',
        width: 120,
      },
      {
        title: '基线值',
        dataIndex: 'baseline',
        key: 'baseline',
        width: 100,
      },
      {
        title: '当前值',
        dataIndex: 'current',
        key: 'current',
        width: 100,
      },
      {
        title: '差值',
        dataIndex: 'diff',
        key: 'diff',
        width: 100,
        render: (diff: number) => (diff > 0 ? `+${diff}` : diff),
      },
      {
        title: '变化率',
        dataIndex: 'percentChange',
        key: 'percentChange',
        width: 120,
        render: (percent: number) => `${percent > 0 ? '+' : ''}${percent.toFixed(2)}%`,
      },
      {
        title: '是否异常',
        dataIndex: 'isAbnormal',
        key: 'isAbnormal',
        width: 100,
        render: (isAbnormal: boolean) => (
          <Tag color={isAbnormal ? 'red' : 'green'}>
            {isAbnormal ? '异常' : '正常'}
          </Tag>
        ),
      },
    ];

    const baselineDiffData = Object.entries(selectedCRF.baselineDiff).map(([field, diff]) => {
      const baselineValues: Record<string, number> = {
        weight: subject?.baselineData.weight || 0,
        height: subject?.baselineData.height || 0,
        heartRate: subject?.baselineData.heartRate || 0,
        temperature: subject?.baselineData.temperature || 0,
        ...(subject?.baselineData.labTests || {}),
      };
      return {
        key: field,
        field,
        baseline: baselineValues[field] || 0,
        current: selectedCRF.formData[field] || 0,
        diff: diff.diff,
        percentChange: diff.percentChange,
        isAbnormal: diff.isAbnormal,
      };
    });

    const queryListColumns: ColumnsType<DataQuery> = [
      {
        title: '质疑内容',
        dataIndex: 'question',
        key: 'question',
        ellipsis: true,
      },
      {
        title: '状态',
        dataIndex: 'status',
        key: 'status',
        width: 100,
        render: (status: string) => {
          const config = QUERY_STATUS_MAP[status] || { label: status, color: 'default' };
          return <Tag color={config.color}>{config.label}</Tag>;
        },
      },
      {
        title: '回复',
        dataIndex: 'response',
        key: 'response',
        ellipsis: true,
        render: (response: string | undefined) => response || '-',
      },
      {
        title: '剩余回复时间',
        dataIndex: 'deadline',
        key: 'deadline',
        width: 150,
        render: (deadline: string, record) => {
          if (record.status !== 'open') return '-';
          return <CountdownDisplay deadline={deadline} />;
        },
      },
    ];

    return (
      <Drawer
        title={`CRF详情 - ${selectedCRF.formName}`}
        placement="right"
        width={900}
        open={detailDrawerVisible}
        onClose={() => setDetailDrawerVisible(false)}
        extra={
          <Space>
            <Button onClick={() => setDetailDrawerVisible(false)}>关闭</Button>
            <Button
              type="primary"
              disabled={selectedCRF.isLocked}
              onClick={() => {
                setDetailDrawerVisible(false);
                handleEditCRF(selectedCRF);
              }}
            >
              编辑数据
            </Button>
          </Space>
        }
      >
        <Space direction="vertical" size="large" style={{ width: '100%' }}>
          <Card title="基本信息" size="small">
            <Descriptions column={2} size="small">
              <Descriptions.Item label="受试者">{subject?.name || '-'}</Descriptions.Item>
              <Descriptions.Item label="项目">{project?.name || '-'}</Descriptions.Item>
              <Descriptions.Item label="访视类型">
                {visit ? VISIT_TYPE_MAP[visit.visitType] || visit.visitType : '-'}
              </Descriptions.Item>
              <Descriptions.Item label="访视次数">
                {visit ? `第${visit.visitNumber}次` : '-'}
              </Descriptions.Item>
              <Descriptions.Item label="提交时间">{formatDateTime(selectedCRF.submittedAt)}</Descriptions.Item>
              <Descriptions.Item label="提交人">{selectedCRF.submittedBy}</Descriptions.Item>
              <Descriptions.Item label="状态">
                <Tag color={selectedCRF.isLocked ? 'blue' : 'default'}>
                  {selectedCRF.isLocked ? '已锁定' : '未锁定'}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="基线异常数">
                <Badge count={abnormalCount} color={abnormalCount > 0 ? 'red' : 'green'} />
              </Descriptions.Item>
            </Descriptions>
          </Card>

          <Card title="CRF表单数据" size="small">
            <Descriptions column={3} size="small">
              <Descriptions.Item label="体重(kg)">{selectedCRF.formData.weight}</Descriptions.Item>
              <Descriptions.Item label="心率(次/分)">{selectedCRF.formData.heartRate}</Descriptions.Item>
              <Descriptions.Item label="体温(℃)">{selectedCRF.formData.temperature}</Descriptions.Item>
              <Descriptions.Item label="白细胞(WBC)">{selectedCRF.formData.WBC}</Descriptions.Item>
              <Descriptions.Item label="红细胞(RBC)">{selectedCRF.formData.RBC}</Descriptions.Item>
              <Descriptions.Item label="血红蛋白(Hb)">{selectedCRF.formData.Hb}</Descriptions.Item>
              <Descriptions.Item label="血小板(PLT)">{selectedCRF.formData.PLT}</Descriptions.Item>
              <Descriptions.Item label="谷丙转氨酶(ALT)">{selectedCRF.formData.ALT}</Descriptions.Item>
              <Descriptions.Item label="谷草转氨酶(AST)">{selectedCRF.formData.AST}</Descriptions.Item>
              <Descriptions.Item label="尿素氮(BUN)">{selectedCRF.formData.BUN}</Descriptions.Item>
              <Descriptions.Item label="肌酐(Cr)">{selectedCRF.formData.Cr}</Descriptions.Item>
              <Descriptions.Item label="血糖(Glucose)">{selectedCRF.formData.Glucose}</Descriptions.Item>
              <Descriptions.Item label="症状" span={2}>{selectedCRF.formData.symptoms || '-'}</Descriptions.Item>
              <Descriptions.Item label="用药依从性">{selectedCRF.formData.medicationCompliance || '-'}</Descriptions.Item>
            </Descriptions>
          </Card>

          <Card title="基线差异对比" size="small">
            <Table
              size="small"
              dataSource={baselineDiffData}
              columns={baselineDiffColumns}
              pagination={false}
              rowClassName={(record) => record.isAbnormal ? 'bg-red-50' : ''}
            />
          </Card>

          <Card title="数据质疑列表" size="small">
            {selectedCRF.queries.length === 0 ? (
              <Text type="secondary">暂无质疑</Text>
            ) : (
              <Table
                size="small"
                dataSource={selectedCRF.queries}
                columns={queryListColumns}
                pagination={false}
                expandable={{
                  expandedRowRender: (record) => (
                    <div style={{ padding: '0 24px' }}>
                      <p><strong>质疑内容：</strong>{record.question}</p>
                      {record.response && <p><strong>回复内容：</strong>{record.response}</p>}
                      <p><strong>创建时间：</strong>{formatDateTime(record.createdAt)}</p>
                      {record.respondedAt && <p><strong>回复时间：</strong>{formatDateTime(record.respondedAt)}</p>}
                      <Space style={{ marginTop: 8 }}>
                        {record.status === 'open' && (
                          <Button
                            type="primary"
                            size="small"
                            icon={<MessageOutlined />}
                            onClick={() => handleRespondQuery(record)}
                          >
                            回复质疑
                          </Button>
                        )}
                        {record.status === 'responded' && (
                          <Button
                            type="primary"
                            size="small"
                            icon={<CheckCircleOutlined />}
                            onClick={() => handleResolveQuery(record)}
                          >
                            标记解决
                          </Button>
                        )}
                      </Space>
                    </div>
                  ),
                }}
              />
            )}
          </Card>
        </Space>
      </Drawer>
    );
  };

  const renderEntryModal = () => (
    <Modal
      title={editingCRF ? '编辑CRF数据' : '录入CRF数据'}
      open={entryModalVisible}
      onOk={handleSubmitEntry}
      onCancel={() => {
        setEntryModalVisible(false);
        setEditingCRF(null);
        entryForm.resetFields();
      }}
      width={700}
      okText="提交"
      cancelText="取消"
    >
      <Form
        form={entryForm}
        layout="vertical"
        initialValues={{
          medicationCompliance: '良好',
        }}
      >
        <Row gutter={16}>
          <Col span={8}>
            <Form.Item
              name="weight"
              label="体重(kg)"
              rules={[{ required: true, message: '请输入体重' }]}
            >
              <InputNumber style={{ width: '100%' }} min={20} max={200} step={0.1} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              name="heartRate"
              label="心率(次/分)"
              rules={[{ required: true, message: '请输入心率' }]}
            >
              <InputNumber style={{ width: '100%' }} min={40} max={200} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              name="temperature"
              label="体温(℃)"
              rules={[{ required: true, message: '请输入体温' }]}
            >
              <InputNumber style={{ width: '100%' }} min={35} max={42} step={0.1} />
            </Form.Item>
          </Col>
        </Row>

        <Title level={5} style={{ marginTop: 16, marginBottom: 8 }}>实验室检查</Title>
        <Row gutter={16}>
          <Col span={8}>
            <Form.Item
              name="WBC"
              label="白细胞(WBC)"
              rules={[{ required: true, message: '请输入' }]}
            >
              <InputNumber style={{ width: '100%' }} min={0} step={0.1} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              name="RBC"
              label="红细胞(RBC)"
              rules={[{ required: true, message: '请输入' }]}
            >
              <InputNumber style={{ width: '100%' }} min={0} step={0.1} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              name="Hb"
              label="血红蛋白(Hb)"
              rules={[{ required: true, message: '请输入' }]}
            >
              <InputNumber style={{ width: '100%' }} min={0} />
            </Form.Item>
          </Col>
        </Row>
        <Row gutter={16}>
          <Col span={8}>
            <Form.Item
              name="PLT"
              label="血小板(PLT)"
              rules={[{ required: true, message: '请输入' }]}
            >
              <InputNumber style={{ width: '100%' }} min={0} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              name="ALT"
              label="谷丙转氨酶(ALT)"
              rules={[{ required: true, message: '请输入' }]}
            >
              <InputNumber style={{ width: '100%' }} min={0} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              name="AST"
              label="谷草转氨酶(AST)"
              rules={[{ required: true, message: '请输入' }]}
            >
              <InputNumber style={{ width: '100%' }} min={0} />
            </Form.Item>
          </Col>
        </Row>
        <Row gutter={16}>
          <Col span={8}>
            <Form.Item
              name="BUN"
              label="尿素氮(BUN)"
              rules={[{ required: true, message: '请输入' }]}
            >
              <InputNumber style={{ width: '100%' }} min={0} step={0.1} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              name="Cr"
              label="肌酐(Cr)"
              rules={[{ required: true, message: '请输入' }]}
            >
              <InputNumber style={{ width: '100%' }} min={0} />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              name="Glucose"
              label="血糖(Glucose)"
              rules={[{ required: true, message: '请输入' }]}
            >
              <InputNumber style={{ width: '100%' }} min={0} step={0.1} />
            </Form.Item>
          </Col>
        </Row>

        <Title level={5} style={{ marginTop: 16, marginBottom: 8 }}>其他信息</Title>
        <Row gutter={16}>
          <Col span={16}>
            <Form.Item
              name="symptoms"
              label="症状描述"
            >
              <TextArea rows={2} placeholder="请输入受试者症状描述" />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item
              name="medicationCompliance"
              label="用药依从性"
              rules={[{ required: true, message: '请选择' }]}
            >
              <Select>
                <Option value="良好">良好</Option>
                <Option value="一般">一般</Option>
                <Option value="差">差</Option>
              </Select>
            </Form.Item>
          </Col>
        </Row>

        {editingCRF && (
          <Alert
            type="info"
            showIcon
            message="提交后将自动重新计算基线差异，异常指标将自动创建数据质疑"
            style={{ marginTop: 16 }}
          />
        )}
      </Form>
    </Modal>
  );

  const renderQueryModal = () => (
    <Modal
      title="回复质疑"
      open={queryModalVisible}
      onOk={handleSubmitQueryResponse}
      onCancel={() => {
        setQueryModalVisible(false);
        setSelectedQuery(null);
        queryForm.resetFields();
      }}
      okText="提交回复"
      cancelText="取消"
    >
      {selectedQuery && (
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <div>
            <Text strong>质疑指标：</Text>
            <Tag color="blue">{selectedQuery.fieldName}</Tag>
          </div>
          <div>
            <Text strong>质疑内容：</Text>
            <p style={{ marginTop: 4, marginBottom: 0 }}>{selectedQuery.question}</p>
          </div>
          <div>
            <Text strong>创建时间：</Text>
            <span>{formatDateTime(selectedQuery.createdAt)}</span>
          </div>
          <div>
            <Text strong>剩余回复时间：</Text>
            <CountdownDisplay deadline={selectedQuery.deadline} />
          </div>
          <Form form={queryForm} layout="vertical">
            <Form.Item
              name="response"
              label="回复内容"
              rules={[
                { required: true, message: '请输入回复内容' },
                { min: 10, message: '回复内容至少10个字符' },
              ]}
            >
              <TextArea rows={4} placeholder="请详细解释该指标异常的原因..." />
            </Form.Item>
          </Form>
        </Space>
      )}
    </Modal>
  );

  const renderCRFListTab = () => (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      {overdueQueries.length > 0 && (
        <Alert
          type="warning"
          showIcon
          message={`有 ${overdueQueries.length} 条质疑已超时未回复，请及时处理`}
          action={
            <Button size="small" type="primary" onClick={() => setActiveTab('queries')}>
              立即处理
            </Button>
          }
        />
      )}

      <Card size="small">
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <Row gutter={[16, 16]}>
            <Col xs={24} sm={12} md={8} lg={6}>
              <Select
                placeholder="选择项目"
                style={{ width: '100%' }}
                allowClear
                value={crfFilters.projectId}
                onChange={(value) => setCrfFilters({ ...crfFilters, projectId: value })}
                showSearch
                optionFilterProp="children"
              >
                {projects.map(project => (
                  <Option key={project.id} value={project.id}>{project.name}</Option>
                ))}
              </Select>
            </Col>
            <Col xs={24} sm={12} md={8} lg={6}>
              <Select
                placeholder="选择受试者"
                style={{ width: '100%' }}
                allowClear
                value={crfFilters.subjectId}
                onChange={(value) => setCrfFilters({ ...crfFilters, subjectId: value })}
                showSearch
                optionFilterProp="children"
              >
                {subjects.map(subject => (
                  <Option key={subject.id} value={subject.id}>{subject.name}</Option>
                ))}
              </Select>
            </Col>
            <Col xs={24} sm={12} md={8} lg={6}>
              <Select
                placeholder="访视类型"
                style={{ width: '100%' }}
                allowClear
                value={crfFilters.visitType}
                onChange={(value) => setCrfFilters({ ...crfFilters, visitType: value })}
              >
                <Option value="screening">筛选访视</Option>
                <Option value="baseline">基线访视</Option>
                <Option value="follow-up">随访</Option>
                <Option value="end-of-study">结束访视</Option>
              </Select>
            </Col>
            <Col xs={24} sm={12} md={8} lg={6}>
              <Select
                placeholder="表单状态"
                style={{ width: '100%' }}
                allowClear
                value={crfFilters.status}
                onChange={(value) => setCrfFilters({ ...crfFilters, status: value })}
              >
                <Option value="locked">已锁定</Option>
                <Option value="unlocked">未锁定</Option>
              </Select>
            </Col>
            <Col xs={24} sm={12} md={8} lg={6}>
              <RangePicker
                style={{ width: '100%' }}
                value={crfFilters.dateRange}
                onChange={(dates) => setCrfFilters({ ...crfFilters, dateRange: dates as [dayjs.Dayjs, dayjs.Dayjs] | undefined })}
              />
            </Col>
            <Col xs={24} sm={12} md={8} lg={6}>
              <Space>
                <Button
                  type="primary"
                  icon={<SearchOutlined />}
                  onClick={() => {}}
                >
                  搜索
                </Button>
                <Button
                  icon={<ReloadOutlined />}
                  onClick={handleResetCRFFilters}
                >
                  重置
                </Button>
              </Space>
            </Col>
          </Row>
        </Space>
      </Card>

      <Card
        size="small"
        title={`CRF数据列表 (${filteredCRFList.length})`}
        extra={
          <Button
            type="primary"
            icon={<EditOutlined />}
            disabled={!crfFilters.subjectId}
            onClick={() => {
              setEditingCRF(null);
              entryForm.resetFields();
              setEntryModalVisible(true);
            }}
          >
            新增CRF
          </Button>
        }
      >
        <Table
          size="small"
          dataSource={filteredCRFList}
          columns={crfColumns}
          rowKey="id"
          scroll={{ x: 1200 }}
        />
      </Card>
    </Space>
  );

  const renderQueryManagementTab = () => (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      {overdueQueries.length > 0 && (
        <Alert
          type="error"
          showIcon
          message={`有 ${overdueQueries.length} 条质疑已超时未回复，已自动升级提醒`}
        />
      )}

      <Card size="small">
        <Row gutter={[16, 16]}>
          <Col xs={24} sm={12} md={8} lg={6}>
            <Select
              placeholder="选择项目"
              style={{ width: '100%' }}
              allowClear
              value={queryFilters.projectId}
              onChange={(value) => setQueryFilters({ ...queryFilters, projectId: value })}
              showSearch
              optionFilterProp="children"
            >
              {projects.map(project => (
                <Option key={project.id} value={project.id}>{project.name}</Option>
              ))}
            </Select>
          </Col>
          <Col xs={24} sm={12} md={8} lg={6}>
            <Select
              placeholder="选择受试者"
              style={{ width: '100%' }}
              allowClear
              value={queryFilters.subjectId}
              onChange={(value) => setQueryFilters({ ...queryFilters, subjectId: value })}
              showSearch
              optionFilterProp="children"
            >
              {subjects.map(subject => (
                <Option key={subject.id} value={subject.id}>{subject.name}</Option>
              ))}
            </Select>
          </Col>
          <Col xs={24} sm={12} md={8} lg={6}>
            <Select
              placeholder="质疑状态"
              style={{ width: '100%' }}
              allowClear
              value={queryFilters.status}
              onChange={(value) => setQueryFilters({ ...queryFilters, status: value })}
            >
              <Option value="open">待回复</Option>
              <Option value="responded">已回复</Option>
              <Option value="resolved">已解决</Option>
              <Option value="closed">已关闭</Option>
            </Select>
          </Col>
          <Col xs={24} sm={12} md={8} lg={6}>
            <Space>
              <Button
                type="primary"
                icon={<SearchOutlined />}
                onClick={() => {}}
              >
                搜索
              </Button>
              <Button
                icon={<ReloadOutlined />}
                onClick={handleResetQueryFilters}
              >
                重置
              </Button>
            </Space>
          </Col>
        </Row>
      </Card>

      <Card
        size="small"
        title={`质疑列表 (${filteredQueries.length})`}
      >
        <Table
          size="small"
          dataSource={filteredQueries}
          columns={queryColumns}
          rowKey="id"
          scroll={{ x: 1400 }}
        />
      </Card>
    </Space>
  );

  const tabItems = [
    {
      key: 'list',
      label: 'CRF数据列表',
      children: renderCRFListTab(),
    },
    {
      key: 'queries',
      label: '数据质疑管理',
      children: renderQueryManagementTab(),
    },
  ];

  return (
    <div className="animate-slide-up">
      <Card>
        <Title level={3} style={{ marginBottom: 16 }}>CRF 数据管理</Title>
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={tabItems}
        />
      </Card>

      {renderDetailDrawer()}
      {renderEntryModal()}
      {renderQueryModal()}
    </div>
  );
};

export default CRFManagement;
