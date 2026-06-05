import React, { useState, useEffect, useMemo } from 'react';
import {
  Card,
  Table,
  Button,
  Tag,
  Select,
  DatePicker,
  Form,
  Row,
  Col,
  Space,
  Typography,
  Modal,
  Drawer,
  message,
  Tooltip,
  Empty,
  Descriptions,
  Timeline,
  Input,
  Radio,
  Alert,
  Divider,
  Statistic,
  Badge,
  Steps,
} from 'antd';
import {
  SearchOutlined,
  ReloadOutlined,
  EyeOutlined,
  FileTextOutlined,
  PlusOutlined,
  SafetyCertificateOutlined,
  WarningOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  LockOutlined,
  UnlockOutlined,
  ExclamationCircleOutlined,
  LinkOutlined,
  MedicineBoxOutlined,
  TeamOutlined,
  ProjectOutlined,
} from '@ant-design/icons';
import { useAEStore } from '../../store/useAEStore';
import { useSubjectStore } from '../../store/useSubjectStore';
import { useProjectStore } from '../../store/useProjectStore';
import { useCRFStore } from '../../store/useCRFStore';
import { useAuthStore } from '../../store/useAuthStore';
import {
  formatDate,
  formatDateTime,
  getAESeverityText,
  AE_SEVERITY_MAP,
  AE_STATUS_MAP,
} from '../../utils/format';
import type {
  AdverseEvent,
  AESeverity,
  AEStatus,
  EthicsReview,
  Subject,
  Project,
  CRFData,
} from '../../types';

const { Title, Text, Paragraph } = Typography;
const { Option } = Select;
const { RangePicker } = DatePicker;
const { TextArea } = Input;
const { confirm } = Modal;
const { Step } = Steps;

interface FilterForm {
  projectId?: string;
  subjectId?: string;
  severity?: AESeverity;
  status?: AEStatus;
  dateRange?: [string, string];
}

interface ReportAEForm {
  subjectId: string;
  projectId: string;
  name: string;
  description: string;
  severity: AESeverity;
  startDate: string;
  isSerious: boolean;
  isRelated: boolean;
  actionTaken: string;
  outcome: string;
}

interface EthicsReviewForm {
  comments: string;
  decision: 'approve' | 'request-more-info' | 'reject';
}

