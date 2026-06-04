import React, { useState, useMemo } from 'react';
import {
  Tabs,
  Table,
  Button,
  Input,
  Select,
  DatePicker,
  Space,
  Tag,
  Card,
  Modal,
  Form,
  Switch,
  InputNumber,
  Checkbox,
  Row,
  Col,
  message,
  Result,
  Typography,
  Tooltip,
  Divider,
} from 'antd';
import {
  PlusOutlined,
  SearchOutlined,
  EditOutlined,
  KeyOutlined,
  LockOutlined,
  UnlockOutlined,
  ExportOutlined,
  UserOutlined,
  SafetyOutlined,
  SettingOutlined,
  FileTextOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import type { ColumnsType, TableProps } from 'antd/es/table';
import type { CheckboxChangeEvent } from 'antd/es/checkbox';
import type { User, UserRole } from '../../types';
import { useAuthStore } from '../../store/useAuthStore';
import { mockUsers, mockProjects } from '../../mock/data';
import { formatDate, formatDateTime, getRoleText, USER_ROLE_MAP } from '../../utils/format';
import { exportToExcel, type ExcelColumn } from '../../utils/export';
import dayjs from 'dayjs';

const { Title, Text } = Typography;
const { Option } = Select;
const { RangePicker } = DatePicker;
const { TabPane } = Tabs;

type OperationType = 'login' | 'create' | 'edit' | 'delete' | 'export';

interface SystemLog {
  id: string;
  time: string;
  user: string;
  type: OperationType;
  content: string;
  ip: string;
  status: 'success' | 'failed';
}

interface PermissionCategory {
  key: string;
  label: string;
  permissions: { key: string; label: string }[];
}

interface RolePermissions {
  [role: string]: string[];
}

interface SystemRules {
  baselineDiffThreshold: number;
  queryReplyTimeLimit: number;
  timeoutReminderInterval: number;
  stockWarningThreshold: number;
  expiryWarningThreshold: number;
  dashboardRefreshInterval: number;
  autoRefreshEnabled: boolean;
}

const PERMISSION_CATEGORIES: PermissionCategory[] = [
  {
    key: 'project',
    label: '项目管理',
    permissions: [
      { key: 'project:view', label: '查看项目' },
      { key: 'project:create', label: '创建项目' },
      { key: 'project:edit', label: '编辑项目' },
      { key: 'project:delete', label: '删除项目' },
    ],
  },
  {
    key: 'subject',
    label: '受试者管理',
    permissions: [
      { key: 'subject:view', label: '查看受试者' },
      { key: 'subject:create', label: '创建受试者' },
      { key: 'subject:edit', label: '编辑受试者' },
      { key: 'subject:delete', label: '删除受试者' },
    ],
  },
  {
    key: 'drug',
    label: '药物管理',
    permissions: [
      { key: 'drug:view', label: '查看药物' },
      { key: 'drug:create', label: '入库登记' },
      { key: 'drug:dispense', label: '发药登记' },
      { key: 'drug:manage', label: '库存管理' },
    ],
  },
  {
    key: 'crf',
    label: 'CRF管理',
    permissions: [
      { key: 'crf:view', label: '查看CRF' },
      { key: 'crf:create', label: '填写CRF' },
      { key: 'crf:edit', label: '编辑CRF' },
      { key: 'crf:query', label: '数据质疑' },
    ],
  },
  {
    key: 'ae',
    label: 'AE管理',
    permissions: [
      { key: 'ae:view', label: '查看AE' },
      { key: 'ae:report', label: '报告AE' },
      { key: 'ae:review', label: '审核AE' },
      { key: 'ae:approve', label: '审批SAE' },
    ],
  },
  {
    key: 'report',
    label: '报表查看',
    permissions: [
      { key: 'report:view', label: '查看报表' },
      { key: 'report:export', label: '导出报表' },
    ],
  },
  {
    key: 'system',
    label: '系统管理',
    permissions: [
      { key: 'system:user', label: '用户管理' },
      { key: 'system:role', label: '角色配置' },
      { key: 'system:setting', label: '系统设置' },
      { key: 'system:log', label: '日志查看' },
    ],
  },
];

const DEFAULT_ROLE_PERMISSIONS: RolePermissions = {
  investigator: [
    'project:view',
    'subject:view', 'subject:create', 'subject:edit',
    'drug:view', 'drug:dispense',
    'crf:view', 'crf:create', 'crf:edit',
    'ae:view', 'ae:report',
    'report:view',
  ],
  monitor: [
    'project:view',
    'subject:view',
    'drug:view',
    'crf:view', 'crf:query',
    'ae:view', 'ae:review',
    'report:view', 'report:export',
  ],
  ethics: [
    'project:view',
    'subject:view',
    'ae:view', 'ae:approve',
    'report:view',
  ],
  admin: [
    'project:view', 'project:create', 'project:edit', 'project:delete',
    'subject:view', 'subject:create', 'subject:edit', 'subject:delete',
    'drug:view', 'drug:create', 'drug:dispense', 'drug:manage',
    'crf:view', 'crf:create', 'crf:edit', 'crf:query',
    'ae:view', 'ae:report', 'ae:review', 'ae:approve',
    'report:view', 'report:export',
    'system:user', 'system:role', 'system:setting', 'system:log',
  ],
};

const DEFAULT_SYSTEM_RULES: SystemRules = {
  baselineDiffThreshold: 20,
  queryReplyTimeLimit: 48,
  timeoutReminderInterval: 12,
  stockWarningThreshold: 30,
  expiryWarningThreshold: 60,
  dashboardRefreshInterval: 10,
  autoRefreshEnabled: true,
};

const generateMockLogs = (): SystemLog[] => {
  const types: OperationType[] = ['login', 'create', 'edit', 'delete', 'export'];
  const users = ['张医生', '李监查员', '王伦理委员', '赵管理员'];
  const contents = [
    '用户登录系统',
    '创建新项目',
    '更新受试者信息',
    '删除CRF记录',
    '导出项目报表',
    '修改用户权限',
    '新增药物入库',
    '报告不良事件',
    '审核数据质疑',
    '重置用户密码',
  ];
  const statuses: ('success' | 'failed')[] = ['success', 'success', 'success', 'success', 'failed'];

  return Array.from({ length: 50 }, (_, i) => ({
    id: `log-${String(i + 1).padStart(4, '0')}`,
    time: dayjs().subtract(i, 'hour').toISOString(),
    user: users[Math.floor(Math.random() * users.length)],
    type: types[Math.floor(Math.random() * types.length)],
    content: contents[Math.floor(Math.random() * contents.length)],
    ip: `192.168.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`,
    status: statuses[Math.floor(Math.random() * statuses.length)],
  }));
};

const mockLogs = generateMockLogs();

const getRoleTag = (role: UserRole) => {
  const config = USER_ROLE_MAP[role];
  return <Tag color={config.color}>{config.label}</Tag>;
};

const getStatusTag = (status: 'active' | 'disabled') => {
  return status === 'active' ? (
    <Tag color="success">启用</Tag>
  ) : (
    <Tag color="default">禁用</Tag>
  );
};

const getOperationTypeTag = (type: OperationType) => {
  const config: Record<OperationType, { color: string; label: string }> = {
    login: { color: 'blue', label: '登录' },
    create: { color: 'green', label: '创建' },
    edit: { color: 'orange', label: '编辑' },
    delete: { color: 'red', label: '删除' },
    export: { color: 'purple', label: '导出' },
  };
  const { color, label } = config[type];
  return <Tag color={color}>{label}</Tag>;
};

const getLogStatusTag = (status: 'success' | 'failed') => {
  return status === 'success' ? (
    <Tag color="success">成功</Tag>
  ) : (
    <Tag color="error">失败</Tag>
  );
};

const SystemManagement: React.FC = () => {
  const { currentUser, hasPermission } = useAuthStore();
  const isAdmin = hasPermission(['admin']);

  const [users, setUsers] = useState<User[]>(mockUsers);
  const [logs] = useState<SystemLog[]>(mockLogs);
  const [rolePermissions, setRolePermissions] = useState<RolePermissions>(DEFAULT_ROLE_PERMISSIONS);
  const [systemRules, setSystemRules] = useState<SystemRules>(DEFAULT_SYSTEM_RULES);

  const [userFilters, setUserFilters] = useState({
    name: '',
    email: '',
    role: undefined as UserRole | undefined,
  });
  const [logFilters, setLogFilters] = useState({
    timeRange: null as [dayjs.Dayjs, dayjs.Dayjs] | null,
    user: '',
    type: undefined as OperationType | undefined,
  });

  const [userModalOpen, setUserModalOpen] = useState(false);
  const [resetPasswordModalOpen, setResetPasswordModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [resetUserId, setResetUserId] = useState<string | null>(null);

  const [userForm] = Form.useForm();
  const [passwordForm] = Form.useForm();

  const [userPagination, setUserPagination] = useState<TableProps<User>['pagination']>({
    current: 1,
    pageSize: 10,
    showSizeChanger: true,
    showQuickJumper: true,
    showTotal: (total) => `共 ${total} 条记录`,
  });
  const [logPagination, setLogPagination] = useState<TableProps<SystemLog>['pagination']>({
    current: 1,
    pageSize: 10,
    showSizeChanger: true,
    showQuickJumper: true,
    showTotal: (total) => `共 ${total} 条记录`,
  });

  const filteredUsers = useMemo(() => {
    return users.filter((user) => {
      if (userFilters.name && !user.name.toLowerCase().includes(userFilters.name.toLowerCase())) {
        return false;
      }
      if (userFilters.email && !user.email.toLowerCase().includes(userFilters.email.toLowerCase())) {
        return false;
      }
      if (userFilters.role && user.role !== userFilters.role) {
        return false;
      }
      return true;
    });
  }, [users, userFilters]);

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      if (logFilters.timeRange && logFilters.timeRange[0] && logFilters.timeRange[1]) {
        const logTime = dayjs(log.time);
        if (logTime.isBefore(logFilters.timeRange[0].startOf('day')) || 
            logTime.isAfter(logFilters.timeRange[1].endOf('day'))) {
          return false;
        }
      }
      if (logFilters.user && !log.user.includes(logFilters.user)) {
        return false;
      }
      if (logFilters.type && log.type !== logFilters.type) {
        return false;
      }
      return true;
    });
  }, [logs, logFilters]);

  const handleOpenAddUser = () => {
    setEditingUser(null);
    userForm.resetFields();
    setUserModalOpen(true);
  };

  const handleOpenEditUser = (user: User) => {
    setEditingUser(user);
    userForm.setFieldsValue({
      name: user.name,
      email: user.email,
      role: user.role,
      siteIds: user.siteIds,
      projectIds: user.projectIds,
    });
    setUserModalOpen(true);
  };

  const handleOpenResetPassword = (userId: string) => {
    setResetUserId(userId);
    passwordForm.resetFields();
    setResetPasswordModalOpen(true);
  };

  const handleToggleUserStatus = (user: User) => {
    const newStatus = user.status === 'active' ? 'disabled' : 'active';
    setUsers(users.map((u) =>
      u.id === user.id ? { ...u, status: newStatus } : u
    ));
    message.success(`用户已${newStatus === 'active' ? '启用' : '禁用'}`);
  };

  const handleUserModalSubmit = () => {
    userForm.validateFields().then((values) => {
      if (editingUser) {
        setUsers(users.map((u) =>
          u.id === editingUser.id ? { ...u, ...values } : u
        ));
        message.success('用户信息更新成功');
      } else {
        const newUser: User = {
          id: `u${String(users.length + 1).padStart(3, '0')}`,
          ...values,
          status: 'active',
          createdAt: new Date().toISOString(),
        };
        setUsers([...users, newUser]);
        message.success('用户创建成功');
      }
      setUserModalOpen(false);
      setEditingUser(null);
    });
  };

  const handleResetPasswordSubmit = () => {
    passwordForm.validateFields().then((values) => {
      if (values.password !== values.confirmPassword) {
        message.error('两次输入的密码不一致');
        return;
      }
      message.success('密码重置成功');
      setResetPasswordModalOpen(false);
      setResetUserId(null);
    });
  };

  const handlePermissionChange = (role: UserRole, permissionKey: string, checked: boolean) => {
    setRolePermissions((prev) => {
      const currentPermissions = prev[role] || [];
      const newPermissions = checked
        ? [...currentPermissions, permissionKey]
        : currentPermissions.filter((p) => p !== permissionKey);
      return {
        ...prev,
        [role]: newPermissions,
      };
    });
  };

  const handleCategoryPermissionChange = (
    role: UserRole,
    category: PermissionCategory,
    e: CheckboxChangeEvent
  ) => {
    const checked = e.target.checked;
    const permissionKeys = category.permissions.map((p) => p.key);

    setRolePermissions((prev) => {
      const currentPermissions = prev[role] || [];
      const newPermissions = checked
        ? [...new Set([...currentPermissions, ...permissionKeys])]
        : currentPermissions.filter((p) => !permissionKeys.includes(p));
      return {
        ...prev,
        [role]: newPermissions,
      };
    });
  };

  const isCategoryAllChecked = (role: UserRole, category: PermissionCategory) => {
    const permissions = rolePermissions[role] || [];
    return category.permissions.every((p) => permissions.includes(p.key));
  };

  const isCategoryIndeterminate = (role: UserRole, category: PermissionCategory) => {
    const permissions = rolePermissions[role] || [];
    const checkedCount = category.permissions.filter((p) => permissions.includes(p.key)).length;
    return checkedCount > 0 && checkedCount < category.permissions.length;
  };

  const handleSavePermissions = () => {
    message.success('权限配置保存成功');
  };

  const handleSaveSystemRules = () => {
    message.success('系统设置保存成功');
  };

  const handleExportLogs = () => {
    const columns: ExcelColumn<SystemLog>[] = [
      { key: 'time', title: '时间', width: 20, render: (value) => formatDateTime(value) },
      { key: 'user', title: '操作用户', width: 12 },
      { key: 'type', title: '操作类型', width: 10 },
      { key: 'content', title: '操作内容', width: 30 },
      { key: 'ip', title: 'IP地址', width: 15 },
      { key: 'status', title: '状态', width: 10, render: (value) => value === 'success' ? '成功' : '失败' },
    ];
    exportToExcel(filteredLogs, columns, '系统日志', '日志');
  };

  const handleResetUserFilters = () => {
    setUserFilters({ name: '', email: '', role: undefined });
  };

  const handleResetLogFilters = () => {
    setLogFilters({ timeRange: null, user: '', type: undefined });
  };

  const userColumns: ColumnsType<User> = [
    {
      title: '姓名',
      dataIndex: 'name',
      key: 'name',
      width: 120,
      render: (text: string) => (
        <div className="flex items-center gap-2">
          <UserOutlined className="text-gray-400" />
          <span>{text}</span>
        </div>
      ),
    },
    {
      title: '邮箱',
      dataIndex: 'email',
      key: 'email',
      width: 220,
    },
    {
      title: '角色',
      dataIndex: 'role',
      key: 'role',
      width: 100,
      render: (role: UserRole) => getRoleTag(role),
    },
    {
      title: '所属中心',
      dataIndex: 'siteIds',
      key: 'siteIds',
      width: 180,
      render: (siteIds?: string[]) => {
        if (!siteIds || siteIds.length === 0) return '-';
        const siteNames = siteIds.map((id) => {
          const project = mockProjects.find((p) => p.sites.some((s) => s.id === id));
          const site = project?.sites.find((s) => s.id === id);
          return site?.name || id;
        });
        return siteNames.join(', ');
      },
    },
    {
      title: '负责项目',
      dataIndex: 'projectIds',
      key: 'projectIds',
      width: 200,
      render: (projectIds?: string[]) => {
        if (!projectIds || projectIds.length === 0) return '-';
        const projectNames = projectIds.map((id) => {
          const project = mockProjects.find((p) => p.id === id);
          return project?.code || id;
        });
        return (
          <Space wrap size={4}>
            {projectNames.map((name, i) => (
              <Tag key={i} color="blue" style={{ margin: 2 }}>{name}</Tag>
            ))}
          </Space>
        );
      },
    },
    {
      title: '创建时间',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 160,
      render: (date: string) => formatDate(date),
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 80,
      render: (status: 'active' | 'disabled') => getStatusTag(status),
    },
    {
      title: '操作',
      key: 'actions',
      width: 180,
      fixed: 'right',
      render: (_, record) => (
        <Space size="small">
          <Tooltip title="编辑">
            <Button
              type="text"
              size="small"
              icon={<EditOutlined />}
              onClick={() => handleOpenEditUser(record)}
            />
          </Tooltip>
          <Tooltip title="重置密码">
            <Button
              type="text"
              size="small"
              icon={<KeyOutlined />}
              onClick={() => handleOpenResetPassword(record.id)}
            />
          </Tooltip>
          <Tooltip title={record.status === 'active' ? '禁用' : '启用'}>
            <Button
              type="text"
              size="small"
              icon={record.status === 'active' ? <LockOutlined /> : <UnlockOutlined />}
              onClick={() => handleToggleUserStatus(record)}
            />
          </Tooltip>
        </Space>
      ),
    },
  ];

  const logColumns: ColumnsType<SystemLog> = [
    {
      title: '时间',
      dataIndex: 'time',
      key: 'time',
      width: 180,
      render: (date: string) => formatDateTime(date),
      sorter: (a, b) => dayjs(a.time).valueOf() - dayjs(b.time).valueOf(),
      defaultSortOrder: 'descend',
    },
    {
      title: '操作用户',
      dataIndex: 'user',
      key: 'user',
      width: 120,
    },
    {
      title: '操作类型',
      dataIndex: 'type',
      key: 'type',
      width: 100,
      render: (type: OperationType) => getOperationTypeTag(type),
    },
    {
      title: '操作内容',
      dataIndex: 'content',
      key: 'content',
      minWidth: 250,
      ellipsis: true,
    },
    {
      title: 'IP地址',
      dataIndex: 'ip',
      key: 'ip',
      width: 140,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 80,
      render: (status: 'success' | 'failed') => getLogStatusTag(status),
    },
  ];

  if (!isAdmin) {
    return (
      <div className="animate-slide-up">
        <Card>
          <Result
            status="403"
            title="无权限访问"
            subTitle="抱歉，您没有权限访问此页面。系统管理功能仅对管理员开放。"
            extra={
              <Button type="primary" onClick={() => window.history.back()}>
                返回上一页
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  return (
    <div className="animate-slide-up space-y-4" style={{ fontFamily: "'Noto Sans SC', sans-serif" }}>
      <Card className="shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <SettingOutlined className="text-2xl text-blue-600" />
            <Title level={3} style={{ margin: 0 }}>系统管理</Title>
          </div>
          <Text type="secondary">
            当前登录：<span className="font-medium text-gray-700">{currentUser?.name}</span>
            <Tag color="red" className="ml-2">管理员</Tag>
          </Text>
        </div>

        <Tabs defaultActiveKey="users" size="large">
          <TabPane
            tab={
              <span className="flex items-center gap-2">
                <UserOutlined />
                用户管理
              </span>
            }
            key="users"
          >
            <div className="space-y-4">
              <Card className="shadow-sm border-0" style={{ background: '#fafafa' }}>
                <div className="flex flex-wrap gap-4 items-end">
                  <div className="flex-1 min-w-48">
                    <label className="block text-sm font-medium text-gray-700 mb-1">姓名</label>
                    <Input
                      placeholder="输入用户姓名"
                      prefix={<SearchOutlined className="text-gray-400" />}
                      value={userFilters.name}
                      onChange={(e) => setUserFilters({ ...userFilters, name: e.target.value })}
                      allowClear
                    />
                  </div>
                  <div className="flex-1 min-w-48">
                    <label className="block text-sm font-medium text-gray-700 mb-1">邮箱</label>
                    <Input
                      placeholder="输入用户邮箱"
                      prefix={<SearchOutlined className="text-gray-400" />}
                      value={userFilters.email}
                      onChange={(e) => setUserFilters({ ...userFilters, email: e.target.value })}
                      allowClear
                    />
                  </div>
                  <div className="w-40">
                    <label className="block text-sm font-medium text-gray-700 mb-1">角色</label>
                    <Select
                      placeholder="全部角色"
                      value={userFilters.role}
                      onChange={(value) => setUserFilters({ ...userFilters, role: value })}
                      allowClear
                      className="w-full"
                    >
                      <Option value="investigator">研究者</Option>
                      <Option value="monitor">监查员</Option>
                      <Option value="ethics">伦理委员</Option>
                      <Option value="admin">管理员</Option>
                    </Select>
                  </div>
                  <Space>
                    <Button icon={<ReloadOutlined />} onClick={handleResetUserFilters}>
                      重置
                    </Button>
                    <Button
                      type="primary"
                      icon={<PlusOutlined />}
                      onClick={handleOpenAddUser}
                    >
                      新增用户
                    </Button>
                  </Space>
                </div>
              </Card>

              <Card className="shadow-sm">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold text-gray-800">用户列表</h3>
                  <Text type="secondary">
                    共 <span className="font-medium text-blue-600">{filteredUsers.length}</span> 个用户
                  </Text>
                </div>
                <Table
                  columns={userColumns}
                  dataSource={filteredUsers}
                  rowKey="id"
                  pagination={userPagination}
                  onChange={(pagination) => setUserPagination(pagination)}
                  scroll={{ x: 1200 }}
                  size="middle"
                />
              </Card>
            </div>
          </TabPane>

          <TabPane
            tab={
              <span className="flex items-center gap-2">
                <SafetyOutlined />
                角色权限配置
              </span>
            }
            key="roles"
          >
            <div className="space-y-4">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold text-gray-800">角色权限配置</h3>
                <Button type="primary" onClick={handleSavePermissions}>
                  保存权限配置
                </Button>
              </div>

              <Row gutter={[16, 16]}>
                {(['investigator', 'monitor', 'ethics', 'admin'] as UserRole[]).map((role) => (
                  <Col xs={24} lg={12} key={role}>
                    <Card
                      title={
                        <div className="flex items-center gap-2">
                          {getRoleTag(role)}
                          <span className="text-base font-medium">{getRoleText(role)}</span>
                        </div>
                      }
                      className="shadow-sm h-full"
                    >
                      <div className="space-y-4">
                        {PERMISSION_CATEGORIES.map((category) => (
                          <div key={category.key}>
                            <div className="flex items-center gap-2 mb-2">
                              <Checkbox
                                checked={isCategoryAllChecked(role, category)}
                                indeterminate={isCategoryIndeterminate(role, category)}
                                onChange={(e) => handleCategoryPermissionChange(role, category, e)}
                              >
                                <span className="font-medium text-gray-700">{category.label}</span>
                              </Checkbox>
                            </div>
                            <div className="pl-6 grid grid-cols-2 gap-2">
                              {category.permissions.map((permission) => (
                                <Checkbox
                                  key={permission.key}
                                  checked={(rolePermissions[role] || []).includes(permission.key)}
                                  onChange={(e) =>
                                    handlePermissionChange(role, permission.key, e.target.checked)
                                  }
                                >
                                  {permission.label}
                                </Checkbox>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </Card>
                  </Col>
                ))}
              </Row>
            </div>
          </TabPane>

          <TabPane
            tab={
              <span className="flex items-center gap-2">
                <SettingOutlined />
                系统规则设置
              </span>
            }
            key="rules"
          >
            <div className="space-y-4">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold text-gray-800">系统规则设置</h3>
                <Button type="primary" onClick={handleSaveSystemRules}>
                  保存设置
                </Button>
              </div>

              <Row gutter={[16, 16]}>
                <Col xs={24} xl={12}>
                  <Card
                    title={
                      <div className="flex items-center gap-2">
                        <FileTextOutlined className="text-blue-500" />
                        <span>数据质疑规则</span>
                      </div>
                    }
                    className="shadow-sm"
                  >
                    <div className="space-y-6 py-2">
                      <div className="flex items-center justify-between">
                        <div>
                          <Text strong>基线差异阈值</Text>
                          <div className="text-sm text-gray-500">CRF数据与基线差异超过此阈值时自动发起质疑</div>
                        </div>
                        <InputNumber
                          min={1}
                          max={100}
                          value={systemRules.baselineDiffThreshold}
                          onChange={(value) =>
                            setSystemRules({ ...systemRules, baselineDiffThreshold: value || 20 })
                          }
                          addonAfter="%"
                          style={{ width: 120 }}
                        />
                      </div>
                      <Divider style={{ margin: 0 }} />
                      <div className="flex items-center justify-between">
                        <div>
                          <Text strong>质疑回复时限</Text>
                          <div className="text-sm text-gray-500">数据质疑需要在此时间内回复</div>
                        </div>
                        <InputNumber
                          min={1}
                          max={168}
                          value={systemRules.queryReplyTimeLimit}
                          onChange={(value) =>
                            setSystemRules({ ...systemRules, queryReplyTimeLimit: value || 48 })
                          }
                          addonAfter="小时"
                          style={{ width: 120 }}
                        />
                      </div>
                      <Divider style={{ margin: 0 }} />
                      <div className="flex items-center justify-between">
                        <div>
                          <Text strong>超时提醒间隔</Text>
                          <div className="text-sm text-gray-500">质疑超时时，每隔多久发送一次提醒</div>
                        </div>
                        <InputNumber
                          min={1}
                          max={48}
                          value={systemRules.timeoutReminderInterval}
                          onChange={(value) =>
                            setSystemRules({ ...systemRules, timeoutReminderInterval: value || 12 })
                          }
                          addonAfter="小时"
                          style={{ width: 120 }}
                        />
                      </div>
                    </div>
                  </Card>
                </Col>

                <Col xs={24} xl={12}>
                  <Card
                    title={
                      <div className="flex items-center gap-2">
                        <SafetyOutlined className="text-orange-500" />
                        <span>药物预警规则</span>
                      </div>
                    }
                    className="shadow-sm"
                  >
                    <div className="space-y-6 py-2">
                      <div className="flex items-center justify-between">
                        <div>
                          <Text strong>库存预警阈值</Text>
                          <div className="text-sm text-gray-500">药物库存低于此天数用量时触发预警</div>
                        </div>
                        <InputNumber
                          min={1}
                          max={365}
                          value={systemRules.stockWarningThreshold}
                          onChange={(value) =>
                            setSystemRules({ ...systemRules, stockWarningThreshold: value || 30 })
                          }
                          addonAfter="天用量"
                          style={{ width: 140 }}
                        />
                      </div>
                      <Divider style={{ margin: 0 }} />
                      <div className="flex items-center justify-between">
                        <div>
                          <Text strong>有效期预警阈值</Text>
                          <div className="text-sm text-gray-500">药物有效期小于此天数时触发预警</div>
                        </div>
                        <InputNumber
                          min={1}
                          max={365}
                          value={systemRules.expiryWarningThreshold}
                          onChange={(value) =>
                            setSystemRules({ ...systemRules, expiryWarningThreshold: value || 60 })
                          }
                          addonAfter="天"
                          style={{ width: 120 }}
                        />
                      </div>
                    </div>
                  </Card>
                </Col>

                <Col xs={24}>
                  <Card
                    title={
                      <div className="flex items-center gap-2">
                        <ReloadOutlined className="text-green-500" />
                        <span>自动刷新设置</span>
                      </div>
                    }
                    className="shadow-sm"
                  >
                    <div className="space-y-6 py-2">
                      <div className="flex items-center justify-between">
                        <div>
                          <Text strong>启用自动刷新</Text>
                          <div className="text-sm text-gray-500">大屏数据是否自动刷新</div>
                        </div>
                        <Switch
                          checked={systemRules.autoRefreshEnabled}
                          onChange={(checked) =>
                            setSystemRules({ ...systemRules, autoRefreshEnabled: checked })
                          }
                        />
                      </div>
                      <Divider style={{ margin: 0 }} />
                      <div className="flex items-center justify-between">
                        <div>
                          <Text strong>大屏默认刷新间隔</Text>
                          <div className="text-sm text-gray-500">大屏数据自动刷新的时间间隔</div>
                        </div>
                        <InputNumber
                          min={5}
                          max={300}
                          value={systemRules.dashboardRefreshInterval}
                          onChange={(value) =>
                            setSystemRules({ ...systemRules, dashboardRefreshInterval: value || 10 })
                          }
                          addonAfter="秒"
                          style={{ width: 120 }}
                          disabled={!systemRules.autoRefreshEnabled}
                        />
                      </div>
                    </div>
                  </Card>
                </Col>
              </Row>
            </div>
          </TabPane>

          <TabPane
            tab={
              <span className="flex items-center gap-2">
                <FileTextOutlined />
                系统日志
              </span>
            }
            key="logs"
          >
            <div className="space-y-4">
              <Card className="shadow-sm border-0" style={{ background: '#fafafa' }}>
                <div className="flex flex-wrap gap-4 items-end">
                  <div className="w-64">
                    <label className="block text-sm font-medium text-gray-700 mb-1">时间范围</label>
                    <RangePicker
                      value={logFilters.timeRange}
                      onChange={(dates) =>
                        setLogFilters({
                          ...logFilters,
                          timeRange: dates as [dayjs.Dayjs, dayjs.Dayjs] | null,
                        })
                      }
                      className="w-full"
                      showTime
                    />
                  </div>
                  <div className="w-40">
                    <label className="block text-sm font-medium text-gray-700 mb-1">操作用户</label>
                    <Input
                      placeholder="输入用户名"
                      prefix={<SearchOutlined className="text-gray-400" />}
                      value={logFilters.user}
                      onChange={(e) => setLogFilters({ ...logFilters, user: e.target.value })}
                      allowClear
                    />
                  </div>
                  <div className="w-36">
                    <label className="block text-sm font-medium text-gray-700 mb-1">操作类型</label>
                    <Select
                      placeholder="全部类型"
                      value={logFilters.type}
                      onChange={(value) => setLogFilters({ ...logFilters, type: value })}
                      allowClear
                      className="w-full"
                    >
                      <Option value="login">登录</Option>
                      <Option value="create">创建</Option>
                      <Option value="edit">编辑</Option>
                      <Option value="delete">删除</Option>
                      <Option value="export">导出</Option>
                    </Select>
                  </div>
                  <Space>
                    <Button icon={<ReloadOutlined />} onClick={handleResetLogFilters}>
                      重置
                    </Button>
                    <Button
                      type="primary"
                      icon={<ExportOutlined />}
                      onClick={handleExportLogs}
                    >
                      导出日志
                    </Button>
                  </Space>
                </div>
              </Card>

              <Card className="shadow-sm">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold text-gray-800">系统日志</h3>
                  <Text type="secondary">
                    共 <span className="font-medium text-blue-600">{filteredLogs.length}</span> 条日志
                  </Text>
                </div>
                <Table
                  columns={logColumns}
                  dataSource={filteredLogs}
                  rowKey="id"
                  pagination={logPagination}
                  onChange={(pagination) => setLogPagination(pagination)}
                  scroll={{ x: 900 }}
                  size="middle"
                />
              </Card>
            </div>
          </TabPane>
        </Tabs>
      </Card>

      <Modal
        title={editingUser ? '编辑用户' : '新增用户'}
        open={userModalOpen}
        onCancel={() => {
          setUserModalOpen(false);
          setEditingUser(null);
        }}
        footer={[
          <Button
            key="cancel"
            onClick={() => {
              setUserModalOpen(false);
              setEditingUser(null);
            }}
          >
            取消
          </Button>,
          <Button key="submit" type="primary" onClick={handleUserModalSubmit}>
            确定
          </Button>,
        ]}
        width={560}
      >
        <Form form={userForm} layout="vertical" className="mt-4">
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="name"
                label="姓名"
                rules={[{ required: true, message: '请输入姓名' }]}
              >
                <Input placeholder="请输入姓名" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="email"
                label="邮箱"
                rules={[
                  { required: true, message: '请输入邮箱' },
                  { type: 'email', message: '请输入有效的邮箱地址' },
                ]}
              >
                <Input placeholder="请输入邮箱" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="role"
                label="角色"
                rules={[{ required: true, message: '请选择角色' }]}
              >
                <Select placeholder="请选择角色">
                  <Option value="investigator">研究者</Option>
                  <Option value="monitor">监查员</Option>
                  <Option value="ethics">伦理委员</Option>
                  <Option value="admin">管理员</Option>
                </Select>
              </Form.Item>
            </Col>
            {!editingUser && (
              <Col span={12}>
                <Form.Item
                  name="password"
                  label="初始密码"
                  rules={[
                    { required: true, message: '请输入初始密码' },
                    { min: 6, message: '密码至少6位' },
                  ]}
                >
                  <Input.Password placeholder="请输入初始密码" />
                </Form.Item>
              </Col>
            )}
          </Row>
          <Form.Item
            name="siteIds"
            label="所属中心"
          >
            <Select
              mode="multiple"
              placeholder="请选择所属中心"
              optionFilterProp="children"
            >
              {mockProjects.flatMap((p) =>
                p.sites.map((site) => (
                  <Option key={site.id} value={site.id}>
                    {site.name} ({p.code})
                  </Option>
                ))
              )}
            </Select>
          </Form.Item>
          <Form.Item
            name="projectIds"
            label="负责项目"
          >
            <Select
              mode="multiple"
              placeholder="请选择负责项目"
              optionFilterProp="children"
            >
              {mockProjects.map((project) => (
                <Option key={project.id} value={project.id}>
                  {project.code} - {project.name}
                </Option>
              ))}
            </Select>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="重置密码"
        open={resetPasswordModalOpen}
        onCancel={() => {
          setResetPasswordModalOpen(false);
          setResetUserId(null);
        }}
        footer={[
          <Button
            key="cancel"
            onClick={() => {
              setResetPasswordModalOpen(false);
              setResetUserId(null);
            }}
          >
            取消
          </Button>,
          <Button key="submit" type="primary" onClick={handleResetPasswordSubmit}>
            确定
          </Button>,
        ]}
        width={400}
      >
        <Form form={passwordForm} layout="vertical" className="mt-4">
          <Form.Item
            name="password"
            label="新密码"
            rules={[
              { required: true, message: '请输入新密码' },
              { min: 6, message: '密码至少6位' },
            ]}
          >
            <Input.Password placeholder="请输入新密码" />
          </Form.Item>
          <Form.Item
            name="confirmPassword"
            label="确认密码"
            rules={[
              { required: true, message: '请确认新密码' },
              { min: 6, message: '密码至少6位' },
            ]}
          >
            <Input.Password placeholder="请再次输入新密码" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default SystemManagement;
