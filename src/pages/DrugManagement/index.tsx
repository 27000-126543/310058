import React from 'react';
import { Card, Typography } from 'antd';

const { Title } = Typography;

const DrugManagement: React.FC = () => {
  return (
    <div className="animate-slide-up">
      <Card>
        <Title level={3}>药物管理</Title>
        <p className="text-gray-500">DrugManagement 页面开发中...</p>
      </Card>
    </div>
  );
};

export default DrugManagement;
