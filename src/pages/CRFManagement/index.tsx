import React from 'react';
import { Card, Typography } from 'antd';

const { Title } = Typography;

const CRFManagement: React.FC = () => {
  return (
    <div className="animate-slide-up">
      <Card>
        <Title level={3}>CRF 数据管理</Title>
        <p className="text-gray-500">CRFManagement 页面开发中...</p>
      </Card>
    </div>
  );
};

export default CRFManagement;
