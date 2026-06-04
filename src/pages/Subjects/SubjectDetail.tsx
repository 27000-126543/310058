import React, { useState, useEffect, useMemo } from 'react';
import {
  Card,
  Tabs,
  Button,
  Tag,
  Descriptions,
  Row,
  Col,
  Space,
  Typography,
  Avatar,
  Table,
  Timeline,
  Badge,
  Divider,
  Statistic,
  Tooltip,
  Empty,
} from 'antd';
import {
  ArrowLeftOutlined,
  FileTextOutlined,
  UserAddOutlined,
  UserOutlined,
  CalendarOutlined,
  SafetyCertificateOutlined,
  MedicineBoxOutlined,
  FileSearchOutlined,
  AlertOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CloseCircleOutlined,
  LockOutlined,
  UnlockOutlined,
  QuestionCircleOutlined,
} from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import { useSubjectStore } from '../../store/useSubjectStore';
import { useProjectStore } from '../../store/useProjectStore';
import { useDrugStore } from '../../store/useDrugStore';
import { useCRFStore } from '../../store/useCRFStore';
import { useAEStore } from '../../store/useAEStore';
import {
  formatDate,
  formatDateTime,
  SUBJECT_STATUS_MAP,
  formatPhone,
  VISIT_STATUS_MAP,
  VISIT_TYPE_MAP,
  AE_SEVERITY_MAP,
  AE_STATUS_MAP,
  QUERY_STATUS_MAP,
} from '../../utils/format';
import type { Subject, Visit, CRFData, DrugDispense } from '../../types';
import InformedConsentModal from './components/InformedConsentModal';
import EnrollmentModal from './components/EnrollmentModal';

const { Title, Text } = Typography;
const { TabPane } = Tabs;