const AdverseEventManagement: React.FC = () => {
  const [filterForm] = Form.useForm<FilterForm>();
  const [reportForm] = Form.useForm<ReportAEForm>();
  const [ethicsForm] = Form.useForm<EthicsReviewForm>();

  const adverseEvents = useAEStore((state) => state.adverseEvents);
  const fetchAdverseEvents = useAEStore((state) => state.fetchAdverseEvents);
  const reportAE = useAEStore((state) => state.reportAE);
  const updateAE = useAEStore((state) => state.updateAE);
  const resolveAE = useAEStore((state) => state.resolveAE);
  const lockRelatedData = useAEStore((state) => state.lockRelatedData);
  const submitEthicsReview = useAEStore((state) => state.submitEthicsReview);
  const getSeriousAECount = useAEStore((state) => state.getSeriousAECount);
  const getAEDistributionBySeverity = useAEStore(
    (state) => state.getAEDistributionBySeverity
  );

  const subjects = useSubjectStore((state) => state.subjects);
  const fetchSubjects = useSubjectStore((state) => state.fetchSubjects);

  const projects = useProjectStore((state) => state.projects);
  const fetchProjects = useProjectStore((state) => state.fetchProjects);

  const crfDataList = useCRFStore((state) => state.crfDataList);
  const fetchCRFData = useCRFStore((state) => state.fetchCRFData);

  const currentUser = useAuthStore((state) => state.currentUser);
  const hasPermission = useAuthStore((state) => state.hasPermission);

  const [filters, setFilters] = useState<FilterForm>({});
  const [activeTab, setActiveTab] = useState<'all' | 'pending' | 'locked' | 'resolved'>('all');
  const [detailVisible, setDetailVisible] = useState(false);
  const [reportModalVisible, setReportModalVisible] = useState(false);
  const [ethicsModalVisible, setEthicsModalVisible] = useState(false);
  const [selectedAE, setSelectedAE] = useState<AdverseEvent | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [formSeverity, setFormSeverity] = useState<AESeverity>('mild');
  const [formIsSerious, setFormIsSerious] = useState(false);

  useEffect(() => {
    fetchAdverseEvents();
    fetchSubjects();
    fetchProjects();
    fetchCRFData();
  }, [fetchAdverseEvents, fetchSubjects, fetchProjects, fetchCRFData]);

  const stats = useMemo(() => {
    const distribution = getAEDistributionBySeverity();
    return {
      total: adverseEvents.length,
      mild: distribution.mild,
      moderate: distribution.moderate,
      severe: distribution.severe,
    };
  }, [adverseEvents, getAEDistributionBySeverity]);

  const filteredEvents = useMemo(() => {
    return adverseEvents.filter((ae) => {
      if (filters.projectId && ae.projectId !== filters.projectId) return false;
      if (filters.subjectId && ae.subjectId !== filters.subjectId) return false;
      if (filters.severity && ae.severity !== filters.severity) return false;
      if (filters.status && ae.status !== filters.status) return false;
      if (filters.dateRange?.[0] && ae.startDate < filters.dateRange[0]) return false;
      if (filters.dateRange?.[1] && ae.startDate > filters.dateRange[1]) return false;

      if (activeTab === 'pending' && ae.status !== 'reviewing') return false;
      if (activeTab === 'locked' && !ae.isDataLocked) return false;
      if (activeTab === 'resolved' && ae.status !== 'resolved') return false;

      return true;
    });
  }, [adverseEvents, filters, activeTab]);

  const getSubjectName = (subjectId: string) => {
    return subjects.find((s) => s.id === subjectId)?.name || '-';
  };

  const getProjectName = (projectId: string) => {
    return projects.find((p) => p.id === projectId)?.name || '-';
  };

  const getSubjectCRFData = (subjectId: string): CRFData[] => {
    return crfDataList.filter((c) => c.subjectId === subjectId);
  };

  const getSeverityTag = (severity: AESeverity) => {
    const config = AE_SEVERITY_MAP[severity];
    const colorMap: Record<string, string> = {
      default: 'success',
      warning: 'warning',
      error: 'error',
    };
    return <Tag color={colorMap[config.color]}>{config.label}</Tag>;
  };

  const getStatusTag = (status: AEStatus) => {
    const config = AE_STATUS_MAP[status];
    const colorMap: Record<string, string> = {
      processing: 'processing',
      success: 'success',
    };
    const customLabelMap: Record<string, string> = {
      reported: '已报告',
      reviewing: '审查中',
      approved: '已批准',
      resolved: '已解决',
    };
    const customColorMap: Record<string, string> = {
      reported: 'blue',
      reviewing: 'purple',
      approved: 'green',
      resolved: 'default',
    };
    return <Tag color={customColorMap[status]}>{customLabelMap[status]}</Tag>;
  };

  const getLockIcon = (isLocked: boolean) => {
    return isLocked ? (
      <Tooltip title="数据已锁定">
        <LockOutlined style={{ color: '#ff4d4f', fontSize: 16 }} />
      </Tooltip>
    ) : (
      <Tooltip title="数据未锁定">
        <UnlockOutlined style={{ color: '#bfbfbf', fontSize: 16 }} />
      </Tooltip>
    );
  };

  const handleSearch = (values: FilterForm) => {
    const dateRange = values.dateRange?.map((d) => formatDate(d)) as
      | [string, string]
      | undefined;
    setFilters({ ...values, dateRange });
  };

  const handleReset = () => {
    filterForm.resetFields();
    setFilters({});
  };

  const handleViewDetail = (ae: AdverseEvent) => {
    setSelectedAE(ae);
    setDetailVisible(true);
  };

  const handleReportAE = () => {
    setIsUpdating(false);
    setSelectedAE(null);
    setFormSeverity('mild');
    setFormIsSerious(false);
    reportForm.resetFields();
    setReportModalVisible(true);
  };

  const handleUpdateAE = (ae: AdverseEvent) => {
    if (ae.isDataLocked) {
      message.warning('数据已锁定，无法编辑');
      return;
    }
    setIsUpdating(true);
    setSelectedAE(ae);
    setFormSeverity(ae.severity);
    setFormIsSerious(ae.isSerious);
    reportForm.setFieldsValue({
      subjectId: ae.subjectId,
      projectId: ae.projectId,
      name: ae.name,
      description: ae.description,
      severity: ae.severity,
      startDate: ae.startDate,
      isSerious: ae.isSerious,
      isRelated: ae.isRelated,
      actionTaken: ae.actionTaken,
      outcome: ae.outcome,
    });
    setReportModalVisible(true);
  };

  const handleSubmitReport = async (values: ReportAEForm) => {
    try {
      if (isUpdating && selectedAE) {
        await updateAE(selectedAE.id, {
          ...values,
          startDate: formatDate(values.startDate),
        });
        if (values.isSerious && !selectedAE.isDataLocked) {
          await lockRelatedData(selectedAE.id);
        }
        message.success('不良事件更新成功');
      } else {
        const newAE = await reportAE(
          values.subjectId,
          values.projectId,
          values.name,
          values.description,
          values.severity,
          formatDate(values.startDate),
          undefined,
          values.isSerious,
          values.isRelated,
          values.actionTaken,
          values.outcome,
          currentUser?.name || '未知'
        );
        if (values.isSerious) {
          message.warning('严重不良事件已上报，相关数据已锁定并推送至伦理委员会');
        } else {
          message.success('不良事件上报成功');
        }
        console.log('New AE created:', newAE);
      }
      setReportModalVisible(false);
      await fetchAdverseEvents();
    } catch {
      message.error('操作失败，请重试');
    }
  };

  const handleResolveAE = (ae: AdverseEvent) => {
    if (ae.status === 'resolved') {
      message.info('该不良事件已解决');
      return;
    }
    confirm({
      title: '确认解决不良事件',
      content: `确定要将 "${ae.name}" 标记为已解决吗？`,
      onOk: () => {
        resolveAE(ae.id, formatDate(new Date()), ae.outcome || '症状已缓解');
        message.success('不良事件已解决');
        fetchAdverseEvents();
      },
    });
  };

  const handleEthicsReview = (ae: AdverseEvent) => {
    if (!hasPermission(['ethics'])) {
      message.warning('只有伦理委员可以进行伦理审批');
      return;
    }
    setSelectedAE(ae);
    ethicsForm.resetFields();
    setEthicsModalVisible(true);
  };

  const handleSubmitEthicsReview = async (values: EthicsReviewForm) => {
    if (!selectedAE) return;
    try {
      submitEthicsReview(
        selectedAE.id,
        currentUser?.name || '未知',
        values.comments,
        values.decision
      );
      if (values.decision === 'approve') {
        message.success('审批通过，数据已自动解锁');
      } else if (values.decision === 'request-more-info') {
        message.info('已要求补充信息');
      } else {
        message.warning('审批已拒绝');
      }
      setEthicsModalVisible(false);
      fetchAdverseEvents();
    } catch {
      message.error('操作失败，请重试');
    }
  };

  const getTimelineItems = (ae: AdverseEvent) => {
    const items = [
      {
        color: 'blue',
        children: (
          <div>
            <Text strong>已上报</Text>
            <div>
              <Text type="secondary">{formatDateTime(ae.reportedAt)}</Text>
            </div>
            <Text type="secondary">上报人：{ae.reportedBy}</Text>
          </div>
        ),
      },
    ];

    if (ae.status === 'reviewing' || ae.status === 'approved' || ae.status === 'resolved') {
      items.push({
        color: 'purple',
        children: (
          <div>
            <Text strong>审查中</Text>
            <div>
              <Text type="secondary">
                {ae.isDataLocked ? '数据已锁定，等待伦理审查' : '数据审核中'}
              </Text>
            </div>
            {ae.lockedAt && (
              <Text type="secondary">锁定时间：{formatDateTime(ae.lockedAt)}</Text>
            )}
          </div>
        ),
      });
    }

    if (ae.ethicsReview) {
      const decisionText: Record<string, string> = {
        approve: '已批准',
        'request-more-info': '要求补充信息',
        reject: '已拒绝',
      };
      const decisionColor: Record<string, string> = {
        approve: 'green',
        'request-more-info': 'orange',
        reject: 'red',
      };
      items.push({
        color: decisionColor[ae.ethicsReview.decision],
        children: (
          <div>
            <Text strong>
              伦理审查：{decisionText[ae.ethicsReview.decision]}
            </Text>
            <div>
              <Text type="secondary">{formatDateTime(ae.ethicsReview.reviewedAt)}</Text>
            </div>
            <Text type="secondary">审查人：{ae.ethicsReview.reviewer}</Text>
          </div>
        ),
      });
    }

    if (ae.status === 'approved' || ae.status === 'resolved') {
      items.push({
        color: 'green',
        children: (
          <div>
            <Text strong>处理完成</Text>
            {ae.unlockedAt && (
              <div>
                <Text type="secondary">
                  数据解锁时间：{formatDateTime(ae.unlockedAt)}
                </Text>
              </div>
            )}
          </div>
        ),
      });
    }

    if (ae.status === 'resolved') {
      items.push({
        color: 'gray',
        children: (
          <div>
            <Text strong>已解决</Text>
            <div>
              <Text type="secondary">结束日期：{formatDate(ae.endDate)}</Text>
            </div>
            <Text type="secondary">转归：{ae.outcome}</Text>
          </div>
        ),
      });
    }

    return items;
  };

  const columns = [
    {
      title: 'AE编号',
      dataIndex: 'id',
      key: 'id',
      width: 100,
      render: (text: string) => <Text strong>{text.toUpperCase()}</Text>,
    },
    {
      title: '受试者',
      dataIndex: 'subjectId',
      key: 'subjectId',
      width: 100,
      render: (text: string) => getSubjectName(text),
    },
    {
      title: '项目',
      dataIndex: 'projectId',
      key: 'projectId',
      width: 180,
      ellipsis: true,
      render: (text: string) => (
        <Tooltip title={getProjectName(text)}>
          <Tag color="blue">{getProjectName(text)}</Tag>
        </Tooltip>
      ),
    },
    {
      title: 'AE名称',
      dataIndex: 'name',
      key: 'name',
      width: 120,
    },
    {
      title: '严重程度',
      dataIndex: 'severity',
      key: 'severity',
      width: 100,
      render: (severity: AESeverity) => getSeverityTag(severity),
    },
    {
      title: '发生日期',
      dataIndex: 'startDate',
      key: 'startDate',
      width: 120,
      render: (text: string) => formatDate(text),
    },
    {
      title: '是否严重',
      dataIndex: 'isSerious',
      key: 'isSerious',
      width: 100,
      render: (isSerious: boolean) => (
        <Tag color={isSerious ? 'red' : 'default'}>
          {isSerious ? '是' : '否'}
        </Tag>
      ),
    },
    {
      title: '是否相关',
      dataIndex: 'isRelated',
      key: 'isRelated',
      width: 100,
      render: (isRelated: boolean) => (
        <Tag color={isRelated ? 'orange' : 'default'}>
          {isRelated ? '是' : '否'}
        </Tag>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: AEStatus) => getStatusTag(status),
    },
    {
      title: '数据锁定',
      dataIndex: 'isDataLocked',
      key: 'isDataLocked',
      width: 100,
      align: 'center' as const,
      render: (isLocked: boolean) => getLockIcon(isLocked),
    },
    {
      title: '操作',
      key: 'action',
      width: 240,
      fixed: 'right' as const,
      render: (_: unknown, record: AdverseEvent) => (
        <Space size="small">
          <Button
            type="link"
            size="small"
            icon={<EyeOutlined />}
            onClick={() => handleViewDetail(record)}
          >
            详情
          </Button>
          <Button
            type="link"
            size="small"
            icon={<FileTextOutlined />}
            onClick={() => handleUpdateAE(record)}
            disabled={record.isDataLocked}
          >
            {isUpdating ? '更新' : '上报'}
          </Button>
          {hasPermission(['ethics']) && record.isSerious && record.status === 'reviewing' && (
            <Button
              type="link"
              size="small"
              icon={<SafetyCertificateOutlined />}
              onClick={() => handleEthicsReview(record)}
            >
              伦理审批
            </Button>
          )}
          {record.status !== 'resolved' && !record.isDataLocked && (
            <Button
              type="link"
              size="small"
              icon={<CheckCircleOutlined />}
              onClick={() => handleResolveAE(record)}
            >
              解决
            </Button>
          )}
        </Space>
      ),
    },
  ];

  const tabBarItems = [
    { key: 'all', label: `全部AE (${adverseEvents.length})` },
    {
      key: 'pending',
      label: `待审查 (${adverseEvents.filter((ae) => ae.status === 'reviewing').length})`,
    },
    {
      key: 'locked',
      label: `已锁定 (${adverseEvents.filter((ae) => ae.isDataLocked).length})`,
    },
    {
      key: 'resolved',
      label: `已解决 (${adverseEvents.filter((ae) => ae.status === 'resolved').length})`,
    },
  ];

  return (
    <div className="space-y-4 animate-slide-up">
      <style>{`
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
        .blink-animation {
          animation: blink 1.5s ease-in-out infinite;
        }
        .serious-ae-row {
          background-color: #fff1f0 !important;
        }
        .serious-ae-row:hover > td {
          background-color: #fff1f0 !important;
        }
      `}</style>

      <Card>
        <Title level={3} style={{ marginBottom: 0 }}>
          <Space>
            <MedicineBoxOutlined />
            不良事件管理
          </Space>
        </Title>
      </Card>

      <Row gutter={16}>
        <Col span={6}>
          <Card>
            <Statistic
              title="不良事件总数"
              value={stats.total}
              prefix={<FileTextOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="轻度AE"
              value={stats.mild}
              prefix={<CheckCircleOutlined />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="中度AE"
              value={stats.moderate}
              prefix={<WarningOutlined />}
              valueStyle={{ color: '#faad14' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card className={stats.severe > 0 ? 'blink-animation' : ''}>
            <Statistic
              title="严重AE"
              value={stats.severe}
              prefix={<ExclamationCircleOutlined />}
              valueStyle={{ color: '#ff4d4f' }}
            />
          </Card>
        </Col>
      </Row>

      <Card
        title="筛选条件"
        size="small"
        extra={
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={handleReportAE}
          >
            上报AE
          </Button>
        }
      >
        <Form form={filterForm} layout="vertical" onFinish={handleSearch}>
          <Row gutter={16}>
            <Col span={6}>
              <Form.Item name="projectId" label="项目">
                <Select placeholder="请选择项目" allowClear>
                  {projects.map((project) => (
                    <Option key={project.id} value={project.id}>
                      {project.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="subjectId" label="受试者">
                <Select placeholder="请选择受试者" allowClear showSearch optionFilterProp="children">
                  {subjects.map((subject) => (
                    <Option key={subject.id} value={subject.id}>
                      {subject.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={4}>
              <Form.Item name="severity" label="严重程度">
                <Select placeholder="请选择" allowClear>
                  <Option value="mild">轻度</Option>
                  <Option value="moderate">中度</Option>
                  <Option value="severe">重度</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={4}>
              <Form.Item name="status" label="状态">
                <Select placeholder="请选择" allowClear>
                  <Option value="reported">已报告</Option>
                  <Option value="reviewing">审查中</Option>
                  <Option value="approved">已批准</Option>
                  <Option value="resolved">已解决</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={4}>
              <Form.Item name="dateRange" label="时间范围">
                <RangePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
          <Row justify="end">
            <Space>
              <Button onClick={handleReset} icon={<ReloadOutlined />}>
                重置
              </Button>
              <Button type="primary" htmlType="submit" icon={<SearchOutlined />}>
                查询
              </Button>
            </Space>
          </Row>
        </Form>
      </Card>

      <Card
        size="small"
        tabList={tabBarItems}
        activeTabKey={activeTab}
        onTabChange={(key) => setActiveTab(key as typeof activeTab)}
        tabBarExtraContent={
          <Text type="secondary">
            共 <Text strong>{filteredEvents.length}</Text> 条记录
          </Text>
        }
      >
        <Table
          columns={columns}
          dataSource={filteredEvents}
          rowKey="id"
          scroll={{ x: 1600 }}
          rowClassName={(record) => (record.isSerious ? 'serious-ae-row' : '')}
          pagination={{
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 条`,
            defaultPageSize: 10,
          }}
        />
      </Card>

      <Drawer
        title={
          <Space>
            <MedicineBoxOutlined />
            不良事件详情
            {selectedAE?.isSerious && (
              <Tag color="red" icon={<ExclamationCircleOutlined />}>
                严重AE
              </Tag>
            )}
          </Space>
        }
        width={800}
        open={detailVisible}
        onClose={() => setDetailVisible(false)}
        extra={
          <Space>
            {selectedAE && !selectedAE.isDataLocked && selectedAE.status !== 'resolved' && (
              <Button onClick={() => handleResolveAE(selectedAE)}>
                <CheckCircleOutlined /> 标记解决
              </Button>
            )}
            {hasPermission(['ethics']) &&
              selectedAE?.isSerious &&
              selectedAE?.status === 'reviewing' && (
                <Button
                  type="primary"
                  onClick={() => {
                    setDetailVisible(false);
                    handleEthicsReview(selectedAE);
                  }}
                >
                  <SafetyCertificateOutlined /> 伦理审批
                </Button>
              )}
          </Space>
        }
      >
        {selectedAE && (
          <div className="space-y-6">
            {selectedAE.isSerious && selectedAE.isDataLocked && (
              <Alert
                message="数据已锁定"
                description="该严重不良事件的相关数据已被锁定，等待伦理委员会审查。审查通过后将自动解锁。"
                type="warning"
                showIcon
                icon={<LockOutlined />}
              />
            )}

            <Card title="基本信息" size="small">
              <Descriptions bordered column={2} size="small">
                <Descriptions.Item label="AE编号">
                  {selectedAE.id.toUpperCase()}
                </Descriptions.Item>
                <Descriptions.Item label="受试者">
                  {getSubjectName(selectedAE.subjectId)}
                </Descriptions.Item>
                <Descriptions.Item label="项目">
                  {getProjectName(selectedAE.projectId)}
                </Descriptions.Item>
                <Descriptions.Item label="AE名称">
                  {selectedAE.name}
                </Descriptions.Item>
                <Descriptions.Item label="严重程度">
                  {getSeverityTag(selectedAE.severity)}
                </Descriptions.Item>
                <Descriptions.Item label="发生日期">
                  {formatDate(selectedAE.startDate)}
                </Descriptions.Item>
                <Descriptions.Item label="是否严重">
                  <Tag color={selectedAE.isSerious ? 'red' : 'default'}>
                    {selectedAE.isSerious ? '是' : '否'}
                  </Tag>
                </Descriptions.Item>
                <Descriptions.Item label="是否相关">
                  <Tag color={selectedAE.isRelated ? 'orange' : 'default'}>
                    {selectedAE.isRelated ? '是' : '否'}
                  </Tag>
                </Descriptions.Item>
                <Descriptions.Item label="状态">
                  {getStatusTag(selectedAE.status)}
                </Descriptions.Item>
                <Descriptions.Item label="数据锁定">
                  {getLockIcon(selectedAE.isDataLocked)}
                  {selectedAE.lockedAt && (
                    <Text type="secondary" className="ml-2">
                      {formatDateTime(selectedAE.lockedAt)}
                    </Text>
                  )}
                </Descriptions.Item>
                <Descriptions.Item label="上报人">
                  {selectedAE.reportedBy}
                </Descriptions.Item>
                <Descriptions.Item label="上报时间">
                  {formatDateTime(selectedAE.reportedAt)}
                </Descriptions.Item>
                {selectedAE.endDate && (
                  <Descriptions.Item label="结束日期">
                    {formatDate(selectedAE.endDate)}
                  </Descriptions.Item>
                )}
                <Descriptions.Item label="描述" span={2}>
                  {selectedAE.description}
                </Descriptions.Item>
                <Descriptions.Item label="采取的措施" span={2}>
                  {selectedAE.actionTaken}
                </Descriptions.Item>
                <Descriptions.Item label="转归" span={2}>
                  {selectedAE.outcome}
                </Descriptions.Item>
              </Descriptions>
            </Card>

            <Card title="处理流程时间线" size="small">
              <Timeline
                mode="left"
                items={getTimelineItems(selectedAE)}
              />
            </Card>

            {selectedAE.ethicsReview && (
              <Card
                title={
                  <Space>
                    <SafetyCertificateOutlined style={{ color: '#13c2c2' }} />
                    伦理审查记录
                  </Space>
                }
                size="small"
              >
                <Descriptions bordered column={2} size="small">
                  <Descriptions.Item label="审查人">
                    {selectedAE.ethicsReview.reviewer}
                  </Descriptions.Item>
                  <Descriptions.Item label="审查时间">
                    {formatDateTime(selectedAE.ethicsReview.reviewedAt)}
                  </Descriptions.Item>
                  <Descriptions.Item label="审批决策">
                    {selectedAE.ethicsReview.decision === 'approve' && (
                      <Tag color="green" icon={<CheckCircleOutlined />}>
                        批准
                      </Tag>
                    )}
                    {selectedAE.ethicsReview.decision === 'request-more-info' && (
                      <Tag color="orange" icon={<WarningOutlined />}>
                        要求补充信息
                      </Tag>
                    )}
                    {selectedAE.ethicsReview.decision === 'reject' && (
                      <Tag color="red" icon={<ExclamationCircleOutlined />}>
                        拒绝
                      </Tag>
                    )}
                  </Descriptions.Item>
                  <Descriptions.Item label="审查意见" span={2}>
                    <Paragraph>{selectedAE.ethicsReview.comments}</Paragraph>
                  </Descriptions.Item>
                </Descriptions>
              </Card>
            )}

            <Card
              title={
                <Space>
                  <FileTextOutlined />
                  相关CRF数据
                </Space>
              }
              size="small"
            >
              {selectedAE.isDataLocked && (
                <Alert
                  message="数据已锁定"
                  description="因存在严重不良事件，相关CRF数据已被锁定，待伦理审查通过后方可编辑。"
                  type="warning"
                  showIcon
                  style={{ marginBottom: 16 }}
                />
              )}
              {getSubjectCRFData(selectedAE.subjectId).length > 0 ? (
                <Table
                  size="small"
                  dataSource={getSubjectCRFData(selectedAE.subjectId)}
                  rowKey="id"
                  pagination={false}
                  columns={[
                    {
                      title: '表单名称',
                      dataIndex: 'formName',
                      key: 'formName',
                    },
                    {
                      title: '提交时间',
                      dataIndex: 'submittedAt',
                      key: 'submittedAt',
                      render: (text: string) => formatDateTime(text),
                    },
                    {
                      title: '提交人',
                      dataIndex: 'submittedBy',
                      key: 'submittedBy',
                    },
                    {
                      title: '状态',
                      dataIndex: 'isLocked',
                      key: 'isLocked',
                      render: (isLocked: boolean) =>
                        isLocked ? (
                          <Tag color="red" icon={<LockOutlined />}>
                            已锁定
                          </Tag>
                        ) : (
                          <Tag color="green">正常</Tag>
                        ),
                    },
                    {
                      title: '操作',
                      key: 'action',
                      render: () => (
                        <Button type="link" size="small" icon={<LinkOutlined />}>
                          查看
                        </Button>
                      ),
                    },
                  ]}
                />
              ) : (
                <Empty description="暂无相关CRF数据" />
              )}
            </Card>
          </div>
        )}
      </Drawer>

      <Modal
        title={
          <Space>
            <PlusOutlined />
            {isUpdating ? '更新不良事件' : '上报不良事件'}
          </Space>
        }
        open={reportModalVisible}
        onCancel={() => setReportModalVisible(false)}
        footer={null}
        width={700}
      >
        {formSeverity === 'severe' && formIsSerious && (
          <Alert
            message="严重不良事件警告"
            description="您正在上报一个严重不良事件。系统将自动锁定相关数据并推送至伦理委员会审查。请确保信息准确完整。"
            type="error"
            showIcon
            icon={<ExclamationCircleOutlined />}
            style={{ marginBottom: 16 }}
          />
        )}
        <Form
          form={reportForm}
          layout="vertical"
          onFinish={handleSubmitReport}
          initialValues={{
            severity: 'mild',
            isSerious: false,
            isRelated: true,
          }}
        >
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="projectId"
                label="项目"
                rules={[{ required: true, message: '请选择项目' }]}
              >
                <Select placeholder="请选择项目">
                  {projects.map((project) => (
                    <Option key={project.id} value={project.id}>
                      {project.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="subjectId"
                label="受试者"
                rules={[{ required: true, message: '请选择受试者' }]}
              >
                <Select placeholder="请选择受试者" showSearch optionFilterProp="children">
                  {subjects.map((subject) => (
                    <Option key={subject.id} value={subject.id}>
                      {subject.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="name"
                label="AE名称"
                rules={[{ required: true, message: '请输入AE名称' }]}
              >
                <Input placeholder="请输入不良事件名称" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="startDate"
                label="发生日期"
                rules={[{ required: true, message: '请选择发生日期' }]}
              >
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={8}>
              <Form.Item
                name="severity"
                label="严重程度"
                rules={[{ required: true, message: '请选择严重程度' }]}
              >
                <Select
                  placeholder="请选择"
                  onChange={(value: AESeverity) => setFormSeverity(value)}
                >
                  <Option value="mild">轻度</Option>
                  <Option value="moderate">中度</Option>
                  <Option value="severe">重度</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="isSerious"
                label="是否严重"
                rules={[{ required: true, message: '请选择' }]}
              >
                <Radio.Group onChange={(e) => setFormIsSerious(e.target.value)}>
                  <Radio value={true}>是</Radio>
                  <Radio value={false}>否</Radio>
                </Radio.Group>
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="isRelated"
                label="是否与试验相关"
                rules={[{ required: true, message: '请选择' }]}
              >
                <Radio.Group>
                  <Radio value={true}>是</Radio>
                  <Radio value={false}>否</Radio>
                </Radio.Group>
              </Form.Item>
            </Col>
          </Row>
          <Form.Item
            name="description"
            label="详细描述"
            rules={[{ required: true, message: '请输入详细描述' }]}
          >
            <TextArea rows={3} placeholder="请详细描述不良事件的症状、发生过程等" />
          </Form.Item>
          <Form.Item
            name="actionTaken"
            label="采取的措施"
            rules={[{ required: true, message: '请输入采取的措施' }]}
          >
            <TextArea rows={2} placeholder="请描述已采取的治疗或处理措施" />
          </Form.Item>
          <Form.Item
            name="outcome"
            label="转归/目前状态"
            rules={[{ required: true, message: '请输入转归' }]}
          >
            <Input placeholder="请描述目前的转归情况" />
          </Form.Item>
          <Divider />
          <Row justify="end">
            <Space>
              <Button onClick={() => setReportModalVisible(false)}>取消</Button>
              <Button type="primary" htmlType="submit">
                {isUpdating ? '更新' : '上报'}
              </Button>
            </Space>
          </Row>
        </Form>
      </Modal>

      <Modal
        title={
          <Space>
            <SafetyCertificateOutlined style={{ color: '#13c2c2' }} />
            伦理审批
          </Space>
        }
        open={ethicsModalVisible}
        onCancel={() => setEthicsModalVisible(false)}
        footer={null}
        width={600}
      >
        {selectedAE && (
          <>
            <Card size="small" title="AE摘要" style={{ marginBottom: 16 }}>
              <Descriptions column={2} size="small">
                <Descriptions.Item label="AE编号">
                  {selectedAE.id.toUpperCase()}
                </Descriptions.Item>
                <Descriptions.Item label="受试者">
                  {getSubjectName(selectedAE.subjectId)}
                </Descriptions.Item>
                <Descriptions.Item label="AE名称">
                  {selectedAE.name}
                </Descriptions.Item>
                <Descriptions.Item label="严重程度">
                  {getSeverityTag(selectedAE.severity)}
                </Descriptions.Item>
                <Descriptions.Item label="发生日期">
                  {formatDate(selectedAE.startDate)}
                </Descriptions.Item>
                <Descriptions.Item label="是否严重">
                  <Tag color="red">是</Tag>
                </Descriptions.Item>
                <Descriptions.Item label="描述" span={2}>
                  {selectedAE.description}
                </Descriptions.Item>
              </Descriptions>
            </Card>
            <Form
              form={ethicsForm}
              layout="vertical"
              onFinish={handleSubmitEthicsReview}
            >
              <Form.Item
                name="comments"
                label="审查意见"
                rules={[{ required: true, message: '请输入审查意见' }]}
              >
                <TextArea
                  rows={4}
                  placeholder="请输入详细的审查意见..."
                />
              </Form.Item>
              <Form.Item
                name="decision"
                label="审批决策"
                rules={[{ required: true, message: '请选择审批决策' }]}
              >
                <Radio.Group>
                  <Space direction="vertical">
                    <Radio value="approve">
                      <Space>
                        <CheckCircleOutlined style={{ color: '#52c41a' }} />
                        <Text strong>批准</Text>
                        <Text type="secondary">- 同意处理方案，自动解锁数据</Text>
                      </Space>
                    </Radio>
                    <Radio value="request-more-info">
                      <Space>
                        <WarningOutlined style={{ color: '#faad14' }} />
                        <Text strong>要求补充信息</Text>
                        <Text type="secondary">- 需要更多信息才能做出决定</Text>
                      </Space>
                    </Radio>
                    <Radio value="reject">
                      <Space>
                        <ExclamationCircleOutlined style={{ color: '#ff4d4f' }} />
                        <Text strong>拒绝</Text>
                        <Text type="secondary">- 不同意处理方案</Text>
                      </Space>
                    </Radio>
                  </Space>
                </Radio.Group>
              </Form.Item>
              <Divider />
              <Row justify="end">
                <Space>
                  <Button onClick={() => setEthicsModalVisible(false)}>取消</Button>
                  <Button type="primary" htmlType="submit">
                    提交审批
                  </Button>
                </Space>
              </Row>
            </Form>
          </>
        )}
      </Modal>
    </div>
  );
};

export default AdverseEventManagement;
