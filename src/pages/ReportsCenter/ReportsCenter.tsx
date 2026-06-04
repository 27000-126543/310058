import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Card,
  Select,
  DatePicker,
  Tabs,
  Row,
  Col,
  Typography,
  Button,
  Progress,
  Statistic,
  Table,
  Tag,
  Space,
  Tooltip,
  Empty,
} from 'antd';
import {
  FilterOutlined,
  ReloadOutlined,
  ExportOutlined,
  BarChartOutlined,
  PieChartOutlined,
  LineChartOutlined,
  FileTextOutlined,
  AlertOutlined,
  RiseOutlined,
  MoneyCollectOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from 'recharts';
import { useProjectStore } from '../../store/useProjectStore';
import { useSubjectStore } from '../../store/useSubjectStore';
import { useAEStore } from '../../store/useAEStore';
import { useCRFStore } from '../../store/useCRFStore';
import { useDashboardStore } from '../../store/useDashboardStore';
import { exportProjectProgress, exportBudgetDetails, exportToExcel } from '../../utils/export';
import { formatCurrency, formatPercent, formatDate, formatSubjectStatus, formatAESeverity, formatQueryStatus } from '../../utils/format';
import type { Project, Site, Subject, AdverseEvent, DataQuery, Expense, BudgetItem, EnrollmentProgress } from '../../types';
import { mockExpenses } from '../../mock/data';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;
const { Option } = Select;
const { TabPane } = Tabs;

interface FilterState {
  projectIds: string[];
  siteIds: string[];
  subjectStatus: string[];
  dateRange: [Dayjs, Dayjs] | null;
}

const SUBJECT_STATUS_OPTIONS = [
  { value: 'screening', label: '筛选中' },
  { value: 'enrolled', label: '已入组' },
  { value: 'active', label: '活跃' },
  { value: 'withdrawn', label: '退出' },
  { value: 'completed', label: '完成' },
];

const CHART_COLORS = {
  primary: '#165DFF',
  success: '#00B42A',
  warning: '#FF7D00',
  danger: '#F53F3F',
  purple: '#722ED1',
  cyan: '#13C2C2',
  magenta: '#EB2F96',
  orange: '#FF9A2E',
};

const ReportsCenter: React.FC = () => {
  const { projects, fetchProjects } = useProjectStore();
  const { subjects, fetchSubjects } = useSubjectStore();
  const { adverseEvents, fetchAdverseEvents } = useAEStore();
  const { crfDataList, fetchCRFData } = useCRFStore();
  const { enrollmentProgress, dataCompletionRates, budgetTrend, aeHeatmapData } = useDashboardStore();

  const [filters, setFilters] = useState<FilterState>({
    projectIds: [],
    siteIds: [],
    subjectStatus: [],
    dateRange: null,
  });

  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('progress');

  useEffect(() => {
    Promise.all([fetchProjects(), fetchSubjects(), fetchAdverseEvents(), fetchCRFData()]);
    const timer = setTimeout(() => setLoading(false), 800);
    return () => clearTimeout(timer);
  }, [fetchProjects, fetchSubjects, fetchAdverseEvents, fetchCRFData]);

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

  const filteredProjects = useMemo(() => {
    return filters.projectIds.length > 0
      ? projects.filter((p) => filters.projectIds.includes(p.id))
      : projects;
  }, [projects, filters.projectIds]);

  const filteredSubjects = useMemo(() => {
    let result = subjects;
    if (filters.projectIds.length > 0) {
      result = result.filter((s) => filters.projectIds.includes(s.projectId));
    }
    if (filters.siteIds.length > 0) {
      result = result.filter((s) => filters.siteIds.includes(s.siteId));
    }
    if (filters.subjectStatus.length > 0) {
      result = result.filter((s) => filters.subjectStatus.includes(s.status));
    }
    if (filters.dateRange) {
      const start = filters.dateRange[0].startOf('day');
      const end = filters.dateRange[1].endOf('day');
      result = result.filter((s) => {
        const screeningDate = dayjs(s.screeningDate);
        return screeningDate.isAfter(start) && screeningDate.isBefore(end);
      });
    }
    return result;
  }, [subjects, filters]);

  const filteredAEs = useMemo(() => {
    let result = adverseEvents;
    if (filters.projectIds.length > 0) {
      result = result.filter((ae) => filters.projectIds.includes(ae.projectId));
    }
    return result;
  }, [adverseEvents, filters.projectIds]);

  const filteredQueries = useMemo(() => {
    const allQueries: (DataQuery & { subjectId: string; formName: string })[] = [];
    crfDataList.forEach((crf) => {
      crf.queries.forEach((q) => allQueries.push({ ...q, subjectId: crf.subjectId, formName: crf.formName }));
    });
    return allQueries;
  }, [crfDataList]);

  const handleFilterChange = useCallback((key: keyof FilterState, value: any) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleResetFilters = useCallback(() => {
    setFilters({
      projectIds: [],
      siteIds: [],
      subjectStatus: [],
      dateRange: null,
    });
  }, []);

  const handleApplyFilters = useCallback(() => {
    // 筛选逻辑已在useMemo中处理
  }, []);

  const handleExportProgress = useCallback(() => {
    const filteredProgress: EnrollmentProgress[] = filters.siteIds.length > 0
      ? enrollmentProgress.filter((ep) => filters.siteIds.includes(ep.siteId))
      : enrollmentProgress;
    exportProjectProgress(filteredProjects, filteredProgress);
  }, [filteredProjects, enrollmentProgress, filters.siteIds]);

  const handleExportBudget = useCallback(() => {
    const allBudgetItems: BudgetItem[] = [];
    filteredProjects.forEach((p) => {
      allBudgetItems.push(...p.budget.items);
    });
    const filteredExpenses = filters.projectIds.length > 0
      ? mockExpenses.filter((e) => filters.projectIds.includes(e.projectId))
      : mockExpenses;
    exportBudgetDetails(allBudgetItems, filteredExpenses as Expense[]);
  }, [filteredProjects, filters.projectIds]);

  const handleExportDataQuality = useCallback(() => {
    const exportData = dataCompletionRates.map((dcr) => {
      const projectQueries = filteredQueries.filter((q) => {
        const subject = subjects.find((s) => s.id === (q as any).subjectId);
        return subject?.projectId === dcr.projectId;
      });
      return {
        projectName: dcr.projectName,
        expectedForms: dcr.expected,
        completedForms: dcr.completed,
        completionRate: dcr.percentage,
        pendingQueries: projectQueries.filter((q) => q.status === 'open').length,
        resolvedQueries: projectQueries.filter((q) => q.status === 'resolved').length,
        totalQueries: projectQueries.length,
      };
    });

    const columns = [
      { key: 'projectName', title: '项目名称', width: 25 },
      { key: 'expectedForms', title: '应填表单数', width: 12 },
      { key: 'completedForms', title: '已填表单数', width: 12 },
      { key: 'completionRate', title: '完成率', width: 12, render: (v: number) => formatPercent(v, 100, 2) },
      { key: 'pendingQueries', title: '待处理质疑', width: 12 },
      { key: 'resolvedQueries', title: '已解决质疑', width: 12 },
      { key: 'totalQueries', title: '质疑总数', width: 12 },
    ];

    exportToExcel(exportData, columns, '数据质量报表', '数据质量');
  }, [dataCompletionRates, filteredQueries, subjects]);

  const handleExportAE = useCallback(() => {
    const exportData = filteredAEs.map((ae) => {
      const subject = subjects.find((s) => s.id === ae.subjectId);
      const project = projects.find((p) => p.id === ae.projectId);
      return {
        ...ae,
        subjectName: subject?.name || '-',
        projectName: project?.name || '-',
      };
    });

    const columns = [
      { key: 'projectName', title: '项目名称', width: 25 },
      { key: 'subjectName', title: '受试者', width: 12, render: (v: string) => v ? `${v.charAt(0)}**` : '-' },
      { key: 'name', title: '不良事件名称', width: 20 },
      { key: 'severity', title: '严重程度', width: 10, render: (v: string) => formatAESeverity(v as any) },
      { key: 'isSerious', title: '是否SAE', width: 10, render: (v: boolean) => v ? '是' : '否' },
      { key: 'startDate', title: '开始日期', width: 12, render: (v: string) => formatDate(v) },
      { key: 'endDate', title: '结束日期', width: 12, render: (v: string) => formatDate(v) },
      { key: 'isRelated', title: '是否相关', width: 10, render: (v: boolean) => v ? '是' : '否' },
      { key: 'outcome', title: '转归', width: 15 },
      { key: 'reportedBy', title: '报告人', width: 12 },
    ];

    exportToExcel(exportData, columns, '不良事件报表', '不良事件');
  }, [filteredAEs, subjects, projects]);

  const renderProgressTab = () => {
    const projectEnrollmentData = filteredProjects.map((project) => ({
      id: project.id,
      name: project.name,
      code: project.code,
      target: project.targetEnrollment,
      current: project.currentEnrollment,
      rate: project.targetEnrollment > 0 ? (project.currentEnrollment / project.targetEnrollment) * 100 : 0,
      sites: project.sites.length,
    }));

    const siteEnrollmentData = filters.siteIds.length > 0
      ? enrollmentProgress.filter((ep) => filters.siteIds.includes(ep.siteId))
      : enrollmentProgress.filter((ep) =>
          filteredProjects.some((p) => p.sites.some((s) => s.id === ep.siteId))
        );

    const enrollmentTrendData = useMemo(() => {
      const monthlyData: Record<string, number> = {};
      filteredSubjects.forEach((s) => {
        if (s.enrollmentDate) {
          const month = dayjs(s.enrollmentDate).format('YYYY-MM');
          monthlyData[month] = (monthlyData[month] || 0) + 1;
        }
      });
      return Object.entries(monthlyData)
        .map(([month, count]) => ({ month: month.slice(5), count, monthLabel: month }))
        .sort((a, b) => a.monthLabel.localeCompare(b.monthLabel));
    }, [filteredSubjects]);

    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div />
          <Button type="primary" icon={<ExportOutlined />} onClick={handleExportProgress}>
            导出研究进度报表
          </Button>
        </div>

        <Row gutter={[16, 16]}>
          {projectEnrollmentData.map((project) => (
            <Col xs={24} md={12} lg={8} key={project.id}>
              <Card
                className="h-full shadow-lg rounded-xl border-0 hover:shadow-xl transition-shadow duration-300"
                styles={{ body: { padding: '20px' } }}
              >
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <div className="text-xs text-gray-400 mb-1">{project.code}</div>
                    <Title level={5} style={{ margin: 0 }} className="text-gray-800">
                      {project.name.length > 15 ? project.name.slice(0, 15) + '...' : project.name}
                    </Title>
                  </div>
                  <div
                    className="w-10 h-10 rounded-lg flex items-center justify-center text-white"
                    style={{ background: 'linear-gradient(135deg, #165DFF 0%, #2C8AFF 100%)' }}
                  >
                    <BarChartOutlined />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4 mb-4">
                  <div className="text-center">
                    <div className="text-xs text-gray-500">目标入组</div>
                    <div className="text-xl font-bold text-gray-800">{project.target}</div>
                  </div>
                  <div className="text-center">
                    <div className="text-xs text-gray-500">当前入组</div>
                    <div className="text-xl font-bold text-primary-600">{project.current}</div>
                  </div>
                  <div className="text-center">
                    <div className="text-xs text-gray-500">中心数</div>
                    <div className="text-xl font-bold text-gray-700">{project.sites}</div>
                  </div>
                </div>
                <Progress
                  percent={project.rate}
                  strokeColor={{ from: '#165DFF', to: '#00B42A' }}
                  format={(percent) => `${percent?.toFixed(1)}%`}
                />
              </Card>
            </Col>
          ))}
        </Row>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card
            className="shadow-lg rounded-xl border-0"
            styles={{ body: { padding: '20px' } }}
            title={
              <div className="flex items-center gap-2">
                <BarChartOutlined className="text-primary-500" />
                <span className="text-lg font-semibold text-gray-800">各中心入组进度对比</span>
              </div>
            }
          >
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={siteEnrollmentData} margin={{ top: 20, right: 30, left: 20, bottom: 40 }}>
                  <defs>
                    <linearGradient id="siteTargetGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#165DFF" stopOpacity={0.8} />
                      <stop offset="100%" stopColor="#2C8AFF" stopOpacity={0.4} />
                    </linearGradient>
                    <linearGradient id="siteEnrolledGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#00B42A" stopOpacity={0.8} />
                      <stop offset="100%" stopColor="#4DFF5C" stopOpacity={0.4} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis
                    dataKey="siteName"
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
                  <RechartsTooltip
                    contentStyle={{ background: 'white', borderRadius: '8px', border: '1px solid #f0f0f0' }}
                  />
                  <Legend />
                  <Bar dataKey="target" name="目标入组" fill="url(#siteTargetGradient)" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="enrolled" name="已入组" fill="url(#siteEnrolledGradient)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card
            className="shadow-lg rounded-xl border-0"
            styles={{ body: { padding: '20px' } }}
            title={
              <div className="flex items-center gap-2">
                <LineChartOutlined className="text-success-500" />
                <span className="text-lg font-semibold text-gray-800">入组趋势</span>
              </div>
            }
          >
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={enrollmentTrendData} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
                  <defs>
                    <linearGradient id="trendGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#722ED1" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#722ED1" stopOpacity={0.05} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 12, fill: '#666' }}
                    axisLine={{ stroke: '#e5e5e5' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#666' }}
                    axisLine={{ stroke: '#e5e5e5' }}
                    tickLine={false}
                    label={{ value: '新增入组', angle: -90, position: 'insideLeft', style: { fill: '#999', fontSize: 12 } }}
                  />
                  <RechartsTooltip
                    contentStyle={{ background: 'white', borderRadius: '8px', border: '1px solid #f0f0f0' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="count"
                    name="新增入组人数"
                    stroke="#722ED1"
                    strokeWidth={2}
                    fill="url(#trendGradient)"
                    dot={{ fill: '#722ED1', strokeWidth: 2, r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      </div>
    );
  };

  const renderBudgetTab = () => {
    const totalBudget = filteredProjects.reduce((sum, p) => sum + p.budget.total, 0);
    const usedBudget = filteredProjects.reduce((sum, p) => sum + p.budget.used, 0);
    const remainingBudget = totalBudget - usedBudget;
    const usageRate = totalBudget > 0 ? (usedBudget / totalBudget) * 100 : 0;

    const budgetItems: BudgetItem[] = [];
    filteredProjects.forEach((p) => budgetItems.push(...p.budget.items));

    const categoryMap: Record<string, number> = {};
    budgetItems.forEach((item) => {
      categoryMap[item.category] = (categoryMap[item.category] || 0) + item.used;
    });

    const pieData = Object.entries(categoryMap).map(([name, value]) => ({ name, value }));

    const COLORS = ['#165DFF', '#00B42A', '#FF7D00', '#722ED1', '#13C2C2', '#F53F3F'];

    const filteredExpenses = filters.projectIds.length > 0
      ? mockExpenses.filter((e) => filters.projectIds.includes(e.projectId))
      : mockExpenses;

    const expenseTableData = filteredExpenses.map((e) => {
      const project = projects.find((p) => p.id === e.projectId);
      return { ...e, projectName: project?.name || '-' };
    });

    const columns = [
      { title: '日期', dataIndex: 'date', key: 'date', render: (v: string) => formatDate(v), width: 120 },
      { title: '类别', dataIndex: 'category', key: 'category', width: 120 },
      { title: '金额', dataIndex: 'amount', key: 'amount', render: (v: number) => formatCurrency(v), width: 120 },
      { title: '项目', dataIndex: 'projectName', key: 'projectName', ellipsis: true },
      { title: '描述', dataIndex: 'description', key: 'description', ellipsis: true },
      { title: '审批人', dataIndex: 'approvedBy', key: 'approvedBy', width: 100 },
    ];

    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div />
          <Button type="primary" icon={<ExportOutlined />} onClick={handleExportBudget}>
            导出经费使用明细
          </Button>
        </div>

        <Row gutter={[16, 16]}>
          <Col xs={24} sm={12} lg={6}>
            <Card
              className="h-full shadow-lg rounded-xl border-0"
              styles={{ body: { padding: '20px' } }}
            >
              <div className="flex items-center gap-3">
                <div
                  className="w-12 h-12 rounded-xl flex items-center justify-center text-white text-xl"
                  style={{ background: 'linear-gradient(135deg, #165DFF 0%, #2C8AFF 100%)' }}
                >
                  <MoneyCollectOutlined />
                </div>
                <div>
                  <div className="text-xs text-gray-500">总预算</div>
                  <div className="text-xl font-bold text-gray-800">{formatCurrency(totalBudget)}</div>
                </div>
              </div>
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card
              className="h-full shadow-lg rounded-xl border-0"
              styles={{ body: { padding: '20px' } }}
            >
              <div className="flex items-center gap-3">
                <div
                  className="w-12 h-12 rounded-xl flex items-center justify-center text-white text-xl"
                  style={{ background: 'linear-gradient(135deg, #00B42A 0%, #4DFF5C 100%)' }}
                >
                  <RiseOutlined />
                </div>
                <div>
                  <div className="text-xs text-gray-500">已使用</div>
                  <div className="text-xl font-bold text-success-600">{formatCurrency(usedBudget)}</div>
                </div>
              </div>
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card
              className="h-full shadow-lg rounded-xl border-0"
              styles={{ body: { padding: '20px' } }}
            >
              <div className="flex items-center gap-3">
                <div
                  className="w-12 h-12 rounded-xl flex items-center justify-center text-white text-xl"
                  style={{ background: 'linear-gradient(135deg, #722ED1 0%, #9254DE 100%)' }}
                >
                  <PieChartOutlined />
                </div>
                <div>
                  <div className="text-xs text-gray-500">剩余</div>
                  <div className="text-xl font-bold text-purple-600">{formatCurrency(remainingBudget)}</div>
                </div>
              </div>
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card
              className="h-full shadow-lg rounded-xl border-0"
              styles={{ body: { padding: '20px' } }}
            >
              <div className="flex items-center gap-3">
                <div
                  className="w-12 h-12 rounded-xl flex items-center justify-center text-white text-xl"
                  style={{ background: 'linear-gradient(135deg, #FF7D00 0%, #FFA31A 100%)' }}
                >
                  <FileTextOutlined />
                </div>
                <div>
                  <div className="text-xs text-gray-500">使用率</div>
                  <div className="text-xl font-bold text-warning-600">{usageRate.toFixed(1)}%</div>
                </div>
              </div>
              <Progress percent={usageRate} strokeColor={{ from: '#165DFF', to: '#FF7D00' }} showInfo={false} className="mt-3" />
            </Card>
          </Col>
        </Row>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card
            className="shadow-lg rounded-xl border-0"
            styles={{ body: { padding: '20px' } }}
            title={
              <div className="flex items-center gap-2">
                <PieChartOutlined className="text-primary-500" />
                <span className="text-lg font-semibold text-gray-800">经费使用分布</span>
              </div>
            }
          >
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {pieData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <RechartsTooltip formatter={(value) => formatCurrency(value as number)} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card
            className="shadow-lg rounded-xl border-0"
            styles={{ body: { padding: '20px' } }}
            title={
              <div className="flex items-center gap-2">
                <LineChartOutlined className="text-success-500" />
                <span className="text-lg font-semibold text-gray-800">经费执行曲线</span>
              </div>
            }
          >
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={budgetTrend} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
                  <defs>
                    <linearGradient id="budgetBgGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#165DFF" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#165DFF" stopOpacity={0.05} />
                    </linearGradient>
                    <linearGradient id="actualBgGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#00B42A" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#00B42A" stopOpacity={0.05} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis
                    dataKey={(d) => d.month.slice(5)}
                    tick={{ fontSize: 12, fill: '#666' }}
                    axisLine={{ stroke: '#e5e5e5' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#666' }}
                    axisLine={{ stroke: '#e5e5e5' }}
                    tickLine={false}
                    tickFormatter={(value) => `${(value / 10000).toFixed(0)}万`}
                  />
                  <RechartsTooltip formatter={(value) => formatCurrency(value as number)} />
                  <Legend />
                  <Area
                    type="monotone"
                    dataKey="budget"
                    name="预算"
                    stroke="#165DFF"
                    strokeWidth={2}
                    fill="url(#budgetBgGradient)"
                  />
                  <Area
                    type="monotone"
                    dataKey="actual"
                    name="实际支出"
                    stroke="#00B42A"
                    strokeWidth={2}
                    fill="url(#actualBgGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        <Card
          className="shadow-lg rounded-xl border-0"
          styles={{ body: { padding: '20px' } }}
          title={
            <div className="flex items-center gap-2">
              <FileTextOutlined className="text-primary-500" />
              <span className="text-lg font-semibold text-gray-800">支出明细</span>
            </div>
          }
        >
          <Table
            dataSource={expenseTableData}
            columns={columns}
            rowKey="id"
            pagination={{ pageSize: 10 }}
            scroll={{ x: 800 }}
          />
        </Card>
      </div>
    );
  };

  const renderDataQualityTab = () => {
    const pieData = dataCompletionRates.map((dcr) => ({
      name: dcr.projectName,
      value: dcr.percentage,
      expected: dcr.expected,
      completed: dcr.completed,
    }));

    const queryStats = {
      pending: filteredQueries.filter((q) => q.status === 'open').length,
      responded: filteredQueries.filter((q) => q.status === 'responded').length,
      resolved: filteredQueries.filter((q) => q.status === 'resolved').length,
      closed: filteredQueries.filter((q) => q.status === 'closed').length,
    };

    const queryPieData = [
      { name: '待回复', value: queryStats.pending, color: CHART_COLORS.danger },
      { name: '已回复', value: queryStats.responded, color: CHART_COLORS.warning },
      { name: '已解决', value: queryStats.resolved, color: CHART_COLORS.success },
      { name: '已关闭', value: queryStats.closed, color: CHART_COLORS.primary },
    ];

    const avgResponseTime = filteredQueries.length > 0
      ? filteredQueries.reduce((sum, q) => {
          if (q.respondedAt && q.createdAt) {
            return sum + (dayjs(q.respondedAt).diff(dayjs(q.createdAt), 'hour'));
          }
          return sum;
        }, 0) / filteredQueries.filter((q) => q.respondedAt).length
      : 0;

    const overdueQueries = filteredQueries.filter((q) => q.status === 'open' && new Date(q.deadline) < new Date());

    const overdueColumns = [
      { title: '受试者ID', dataIndex: 'subjectId', key: 'subjectId', width: 120 },
      { title: '表单', dataIndex: 'formName', key: 'formName', ellipsis: true },
      { title: '字段', dataIndex: 'fieldName', key: 'fieldName', width: 100 },
      { title: '质疑内容', dataIndex: 'question', key: 'question', ellipsis: true },
      {
        title: '状态',
        dataIndex: 'status',
        key: 'status',
        width: 100,
        render: (v: string) => <Tag color="error">{formatQueryStatus(v)}</Tag>,
      },
      {
        title: '截止日期',
        dataIndex: 'deadline',
        key: 'deadline',
        width: 120,
        render: (v: string) => <span className="text-danger-500">{formatDate(v)}</span>,
      },
    ];

    const COLORS = ['#165DFF', '#00B42A', '#FF7D00', '#722ED1'];

    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div />
          <Button type="primary" icon={<ExportOutlined />} onClick={handleExportDataQuality}>
            导出数据质量报表
          </Button>
        </div>

        <Row gutter={[16, 16]}>
          <Col xs={24} sm={12} lg={6}>
            <Card className="h-full shadow-lg rounded-xl border-0" styles={{ body: { padding: '20px' } }}>
              <Statistic
                title="待回复质疑"
                value={queryStats.pending}
                prefix={<WarningOutlined className="text-danger-500" />}
                valueStyle={{ color: CHART_COLORS.danger }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card className="h-full shadow-lg rounded-xl border-0" styles={{ body: { padding: '20px' } }}>
              <Statistic
                title="已回复质疑"
                value={queryStats.responded}
                prefix={<ClockCircleOutlined className="text-warning-500" />}
                valueStyle={{ color: CHART_COLORS.warning }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card className="h-full shadow-lg rounded-xl border-0" styles={{ body: { padding: '20px' } }}>
              <Statistic
                title="已解决质疑"
                value={queryStats.resolved}
                prefix={<CheckCircleOutlined className="text-success-500" />}
                valueStyle={{ color: CHART_COLORS.success }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card className="h-full shadow-lg rounded-xl border-0" styles={{ body: { padding: '20px' } }}>
              <Statistic
                title="平均回复时间"
                value={avgResponseTime.toFixed(1)}
                suffix="小时"
                prefix={<ClockCircleOutlined className="text-primary-500" />}
                valueStyle={{ color: CHART_COLORS.primary }}
              />
            </Card>
          </Col>
        </Row>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card
            className="shadow-lg rounded-xl border-0"
            styles={{ body: { padding: '20px' } }}
            title={
              <div className="flex items-center gap-2">
                <PieChartOutlined className="text-primary-500" />
                <span className="text-lg font-semibold text-gray-800">各项目数据完成率</span>
              </div>
            }
          >
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={5}
                    dataKey="value"
                    label={({ name, value }) => `${name}: ${value.toFixed(1)}%`}
                  >
                    {pieData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <RechartsTooltip formatter={(value) => `${(value as number).toFixed(1)}%`} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card
            className="shadow-lg rounded-xl border-0"
            styles={{ body: { padding: '20px' } }}
            title={
              <div className="flex items-center gap-2">
                <PieChartOutlined className="text-warning-500" />
                <span className="text-lg font-semibold text-gray-800">质疑状态分布</span>
              </div>
            }
          >
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={queryPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={5}
                    dataKey="value"
                    label={({ name, value }) => `${name}: ${value}`}
                  >
                    {queryPieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <RechartsTooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        <Card
          className="shadow-lg rounded-xl border-0"
          styles={{ body: { padding: '20px' } }}
          title={
            <div className="flex items-center gap-2">
              <AlertOutlined className="text-danger-500" />
              <span className="text-lg font-semibold text-gray-800">超时质疑列表</span>
              <Tag color="error" className="ml-2">{overdueQueries.length}条</Tag>
            </div>
          }
        >
          {overdueQueries.length > 0 ? (
            <Table
              dataSource={overdueQueries as any}
              columns={overdueColumns}
              rowKey="id"
              pagination={{ pageSize: 10 }}
              scroll={{ x: 800 }}
            />
          ) : (
            <Empty description="暂无超时质疑" />
          )}
        </Card>
      </div>
    );
  };

  const renderAETab = () => {
    const aeStats = {
      total: filteredAEs.length,
      mild: filteredAEs.filter((ae) => ae.severity === 'mild').length,
      moderate: filteredAEs.filter((ae) => ae.severity === 'moderate').length,
      severe: filteredAEs.filter((ae) => ae.severity === 'severe').length,
      serious: filteredAEs.filter((ae) => ae.isSerious).length,
    };

    const severityPieData = [
      { name: '轻度', value: aeStats.mild, color: CHART_COLORS.primary },
      { name: '中度', value: aeStats.moderate, color: CHART_COLORS.warning },
      { name: '重度', value: aeStats.severe, color: CHART_COLORS.danger },
    ];

    const aeTrendData = useMemo(() => {
      const monthlyData: Record<string, number> = {};
      filteredAEs.forEach((ae) => {
        const month = dayjs(ae.startDate).format('YYYY-MM');
        monthlyData[month] = (monthlyData[month] || 0) + 1;
      });
      return Object.entries(monthlyData)
        .map(([month, count]) => ({ month: month.slice(5), count, monthLabel: month }))
        .sort((a, b) => a.monthLabel.localeCompare(b.monthLabel));
    }, [filteredAEs]);

    const siteAEData = aeHeatmapData.filter((item) =>
      filters.siteIds.length === 0 || filters.siteIds.includes(item.siteId)
    );

    const aeTableData = filteredAEs.map((ae) => {
      const subject = subjects.find((s) => s.id === ae.subjectId);
      const project = projects.find((p) => p.id === ae.projectId);
      return { ...ae, subjectName: subject?.name || '-', projectName: project?.name || '-' };
    });

    const aeColumns = [
      { title: '项目', dataIndex: 'projectName', key: 'projectName', ellipsis: true, width: 150 },
      {
        title: '受试者',
        dataIndex: 'subjectName',
        key: 'subjectName',
        width: 100,
        render: (v: string) => v ? `${v.charAt(0)}**` : '-',
      },
      { title: 'AE名称', dataIndex: 'name', key: 'name', width: 120 },
      {
        title: '严重程度',
        dataIndex: 'severity',
        key: 'severity',
        width: 100,
        render: (v: string) => {
          const colorMap: Record<string, string> = { mild: 'green', moderate: 'gold', severe: 'red' };
          return <Tag color={colorMap[v]}>{formatAESeverity(v as any)}</Tag>;
        },
      },
      {
        title: 'SAE',
        dataIndex: 'isSerious',
        key: 'isSerious',
        width: 80,
        render: (v: boolean) => v ? <Tag color="red">是</Tag> : <Tag color="green">否</Tag>,
      },
      { title: '开始日期', dataIndex: 'startDate', key: 'startDate', width: 100, render: (v: string) => formatDate(v) },
      { title: '结束日期', dataIndex: 'endDate', key: 'endDate', width: 100, render: (v: string) => formatDate(v) },
      {
        title: '关联性',
        dataIndex: 'isRelated',
        key: 'isRelated',
        width: 80,
        render: (v: boolean) => v ? '相关' : '不相关',
      },
      { title: '转归', dataIndex: 'outcome', key: 'outcome', ellipsis: true },
    ];

    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div />
          <Button type="primary" icon={<ExportOutlined />} onClick={handleExportAE}>
            导出不良事件报表
          </Button>
        </div>

        <Row gutter={[16, 16]}>
          <Col xs={24} sm={12} lg={6}>
            <Card className="h-full shadow-lg rounded-xl border-0" styles={{ body: { padding: '20px' } }}>
              <Statistic
                title="AE总数"
                value={aeStats.total}
                prefix={<AlertOutlined className="text-primary-500" />}
                valueStyle={{ color: CHART_COLORS.primary }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card className="h-full shadow-lg rounded-xl border-0" styles={{ body: { padding: '20px' } }}>
              <Statistic
                title="轻度AE"
                value={aeStats.mild}
                prefix={<AlertOutlined className="text-success-500" />}
                valueStyle={{ color: CHART_COLORS.primary }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card className="h-full shadow-lg rounded-xl border-0" styles={{ body: { padding: '20px' } }}>
              <Statistic
                title="中度AE"
                value={aeStats.moderate}
                prefix={<AlertOutlined className="text-warning-500" />}
                valueStyle={{ color: CHART_COLORS.warning }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card className="h-full shadow-lg rounded-xl border-0" styles={{ body: { padding: '20px' } }}>
              <Statistic
                title="重度/SAE"
                value={aeStats.serious}
                prefix={<AlertOutlined className="text-danger-500" />}
                valueStyle={{ color: CHART_COLORS.danger }}
              />
            </Card>
          </Col>
        </Row>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card
            className="shadow-lg rounded-xl border-0"
            styles={{ body: { padding: '20px' } }}
            title={
              <div className="flex items-center gap-2">
                <PieChartOutlined className="text-primary-500" />
                <span className="text-lg font-semibold text-gray-800">AE严重程度分布</span>
              </div>
            }
          >
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={severityPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={5}
                    dataKey="value"
                    label={({ name, value }) => `${name}: ${value}`}
                  >
                    {severityPieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <RechartsTooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card
            className="shadow-lg rounded-xl border-0"
            styles={{ body: { padding: '20px' } }}
            title={
              <div className="flex items-center gap-2">
                <LineChartOutlined className="text-danger-500" />
                <span className="text-lg font-semibold text-gray-800">AE发生趋势</span>
              </div>
            }
          >
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={aeTrendData} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 12, fill: '#666' }}
                    axisLine={{ stroke: '#e5e5e5' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#666' }}
                    axisLine={{ stroke: '#e5e5e5' }}
                    tickLine={false}
                    label={{ value: 'AE数', angle: -90, position: 'insideLeft', style: { fill: '#999', fontSize: 12 } }}
                  />
                  <RechartsTooltip />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="count"
                    name="新增AE"
                    stroke={CHART_COLORS.danger}
                    strokeWidth={2}
                    dot={{ fill: CHART_COLORS.danger, strokeWidth: 2, r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        <Card
          className="shadow-lg rounded-xl border-0"
          styles={{ body: { padding: '20px' } }}
          title={
            <div className="flex items-center gap-2">
              <BarChartOutlined className="text-warning-500" />
              <span className="text-lg font-semibold text-gray-800">各中心AE对比</span>
            </div>
          }
        >
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={siteAEData} margin={{ top: 20, right: 30, left: 20, bottom: 40 }}>
                <defs>
                  <linearGradient id="aeMildGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#165DFF" stopOpacity={0.8} />
                    <stop offset="100%" stopColor="#2C8AFF" stopOpacity={0.4} />
                  </linearGradient>
                  <linearGradient id="aeModerateGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FF7D00" stopOpacity={0.8} />
                    <stop offset="100%" stopColor="#FFA31A" stopOpacity={0.4} />
                  </linearGradient>
                  <linearGradient id="aeSevereGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F53F3F" stopOpacity={0.8} />
                    <stop offset="100%" stopColor="#FF5A5A" stopOpacity={0.4} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis
                  dataKey="siteName"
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
                />
                <RechartsTooltip />
                <Legend />
                <Bar dataKey="mild" name="轻度" fill="url(#aeMildGradient)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="moderate" name="中度" fill="url(#aeModerateGradient)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="severe" name="重度" fill="url(#aeSevereGradient)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card
          className="shadow-lg rounded-xl border-0"
          styles={{ body: { padding: '20px' } }}
          title={
            <div className="flex items-center gap-2">
              <FileTextOutlined className="text-primary-500" />
              <span className="text-lg font-semibold text-gray-800">AE明细</span>
            </div>
          }
        >
          <Table
            dataSource={aeTableData}
            columns={aeColumns}
            rowKey="id"
            pagination={{ pageSize: 10 }}
            scroll={{ x: 1000 }}
          />
        </Card>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50/30 to-gray-50 animate-slide-up">
      <Card
        className="mb-6 shadow-lg rounded-xl border-0 overflow-hidden"
        styles={{ body: { padding: '20px 24px' } }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 mb-4">
          <div>
            <Title level={4} style={{ margin: 0 }} className="text-gray-800">
              报表中心
            </Title>
            <Text type="secondary" className="text-sm">
              多维度数据分析与报表导出
            </Text>
          </div>
        </div>

        <Row gutter={[16, 16]} align="middle">
          <Col xs={24} sm={12} md={6}>
            <div className="flex items-center gap-2">
              <FilterOutlined className="text-gray-400" />
              <span className="text-sm text-gray-600 whitespace-nowrap">项目：</span>
              <Select
                mode="multiple"
                style={{ width: '100%' }}
                size="small"
                placeholder="全部项目"
                value={filters.projectIds}
                onChange={(v) => handleFilterChange('projectIds', v)}
                showSearch
                optionFilterProp="children"
                maxTagCount="responsive"
              >
                {projects.map((project) => (
                  <Option key={project.id} value={project.id}>
                    {project.name}
                  </Option>
                ))}
              </Select>
            </div>
          </Col>

          <Col xs={24} sm={12} md={6}>
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-600 whitespace-nowrap">中心：</span>
              <Select
                mode="multiple"
                style={{ width: '100%' }}
                size="small"
                placeholder="全部中心"
                value={filters.siteIds}
                onChange={(v) => handleFilterChange('siteIds', v)}
                showSearch
                optionFilterProp="children"
                maxTagCount="responsive"
              >
                {allSites.map((site) => (
                  <Option key={site.id} value={site.id}>
                    {site.name}
                  </Option>
                ))}
              </Select>
            </div>
          </Col>

          <Col xs={24} sm={12} md={6}>
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-600 whitespace-nowrap">状态：</span>
              <Select
                mode="multiple"
                style={{ width: '100%' }}
                size="small"
                placeholder="全部状态"
                value={filters.subjectStatus}
                onChange={(v) => handleFilterChange('subjectStatus', v)}
                maxTagCount="responsive"
              >
                {SUBJECT_STATUS_OPTIONS.map((opt) => (
                  <Option key={opt.value} value={opt.value}>
                    {opt.label}
                  </Option>
                ))}
              </Select>
            </div>
          </Col>

          <Col xs={24} sm={12} md={6}>
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-600 whitespace-nowrap">时间：</span>
              <RangePicker
                size="small"
                style={{ width: '100%' }}
                value={filters.dateRange}
                onChange={(dates) => handleFilterChange('dateRange', dates)}
              />
            </div>
          </Col>
        </Row>

        <div className="mt-4 flex justify-end gap-3">
          <Button
            icon={<ReloadOutlined />}
            onClick={handleResetFilters}
          >
            重置
          </Button>
          <Button
            type="primary"
            icon={<FilterOutlined />}
            onClick={handleApplyFilters}
          >
            应用筛选
          </Button>
        </div>
      </Card>

      <Card
        className="shadow-lg rounded-xl border-0"
        styles={{ body: { padding: '20px' } }}
      >
        <Tabs activeKey={activeTab} onChange={setActiveTab} type="card">
          <TabPane tab={<span><BarChartOutlined /> 研究进度报表</span>} key="progress">
            {renderProgressTab()}
          </TabPane>
          <TabPane tab={<span><MoneyCollectOutlined /> 经费使用明细</span>} key="budget">
            {renderBudgetTab()}
          </TabPane>
          <TabPane tab={<span><FileTextOutlined /> 数据质量报表</span>} key="dataQuality">
            {renderDataQualityTab()}
          </TabPane>
          <TabPane tab={<span><AlertOutlined /> 不良事件报表</span>} key="ae">
            {renderAETab()}
          </TabPane>
        </Tabs>
      </Card>
    </div>
  );
};

export default ReportsCenter;
