import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Card,
  Tabs,
  Button,
  Tag,
  Progress,
  Descriptions,
  List,
  Timeline,
  Table,
  Statistic,
  Row,
  Col,
  Space,
  Modal,
  Form,
  Input,
  Select,
  InputNumber,
  message,
  Tooltip,
  Popconfirm,
  Empty,
} from 'antd';
import {
  ArrowLeftOutlined,
  PlusOutlined,
  DeleteOutlined,
  FileTextOutlined,
  EditOutlined,
  CalendarOutlined,
  TeamOutlined,
  BankOutlined,
  DollarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
} from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import type { ColumnsType } from 'antd/es/table';
import type { TabsProps } from 'antd/es/tabs';
import type { Project, Site, Criterion, BudgetItem, ProjectStatus } from '../../types';
import { useProjectStore } from '../../store/useProjectStore';
import { useAuthStore } from '../../store/useAuthStore';
import { formatDate, formatCurrency, formatPercent, formatNumber, formatDateTime } from '../../utils/format';
import { canEditProject, canViewBudget } from '../../utils/permission';
import ProjectModal from './components/ProjectModal';

const { Option } = Select;

const getStatusTag = (status: ProjectStatus) => {
  const statusConfig: Record<ProjectStatus, { color: string; label: string }> = {
    draft: { color: 'default', label: '草稿' },
    recruiting: { color: 'success', label: '招募中' },
    active: { color: 'processing', label: '进行中' },
    completed: { color: 'default', label: '已完成' },
    suspended: { color: 'warning', label: '暂停' },
  };
  const config = statusConfig[status] || statusConfig.draft;
  return <Tag color={config.color}>{config.label}</Tag>;
};

const getPhaseTag = (phase: string) => {
  const phaseColors: Record<string, string> = {
    I: 'blue',
    II: 'purple',
    III: 'orange',
    IV: 'green',
  };
  return <Tag color={phaseColors[phase]}>{phase}期</Tag>;
};

const ProjectDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { projects, fetchProjects, generateRecruitmentPlan, updateProject, addInclusionCriterion, addExclusionCriterion } = useProjectStore();
  const { currentUser } = useAuthStore();

  const [project, setProject] = useState<Project | null>(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [criterionModalOpen, setCriterionModalOpen] = useState(false);
  const [criterionType, setCriterionType] = useState<'inclusion' | 'exclusion'>('inclusion');
  const [criterionForm] = Form.useForm();
  const [activeTab, setActiveTab] = useState('basic');

  useEffect(() => {
    if (projects.length === 0) {
      fetchProjects();
    }
  }, [projects.length, fetchProjects]);

  useEffect(() => {
    if (id) {
      const found = projects.find((p) => p.id === id);
      setProject(found || null);
    }
  }, [id, projects]);

  if (!project) {
    return (
      <div className="animate-slide-up">
        <Card>
          <Empty description="项目不存在" />
          <Button type="primary" onClick={() => navigate('/projects')} className="mt-4">
            返回项目列表
          </Button>
        </Card>
      </div>
    );
  }

  const canEdit = canEditProject(currentUser, project);
  const canViewBudgetData = canViewBudget(currentUser);
  const enrollmentRate = project.targetEnrollment > 0
    ? (project.currentEnrollment / project.targetEnrollment) * 100
    : 0;

  const handleGeneratePlan = () => {
    generateRecruitmentPlan(project.id);
    message.success('招募方案生成成功');
  };

  const handleEditProject = (values: any) => {
    updateProject(project.id, values);
    setEditModalOpen(false);
    message.success('项目更新成功');
  };

  const handleAddCriterion = async () => {
    try {
      const values = await criterionForm.validateFields();
      const criterionData = {
        description: values.description,
        field: values.field,
        operator: values.operator,
        value: values.value,
      };

      if (criterionType === 'inclusion') {
        addInclusionCriterion(project.id, criterionData);
        message.success('纳入标准添加成功');
      } else {
        addExclusionCriterion(project.id, criterionData);
        message.success('排除标准添加成功');
      }

      setCriterionModalOpen(false);
      criterionForm.resetFields();
    } catch {
      // Validation error
    }
  };

  const handleDeleteCriterion = (type: 'inclusion' | 'exclusion', criterionId: string) => {
    if (type === 'inclusion') {
      const updatedCriteria = project.inclusionCriteria.filter((c) => c.id !== criterionId);
      updateProject(project.id, { inclusionCriteria: updatedCriteria });
    } else {
      const updatedCriteria = project.exclusionCriteria.filter((c) => c.id !== criterionId);
      updateProject(project.id, { exclusionCriteria: updatedCriteria });
    }
    message.success('标准删除成功');
  };

  const enrollmentChartOption = {
    tooltip: {
      trigger: 'item',
      formatter: '{b}: {c} ({d}%)',
    },
    legend: {
      orient: 'vertical',
      right: 10,
      top: 'center',
    },
    series: [
      {
        name: '入组情况',
        type: 'pie',
        radius: ['50%', '70%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 10,
          borderColor: '#fff',
          borderWidth: 2,
        },
        label: {
          show: false,
          position: 'center',
        },
        emphasis: {
          label: {
            show: true,
            fontSize: 20,
            fontWeight: 'bold',
          },
        },
        labelLine: {
          show: false,
        },
        data: [
          { value: project.currentEnrollment, name: '已入组', itemStyle: { color: '#52c41a' } },
          { value: project.targetEnrollment - project.currentEnrollment, name: '待入组', itemStyle: { color: '#f0f0f0' } },
        ],
      },
    ],
  };

  const budgetChartOption = {
    tooltip: {
      trigger: 'item',
      formatter: '{b}: {c} ({d}%)',
    },
    legend: {
      orient: 'vertical',
      right: 10,
      top: 'center',
    },
    series: [
      {
        name: '预算使用',
        type: 'pie',
        radius: ['50%', '70%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 10,
          borderColor: '#fff',
          borderWidth: 2,
        },
        label: {
          show: false,
          position: 'center',
        },
        emphasis: {
          label: {
            show: true,
            fontSize: 20,
            fontWeight: 'bold',
          },
        },
        labelLine: {
          show: false,
        },
        data: project.budget.items.map((item) => ({
          value: item.used,
          name: item.category,
        })),
      },
    ],
  };

  const siteColumns: ColumnsType<Site> = [
    {
      title: '中心编码',
      dataIndex: 'code',
      key: 'code',
      width: 120,
      render: (text) => <span className="font-mono">{text}</span>,
    },
    {
      title: '中心名称',
      dataIndex: 'name',
      key: 'name',
      minWidth: 200,
    },
    {
      title: '所在城市',
      dataIndex: 'city',
      key: 'city',
      width: 100,
    },
    {
      title: '主要研究者',
      dataIndex: 'principalInvestigator',
      key: 'principalInvestigator',
      width: 120,
    },
    {
      title: '目标入组',
      dataIndex: 'targetEnrollment',
      key: 'targetEnrollment',
      width: 100,
      align: 'right',
      render: (value) => formatNumber(value, 0),
    },
    {
      title: '当前入组',
      dataIndex: 'currentEnrollment',
      key: 'currentEnrollment',
      width: 100,
      align: 'right',
      render: (value) => formatNumber(value, 0),
    },
    {
      title: '入组进度',
      key: 'progress',
      minWidth: 200,
      render: (_, record) => {
        const rate = record.targetEnrollment > 0
          ? (record.currentEnrollment / record.targetEnrollment) * 100
          : 0;
        return (
          <div className="flex items-center gap-2">
            <Progress
              percent={Math.min(rate, 100)}
              size="small"
              strokeColor={rate >= 100 ? '#52c41a' : rate >= 70 ? '#1890ff' : '#faad14'}
              showInfo={false}
              className="w-24"
            />
            <span className="text-sm">{formatPercent(record.currentEnrollment, record.targetEnrollment)}</span>
          </div>
        );
      },
    },
  ];

  const budgetColumns: ColumnsType<BudgetItem> = [
    {
      title: '费用类别',
      dataIndex: 'category',
      key: 'category',
      width: 120,
    },
    {
      title: '预算金额',
      dataIndex: 'amount',
      key: 'amount',
      width: 140,
      align: 'right',
      render: (value) => formatCurrency(value),
    },
    {
      title: '已使用金额',
      dataIndex: 'used',
      key: 'used',
      width: 140,
      align: 'right',
      render: (value) => formatCurrency(value),
    },
    {
      title: '使用率',
      key: 'usageRate',
      width: 180,
      render: (_, record) => {
        const rate = record.amount > 0 ? (record.used / record.amount) * 100 : 0;
        return (
          <div className="flex items-center gap-2">
            <Progress
              percent={Math.min(rate, 100)}
              size="small"
              strokeColor={rate >= 90 ? '#ff4d4f' : rate >= 70 ? '#faad14' : '#52c41a'}
              showInfo={false}
              className="w-20"
            />
            <span className="text-sm">{formatPercent(record.used, record.amount)}</span>
          </div>
        );
      },
    },
    {
      title: '日期',
      dataIndex: 'date',
      key: 'date',
      width: 120,
      render: (date) => formatDate(date),
    },
    {
      title: '说明',
      dataIndex: 'description',
      key: 'description',
      ellipsis: true,
    },
  ];

  const getTimelineItems = () => {
    const items = [];
    items.push({
      color: 'green',
      children: (
        <div>
          <p className="font-medium">项目创建</p>
          <p className="text-sm text-gray-500">{formatDateTime(project.createdAt)}</p>
        </div>
      ),
    });

    if (project.status !== 'draft') {
      items.push({
        color: 'blue',
        children: (
          <div>
            <p className="font-medium">项目启动</p>
            <p className="text-sm text-gray-500">{formatDate(project.startDate)}</p>
          </div>
        ),
      });
    }

    if (project.status === 'recruiting' || project.status === 'active' || project.status === 'completed') {
      items.push({
        color: 'green',
        children: (
          <div>
            <p className="font-medium">开始招募</p>
            <p className="text-sm text-gray-500">已入组 {project.currentEnrollment} / {project.targetEnrollment} 人</p>
          </div>
        ),
      });
    }

    if (project.status === 'suspended') {
      items.push({
        color: 'orange',
        children: (
          <div>
            <p className="font-medium">项目暂停</p>
            <p className="text-sm text-gray-500">{formatDateTime(project.updatedAt)}</p>
          </div>
        ),
      });
    }

    if (project.status === 'completed') {
      items.push({
        color: 'gray',
        children: (
          <div>
            <p className="font-medium">项目完成</p>
            <p className="text-sm text-gray-500">{formatDate(project.endDate)}</p>
          </div>
        ),
      });
    }

    return items;
  };

  const tabItems: TabsProps['items'] = [
    {
      key: 'basic',
      label: (
        <span>
          <CalendarOutlined />
          基本信息
        </span>
      ),
      children: (
        <div className="space-y-4">
          <Row gutter={[16, 16]}>
            <Col xs={24} lg={16}>
              <Card title="项目基本信息" size="small">
                <Descriptions column={2} bordered size="small">
                  <Descriptions.Item label="项目编码">{project.code}</Descriptions.Item>
                  <Descriptions.Item label="项目名称">{project.name}</Descriptions.Item>
                  <Descriptions.Item label="试验分期">{getPhaseTag(project.phase)}</Descriptions.Item>
                  <Descriptions.Item label="项目状态">{getStatusTag(project.status)}</Descriptions.Item>
                  <Descriptions.Item label="开始日期">{formatDate(project.startDate)}</Descriptions.Item>
                  <Descriptions.Item label="结束日期">{formatDate(project.endDate)}</Descriptions.Item>
                  <Descriptions.Item label="研究中心数">{project.sites.length} 家</Descriptions.Item>
                  <Descriptions.Item label="目标入组">{project.targetEnrollment} 人</Descriptions.Item>
                  <Descriptions.Item label="项目描述" span={2}>{project.description}</Descriptions.Item>
                </Descriptions>
              </Card>
            </Col>
            <Col xs={24} lg={8}>
              <Card title="入组进度概览" size="small">
                <div className="text-center mb-4">
                  <ReactECharts option={enrollmentChartOption} style={{ height: 200 }} />
                </div>
                <Row gutter={8}>
                  <Col span={12}>
                    <Statistic
                      title="已入组"
                      value={project.currentEnrollment}
                      suffix="人"
                      valueStyle={{ color: '#52c41a' }}
                    />
                  </Col>
                  <Col span={12}>
                    <Statistic
                      title="目标入组"
                      value={project.targetEnrollment}
                      suffix="人"
                    />
                  </Col>
                </Row>
                <div className="mt-4">
                  <Progress
                    percent={Math.min(enrollmentRate, 100)}
                    strokeColor={enrollmentRate >= 100 ? '#52c41a' : enrollmentRate >= 70 ? '#1890ff' : '#faad14'}
                    format={() => formatPercent(project.currentEnrollment, project.targetEnrollment)}
                  />
                </div>
              </Card>
            </Col>
          </Row>

          <Card title="状态时间线" size="small">
            <Timeline items={getTimelineItems()} />
          </Card>
        </div>
      ),
    },
    {
      key: 'criteria',
      label: (
        <span>
          <CheckCircleOutlined />
          入排标准
        </span>
      ),
      children: (
        <Row gutter={[16, 16]}>
          <Col xs={24} md={12}>
            <Card
              title="纳入标准"
              size="small"
              extra={
                canEdit && (
                  <Button
                    type="primary"
                    size="small"
                    icon={<PlusOutlined />}
                    onClick={() => {
                      setCriterionType('inclusion');
                      setCriterionModalOpen(true);
                    }}
                  >
                    添加
                  </Button>
                )
              }
            >
              {project.inclusionCriteria.length === 0 ? (
                <Empty description="暂无纳入标准" />
              ) : (
                <List
                  dataSource={project.inclusionCriteria}
                  renderItem={(item, index) => (
                    <List.Item
                      key={item.id}
                      actions={
                        canEdit
                          ? [
                              <Popconfirm
                                title="确定要删除这条纳入标准吗？"
                                onConfirm={() => handleDeleteCriterion('inclusion', item.id)}
                                okText="确定"
                                cancelText="取消"
                              >
                                <Button type="text" danger size="small" icon={<DeleteOutlined />} />
                              </Popconfirm>,
                            ]
                          : []
                      }
                    >
                      <List.Item.Meta
                        avatar={<Tag color="green">{index + 1}</Tag>}
                        title={item.description}
                        description={`${item.field} ${item.operator} ${Array.isArray(item.value) ? item.value.join(' - ') : item.value}`}
                      />
                    </List.Item>
                  )}
                />
              )}
            </Card>
          </Col>
          <Col xs={24} md={12}>
            <Card
              title="排除标准"
              size="small"
              extra={
                canEdit && (
                  <Button
                    type="primary"
                    size="small"
                    icon={<PlusOutlined />}
                    onClick={() => {
                      setCriterionType('exclusion');
                      setCriterionModalOpen(true);
                    }}
                  >
                    添加
                  </Button>
                )
              }
            >
              {project.exclusionCriteria.length === 0 ? (
                <Empty description="暂无排除标准" />
              ) : (
                <List
                  dataSource={project.exclusionCriteria}
                  renderItem={(item, index) => (
                    <List.Item
                      key={item.id}
                      actions={
                        canEdit
                          ? [
                              <Popconfirm
                                title="确定要删除这条排除标准吗？"
                                onConfirm={() => handleDeleteCriterion('exclusion', item.id)}
                                okText="确定"
                                cancelText="取消"
                              >
                                <Button type="text" danger size="small" icon={<DeleteOutlined />} />
                              </Popconfirm>,
                            ]
                          : []
                      }
                    >
                      <List.Item.Meta
                        avatar={<Tag color="red">{index + 1}</Tag>}
                        title={item.description}
                        description={`${item.field} ${item.operator} ${Array.isArray(item.value) ? item.value.join(' - ') : item.value}`}
                      />
                    </List.Item>
                  )}
                />
              )}
            </Card>
          </Col>
        </Row>
      ),
    },
    {
      key: 'recruitment',
      label: (
        <span>
          <TeamOutlined />
          招募方案
        </span>
      ),
      children: (
        <div className="space-y-4">
          {project.recruitmentPlan ? (
            <>
              <Card title="招募方案概览" size="small">
                <Row gutter={[16, 16]}>
                  <Col xs={24} md={8}>
                    <Statistic
                      title="方案生成时间"
                      value={formatDateTime(project.recruitmentPlan.generatedAt)}
                      valueStyle={{ fontSize: 14 }}
                    />
                  </Col>
                  <Col xs={24} md={8}>
                    <Statistic
                      title="预估招募周期"
                      value={project.recruitmentPlan.estimatedTimeline}
                      valueStyle={{ fontSize: 14 }}
                    />
                  </Col>
                  <Col xs={24} md={8}>
                    <Statistic
                      title="招募预算"
                      value={formatCurrency(project.recruitmentPlan.budget)}
                      valueStyle={{ fontSize: 14, color: '#1890ff' }}
                    />
                  </Col>
                </Row>
              </Card>

              <Row gutter={[16, 16]}>
                <Col xs={24} md={12}>
                  <Card title="招募渠道" size="small">
                    <List
                      dataSource={project.recruitmentPlan.channels}
                      renderItem={(item) => (
                        <List.Item>
                          <List.Item.Meta
                            avatar={<TeamOutlined className="text-blue-500" />}
                            title={item}
                          />
                        </List.Item>
                      )}
                    />
                  </Card>
                </Col>
                <Col xs={24} md={12}>
                  <Card title="招募策略" size="small">
                    <List
                      dataSource={project.recruitmentPlan.strategies}
                      renderItem={(item, index) => (
                        <List.Item>
                          <List.Item.Meta
                            avatar={<Tag color="blue">{index + 1}</Tag>}
                            title={item}
                          />
                        </List.Item>
                      )}
                    />
                  </Card>
                </Col>
              </Row>
            </>
          ) : (
            <Card>
              <Empty description="暂无招募方案" />
              {canEdit && (
                <div className="text-center mt-4">
                  <Button type="primary" icon={<FileTextOutlined />} onClick={handleGeneratePlan}>
                    生成招募方案
                  </Button>
                </div>
              )}
            </Card>
          )}
        </div>
      ),
    },
    {
      key: 'sites',
      label: (
        <span>
          <BankOutlined />
          中心列表
        </span>
      ),
      children: (
        <Card size="small">
          <Table
            columns={siteColumns}
            dataSource={project.sites}
            rowKey="id"
            pagination={false}
            size="middle"
          />
        </Card>
      ),
    },
    {
      key: 'budget',
      label: (
        <span>
          <DollarOutlined />
          经费管理
        </span>
      ),
      children: canViewBudgetData ? (
        <div className="space-y-4">
          <Row gutter={[16, 16]}>
            <Col xs={24} md={12}>
              <Card title="预算使用概览" size="small">
                <div className="text-center mb-4">
                  <ReactECharts option={budgetChartOption} style={{ height: 200 }} />
                </div>
                <Row gutter={8}>
                  <Col span={12}>
                    <Statistic
                      title="总预算"
                      value={project.budget.total}
                      precision={2}
                      prefix="¥"
                    />
                  </Col>
                  <Col span={12}>
                    <Statistic
                      title="已使用"
                      value={project.budget.used}
                      precision={2}
                      prefix="¥"
                      valueStyle={{ color: project.budget.used / project.budget.total > 0.9 ? '#ff4d4f' : '#1890ff' }}
                    />
                  </Col>
                </Row>
                <div className="mt-4">
                  <Progress
                    percent={Math.min((project.budget.used / project.budget.total) * 100, 100)}
                    strokeColor={
                      project.budget.used / project.budget.total > 0.9
                        ? '#ff4d4f'
                        : project.budget.used / project.budget.total > 0.7
                        ? '#faad14'
                        : '#52c41a'
                    }
                    format={() => formatPercent(project.budget.used, project.budget.total)}
                  />
                </div>
              </Card>
            </Col>
            <Col xs={24} md={12}>
              <Card title="预算执行情况" size="small">
                <List
                  dataSource={project.budget.items}
                  renderItem={(item) => (
                    <List.Item key={item.id}>
                      <List.Item.Meta
                        title={item.category}
                        description={
                          <div>
                            <Progress
                              percent={Math.min((item.used / item.amount) * 100, 100)}
                              size="small"
                              showInfo={false}
                              strokeColor={
                                item.used / item.amount > 0.9
                                  ? '#ff4d4f'
                                  : item.used / item.amount > 0.7
                                  ? '#faad14'
                                  : '#52c41a'
                              }
                              className="w-32 inline-block mr-2"
                            />
                            <span className="text-sm">
                              {formatCurrency(item.used)} / {formatCurrency(item.amount)}
                            </span>
                          </div>
                        }
                      />
                    </List.Item>
                  )}
                />
              </Card>
            </Col>
          </Row>

          <Card title="支出明细" size="small">
            <Table
              columns={budgetColumns}
              dataSource={project.budget.items}
              rowKey="id"
              pagination={false}
              size="middle"
            />
          </Card>
        </div>
      ) : (
        <Card>
          <Empty description="您没有查看经费管理的权限" />
        </Card>
      ),
    },
  ];

  return (
    <div className="animate-slide-up space-y-4">
      <Card className="shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Button
              type="text"
              icon={<ArrowLeftOutlined />}
              onClick={() => navigate('/projects')}
            >
              返回列表
            </Button>
            <div>
              <h1 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                {project.name}
                {getStatusTag(project.status)}
                {getPhaseTag(project.phase)}
              </h1>
              <p className="text-sm text-gray-500 mt-1">
                项目编码：<span className="font-mono">{project.code}</span>
              </p>
            </div>
          </div>
          <Space>
            <Button
              icon={<FileTextOutlined />}
              onClick={handleGeneratePlan}
              disabled={!canEdit}
            >
              生成招募方案
            </Button>
            <Button
              type="primary"
              icon={<EditOutlined />}
              onClick={() => setEditModalOpen(true)}
              disabled={!canEdit}
            >
              编辑项目
            </Button>
          </Space>
        </div>
      </Card>

      <Card className="shadow-sm" styles={{ body: { padding: 0 } }}>
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={tabItems}
          className="px-4 pt-4"
        />
      </Card>

      <ProjectModal
        open={editModalOpen}
        onCancel={() => setEditModalOpen(false)}
        onSubmit={handleEditProject}
        initialValues={project}
      />

      <Modal
        title={criterionType === 'inclusion' ? '添加纳入标准' : '添加排除标准'}
        open={criterionModalOpen}
        onCancel={() => {
          setCriterionModalOpen(false);
          criterionForm.resetFields();
        }}
        onOk={handleAddCriterion}
        okText="添加"
        cancelText="取消"
      >
        <Form form={criterionForm} layout="vertical">
          <Form.Item
            name="description"
            label="标准描述"
            rules={[{ required: true, message: '请输入标准描述' }]}
          >
            <Input placeholder="例如：年龄18-75岁" />
          </Form.Item>
          <div className="grid grid-cols-3 gap-4">
            <Form.Item
              name="field"
              label="字段名"
              rules={[{ required: true, message: '请输入字段名' }]}
            >
              <Input placeholder="例如：age" />
            </Form.Item>
            <Form.Item
              name="operator"
              label="操作符"
              rules={[{ required: true, message: '请选择操作符' }]}
            >
              <Select placeholder="请选择">
                <Option value="eq">等于</Option>
                <Option value="gt">大于</Option>
                <Option value="lt">小于</Option>
                <Option value="gte">大于等于</Option>
                <Option value="lte">小于等于</Option>
                <Option value="contains">包含</Option>
                <Option value="between">在...之间</Option>
              </Select>
            </Form.Item>
            <Form.Item
              name="value"
              label="值"
              rules={[{ required: true, message: '请输入值' }]}
            >
              <Input placeholder="例如：18,75" />
            </Form.Item>
          </div>
        </Form>
      </Modal>
    </div>
  );
};

export default ProjectDetail;