const SubjectDetail: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  const subjects = useSubjectStore((state) => state.subjects);
  const fetchSubjects = useSubjectStore((state) => state.fetchSubjects);
  const projects = useProjectStore((state) => state.projects);
  const fetchProjects = useProjectStore((state) => state.fetchProjects);
  const drugDispenses = useDrugStore((state) => state.drugDispenses);
  const drugBatches = useDrugStore((state) => state.drugBatches);
  const fetchDrugDispenses = useDrugStore((state) => state.fetchDrugDispenses);
  const fetchDrugBatches = useDrugStore((state) => state.fetchDrugBatches);
  const crfDataList = useCRFStore((state) => state.crfDataList);
  const getCRFBySubjectId = useCRFStore((state) => state.getCRFBySubjectId);
  const fetchCRFData = useCRFStore((state) => state.fetchCRFData);
  const adverseEvents = useAEStore((state) => state.adverseEvents);
  const getAEBySubjectId = useAEStore((state) => state.getAEBySubjectId);
  const fetchAdverseEvents = useAEStore((state) => state.fetchAdverseEvents);

  const [consentModalVisible, setConsentModalVisible] = useState(false);
  const [enrollmentModalVisible, setEnrollmentModalVisible] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);

  useEffect(() => {
    fetchSubjects();
    fetchProjects();
    fetchDrugDispenses();
    fetchDrugBatches();
    fetchCRFData();
    fetchAdverseEvents();
  }, [
    fetchSubjects,
    fetchProjects,
    fetchDrugDispenses,
    fetchDrugBatches,
    fetchCRFData,
    fetchAdverseEvents,
  ]);

  const subject = useMemo(() => {
    return subjects.find(s => s.id === id) || null;
  }, [subjects, id]);

  const project = useMemo(() => {
    if (!subject) return null;
    return projects.find(p => p.id === subject.projectId) || null;
  }, [subject, projects]);

  const site = useMemo(() => {
    if (!subject || !project) return null;
    return project.sites.find(s => s.id === subject.siteId) || null;
  }, [subject, project]);

  const subjectCRFData = useMemo(() => {
    if (!subject) return [];
    return getCRFBySubjectId(subject.id);
  }, [subject, getCRFBySubjectId, crfDataList]);

  const subjectAEs = useMemo(() => {
    if (!subject) return [];
    return getAEBySubjectId(subject.id);
  }, [subject, getAEBySubjectId, adverseEvents]);

  const subjectDrugDispenses = useMemo(() => {
    if (!subject) return [];
    return drugDispenses.filter(d => d.subjectId === subject.id);
  }, [subject, drugDispenses]);

  const getDrugName = (batchId: string) => {
    return drugBatches.find(b => b.id === batchId)?.drugName || '-';
  };

  const getBatchNo = (batchId: string) => {
    return drugBatches.find(b => b.id === batchId)?.batchNo || '-';
  };

  const handleSignConsent = () => {
    if (!subject) return;
    setSelectedSubject(subject);
    setConsentModalVisible(true);
  };

  const handleEnroll = () => {
    if (!subject) return;
    setSelectedSubject(subject);
    setEnrollmentModalVisible(true);
  };

  const handleConsentSuccess = () => {
    setConsentModalVisible(false);
    setSelectedSubject(null);
    fetchSubjects();
  };

  const handleEnrollmentSuccess = () => {
    setEnrollmentModalVisible(false);
    setSelectedSubject(null);
    fetchSubjects();
  };

  const getVisitTimelineItems = (visits: Visit[]) => {
    return visits
      .sort((a, b) => a.visitNumber - b.visitNumber)
      .map(visit => {
        const statusInfo = VISIT_STATUS_MAP[visit.status];
        const typeInfo = VISIT_TYPE_MAP[visit.visitType];
        
        let color = statusInfo.color;
        if (visit.status === 'completed') color = 'green';
        if (visit.status === 'scheduled') color = 'blue';
        if (visit.status === 'missed') color = 'red';
        if (visit.status === 'cancelled') color = 'gray';

        return {
          color,
          children: (
            <Card size="small" className="mb-2">
              <div className="flex justify-between items-start mb-2">
                <div>
                  <Space>
                    <Text strong>第{visit.visitNumber}次访视</Text>
                    <Tag color={typeInfo.color}>{typeInfo.label}</Tag>
                    <Tag color={statusInfo.color}>{statusInfo.label}</Tag>
                  </Space>
                </div>
              </div>
              <Descriptions size="small" column={2}>
                <Descriptions.Item label="计划日期">
                  {formatDate(visit.plannedDate)}
                </Descriptions.Item>
                <Descriptions.Item label="实际日期">
                  {formatDate(visit.actualDate)}
                </Descriptions.Item>
                {visit.notes && (
                  <Descriptions.Item label="备注" span={2}>
                    {visit.notes}
                  </Descriptions.Item>
                )}
              </Descriptions>
            </Card>
          ),
        };
      });
  };

  const crfColumns = [
    {
      title: '表单名称',
      dataIndex: 'formName',
      key: 'formName',
      width: 200,
    },
    {
      title: '提交时间',
      dataIndex: 'submittedAt',
      key: 'submittedAt',
      width: 180,
      render: (text: string) => formatDateTime(text),
    },
    {
      title: '提交者',
      dataIndex: 'submittedBy',
      key: 'submittedBy',
      width: 120,
    },
    {
      title: '是否锁定',
      dataIndex: 'isLocked',
      key: 'isLocked',
      width: 100,
      render: (locked: boolean) => (
        <Tag color={locked ? 'default' : 'success'}>
          {locked ? <LockOutlined /> : <UnlockOutlined />}
          {locked ? '已锁定' : '未锁定'}
        </Tag>
      ),
    },
    {
      title: '质疑数量',
      key: 'queries',
      width: 120,
      render: (_: unknown, record: CRFData) => {
        const openQueries = record.queries.filter(q => q.status === 'open').length;
        if (openQueries > 0) {
          return <Badge count={openQueries} color="red" />;
        }
        return <Text type="secondary">0</Text>;
      },
    },
    {
      title: '待处理质疑',
      key: 'pendingQueries',
      width: 200,
      render: (_: unknown, record: CRFData) => {
        const pendingQueries = record.queries.filter(
          q => q.status === 'open' || q.status === 'responded'
        );
        if (pendingQueries.length === 0) return <Text type="secondary">无</Text>;
        return (
          <Space size="small" wrap>
            {pendingQueries.slice(0, 2).map(q => (
              <Tooltip key={q.id} title={q.question}>
                <Tag color={QUERY_STATUS_MAP[q.status].color}>
                  <QuestionCircleOutlined /> {q.fieldName}
                </Tag>
              </Tooltip>
            ))}
            {pendingQueries.length > 2 && (
              <Tag>等{pendingQueries.length}个</Tag>
            )}
          </Space>
        );
      },
    },
  ];

  const aeColumns = [
    {
      title: '不良事件名称',
      dataIndex: 'name',
      key: 'name',
      width: 150,
    },
    {
      title: '描述',
      dataIndex: 'description',
      key: 'description',
      width: 250,
      ellipsis: true,
    },
    {
      title: '严重程度',
      dataIndex: 'severity',
      key: 'severity',
      width: 100,
      render: (severity: string) => {
        const info = AE_SEVERITY_MAP[severity as keyof typeof AE_SEVERITY_MAP];
        return <Tag color={info.color}>{info.label}</Tag>;
      },
    },
    {
      title: '严重不良事件',
      dataIndex: 'isSerious',
      key: 'isSerious',
      width: 120,
      render: (serious: boolean) => (
        <Tag color={serious ? 'red' : 'default'}>
          {serious ? <AlertOutlined /> : null}
          {serious ? '是' : '否'}
        </Tag>
      ),
    },
    {
      title: '与药物相关',
      dataIndex: 'isRelated',
      key: 'isRelated',
      width: 120,
      render: (related: boolean) => (related ? '是' : '否'),
    },
    {
      title: '开始日期',
      dataIndex: 'startDate',
      key: 'startDate',
      width: 120,
      render: (text: string) => formatDate(text),
    },
    {
      title: '结束日期',
      dataIndex: 'endDate',
      key: 'endDate',
      width: 120,
      render: (text?: string) => formatDate(text),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: string) => {
        const info = AE_STATUS_MAP[status as keyof typeof AE_STATUS_MAP];
        return <Tag color={info.color}>{info.label}</Tag>;
      },
    },
    {
      title: '数据锁定',
      dataIndex: 'isDataLocked',
      key: 'isDataLocked',
      width: 100,
      render: (locked: boolean) => (
        locked ? <LockOutlined style={{ color: '#faad14' }} /> : <UnlockOutlined style={{ color: '#52c41a' }} />
      ),
    },
  ];

  const drugColumns = [
    {
      title: '药物名称',
      key: 'drugName',
      width: 180,
      render: (_: unknown, record: DrugDispense) => getDrugName(record.drugBatchId),
    },
    {
      title: '批次号',
      key: 'batchNo',
      width: 180,
      render: (_: unknown, record: DrugDispense) => getBatchNo(record.drugBatchId),
    },
    {
      title: '数量',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 100,
      render: (text: number) => `${text} 单位`,
    },
    {
      title: '发药时间',
      dataIndex: 'dispensedAt',
      key: 'dispensedAt',
      width: 180,
      render: (text: string) => formatDateTime(text),
    },
    {
      title: '发药人',
      dataIndex: 'dispensedBy',
      key: 'dispensedBy',
      width: 150,
    },
    {
      title: '备注',
      dataIndex: 'notes',
      key: 'notes',
      render: (text?: string) => text || '-',
    },
  ];

  if (!subject) {
    return (
      <Card>
        <Empty description="未找到受试者信息" />
      </Card>
    );
  }

  const statusInfo = SUBJECT_STATUS_MAP[subject.status];

  return (
    <div className="space-y-4 animate-slide-up">
      <Card>
        <div className="flex justify-between items-start">
          <div>
            <Button
              type="text"
              icon={<ArrowLeftOutlined />}
              onClick={() => navigate('/subjects')}
              className="mb-2 -ml-2"
            >
              返回受试者列表
            </Button>
            <div className="flex items-center space-x-4">
              <Avatar
                size={64}
                style={{
                  backgroundColor: subject.gender === 'male' ? '#1890ff' : '#eb2f96',
                  fontSize: 24,
                }}
                icon={<UserOutlined />}
              />
              <div>
                <Title level={3} style={{ marginBottom: 4 }}>
                  <Space>
                    {subject.name}
                    <Tag color={statusInfo.color} style={{ fontSize: 14 }}>
                      {statusInfo.label}
                    </Tag>
                  </Space>
                </Title>
                <div className="flex space-x-6">
                  <Text type="secondary">
                    <UserOutlined className="mr-1" />
                    受试者编号：{subject.id.toUpperCase()}
                  </Text>
                  <Text type="secondary">
                    <CalendarOutlined className="mr-1" />
                    筛选日期：{formatDate(subject.screeningDate)}
                  </Text>
                  {subject.enrollmentDate && (
                    <Text type="secondary">
                      <CheckCircleOutlined className="mr-1" />
                      入组日期：{formatDate(subject.enrollmentDate)}
                    </Text>
                  )}
                </div>
              </div>
            </div>
          </div>
          <Space>
            {!subject.informedConsent && (
              <Button
                type="primary"
                icon={<FileTextOutlined />}
                onClick={handleSignConsent}
              >
                签署知情同意
              </Button>
            )}
            {subject.informedConsent && !subject.randomization && (
              <Button
                type="primary"
                icon={<UserAddOutlined />}
                onClick={handleEnroll}
              >
                入组登记
              </Button>
            )}
          </Space>
        </div>
      </Card>

      <Tabs defaultActiveKey="basic">
        <TabPane
          tab={
            <span>
              <UserOutlined />
              基本信息
            </span>
          }
          key="basic"
        >
          <div className="space-y-4">
            <Row gutter={16}>
              <Col span={8}>
                <Card title="基本信息" size="small">
                  <Descriptions column={1} size="small">
                    <Descriptions.Item label="姓名">{subject.name}</Descriptions.Item>
                    <Descriptions.Item label="性别">
                      {subject.gender === 'male' ? '男' : '女'}
                    </Descriptions.Item>
                    <Descriptions.Item label="年龄">{subject.age}岁</Descriptions.Item>
                    <Descriptions.Item label="联系电话">
                      {formatPhone(subject.phone)}
                    </Descriptions.Item>
                    <Descriptions.Item label="病历号">
                      {subject.medicalRecordNo}
                    </Descriptions.Item>
                    <Descriptions.Item label="项目">
                      {project?.name || '-'}
                    </Descriptions.Item>
                    <Descriptions.Item label="研究中心">
                      {site?.name || '-'}
                    </Descriptions.Item>
                    <Descriptions.Item label="状态">
                      <Tag color={statusInfo.color}>{statusInfo.label}</Tag>
                    </Descriptions.Item>
                  </Descriptions>
                </Card>
              </Col>
              <Col span={8}>
                <Card title="知情同意书信息" size="small">
                  {subject.informedConsent ? (
                    <Descriptions column={1} size="small">
                      <Descriptions.Item label="版本">
                        <Tag color="green">{subject.informedConsent.version}</Tag>
                      </Descriptions.Item>
                      <Descriptions.Item label="签署日期">
                        {formatDateTime(subject.informedConsent.signedAt)}
                      </Descriptions.Item>
                      <Descriptions.Item label="签署人">
                        {subject.informedConsent.signedBy}
                      </Descriptions.Item>
                      {subject.informedConsent.witness && (
                        <Descriptions.Item label="见证人">
                          {subject.informedConsent.witness}
                        </Descriptions.Item>
                      )}
                      <Descriptions.Item label="状态">
                        <Tag color="green">
                          <CheckCircleOutlined /> 已签署
                        </Tag>
                      </Descriptions.Item>
                    </Descriptions>
                  ) : (
                    <div className="text-center py-8">
                      <CloseCircleOutlined style={{ fontSize: 32, color: '#ff4d4f' }} />
                      <p className="mt-2 text-gray-500">尚未签署知情同意书</p>
                      <Button type="primary" size="small" className="mt-2" onClick={handleSignConsent}>
                        立即签署
                      </Button>
                    </div>
                  )}
                </Card>
              </Col>
              <Col span={8}>
                <Card title="随机化信息" size="small">
                  {subject.randomization ? (
                    <Descriptions column={1} size="small">
                      <Descriptions.Item label="随机号">
                        <Text strong copyable>
                          {subject.randomization.randomNumber}
                        </Text>
                      </Descriptions.Item>
                      <Descriptions.Item label="试验分组">
                        <Tag color={subject.randomization.group === 'experimental' ? 'blue' : 'purple'}>
                          {subject.randomization.group === 'experimental' ? '试验组' : '对照组'}
                        </Tag>
                      </Descriptions.Item>
                      <Descriptions.Item label="分配日期">
                        {formatDateTime(subject.randomization.assignedAt)}
                      </Descriptions.Item>
                      {subject.randomization.drugBatchId && (
                        <Descriptions.Item label="药物批次">
                          {getBatchNo(subject.randomization.drugBatchId)}
                        </Descriptions.Item>
                      )}
                      <Descriptions.Item label="状态">
                        <Tag color="green">
                          <SafetyCertificateOutlined /> 已随机
                        </Tag>
                      </Descriptions.Item>
                    </Descriptions>
                  ) : (
                    <div className="text-center py-8">
                      <ClockCircleOutlined style={{ fontSize: 32, color: '#faad14' }} />
                      <p className="mt-2 text-gray-500">尚未入组随机化</p>
                      {subject.informedConsent && (
                        <Button type="primary" size="small" className="mt-2" onClick={handleEnroll}>
                          立即入组
                        </Button>
                      )}
                    </div>
                  )}
                </Card>
              </Col>
            </Row>

            <Card title="基线数据" size="small">
              <Row gutter={16}>
                <Col span={6}>
                  <Statistic title="体重" value={subject.baselineData.weight} suffix="kg" />
                </Col>
                <Col span={6}>
                  <Statistic title="身高" value={subject.baselineData.height} suffix="cm" />
                </Col>
                <Col span={6}>
                  <Statistic title="血压" value={subject.baselineData.bloodPressure} />
                </Col>
                <Col span={6}>
                  <Statistic title="心率" value={subject.baselineData.heartRate} suffix="次/分" />
                </Col>
              </Row>
              <Divider />
              <Title level={5}>实验室检查</Title>
              <Row gutter={16}>
                {Object.entries(subject.baselineData.labTests).map(([key, value]) => (
                  <Col span={6} key={key}>
                    <Card size="small" className="mb-2">
                      <Text type="secondary" className="text-xs uppercase">
                        {key}
                      </Text>
                      <div className="text-lg font-semibold">{value}</div>
                    </Card>
                  </Col>
                ))}
              </Row>
              {subject.baselineData.ecg && (
                <>
                  <Divider />
                  <Descriptions column={1} size="small">
                    <Descriptions.Item label="心电图">
                      {subject.baselineData.ecg}
                    </Descriptions.Item>
                    <Descriptions.Item label="既往病史">
                      {subject.baselineData.medicalHistory}
                    </Descriptions.Item>
                  </Descriptions>
                </>
              )}
            </Card>
          </div>
        </TabPane>

        <TabPane
          tab={
            <span>
              <CalendarOutlined />
              访视记录
            </span>
          }
          key="visits"
        >
          <Card size="small" title={`访视计划（共 ${subject.visits.length} 次）`}>
            {subject.visits.length > 0 ? (
              <Timeline mode="left" items={getVisitTimelineItems(subject.visits)} />
            ) : (
              <Empty description="暂无访视记录" />
            )}
          </Card>
        </TabPane>

        <TabPane
          tab={
            <span>
              <FileSearchOutlined />
              CRF数据
            </span>
          }
          key="crf"
        >
          <Card size="small" title="CRF表单列表">
            <Table
              columns={crfColumns}
              dataSource={subjectCRFData}
              rowKey="id"
              pagination={false}
              locale={{ emptyText: '暂无CRF数据' }}
            />
          </Card>
        </TabPane>

        <TabPane
          tab={
            <span>
              <AlertOutlined />
              不良事件
            </span>
          }
          key="ae"
        >
          <Card size="small" title="不良事件记录">
            <Table
              columns={aeColumns}
              dataSource={subjectAEs}
              rowKey="id"
              pagination={false}
              locale={{ emptyText: '暂无不良事件记录' }}
            />
          </Card>
        </TabPane>

        <TabPane
          tab={
            <span>
              <MedicineBoxOutlined />
              用药记录
            </span>
          }
          key="drugs"
        >
          <Card size="small" title="发药记录">
            <Table
              columns={drugColumns}
              dataSource={subjectDrugDispenses}
              rowKey="id"
              pagination={false}
              locale={{ emptyText: '暂无用药记录' }}
            />
          </Card>
        </TabPane>
      </Tabs>

      <InformedConsentModal
        open={consentModalVisible}
        subject={selectedSubject}
        onCancel={() => setConsentModalVisible(false)}
        onSuccess={handleConsentSuccess}
      />

      <EnrollmentModal
        open={enrollmentModalVisible}
        subject={selectedSubject}
        onCancel={() => setEnrollmentModalVisible(false)}
        onSuccess={handleEnrollmentSuccess}
      />
    </div>
  );
};

export default SubjectDetail;
