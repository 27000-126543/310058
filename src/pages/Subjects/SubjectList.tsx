import React, { useState, useEffect, useMemo } from 'react';
import {
  Card,
  Table,
  Button,
  Tag,
  Select,
  InputNumber,
  Form,
  Row,
  Col,
  Space,
  Typography,
  Modal,
  List,
  Avatar,
  Progress,
  message,
  Tooltip,
  Empty,
} from 'antd';
import {
  SearchOutlined,
  ReloadOutlined,
  EyeOutlined,
  FileTextOutlined,
  UserAddOutlined,
  RobotOutlined,
  UserOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useSubjectStore } from '../../store/useSubjectStore';
import { useProjectStore } from '../../store/useProjectStore';
import { formatDate, SUBJECT_STATUS_MAP } from '../../utils/format';
import type { Subject, SubjectStatus } from '../../types';
import InformedConsentModal from './components/InformedConsentModal';
import EnrollmentModal from './components/EnrollmentModal';

const { Title, Text } = Typography;
const { Option } = Select;
const { confirm } = Modal;

interface FilterForm {
  projectId?: string;
  siteId?: string;
  status?: SubjectStatus;
  gender?: 'male' | 'female';
  ageMin?: number;
  ageMax?: number;
}

const SubjectList: React.FC = () => {
  const navigate = useNavigate();
  const [form] = Form.useForm<FilterForm>();
  
  const subjects = useSubjectStore((state) => state.subjects);
  const fetchSubjects = useSubjectStore((state) => state.fetchSubjects);
  const getRecommendedSubjects = useSubjectStore((state) => state.getRecommendedSubjects);
  const projects = useProjectStore((state) => state.projects);
  const fetchProjects = useProjectStore((state) => state.fetchProjects);
  
  const [filters, setFilters] = useState<FilterForm>({});
  const [recommendedSubjects, setRecommendedSubjects] = useState<Array<{ id: string; name: string; age: number; gender: string; diagnosis?: string; matchScore?: number; ecogScore?: number; hba1c?: number; medicalRecordNo: string }>>([]);
  const [showRecommendations, setShowRecommendations] = useState(false);
  const [recommendProjectId, setRecommendProjectId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  
  const [consentModalVisible, setConsentModalVisible] = useState(false);
  const [enrollmentModalVisible, setEnrollmentModalVisible] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);

  useEffect(() => {
    fetchSubjects();
    fetchProjects();
  }, [fetchSubjects, fetchProjects]);

  const allSites = useMemo(() => {
    const sitesMap = new Map();
    projects.forEach(project => {
      project.sites.forEach(site => {
        if (!sitesMap.has(site.id)) {
          sitesMap.set(site.id, site);
        }
      });
    });
    return Array.from(sitesMap.values());
  }, [projects]);

  const filteredSubjects = useMemo(() => {
    return subjects.filter(subject => {
      if (filters.projectId && subject.projectId !== filters.projectId) return false;
      if (filters.siteId && subject.siteId !== filters.siteId) return false;
      if (filters.status && subject.status !== filters.status) return false;
      if (filters.gender && subject.gender !== filters.gender) return false;
      if (filters.ageMin !== undefined && subject.age < filters.ageMin) return false;
      if (filters.ageMax !== undefined && subject.age > filters.ageMax) return false;
      return true;
    });
  }, [subjects, filters]);

  const getProjectName = (projectId: string) => {
    return projects.find(p => p.id === projectId)?.name || '-';
  };

  const getSiteName = (siteId: string) => {
    for (const project of projects) {
      const site = project.sites.find(s => s.id === siteId);
      if (site) return site.name;
    }
    return '-';
  };

  const getMatchScoreColor = (score: number) => {
    if (score >= 90) return '#52c41a';
    if (score >= 80) return '#1890ff';
    if (score >= 70) return '#faad14';
    return '#ff4d4f';
  };

  const handleSearch = (values: FilterForm) => {
    setFilters(values);
  };

  const handleReset = () => {
    form.resetFields();
    setFilters({});
  };

  const handleGetRecommendations = async () => {
    if (!recommendProjectId) {
      message.warning('请先选择项目');
      return;
    }
    
    setLoading(true);
    try {
      const recommendations = await getRecommendedSubjects(recommendProjectId);
      setRecommendedSubjects(recommendations);
      setShowRecommendations(true);
      message.success(`找到 ${recommendations.length} 名匹配度≥60%的候选受试者`);
    } catch {
      message.error('获取推荐失败');
    } finally {
      setLoading(false);
    }
  };

  const handleViewDetail = (subject: Subject) => {
    navigate(`/subjects/${subject.id}`);
  };

  const handleSignConsent = (subject: Subject) => {
    if (subject.informedConsent) {
      message.info('该受试者已签署知情同意书');
      return;
    }
    setSelectedSubject(subject);
    setConsentModalVisible(true);
  };

  const handleEnroll = (subject: Subject) => {
    if (subject.status === 'enrolled' || subject.status === 'active' || subject.status === 'completed') {
      message.info('该受试者已入组');
      return;
    }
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

  const handleAddCandidate = (candidate: { id: string; name: string; age: number; gender: string }) => {
    confirm({
      title: '确认添加候选受试者',
      content: `确定要将 ${candidate.name} 添加为候选受试者吗？`,
      onOk: () => {
        message.success(`已将 ${candidate.name} 添加到候选列表`);
      },
    });
  };

  const columns = [
    {
      title: '受试者编号',
      dataIndex: 'id',
      key: 'id',
      width: 120,
      render: (text: string) => <Text strong>{text.toUpperCase()}</Text>,
    },
    {
      title: '姓名',
      dataIndex: 'name',
      key: 'name',
      width: 100,
      render: (text: string) => (
        <Space>
          <Avatar size="small" icon={<UserOutlined />} />
          <span>{text}</span>
        </Space>
      ),
    },
    {
      title: '性别',
      dataIndex: 'gender',
      key: 'gender',
      width: 80,
      render: (text: string) => (text === 'male' ? '男' : '女'),
    },
    {
      title: '年龄',
      dataIndex: 'age',
      key: 'age',
      width: 80,
      render: (text: number) => `${text}岁`,
    },
    {
      title: '项目',
      dataIndex: 'projectId',
      key: 'projectId',
      width: 200,
      ellipsis: true,
      render: (text: string) => (
        <Tooltip title={getProjectName(text)}>
          <Tag color="blue">{getProjectName(text)}</Tag>
        </Tooltip>
      ),
    },
    {
      title: '中心',
      dataIndex: 'siteId',
      key: 'siteId',
      width: 180,
      ellipsis: true,
      render: (text: string) => (
        <Tooltip title={getSiteName(text)}>
          <span>{getSiteName(text)}</span>
        </Tooltip>
      ),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: SubjectStatus) => {
        const statusInfo = SUBJECT_STATUS_MAP[status];
        return <Tag color={statusInfo.color}>{statusInfo.label}</Tag>;
      },
    },
    {
      title: '筛选日期',
      dataIndex: 'screeningDate',
      key: 'screeningDate',
      width: 120,
      render: (text: string) => formatDate(text),
    },
    {
      title: '入组日期',
      dataIndex: 'enrollmentDate',
      key: 'enrollmentDate',
      width: 120,
      render: (text?: string) => formatDate(text),
    },
    {
      title: '随机号',
      dataIndex: 'randomization',
      key: 'randomNumber',
      width: 160,
      render: (randomization?: Subject['randomization']) => 
        randomization?.randomNumber || '-',
    },
    {
      title: '操作',
      key: 'action',
      width: 240,
      fixed: 'right' as const,
      render: (_: unknown, record: Subject) => (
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
            onClick={() => handleSignConsent(record)}
            disabled={!!record.informedConsent}
          >
            签署知情
          </Button>
          <Button
            type="link"
            size="small"
            icon={<UserAddOutlined />}
            onClick={() => handleEnroll(record)}
            disabled={['enrolled', 'active', 'completed'].includes(record.status)}
          >
            入组登记
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div className="space-y-4 animate-slide-up">
      <Card>
        <Title level={3} style={{ marginBottom: 0 }}>
          <Space>
            <TeamOutlined />
            受试者管理
          </Space>
        </Title>
      </Card>

      <Card title="筛选条件" size="small">
        <Form form={form} layout="vertical" onFinish={handleSearch}>
          <Row gutter={16}>
            <Col span={6}>
              <Form.Item name="projectId" label="项目">
                <Select placeholder="请选择项目" allowClear>
                  {projects.map(project => (
                    <Option key={project.id} value={project.id}>
                      {project.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item name="siteId" label="中心">
                <Select placeholder="请选择中心" allowClear>
                  {allSites.map(site => (
                    <Option key={site.id} value={site.id}>
                      {site.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={4}>
              <Form.Item name="status" label="状态">
                <Select placeholder="请选择状态" allowClear>
                  <Option value="screening">筛选中</Option>
                  <Option value="enrolled">已入组</Option>
                  <Option value="active">活跃</Option>
                  <Option value="withdrawn">退出</Option>
                  <Option value="completed">完成</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={4}>
              <Form.Item name="gender" label="性别">
                <Select placeholder="请选择性别" allowClear>
                  <Option value="male">男</Option>
                  <Option value="female">女</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={4}>
              <Form.Item label="年龄范围">
                <Space.Compact style={{ width: '100%' }}>
                  <Form.Item name="ageMin" noStyle>
                    <InputNumber min={0} max={120} placeholder="最小" style={{ width: '50%' }} />
                  </Form.Item>
                  <Form.Item name="ageMax" noStyle>
                    <InputNumber min={0} max={120} placeholder="最大" style={{ width: '50%' }} />
                  </Form.Item>
                </Space.Compact>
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
        title={
          <Space>
            <RobotOutlined style={{ color: '#1890ff' }} />
            智能推荐候选者
          </Space>
        }
        size="small"
        extra={
          <Space>
            <Select
              placeholder="选择项目"
              style={{ width: 250 }}
              value={recommendProjectId}
              onChange={setRecommendProjectId}
            >
              {projects.filter(p => p.status === 'recruiting' || p.status === 'active').map(project => (
                <Option key={project.id} value={project.id}>
                  {project.name}
                </Option>
              ))}
            </Select>
            <Button
              type="primary"
              icon={<RobotOutlined />}
              loading={loading}
              onClick={handleGetRecommendations}
            >
              智能推荐候选者
            </Button>
            {showRecommendations && (
              <Button onClick={() => setShowRecommendations(false)}>
                收起
              </Button>
            )}
          </Space>
        }
      >
        {showRecommendations ? (
          recommendedSubjects.length > 0 ? (
            <List
              grid={{ gutter: 16, xs: 1, sm: 2, md: 3, lg: 4, xl: 5 }}
              dataSource={recommendedSubjects}
              renderItem={(item) => (
                <List.Item>
                  <Card
                    size="small"
                    actions={[
                      <Button
                        type="link"
                        icon={<UserAddOutlined />}
                        onClick={() => handleAddCandidate(item)}
                      >
                        添加为候选
                      </Button>,
                    ]}
                  >
                    <Card.Meta
                      avatar={
                        <Avatar
                          size={48}
                          style={{ backgroundColor: item.gender === 'male' ? '#1890ff' : '#eb2f96' }}
                          icon={<UserOutlined />}
                        />
                      }
                      title={
                        <Space>
                          <span>{item.name}</span>
                          <Tag color={item.gender === 'male' ? 'blue' : 'pink'}>
                            {item.gender === 'male' ? '男' : '女'}
                          </Tag>
                          <span>{item.age}岁</span>
                        </Space>
                      }
                      description={
                        <div className="space-y-2">
                          <div>
                            <Text type="secondary" className="text-xs">
                              {item.diagnosis}
                            </Text>
                          </div>
                          <div>
                            <div className="flex justify-between items-center mb-1">
                              <Text type="secondary" className="text-xs">匹配度</Text>
                              <Text strong style={{ color: getMatchScoreColor(item.matchScore || 0) }}>
                                {item.matchScore}%
                              </Text>
                            </div>
                            <Progress
                              percent={item.matchScore}
                              size="small"
                              strokeColor={getMatchScoreColor(item.matchScore || 0)}
                              showInfo={false}
                            />
                          </div>
                        </div>
                      }
                    />
                  </Card>
                </List.Item>
              )}
            />
          ) : (
            <Empty description="暂无匹配的候选受试者" />
          )
        ) : (
          <div className="text-center py-4 text-gray-500">
            <RobotOutlined style={{ fontSize: 32, color: '#1890ff', marginBottom: 8 }} />
            <p>选择项目后点击"智能推荐候选者"按钮，系统将根据入排标准智能推荐匹配的候选受试者</p>
          </div>
        )}
      </Card>

      <Card
        title="受试者列表"
        size="small"
        extra={
          <Space>
            <Text type="secondary">
              共 <Text strong>{filteredSubjects.length}</Text> 条记录
            </Text>
            <Button icon={<ReloadOutlined />} onClick={fetchSubjects}>
              刷新
            </Button>
          </Space>
        }
      >
        <Table
          columns={columns}
          dataSource={filteredSubjects}
          rowKey="id"
          scroll={{ x: 1400 }}
          pagination={{
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 条`,
            defaultPageSize: 10,
          }}
        />
      </Card>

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

export default SubjectList;
