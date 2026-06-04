import React from 'react';
import { Card, Skeleton, Tooltip } from 'antd';
import { InfoCircleOutlined } from '@ant-design/icons';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Legend,
  Tooltip as RechartsTooltip,
} from 'recharts';
import type { DataCompletionRate } from '../../../types';
import { formatPercent } from '../../../utils/format';

interface CompletionRateChartProps {
  data: DataCompletionRate[];
  loading?: boolean;
}

const COLORS = ['#165DFF', '#00B42A', '#722ED1', '#13C2C2', '#FF7D00'];

const CompletionRateChart: React.FC<CompletionRateChartProps> = ({ data, loading }) => {
  const chartData = data.map((item, index) => ({
    ...item,
    shortName: item.projectName.length > 8 ? item.projectName.slice(0, 8) + '...' : item.projectName,
    fill: COLORS[index % COLORS.length],
  }));

  type ChartPayload = { payload: DataCompletionRate & { shortName: string; fill: string } };
  const CustomTooltip = ({ active, payload }: { active?: boolean; payload?: ChartPayload[] }) => {
    if (active && payload && payload.length) {
      const item = payload[0].payload;
      return (
        <div className="bg-white p-3 rounded-lg shadow-lg border border-gray-100">
          <div className="font-medium text-gray-800 mb-2">{item.projectName}</div>
          <div className="text-sm text-gray-600">
            预期数据：<span className="font-medium text-primary-600">{item.expected}份</span>
          </div>
          <div className="text-sm text-gray-600">
            已完成：<span className="font-medium text-success-600">{item.completed}份</span>
          </div>
          <div className="text-sm text-gray-600">
            完成率：
            <span
              className="font-medium"
              style={{
                color: item.percentage >= 80 ? '#00B42A' : item.percentage >= 50 ? '#FF7D00' : '#F53F3F',
              }}
            >
              {formatPercent(item.percentage)}
            </span>
          </div>
        </div>
      );
    }
    return null;
  };

  const renderCustomLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }: { cx: number; cy: number; midAngle: number; innerRadius: number; outerRadius: number; percent: number }) => {
    const RADIAN = Math.PI / 180;
    const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
    const x = cx + radius * Math.cos(-midAngle * RADIAN);
    const y = cy + radius * Math.sin(-midAngle * RADIAN);

    return (
      <text
        x={x}
        y={y}
        fill="white"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={11}
        fontWeight="bold"
      >
        {`${(percent * 100).toFixed(0)}%`}
      </text>
    );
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
            <span className="text-lg font-semibold text-gray-800">数据完成率</span>
            <Tooltip title="各项目CRF数据填写完成情况">
              <InfoCircleOutlined className="text-gray-400 cursor-help" />
            </Tooltip>
          </div>
        </div>
      }
      extra={
        <div className="text-xs text-gray-400">
          数据来源：eCRF系统
        </div>
      }
    >
      <div className="h-80">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart margin={{ top: 10, right: 30, left: 30, bottom: 10 }}>
            <RechartsTooltip content={<CustomTooltip />} />
            <Legend
              verticalAlign="bottom"
              height={36}
              iconType="circle"
              formatter={(_value, entry: any) => {
                const payload = entry.payload as DataCompletionRate & { shortName: string };
                return (
                  <span className="text-gray-600 text-sm">
                    {payload.shortName} ({formatPercent(payload.percentage, 100, 0)})
                  </span>
                );
              }}
            />
            <Pie
              data={chartData}
              cx="50%"
              cy="45%"
              labelLine={false}
              label={renderCustomLabel}
              outerRadius={100}
              innerRadius={50}
              dataKey="completed"
              animationDuration={1000}
              animationBegin={200}
            >
              {chartData.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={COLORS[index % COLORS.length]}
                  stroke="#fff"
                  strokeWidth={2}
                />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-4 pt-4 border-t border-gray-100">
        <div className="grid grid-cols-3 gap-4">
          {chartData.map((item, index) => (
            <div key={item.projectId} className="text-center">
              <div
                className="w-2 h-2 rounded-full mx-auto mb-1"
                style={{ backgroundColor: COLORS[index % COLORS.length] }}
              />
              <div className="text-xs text-gray-500 mb-1 truncate" title={item.projectName}>
                {item.shortName}
              </div>
              <div
                className="font-medium text-sm"
                style={{
                  color: item.percentage >= 80 ? '#00B42A' : item.percentage >= 50 ? '#FF7D00' : '#F53F3F',
                }}
              >
                {formatPercent(item.percentage, 100, 1)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
};

export default CompletionRateChart;
