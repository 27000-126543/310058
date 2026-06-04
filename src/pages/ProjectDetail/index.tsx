import React from 'react';
import { Card, Typography, Button } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';

const { Title } = Typography;

const ProjectDetail: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  return (
    <div className="animate-slide-up">
      <Card>
        <Button 
          type="text" 
          icon={<ArrowLeftOutlined />} 
          onClick={() => navigate('/projects')}
          className="mb-4"
        >
          返回项目列表
        </Button>
        <Title level={3}>项目详情</Title>
        <p className="text-gray-500">项目 ID: {id}</p>
        <p className="text-gray-500">ProjectDetail 页面开发中...</p>
      </Card>
    </div>
  );
};

export default ProjectDetail;
