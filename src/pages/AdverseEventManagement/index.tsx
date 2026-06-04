import React from 'react';
import { Card, Typography } from 'antd';

const { Title } = Typography;

const AdverseEventManagement: React.FC = () => {
  return (
    <div className="animate-slide-up">
      <Card>
        <Title level={3}>不良事件管理</Title>
        <p className="text-gray-500">AdverseEventManagement 页面开发中...</p>
      </Card>
    </div>
  );
};

export default AdverseEventManagement;
