import React, { useState, useEffect, useRef } from 'react';
import { Card, Progress, Skeleton } from 'antd';
import {
  ProjectOutlined,
  UserOutlined,
  FileTextOutlined,
  AlertOutlined,
  RiseOutlined,
  MoneyCollectOutlined,
  ExclamationCircleOutlined,
  PlusCircleOutlined,
} from '@ant-design/icons';
import { formatPercent, formatCurrency } from '../../../utils/format';

interface StatCardProps {
  title: string;
  value: number;
  subValue?: number;
  suffix?: string;
  subSuffix?: string;
  icon: React.ReactNode;
  gradient: string;
  progress?: number;
  isWarning?: boolean;
  loading?: boolean;
  showSub?: boolean;
}

const AnimatedNumber: React.FC<{ value: number; suffix?: string }> = ({ value, suffix }) => {
  const [displayValue, setDisplayValue] = useState(0);
  const prevValueRef = useRef(0);

  useEffect(() => {
    const startValue = prevValueRef.current;
    const endValue = value;
    const duration = 800;
    const startTime = performance.now();

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easeProgress = 1 - Math.pow(1 - progress, 3);
      const currentValue = startValue + (endValue - startValue) * easeProgress;
      setDisplayValue(Math.round(currentValue * 10) / 10);

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        prevValueRef.current = endValue;
      }
    };

    requestAnimationFrame(animate);
  }, [value]);

  return (
    <span className="animate-count-up inline-block">
      {Number.isInteger(value) ? Math.round(displayValue) : displayValue.toFixed(1)}
      {suffix}
    </span>
  );
};

const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subValue,
  suffix,
  subSuffix,
  icon,
  gradient,
  progress,
  isWarning,
  loading,
  showSub,
}) => {
  if (loading) {
    return (
      <Card className="h-full shadow-lg rounded-xl border-0">
        <Skeleton active paragraph={{ rows: 3 }} />
      </Card>
    );
  }

  return (
    <Card
      className="h-full shadow-lg rounded-xl border-0 overflow-hidden hover:shadow-xl transition-shadow duration-300"
      styles={{ body: { padding: '20px' } }}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="text-gray-500 text-sm mb-2">{title}</div>
          <div
            className={`text-3xl font-bold mb-1 ${isWarning ? 'text-danger-500' : 'text-gray-800'}`}
          >
            <AnimatedNumber value={value} suffix={suffix} />
          </div>
          {showSub && subValue !== undefined && (
            <div className="text-gray-400 text-sm">
              <AnimatedNumber value={subValue} suffix={subSuffix} />
            </div>
          )}
          {progress !== undefined && (
            <div className="mt-3">
              <Progress
                percent={progress}
                showInfo={false}
                strokeColor={{ from: '#165DFF', to: '#2C8AFF' }}
                size="small"
              />
              <div className="text-xs text-gray-400 mt-1">{formatPercent(progress, 100, 1)}</div>
            </div>
          )}
        </div>
        <div
          className="w-14 h-14 rounded-xl flex items-center justify-center text-2xl text-white"
          style={{ background: gradient }}
        >
          {icon}
        </div>
      </div>
    </Card>
  );
};

interface StatCardsProps {
  stats: {
    totalProjects: number;
    activeProjects: number;
    totalSubjects: number;
    enrolledSubjects: number;
    enrollmentRate: number;
    dataCompletionRate: number;
    pendingQueries: number;
    seriousAEs: number;
    monthlyNewEnrollment: number;
    budgetUsed: number;
    budgetTotal: number;
  };
  loading?: boolean;
}

export const StatCards: React.FC<StatCardsProps> = ({ stats, loading }) => {
  const cards: StatCardProps[] = [
    {
      title: '项目总数',
      value: stats.totalProjects,
      subValue: stats.activeProjects,
      suffix: '个',
      subSuffix: '个进行中',
      icon: <ProjectOutlined />,
      gradient: 'linear-gradient(135deg, #165DFF 0%, #2C8AFF 100%)',
      showSub: true,
      loading,
    },
    {
      title: '受试者总数',
      value: stats.totalSubjects,
      subValue: stats.enrolledSubjects,
      suffix: '人',
      subSuffix: '人已入组',
      icon: <UserOutlined />,
      gradient: 'linear-gradient(135deg, #00B42A 0%, #4DFF5C 100%)',
      showSub: true,
      loading,
    },
    {
      title: '入组率',
      value: stats.enrollmentRate,
      suffix: '%',
      icon: <RiseOutlined />,
      gradient: 'linear-gradient(135deg, #722ED1 0%, #9254DE 100%)',
      progress: stats.enrollmentRate,
      loading,
    },
    {
      title: '数据完成率',
      value: stats.dataCompletionRate,
      suffix: '%',
      icon: <FileTextOutlined />,
      gradient: 'linear-gradient(135deg, #13C2C2 0%, #36CFC9 100%)',
      progress: stats.dataCompletionRate,
      loading,
    },
    {
      title: '待处理质疑数',
      value: stats.pendingQueries,
      suffix: '条',
      icon: <ExclamationCircleOutlined />,
      gradient: 'linear-gradient(135deg, #F53F3F 0%, #FF5A5A 100%)',
      isWarning: stats.pendingQueries > 0,
      loading,
    },
    {
      title: '严重不良事件数',
      value: stats.seriousAEs,
      suffix: '例',
      icon: <AlertOutlined />,
      gradient: 'linear-gradient(135deg, #F53F3F 0%, #FF7A45 100%)',
      isWarning: stats.seriousAEs > 0,
      loading,
    },
    {
      title: '本月新增入组',
      value: stats.monthlyNewEnrollment,
      suffix: '人',
      icon: <PlusCircleOutlined />,
      gradient: 'linear-gradient(135deg, #FF7D00 0%, #FFA31A 100%)',
      loading,
    },
    {
      title: '经费使用进度',
      value: (stats.budgetUsed / stats.budgetTotal) * 100,
      suffix: '%',
      subValue: stats.budgetUsed,
      subSuffix: ` / ${formatCurrency(stats.budgetTotal)}`,
      icon: <MoneyCollectOutlined />,
      gradient: 'linear-gradient(135deg, #165DFF 0%, #722ED1 100%)',
      progress: (stats.budgetUsed / stats.budgetTotal) * 100,
      showSub: true,
      loading,
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8 gap-4 mb-6">
      {cards.map((card, index) => (
        <StatCard key={index} {...card} />
      ))}
    </div>
  );
};

export default StatCard;
