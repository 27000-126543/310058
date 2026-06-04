import React from 'react';
import { Card, Skeleton, Tooltip } from 'antd';
import { InfoCircleOutlined } from '@ant-design/icons';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import type { EnrollmentProgress } from '../../../types';
import { formatPercent } from '../../../utils/format';

interface EnrollmentChartProps {
  data: EnrollmentProgress[];
  loading?: boolean;
}

const EnrollmentChart: React.FC<EnrollmentChartProps> = ({ data, loading }) => {
  const chartData = data.map((item) => ({
    ...item,
    shortName: item.siteName.length > 6 ? item.siteName.slice(0, 6) + '...' : item.siteName,
  }));

  type ChartPayload = { payload: EnrollmentProgress & { shortName: string } };
  const CustomTooltip = ({ active, payload }: { active?: boolean; payload?: ChartPayload[] }) => {
    if (active && payload && payload.length) {
      const item = payload[0].payload;
      return (
        <div className="bg-white p-3 rounded-lg shadow-lg border border-gray-100">
          <div className="font-medium text-gray-800 mb-2">{item.siteName}</div>
          <div className="text-sm text-gray-600">
            目标入组：<span className="font-medium text-primary-600">{item.target}人</span>
          </div>
          <div className="text-sm text-gray-600">
            已入组：<span className="font-medium text-success-600">{item.enrolled}人</span>
          </div>
          <div className="text-sm text-gray-600">
            完成率：
            <span className="font-medium" style={{ color: item.percentage >= 80 ? '#00B42A' : item.percentage >= 50 ? '#FF7D00' : '#F53F3F' }}>
              {formatPercent(item.percentage)}
            </span>
          </div>
        </div>
      );
    }
    return null;
  };

  if (loading) {
    return (
      <Card className="h-full shadow-lg rounded-xl border-0">
        <Skeleton active paragraph={{ rows: 8 }} />
      </Card>
    );
  }

  return (
    <Card
      className="h-full shadow-lg rounded-xl border-0"
      styles={{ body: { padding: '20px' } }}
      title={
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-lg font-semibold text-gray-800">各中心入组进度</span>
            <Tooltip title="各研究中心的目标入组与实际入组对比">
              <InfoCircleOutlined className="text-gray-400 cursor-help" />
            </Tooltip>
          </div>
        </div>
      }
      extra={
        <div className="text-xs text-gray-400">
          数据来源：临床试验管理系统
        </div>
      }
    >
      <div className="h-80">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            margin={{ top: 20, right: 30, left: 20, bottom: 40 }}
            barGap={8}
          >
            <defs>
              <linearGradient id="targetGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#165DFF" stopOpacity={0.8} />
                <stop offset="100%" stopColor="#2C8AFF" stopOpacity={0.4} />
              </linearGradient>
              <linearGradient id="enrolledGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#00B42A" stopOpacity={0.8} />
                <stop offset="100%" stopColor="#4DFF5C" stopOpacity={0.4} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis
              dataKey="shortName"
              tick={{ fontSize: 12, fill: '#666' }}
              axisLine={{ stroke: '#e5e5e5' }}
              tickLine={false}
              angle={-45}
              textAnchor="end"
              height={60}
            />
            <YAxis
              tick={{ fontSize: 12, fill: '#666' }}
              axisLine={{ stroke: '#e5e5e5' }}
              tickLine={false}
              label={{ value: '人数', angle: -90, position: 'insideLeft', style: { fill: '#999', fontSize: 12 } }}
            />
            <RechartsTooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(22, 93, 255, 0.05)' }} />
            <Legend
              wrapperStyle={{ paddingTop: '10px' }}
              iconType="rect"
              formatter={(value) => <span className="text-gray-600 text-sm">{value}</span>}
            />
            <Bar
              dataKey="target"
              name="目标入组"
              fill="url(#targetGradient)"
              radius={[4, 4, 0, 0]}
              animationDuration={1000}
            />
            <Bar
              dataKey="enrolled"
              name="已入组"
              fill="url(#enrolledGradient)"
              radius={[4, 4, 0, 0]}
              animationDuration={1000}
              animationBegin={200}
            >
              {chartData.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fillOpacity={entry.percentage >= 100 ? 1 : entry.percentage >= 80 ? 0.85 : 0.7}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-4 pt-4 border-t border-gray-100">
        <div className="grid grid-cols-3 gap-4 text-center">
          {data.map((item) => (
            <div key={item.siteId} className="text-xs">
              <div className="text-gray-500 mb-1">{item.siteName}</div>
              <div
                className="font-medium"
                style={{ color: item.percentage >= 80 ? '#00B42A' : item.percentage >= 50 ? '#FF7D00' : '#F53F3F' }}
              >
                {formatPercent(item.percentage, 100, 1)}
              </div>
            </div>
          )).slice(0, 3)}
        </div>
      </div>
    </Card>
  );
};

export default EnrollmentChart;
