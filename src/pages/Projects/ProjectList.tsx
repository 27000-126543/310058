import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Card,
  Table,
  Button,
  Input,
  Select,
  DatePicker,
  Space,
  Tag,
  Progress,
  Tooltip,
  message,
} from 'antd';
import {
  PlusOutlined,
  SearchOutlined,
  EyeOutlined,
  EditOutlined,
  FileTextOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import type { ColumnsType, TableProps } from 'antd/es/table';
import type { Project, ProjectStatus, ProjectPhase } from '../../types';
import { useProjectStore } from '../../store/useProjectStore';
import { useAuthStore } from '../../store/useAuthStore';
import { formatDate, formatPercent, formatNumber } from '../../utils/format';
import { canEditProject } from '../../utils/permission';
import ProjectModal from './components/ProjectModal';
import dayjs from 'dayjs';

const { RangePicker } = DatePicker;
const { Option } = Select;

interface FilterState {
  name: string;
  status: ProjectStatus | undefined;
  phase: ProjectPhase | undefined;
  dateRange: [dayjs.Dayjs, dayjs.Dayjs] | null;
}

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

const getPhaseTag = (phase: ProjectPhase) => {
  const phaseColors: Record<ProjectPhase, string> = {
    I: 'blue',
    II: 'purple',
    III: 'orange',
    IV: 'green',
  };
  return <Tag color={phaseColors[phase]}>{phase}期</Tag>;
};

const ProjectList: React.FC = () => {
  const navigate = useNavigate();
  const { projects, fetchProjects, createProject, updateProject, generateRecruitmentPlan } = useProjectStore();
  const { currentUser } = useAuthStore();

  const [filters, setFilters] = useState<FilterState>({
    name: '',
    status: undefined,
    phase: undefined,
    dateRange: null,
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [pagination, setPagination] = useState<TableProps<Project>['pagination']>({
    current: 1,
    pageSize: 10,
    showSizeChanger: true,
    showQuickJumper: true,
    showTotal: (total) => `共 ${total} 条记录`,
  });
  const [sorter, setSorter] = useState<{ field: string; order: string } | null>(null);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const filteredProjects = useMemo(() => {
    let result = [...projects];

    if (filters.name) {
      const keyword = filters.name.toLowerCase();
      result = result.filter(
        (p) => p.name.toLowerCase().includes(keyword) || p.code.toLowerCase().includes(keyword)
      );
    }

    if (filters.status) {
      result = result.filter((p) => p.status === filters.status);
    }

    if (filters.phase) {
      result = result.filter((p) => p.phase === filters.phase);
    }

    if (filters.dateRange && filters.dateRange[0] && filters.dateRange[1]) {
      const start = filters.dateRange[0].startOf('day');
      const end = filters.dateRange[1].endOf('day');
      result = result.filter((p) => {
        const projectStart = dayjs(p.startDate);
        const projectEnd = dayjs(p.endDate);
        return projectEnd.isAfter(start) && projectStart.isBefore(end);
      });
    }

    if (sorter?.field && sorter?.order) {
      result.sort((a, b) => {
        const aValue = a[sorter.field as keyof Project];
        const bValue = b[sorter.field as keyof Project];
        const order = sorter.order === 'ascend' ? 1 : -1;

        if (typeof aValue === 'number' && typeof bValue === 'number') {
          return (aValue - bValue) * order;
        }
        if (typeof aValue === 'string' && typeof bValue === 'string') {
          return aValue.localeCompare(bValue) * order;
        }
        return 0;
      });
    }

    return result;
  }, [projects, filters, sorter]);

  const handleReset = () => {
    setFilters({
      name: '',
      status: undefined,
      phase: undefined,
      dateRange: null,
    });
  };

  const handleCreateProject = (values: any) => {
    createProject(values);
    setModalOpen(false);
    message.success('项目创建成功');
  };

  const handleEditProject = (values: any) => {
    if (editingProject) {
      updateProject(editingProject.id, values);
      setModalOpen(false);
      setEditingProject(null);
      message.success('项目更新成功');
    }
  };

  const handleGeneratePlan = (project: Project) => {
    generateRecruitmentPlan(project.id);
    message.success('招募方案生成成功');
  };

  const columns: ColumnsType<Project> = [
    {
      title: '项目编码',
      dataIndex: 'code',
      key: 'code',
      width: 120,
      sorter: true,
      render: (text: string) => <span className="font-mono text-sm">{text}</span>,
    },
    {
      title: '项目名称',
      dataIndex: 'name',
      key: 'name',
      minWidth: 200,
      ellipsis: true,
      sorter: true,
      render: (text: string, record) => (
        <Tooltip title={text}>
          <span
            className="cursor-pointer text-blue-600 hover:text-blue-800"
            onClick={() => navigate(`/projects/${record.id}`)}
          >
            {text}
          </span>
        </Tooltip>
      ),
    },
    {
      title: '试验分期',
      dataIndex: 'phase',
      key: 'phase',
      width: 100,
      sorter: true,
      render: (phase: ProjectPhase) => getPhaseTag(phase),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      sorter: true,
      render: (status: ProjectStatus) => getStatusTag(status),
    },
    {
      title: '目标入组',
      dataIndex: 'targetEnrollment',
      key: 'targetEnrollment',
      width: 100,
      sorter: true,
      align: 'right',
      render: (value: number) => formatNumber(value, 0),
    },
    {
      title: '当前入组',
      dataIndex: 'currentEnrollment',
      key: 'currentEnrollment',
      width: 100,
      sorter: true,
      align: 'right',
      render: (value: number) => formatNumber(value, 0),
    },
    {
      title: '入组率',
      key: 'enrollmentRate',
      width: 180,
      sorter: true,
      sortDirections: ['ascend', 'descend'],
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
              className="w-20"
            />
            <span className="text-sm">{formatPercent(record.currentEnrollment, record.targetEnrollment)}</span>
          </div>
        );
      },
    },
    {
      title: '中心数',
      dataIndex: ['sites', 'length'],
      key: 'siteCount',
      width: 80,
      align: 'right',
      sorter: true,
      render: (value: number) => formatNumber(value, 0),
    },
    {
      title: '开始日期',
      dataIndex: 'startDate',
      key: 'startDate',
      width: 120,
      sorter: true,
      render: (date: string) => formatDate(date),
    },
    {
      title: '结束日期',
      dataIndex: 'endDate',
      key: 'endDate',
      width: 120,
      sorter: true,
      render: (date: string) => formatDate(date),
    },
    {
      title: '操作',
      key: 'actions',
      width: 200,
      fixed: 'right',
      render: (_, record) => {
        const canEdit = canEditProject(currentUser, record);
        return (
          <Space size="small">
            <Tooltip title="查看详情">
              <Button
                type="text"
                size="small"
                icon={<EyeOutlined />}
                onClick={() => navigate(`/projects/${record.id}`)}
              />
            </Tooltip>
            <Tooltip title={canEdit ? '编辑' : '无编辑权限'}>
              <Button
                type="text"
                size="small"
                icon={<EditOutlined />}
                disabled={!canEdit}
                onClick={() => {
                  setEditingProject(record);
                  setModalOpen(true);
                }}
              />
            </Tooltip>
            <Tooltip title={canEdit ? '生成招募方案' : '无权限'}>
              <Button
                type="text"
                size="small"
                icon={<FileTextOutlined />}
                disabled={!canEdit}
                onClick={() => handleGeneratePlan(record)}
              />
            </Tooltip>
          </Space>
        );
      },
    },
  ];

  const handleTableChange: TableProps<Project>['onChange'] = (pagination, _, sorter) => {
    setPagination(pagination);
    const singleSorter = Array.isArray(sorter) ? sorter[0] : sorter;
    if (singleSorter?.field && singleSorter?.order) {
      setSorter({
        field: singleSorter.field as string,
        order: singleSorter.order as string,
      });
    } else {
      setSorter(null);
    }
  };

  return (
    <div className="animate-slide-up space-y-4">
      <Card className="shadow-sm">
        <div className="flex flex-wrap gap-4 items-end">
          <div className="flex-1 min-w-64">
            <label className="block text-sm font-medium text-gray-700 mb-1">项目名称/编码</label>
            <Input
              placeholder="搜索项目名称或编码"
              prefix={<SearchOutlined className="text-gray-400" />}
              value={filters.name}
              onChange={(e) => setFilters({ ...filters, name: e.target.value })}
              allowClear
            />
          </div>
          <div className="w-40">
            <label className="block text-sm font-medium text-gray-700 mb-1">项目状态</label>
            <Select
              placeholder="全部状态"
              value={filters.status}
              onChange={(value) => setFilters({ ...filters, status: value })}
              allowClear
              className="w-full"
            >
              <Option value="draft">草稿</Option>
              <Option value="recruiting">招募中</Option>
              <Option value="active">进行中</Option>
              <Option value="suspended">暂停</Option>
              <Option value="completed">已完成</Option>
            </Select>
          </div>
          <div className="w-32">
            <label className="block text-sm font-medium text-gray-700 mb-1">试验分期</label>
            <Select
              placeholder="全部分期"
              value={filters.phase}
              onChange={(value) => setFilters({ ...filters, phase: value })}
              allowClear
              className="w-full"
            >
              <Option value="I">I期</Option>
              <Option value="II">II期</Option>
              <Option value="III">III期</Option>
              <Option value="IV">IV期</Option>
            </Select>
          </div>
          <div className="w-64">
            <label className="block text-sm font-medium text-gray-700 mb-1">时间范围</label>
            <RangePicker
              value={filters.dateRange}
              onChange={(dates) => setFilters({ ...filters, dateRange: dates as [dayjs.Dayjs, dayjs.Dayjs] | null })}
              className="w-full"
            />
          </div>
          <Space>
            <Button icon={<ReloadOutlined />} onClick={handleReset}>
              重置
            </Button>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={() => {
                setEditingProject(null);
                setModalOpen(true);
              }}
              disabled={!canEditProject(currentUser, { id: '', sites: [] } as Project)}
            >
              新建项目
            </Button>
          </Space>
        </div>
      </Card>

      <Card className="shadow-sm">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-semibold text-gray-800">项目列表</h2>
          <span className="text-sm text-gray-500">
            共 <span className="font-medium text-blue-600">{filteredProjects.length}</span> 个项目
          </span>
        </div>
        <Table
          columns={columns}
          dataSource={filteredProjects}
          rowKey="id"
          pagination={pagination}
          onChange={handleTableChange}
          scroll={{ x: 1400 }}
          size="middle"
        />
      </Card>

      <ProjectModal
        open={modalOpen}
        onCancel={() => {
          setModalOpen(false);
          setEditingProject(null);
        }}
        onSubmit={editingProject ? handleEditProject : handleCreateProject}
        initialValues={editingProject}
      />
    </div>
  );
};

export default ProjectList;
