import React from 'react';
import { Card, Typography } from 'antd';

const { Title } = Typography;

const ProjectList: React.FC = () => {
  return (
    <div className="animate-slide-up">
      <Card>
        <Title level={3}>项目管理</Title>
        <p className="text-gray-500">ProjectList 页面开发中...</p>
      </Card>
    </div>
  );
};

export default ProjectList;
