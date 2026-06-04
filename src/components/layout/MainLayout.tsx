import React, { useState, useEffect } from 'react';
import { Layout, Menu, Avatar, Dropdown, Badge, Button, Space } from 'antd';
import {
  HomeOutlined,
  ProjectOutlined,
  UserOutlined,
  MedicineBoxOutlined,
  FileTextOutlined,
  AlertOutlined,
  BarChartOutlined,
  SettingOutlined,
  LogoutOutlined,
  BellOutlined,
  MenuUnfoldOutlined,
  MenuFoldOutlined,
} from '@ant-design/icons';
import type { MenuProps } from 'antd';
import { useNavigate, useLocation, Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';
import { useCRFStore } from '../../store/useCRFStore';
import { useAEStore } from '../../store/useAEStore';
import { canAccessRoute, getRoleText } from '../../utils/permission';
import { formatDateTime } from '../../utils/format';

const { Header, Sider, Content } = Layout;

const MainLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser, logout, isAuthenticated } = useAuthStore();
  const { getPendingQueriesCount } = useCRFStore();
  const { getSeriousAECount } = useAEStore();

  useEffect(() => {
    useCRFStore.getState().fetchCRFData();
    useAEStore.getState().fetchAdverseEvents();
  }, []);

  if (!isAuthenticated || !currentUser) {
    return <Navigate to="/login" replace />;
  }

  if (!canAccessRoute(currentUser, location.pathname)) {
    return <Navigate to="/dashboard" replace />;
  }

  const menuItems: MenuProps['items'] = [
    {
      key: '/dashboard',
      icon: <HomeOutlined />,
      label: '首页大屏',
      onClick: () => navigate('/dashboard'),
    },
    {
      key: '/projects',
      icon: <ProjectOutlined />,
      label: '项目管理',
      onClick: () => navigate('/projects'),
    },
    {
      key: '/subjects',
      icon: <UserOutlined />,
      label: '受试者管理',
      onClick: () => navigate('/subjects'),
    },
    {
      key: '/drugs',
      icon: <MedicineBoxOutlined />,
      label: '药物管理',
      onClick: () => navigate('/drugs'),
    },
    {
      key: '/crf',
      icon: <FileTextOutlined />,
      label: 'CRF数据',
      onClick: () => navigate('/crf'),
    },
    {
      key: '/adverse-events',
      icon: <AlertOutlined />,
      label: '不良事件',
      onClick: () => navigate('/adverse-events'),
    },
    {
      key: '/reports',
      icon: <BarChartOutlined />,
      label: '报表中心',
      onClick: () => navigate('/reports'),
    },
    {
      key: '/system',
      icon: <SettingOutlined />,
      label: '系统管理',
      onClick: () => navigate('/system'),
      disabled: currentUser.role !== 'admin',
    },
  ];

  const filteredMenuItems = menuItems.filter(item => {
    if (!item) return false;
    const key = item.key as string;
    return canAccessRoute(currentUser, key);
  });

  const userMenuItems: MenuProps['items'] = [
    {
      key: 'profile',
      label: (
        <div className="px-2 py-1">
          <div className="font-medium">{currentUser.name}</div>
          <div className="text-sm text-gray-500">{getRoleText(currentUser.role)}</div>
          <div className="text-xs text-gray-400">{currentUser.email}</div>
        </div>
      ),
      disabled: true,
    },
    { type: 'divider' },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: '退出登录',
      onClick: () => {
        logout();
        navigate('/login');
      },
    },
  ];

  const notificationCount = getPendingQueriesCount() + getSeriousAECount();

  return (
    <Layout className="min-h-screen">
      <Sider
        trigger={null}
        collapsible
        collapsed={collapsed}
        theme="light"
        className="border-r border-gray-200 shadow-sm"
        width={240}
      >
        <div className="h-16 flex items-center justify-center border-b border-gray-200">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-gradient-to-br from-primary-500 to-primary-600 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-sm">CT</span>
            </div>
            {!collapsed && (
              <span className="font-bold text-lg text-gray-800">临床试验管理</span>
            )}
          </div>
        </div>
        <Menu
          mode="inline"
          selectedKeys={[location.pathname]}
          items={filteredMenuItems}
          className="h-full border-r-0 pt-4"
          style={{ height: 'calc(100% - 64px)' }}
        />
      </Sider>
      <Layout>
        <Header className="bg-white border-b border-gray-200 px-6 flex items-center justify-between h-16">
          <div className="flex items-center gap-4">
            <Button
              type="text"
              icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setCollapsed(!collapsed)}
              className="hover:bg-gray-100"
            />
            <div className="text-sm text-gray-500">
              最后更新：{formatDateTime(new Date().toISOString())}
            </div>
          </div>
          <div className="flex items-center gap-4">
            <Badge count={notificationCount} offset={[0, 2]} size="small">
              <Button
                type="text"
                icon={<BellOutlined className="text-lg text-gray-600" />}
                className="hover:bg-gray-100 relative"
              />
            </Badge>
            <Dropdown menu={{ items: userMenuItems }} placement="bottomRight" arrow>
              <div className="flex items-center gap-3 cursor-pointer hover:bg-gray-50 px-3 py-1.5 rounded-lg transition-colors">
                <Avatar
                  size={36}
                  className="bg-gradient-to-br from-primary-500 to-primary-600"
                  icon={<UserOutlined />}
                />
                {!collapsed && (
                  <div className="text-left">
                    <div className="font-medium text-gray-800 text-sm">{currentUser.name}</div>
                    <div className="text-xs text-gray-500">{getRoleText(currentUser.role)}</div>
                  </div>
                )}
              </div>
            </Dropdown>
          </div>
        </Header>
        <Content className="bg-gray-50 p-6 overflow-auto">
          <div className="animate-slide-up">
            <Outlet />
          </div>
        </Content>
      </Layout>
    </Layout>
  );
};

export default MainLayout;
