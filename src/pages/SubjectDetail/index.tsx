import React from 'react';
import { Card, Typography, Button } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';

const { Title } = Typography;

const SubjectDetail: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  return (
    <div className="animate-slide-up">
      <Card>
        <Button 
          type="text" 
          icon={<ArrowLeftOutlined />} 
          onClick={() => navigate('/subjects')}
          className="mb-4"
        >
          返回受试者列表
        </Button>
        <Title level={3}>受试者详情</Title>
        <p className="text-gray-500">受试者 ID: {id}</p>
        <p className="text-gray-500">SubjectDetail 页面开发中...</p>
      </Card>
    </div>
  );
};

export default SubjectDetail;
