import React from 'react';
import { Card, Typography } from 'antd';

const { Title } = Typography;

const SubjectList: React.FC = () => {
  return (
    <div className="animate-slide-up">
      <Card>
        <Title level={3}>受试者管理</Title>
        <p className="text-gray-500">SubjectList 页面开发中...</p>
      </Card>
    </div>
  );
};

export default SubjectList;
