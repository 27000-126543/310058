import React from 'react';
import { Card, Skeleton, Tooltip } from 'antd';
import { InfoCircleOutlined } from '@ant-design/icons';
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  ResponsiveContainer,
  Area,
  AreaChart,
} from 'recharts';
import type { BudgetTrend } from '../../../types';
import { formatCurrency } from '../../../utils/format';

interface BudgetTrendChartProps {
  data: BudgetTrend[];
  loading?: boolean;
}

const BudgetTrendChart: React.FC<BudgetTrendChartProps> = ({ data, loading }) => {
  const chartData = data.map((item) => ({
    ...item,
    monthLabel: item.month.slice(5),
    variance: item.actual - item.budget,
  }));

  const totalBudget = data.reduce((sum, item) => sum + item.budget, 0);
  const totalActual = data.reduce((sum, item) => sum + item.actual, 0);

  type ChartPayload = { payload: BudgetTrend & { monthLabel: string; variance: number } };
  const CustomTooltip = ({ active, payload }: { active?: boolean; payload?: ChartPayload[] }) => {
    if (active && payload && payload.length) {
      const item = payload[0].payload;
      const variance = item.actual - item.budget;
      return (
        <div className="bg-white p-3 rounded-lg shadow-lg border border-gray-100">
          <div className="font-medium text-gray-800 mb-2">{item.month}</div>
          <div className="text-sm text-gray-600">
            预算：<span className="font-medium text-primary-600">{formatCurrency(item.budget)}</span>
          </div>
          <div className="text-sm text-gray-600">
            实际支出：<span className="font-medium text-success-600">{formatCurrency(item.actual)}</span>
          </div>
          <div className="text-sm text-gray-600">
            差异：
            <span className={`font-medium ${variance >= 0 ? 'text-danger-500' : 'text-success-600'}`}>
              {variance >= 0 ? '+' : ''}
              {formatCurrency(variance)}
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
            <span className="text-lg font-semibold text-gray-800">经费执行曲线</span>
            <Tooltip title="月度预算与实际支出对比趋势">
              <InfoCircleOutlined className="text-gray-400 cursor-help" />
            </Tooltip>
          </div>
        </div>
      }
      extra={
        <div className="text-xs text-gray-400">
          数据来源：财务管理系统
        </div>
      }
    >
      <div className="h-80">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={chartData}
            margin={{ top: 20, right: 30, left: 20, bottom: 20 }}
          >
            <defs>
              <linearGradient id="budgetGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#165DFF" stopOpacity={0.3} />
                <stop offset="100%" stopColor="#165DFF" stopOpacity={0.05} />
              </linearGradient>
              <linearGradient id="actualGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#00B42A" stopOpacity={0.3} />
                <stop offset="100%" stopColor="#00B42A" stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis
              dataKey="monthLabel"
              tick={{ fontSize: 12, fill: '#666' }}
              axisLine={{ stroke: '#e5e5e5' }}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 12, fill: '#666' }}
              axisLine={{ stroke: '#e5e5e5' }}
              tickLine={false}
              tickFormatter={(value) => `${(value / 10000).toFixed(0)}万`}
              label={{ value: '金额(万元)', angle: -90, position: 'insideLeft', style: { fill: '#999', fontSize: 12 } }}
            />
            <RechartsTooltip content={<CustomTooltip />} />
            <Legend
              wrapperStyle={{ paddingTop: '10px' }}
              iconType="line"
              formatter={(value) => <span className="text-gray-600 text-sm">{value}</span>}
            />
            <Area
              type="monotone"
              dataKey="budget"
              name="预算"
              stroke="#165DFF"
              strokeWidth={2}
              fill="url(#budgetGradient)"
              animationDuration={1000}
              dot={{ fill: '#165DFF', strokeWidth: 2, r: 4 }}
              activeDot={{ r: 6, stroke: '#fff', strokeWidth: 2 }}
            />
            <Area
              type="monotone"
              dataKey="actual"
              name="实际支出"
              stroke="#00B42A"
              strokeWidth={2}
              fill="url(#actualGradient)"
              animationDuration={1000}
              animationBegin={200}
              dot={{ fill: '#00B42A', strokeWidth: 2, r: 4 }}
              activeDot={{ r: 6, stroke: '#fff', strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-4 pt-4 border-t border-gray-100">
        <div className="grid grid-cols-3 gap-4 text-center">
          <div>
            <div className="text-xs text-gray-500 mb-1">累计预算</div>
            <div className="font-medium text-primary-600">{formatCurrency(totalBudget)}</div>
          </div>
          <div>
            <div className="text-xs text-gray-500 mb-1">累计支出</div>
            <div className="font-medium text-success-600">{formatCurrency(totalActual)}</div>
          </div>
          <div>
            <div className="text-xs text-gray-500 mb-1">预算执行率</div>
            <div className={`font-medium ${(totalActual / totalBudget) * 100 >= 80 ? 'text-warning-600' : 'text-success-600'}`}>
              {((totalActual / totalBudget) * 100).toFixed(1)}%
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
};

export default BudgetTrendChart;
