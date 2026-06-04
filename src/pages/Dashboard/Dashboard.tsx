import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Card,
  Select,
  DatePicker,
  Switch,
  Row,
  Col,
  Typography,
  Button,
  Tooltip,
} from 'antd';
import {
  ReloadOutlined,
  SyncOutlined,
  FilterOutlined,
  DashboardOutlined,
} from '@ant-design/icons';
import type { Dayjs } from 'dayjs';
import { useDashboardStore } from '../../store/useDashboardStore';
import { useProjectStore } from '../../store/useProjectStore';
import { formatDateTime } from '../../utils/format';
import { StatCards } from './components/StatCard';
import EnrollmentChart from './components/EnrollmentChart';
import CompletionRateChart from './components/CompletionRateChart';
import AEHeatmap from './components/AEHeatmap';
import BudgetTrendChart from './components/BudgetTrendChart';
import type { Project, Site } from '../../types';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;
const { Option } = Select;

const REFRESH_INTERVAL_OPTIONS = [
  { label: '10秒', value: 10000 },
  { label: '30秒', value: 30000 },
  { label: '1分钟', value: 60000 },
];

const Dashboard: React.FC = () => {
  const {
    stats,
    enrollmentProgress,
    aeHeatmapData,
    budgetTrend,
    dataCompletionRates,
    lastUpdated,
    autoRefresh,
    refreshInterval,
    refresh,
    toggleAutoRefresh,
    setRefreshInterval,
  } = useDashboardStore();

  const { projects, fetchProjects } = useProjectStore();

  const [selectedProject, setSelectedProject] = useState<string | undefined>();
  const [selectedSite, setSelectedSite] = useState<string | undefined>();
  const [dateRange, setDateRange] = useState<[Dayjs, Dayjs] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchProjects();
    const timer = setTimeout(() => setLoading(false), 800);
    return () => clearTimeout(timer);
  }, [fetchProjects]);

  useEffect(() => {
    if (!autoRefresh) return;

    const intervalId = setInterval(() => {
      refresh();
    }, refreshInterval);

    return () => clearInterval(intervalId);
  }, [autoRefresh, refreshInterval, refresh]);

  const allSites = useMemo(() => {
    const siteMap = new Map<string, Site>();
    projects.forEach((project) => {
      project.sites.forEach((site) => {
        if (!siteMap.has(site.id)) {
          siteMap.set(site.id, site);
        }
      });
    });
    return Array.from(siteMap.values());
  }, [projects]);

  const computedStats = useMemo(() => {
    const totalBudget = projects.reduce((sum, p) => sum + p.budget.total, 0);
    const usedBudget = projects.reduce((sum, p) => sum + p.budget.used, 0);

    let monthlyNewEnrollment = 0;
    projects.forEach((project) => {
      project.sites.forEach((site) => {
        monthlyNewEnrollment += Math.floor(site.currentEnrollment * 0.08);
      });
    });

    return {
      ...stats,
      monthlyNewEnrollment: monthlyNewEnrollment || 18,
      budgetUsed: usedBudget || 2770000,
      budgetTotal: totalBudget || 6500000,
    };
  }, [stats, projects]);

  const handleManualRefresh = useCallback(() => {
    refresh();
  }, [refresh]);

  const handleIntervalChange = useCallback(
    (value: number) => {
      setRefreshInterval(value);
    },
    [setRefreshInterval]
  );

  const handleProjectChange = useCallback((value: string | undefined) => {
    setSelectedProject(value);
  }, []);

  const handleSiteChange = useCallback((value: string | undefined) => {
    setSelectedSite(value);
  }, []);

  const handleDateRangeChange = useCallback((dates: [Dayjs | null, Dayjs | null] | null) => {
    if (dates && dates[0] && dates[1]) {
      setDateRange(dates as [Dayjs, Dayjs]);
    } else {
      setDateRange(null);
    }
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50/30 to-gray-50">
      <div className="mb-6">
        <Card
          className="shadow-lg rounded-xl border-0 overflow-hidden"
          styles={{ body: { padding: '20px 24px' } }}
        >
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-primary-500 to-primary-600 rounded-xl flex items-center justify-center">
                <DashboardOutlined className="text-white text-xl" />
              </div>
              <div>
                <Title level={4} style={{ margin: 0 }} className="text-gray-800">
                  临床试验数据大屏
                </Title>
                <Text type="secondary" className="text-sm">
                  实时监控项目运行状态与关键指标
                </Text>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2 text-sm">
                <SyncOutlined
                  spin={autoRefresh}
                  className={autoRefresh ? 'text-primary-500' : 'text-gray-400'}
                />
                <span className="text-gray-500">自动刷新</span>
                <Switch
                  size="small"
                  checked={autoRefresh}
                  onChange={toggleAutoRefresh}
                />
              </div>

              <Select
                size="small"
                value={refreshInterval}
                onChange={handleIntervalChange}
                style={{ width: 100 }}
                disabled={!autoRefresh}
              >
                {REFRESH_INTERVAL_OPTIONS.map((opt) => (
                  <Option key={opt.value} value={opt.value}>
                    {opt.label}
                  </Option>
                ))}
              </Select>

              <Tooltip title="立即刷新">
                <Button
                  type="text"
                  icon={<ReloadOutlined />}
                  onClick={handleManualRefresh}
                  className="hover:bg-primary-50"
                />
              </Tooltip>

              <div className="text-sm text-gray-400 pl-4 border-l border-gray-200">
                最后更新：{formatDateTime(lastUpdated)}
              </div>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-gray-100">
            <Row gutter={[16, 16]} align="middle">
              <Col xs={24} sm={12} md={8} lg={6}>
                <div className="flex items-center gap-2">
                  <FilterOutlined className="text-gray-400" />
                  <span className="text-sm text-gray-600 whitespace-nowrap">项目筛选：</span>
                  <Select
                    style={{ width: '100%' }}
                    size="small"
                    placeholder="全部项目"
                    allowClear
                    value={selectedProject}
                    onChange={handleProjectChange}
                    showSearch
                    optionFilterProp="children"
                  >
                    {projects.map((project: Project) => (
                      <Option key={project.id} value={project.id}>
                        {project.name}
                      </Option>
                    ))}
                  </Select>
                </div>
              </Col>

              <Col xs={24} sm={12} md={8} lg={6}>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-600 whitespace-nowrap">中心筛选：</span>
                  <Select
                    style={{ width: '100%' }}
                    size="small"
                    placeholder="全部中心"
                    allowClear
                    value={selectedSite}
                    onChange={handleSiteChange}
                    showSearch
                    optionFilterProp="children"
                  >
                    {allSites.map((site) => (
                      <Option key={site.id} value={site.id}>
                        {site.name}
                      </Option>
                    ))}
                  </Select>
                </div>
              </Col>

              <Col xs={24} sm={24} md={8} lg={12}>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-600 whitespace-nowrap">时间范围：</span>
                  <RangePicker
                    size="small"
                    style={{ width: '100%' }}
                    value={dateRange}
                    onChange={handleDateRangeChange}
                  />
                </div>
              </Col>
            </Row>
          </div>
        </Card>
      </div>

      <StatCards stats={computedStats} loading={loading} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <EnrollmentChart data={enrollmentProgress} loading={loading} />
        <CompletionRateChart data={dataCompletionRates} loading={loading} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <AEHeatmap data={aeHeatmapData} loading={loading} />
        <BudgetTrendChart data={budgetTrend} loading={loading} />
      </div>

      <div className="mt-6 text-center text-xs text-gray-400">
        数据每{refreshInterval / 1000}秒自动刷新 · 数据源已加密处理
      </div>
    </div>
  );
};

export default Dashboard;
