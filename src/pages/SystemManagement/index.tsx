import React from 'react';
import { Card, Typography } from 'antd';

const { Title } = Typography;

const SystemManagement: React.FC = () => {
  return (
    <div className="animate-slide-up">
      <Card>
        <Title level={3}>系统管理</Title>
        <p className="text-gray-500">SystemManagement 页面开发中...</p>
      </Card>
    </div>
  );
};

export default SystemManagement;
