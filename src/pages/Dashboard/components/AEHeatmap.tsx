import React from 'react';
import { Card, Skeleton, Tooltip } from 'antd';
import { InfoCircleOutlined } from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import type { EChartsOption } from 'echarts';
import type { AEHeatmapData } from '../../../types';

interface AEHeatmapProps {
  data: AEHeatmapData[];
  loading?: boolean;
}

const AEHeatmap: React.FC<AEHeatmapProps> = ({ data, loading }) => {
  const sites = data.map((item) => item.siteName);
  const severities = ['轻度', '中度', '重度'];

  const heatmapData: [number, number, number][] = [];
  data.forEach((site, siteIndex) => {
    heatmapData.push([siteIndex, 0, site.mild]);
    heatmapData.push([siteIndex, 1, site.moderate]);
    heatmapData.push([siteIndex, 2, site.severe]);
  });

  const maxValue = Math.max(...data.flatMap((d) => [d.mild, d.moderate, d.severe, 1]));

  const option: EChartsOption = {
    tooltip: {
      position: 'top',
      formatter: (params: any) => {
        const value = params.value as [number, number, number];
        const [x, y, v] = value;
        const site = sites[x];
        const severity = severities[y];
        return `
          <div class="p-2">
            <div class="font-medium mb-1">${site}</div>
            <div class="text-sm">严重程度：${severity}</div>
            <div class="text-sm">数量：<span class="font-medium text-primary-600">${v}例</span></div>
          </div>
        `;
      },
    },
    grid: {
      top: '5%',
      left: '10%',
      right: '15%',
      bottom: '15%',
    },
    xAxis: {
      type: 'category',
      data: sites,
      splitArea: {
        show: true,
      },
      axisLabel: {
        fontSize: 11,
        color: '#666',
        rotate: 30,
        interval: 0,
      },
      axisLine: {
        lineStyle: {
          color: '#e5e5e5',
        },
      },
    },
    yAxis: {
      type: 'category',
      data: severities,
      splitArea: {
        show: true,
      },
      axisLabel: {
        fontSize: 11,
        color: '#666',
      },
      axisLine: {
        lineStyle: {
          color: '#e5e5e5',
        },
      },
    },
    visualMap: {
      min: 0,
      max: maxValue,
      calculable: true,
      orient: 'vertical',
      left: 'right',
      top: 'center',
      inRange: {
        color: ['#E8F3FF', '#B9D8FF', '#5BA4FF', '#165DFF', '#0E42D2'],
      },
      textStyle: {
        color: '#666',
        fontSize: 10,
      },
    },
    series: [
      {
        name: '不良事件分布',
        type: 'heatmap',
        data: heatmapData,
        label: {
          show: true,
          fontSize: 12,
          fontWeight: 'bold',
          color: '#333',
        },
        emphasis: {
          itemStyle: {
            shadowBlur: 10,
            shadowColor: 'rgba(0, 0, 0, 0.2)',
          },
        },
        animationDuration: 1000,
        animationDelay: 300,
      },
    ],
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
            <span className="text-lg font-semibold text-gray-800">不良事件分布</span>
            <Tooltip title="按研究中心和严重程度统计的不良事件分布热力图">
              <InfoCircleOutlined className="text-gray-400 cursor-help" />
            </Tooltip>
          </div>
        </div>
      }
      extra={
        <div className="text-xs text-gray-400">
          数据来源：EDC系统
        </div>
      }
    >
      <div className="h-80">
        <ReactECharts
          option={option}
          style={{ height: '100%', width: '100%' }}
          opts={{ renderer: 'canvas' }}
        />
      </div>
      <div className="mt-4 pt-4 border-t border-gray-100">
        <div className="grid grid-cols-4 gap-4 text-center">
          {data.slice(0, 4).map((item) => (
            <div key={item.siteId} className="text-xs">
              <div className="text-gray-500 mb-1">{item.siteName}</div>
              <div className="flex justify-center gap-2">
                <span className="text-success-600 font-medium">轻{item.mild}</span>
                <span className="text-warning-600 font-medium">中{item.moderate}</span>
                <span className="text-danger-600 font-medium">重{item.severe}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
};

export default AEHeatmap;
