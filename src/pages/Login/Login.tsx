import React, { useState } from 'react';
import { Form, Input, Button, Card, Typography, Radio, message, Space, Divider, Alert } from 'antd';
import type { RadioChangeEvent } from 'antd';
import { UserOutlined, LockOutlined, MedicineBoxOutlined, TeamOutlined, EyeOutlined, EyeInvisibleOutlined } from '@ant-design/icons';
import { useNavigate, Navigate } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';
import type { UserRole } from '../../types';
import { getRoleText } from '../../utils/permission';

const { Title, Text } = Typography;

interface LoginFormValues {
  email: string;
  password: string;
  role: UserRole;
}

const demoAccounts: Array<{ role: UserRole; email: string; name: string }> = [
  { role: 'investigator', email: 'zhang.yisheng@hospital.com', name: '张医生' },
  { role: 'monitor', email: 'li.jiancha@cro.com', name: '李监查员' },
  { role: 'ethics', email: 'wang.lunli@irb.com', name: '王伦理委员' },
  { role: 'admin', email: 'zhao.admin@hospital.com', name: '赵管理员' },
];

const Login: React.FC = () => {
  const [form] = Form.useForm<LoginFormValues>();
  const [loading, setLoading] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const navigate = useNavigate();
  const { login, isAuthenticated } = useAuthStore();

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleRoleChange = (e: RadioChangeEvent) => {
    const role = e.target.value as UserRole;
    const account = demoAccounts.find(a => a.role === role);
    if (account) {
      form.setFieldsValue({
        email: account.email,
        password: '123456',
      });
    }
  };

  const handleSubmit = async (values: LoginFormValues) => {
    setLoading(true);
    try {
      const success = await login(values.email, values.password);
      if (success) {
        message.success('登录成功');
        navigate('/dashboard', { replace: true });
      } else {
        message.error('登录失败，请检查邮箱和密码');
      }
    } catch {
      message.error('登录失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = async (account: typeof demoAccounts[0]) => {
    setLoading(true);
    try {
      const success = await login(account.email, '123456');
      if (success) {
        message.success(`已以 ${account.name} 身份登录`);
        navigate('/dashboard', { replace: true });
      } else {
        message.error('登录失败，请稍后重试');
      }
    } catch {
      message.error('登录失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-500 via-primary-600 to-primary-800 flex items-center justify-center p-4">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-20 w-64 h-64 bg-white/10 rounded-full blur-3xl" />
        <div className="absolute bottom-20 right-20 w-96 h-96 bg-primary-300/20 rounded-full blur-3xl" />
        <div className="absolute top-1/2 left-1/4 w-48 h-48 bg-white/5 rounded-full blur-2xl" />
      </div>

      <div className="relative w-full max-w-5xl flex gap-8 items-center">
        <div className="flex-1 hidden lg:block">
          <div className="text-white">
            <div className="flex items-center gap-4 mb-8">
              <div className="w-16 h-16 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
                <MedicineBoxOutlined className="text-4xl" />
              </div>
              <div>
                <Title level={1} className="!text-white !mb-0 !text-4xl">
                  临床试验管理平台
                </Title>
                <Text className="text-white/80 text-lg">Clinical Trial Management System</Text>
              </div>
            </div>

            <div className="space-y-6 mb-8">
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center flex-shrink-0">
                  <TeamOutlined className="text-xl" />
                </div>
                <div>
                  <Title level={4} className="!text-white !mb-1">多角色协同</Title>
                  <Text className="text-white/70">支持研究者、监查员、伦理委员、管理员等多种角色协同工作</Text>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center flex-shrink-0">
                  <MedicineBoxOutlined className="text-xl" />
                </div>
                <div>
                  <Title level={4} className="!text-white !mb-1">全流程管理</Title>
                  <Text className="text-white/70">覆盖项目管理、受试者管理、药物管理、CRF数据采集等全流程</Text>
                </div>
              </div>
            </div>

            <Alert
              type="info"
              showIcon
              message="演示环境"
              description="请选择角色后点击对应演示账号快速登录，或手动输入邮箱密码"
              className="bg-white/10 border-white/20 backdrop-blur-sm text-white"
              style={{
                color: '#fff',
              }}
            />
          </div>
        </div>

        <Card
          className="w-full lg:w-[480px] shadow-2xl backdrop-blur-sm bg-white/95"
          styles={{ body: { padding: '32px' } }}
        >
          <div className="lg:hidden text-center mb-8">
            <div className="w-16 h-16 bg-gradient-to-br from-primary-500 to-primary-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <MedicineBoxOutlined className="text-3xl text-white" />
            </div>
            <Title level={3} className="!mb-1">临床试验管理平台</Title>
            <Text type="secondary">Clinical Trial Management System</Text>
          </div>

          <Title level={3} className="!mb-2">欢迎登录</Title>
          <Text type="secondary" className="block mb-6">请选择您的角色并登录系统</Text>

          <Form
            form={form}
            layout="vertical"
            onFinish={handleSubmit}
            initialValues={{
              role: 'investigator',
              email: 'zhang.yisheng@hospital.com',
              password: '123456',
            }}
          >
            <Form.Item
              label="角色选择"
              name="role"
              rules={[{ required: true, message: '请选择角色' }]}
            >
              <Radio.Group
                onChange={handleRoleChange}
                className="w-full"
                optionType="button"
                buttonStyle="solid"
              >
                <Space.Compact className="w-full">
                  {(['investigator', 'monitor', 'ethics', 'admin'] as UserRole[]).map(role => (
                    <Radio.Button key={role} value={role} className="flex-1 text-center">
                      {getRoleText(role)}
                    </Radio.Button>
                  ))}
                </Space.Compact>
              </Radio.Group>
            </Form.Item>

            <Form.Item
              label="邮箱"
              name="email"
              rules={[
                { required: true, message: '请输入邮箱' },
                { type: 'email', message: '请输入有效的邮箱地址' },
              ]}
            >
              <Input
                prefix={<UserOutlined className="text-gray-400" />}
                placeholder="请输入邮箱地址"
                size="large"
              />
            </Form.Item>

            <Form.Item
              label="密码"
              name="password"
              rules={[{ required: true, message: '请输入密码' }]}
            >
              <Input.Password
                prefix={<LockOutlined className="text-gray-400" />}
                placeholder="请输入密码"
                size="large"
                iconRender={visible => (visible ? <EyeOutlined /> : <EyeInvisibleOutlined />)}
                visibilityToggle={{ visible: passwordVisible, onVisibleChange: setPasswordVisible }}
              />
            </Form.Item>

            <Form.Item className="mb-4">
              <Button
                type="primary"
                htmlType="submit"
                size="large"
                block
                loading={loading}
                className="h-12 text-base font-medium"
              >
                登 录
              </Button>
            </Form.Item>
          </Form>

          <Divider className="!my-4">
            <Text type="secondary" className="text-xs">演示账号快速登录</Text>
          </Divider>

          <div className="grid grid-cols-2 gap-3">
            {demoAccounts.map(account => (
              <Button
                key={account.role}
                size="small"
                onClick={() => handleQuickLogin(account)}
                loading={loading}
                className="h-auto py-2"
              >
                <div className="text-left">
                  <div className="text-sm font-medium text-gray-800">{getRoleText(account.role)}</div>
                  <div className="text-xs text-gray-500 truncate">{account.name}</div>
                </div>
              </Button>
            ))}
          </div>

          <div className="mt-6 p-3 bg-gray-50 rounded-lg">
            <Text type="secondary" className="text-xs block">
              <span className="font-medium">演示账号：</span>
              <br />
              研究者：zhang.yisheng@hospital.com
              <br />
              监查员：li.jiancha@cro.com
              <br />
              伦理委员：wang.lunli@irb.com
              <br />
              管理员：zhao.admin@hospital.com
              <br />
              <span className="font-medium">密码：</span>任意密码
            </Text>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default Login;
