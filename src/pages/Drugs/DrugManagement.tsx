import React, { useState, useEffect, useMemo } from 'react';
import {
  Card,
  Tabs,
  Table,
  Button,
  Tag,
  Progress,
  Modal,
  Form,
  Input,
  InputNumber,
  DatePicker,
  Select,
  Space,
  Row,
  Col,
  Typography,
  Alert,
  Descriptions,
  message,
} from 'antd';
import {
  PlusOutlined,
  EyeOutlined,
  SendOutlined,
  ShoppingCartOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
} from '@ant-design/icons';
import dayjs, { Dayjs } from 'dayjs';
import { useDrugStore } from '../../store/useDrugStore';
import { useSubjectStore } from '../../store/useSubjectStore';
import { useAuthStore } from '../../store/useAuthStore';
import { formatDate, formatDateTime, DRUG_STATUS_MAP, RESTOCK_STATUS_MAP } from '../../utils/format';
import type { DrugBatch, DrugDispense, RestockRequest } from '../../types';
import { mockProjects } from '../../mock/data';

const { Title, Text } = Typography;
const { Option } = Select;
const { RangePicker } = DatePicker;

type TabKey = 'batches' | 'dispenses' | 'restocks';

interface BatchFilters {
  projectId?: string;
  drugName?: string;
  status?: string;
}

interface DispenseFilters {
  timeRange?: [Dayjs, Dayjs];
  subjectId?: string;
  drugName?: string;
}

interface AddBatchFormData {
  drugName: string;
  batchNo: string;
  quantity: number;
  warningThreshold: number;
  expiryDate: Dayjs;
  manufacturer: string;
  storageCondition: string;
  projectId: string;
}

interface DispenseFormData {
  subjectId: string;
  quantity: number;
  notes?: string;
}

interface ApprovalFormData {
  approvalNotes?: string;
}

const DrugManagement: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabKey>('batches');
  const [batchFilters, setBatchFilters] = useState<BatchFilters>({});
  const [dispenseFilters, setDispenseFilters] = useState<DispenseFilters>({});
  const [addBatchModalOpen, setAddBatchModalOpen] = useState(false);
  const [dispenseModalOpen, setDispenseModalOpen] = useState(false);
  const [approvalModalOpen, setApprovalModalOpen] = useState(false);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [selectedBatch, setSelectedBatch] = useState<DrugBatch | null>(null);
  const [selectedRestock, setSelectedRestock] = useState<RestockRequest | null>(null);
  const [dispenseCheckResult, setDispenseCheckResult] = useState<{ canDispense: boolean; message: string } | null>(null);

  const [addBatchForm] = Form.useForm<AddBatchFormData>();
  const [dispenseForm] = Form.useForm<DispenseFormData>();
  const [approvalForm] = Form.useForm<ApprovalFormData>();

  const {
    drugBatches,
    drugDispenses,
    restockRequests,
    fetchDrugBatches,
    fetchDrugDispenses,
    fetchRestockRequests,
    addDrugBatch,
    dispenseDrug,
    checkStockAndExpiry,
    updateRestockRequest,
  } = useDrugStore();

  const { subjects, fetchSubjects } = useSubjectStore();
  const { currentUser, hasPermission } = useAuthStore();

  useEffect(() => {
    fetchDrugBatches();
    fetchDrugDispenses();
    fetchRestockRequests();
    fetchSubjects();
  }, [fetchDrugBatches, fetchDrugDispenses, fetchRestockRequests, fetchSubjects]);

  const projects = mockProjects;

  const filteredBatches = useMemo(() => {
    return drugBatches.filter((batch) => {
      if (batchFilters.projectId && batch.projectId !== batchFilters.projectId) return false;
      if (batchFilters.drugName && !batch.drugName.includes(batchFilters.drugName)) return false;
      if (batchFilters.status && batch.status !== batchFilters.status) return false;
      return true;
    });
  }, [drugBatches, batchFilters]);

  const filteredDispenses = useMemo(() => {
    return drugDispenses.filter((dispense) => {
      const batch = drugBatches.find((b) => b.id === dispense.drugBatchId);
      if (dispenseFilters.timeRange) {
        const dispenseTime = dayjs(dispense.dispensedAt);
        if (dispenseTime.isBefore(dispenseFilters.timeRange[0]) || dispenseTime.isAfter(dispenseFilters.timeRange[1])) {
          return false;
        }
      }
      if (dispenseFilters.subjectId && dispense.subjectId !== dispenseFilters.subjectId) return false;
      if (dispenseFilters.drugName && batch && !batch.drugName.includes(dispenseFilters.drugName)) return false;
      return true;
    });
  }, [drugDispenses, drugBatches, dispenseFilters]);

  const getSubjectName = (subjectId: string): string => {
    const subject = subjects.find((s) => s.id === subjectId);
    return subject ? subject.name : '-';
  };

  const getProjectName = (projectId: string): string => {
    const project = projects.find((p) => p.id === projectId);
    return project ? project.name : '-';
  };

  const getDaysToExpiry = (expiryDate: string): number => {
    return dayjs(expiryDate).diff(dayjs(), 'day');
  };

  const getStockPercent = (batch: DrugBatch): number => {
    const maxStock = Math.max(batch.quantity, batch.warningThreshold * 3);
    return Math.min(Math.round((batch.quantity / maxStock) * 100), 100);
  };

  const isLowStock = (batch: DrugBatch): boolean => {
    return batch.quantity <= batch.warningThreshold;
  };

  const handleTabChange = (key: string) => {
    setActiveTab(key as TabKey);
  };

  const handleOpenAddBatchModal = () => {
    addBatchForm.resetFields();
    setAddBatchModalOpen(true);
  };

  const handleAddBatch = async () => {
    try {
      const values = await addBatchForm.validateFields();
      addDrugBatch({
        projectId: values.projectId,
        drugName: values.drugName,
        batchNo: values.batchNo,
        quantity: values.quantity,
        warningThreshold: values.warningThreshold,
        expiryDate: values.expiryDate.format('YYYY-MM-DD'),
        manufacturer: values.manufacturer,
        storageCondition: values.storageCondition,
        receivedDate: dayjs().format('YYYY-MM-DD'),
      });
      message.success('新增批次成功');
      setAddBatchModalOpen(false);
      addBatchForm.resetFields();
    } catch (error) {
      console.error('Validation failed:', error);
    }
  };

  const handleOpenDispenseModal = (batch: DrugBatch) => {
    setSelectedBatch(batch);
    dispenseForm.resetFields();
    setDispenseCheckResult(null);
    setDispenseModalOpen(true);
  };

  const handleDispenseQuantityChange = async (value: number | null) => {
    if (selectedBatch && value && value > 0) {
      const result = await checkStockAndExpiry(selectedBatch.id, value);
      setDispenseCheckResult(result);
    } else {
      setDispenseCheckResult(null);
    }
  };

  const handleDispense = async () => {
    try {
      const values = await dispenseForm.validateFields();
      if (!selectedBatch || !currentUser) return;

      const result = await dispenseDrug(
        'visit-default',
        values.subjectId,
        selectedBatch.id,
        values.quantity,
        currentUser.name,
      );

      if (result.success) {
        message.success(result.message);
        setDispenseModalOpen(false);
        dispenseForm.resetFields();
        setSelectedBatch(null);
        setDispenseCheckResult(null);
        await fetchDrugBatches();
        await fetchDrugDispenses();
      } else {
        message.error(result.message);
      }
    } catch (error) {
      console.error('Validation failed:', error);
    }
  };

  const handleOpenRestockModal = (batch: DrugBatch) => {
    setSelectedBatch(batch);
    Modal.confirm({
      title: '创建补货申请',
      content: `确定要为 ${batch.drugName} (批次: ${batch.batchNo}) 创建补货申请吗？`,
      okText: '确认申请',
      cancelText: '取消',
      onOk: () => {
        const requestedQuantity = batch.warningThreshold * 2;
        useDrugStore.getState().createRestockRequest(
          batch.id,
          requestedQuantity,
          `库存不足，当前库存: ${batch.quantity}，预警阈值: ${batch.warningThreshold}`,
        );
        message.success('补货申请已创建，已通知药房');
      },
    });
  };

  const handleViewBatchDetail = (batch: DrugBatch) => {
    setSelectedBatch(batch);
    setDetailModalOpen(true);
  };

  const handleOpenApprovalModal = (restock: RestockRequest) => {
    setSelectedRestock(restock);
    approvalForm.resetFields();
    setApprovalModalOpen(true);
  };

  const handleApproval = (approved: boolean) => {
    if (!selectedRestock || !currentUser) return;

    const values = approvalForm.getFieldsValue();
    updateRestockRequest(selectedRestock.id, {
      status: approved ? 'approved' : 'rejected',
      notes: values.approvalNotes,
    });

    message.success(approved ? '已批准补货申请' : '已拒绝补货申请');
    setApprovalModalOpen(false);
    approvalForm.resetFields();
    setSelectedRestock(null);
  };

  const handleViewRestockDetail = (restock: RestockRequest) => {
    setSelectedRestock(restock);
    const batch = drugBatches.find((b) => b.id === restock.drugBatchId);
    setSelectedBatch(batch || null);
    setDetailModalOpen(true);
  };

  const batchColumns = [
    {
      title: '药物名称',
      dataIndex: 'drugName',
      key: 'drugName',
      width: 150,
    },
    {
      title: '批次号',
      dataIndex: 'batchNo',
      key: 'batchNo',
      width: 180,
    },
    {
      title: '当前库存',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 200,
      render: (_: number, record: DrugBatch) => {
        const percent = getStockPercent(record);
        const isLow = isLowStock(record);
        return (
          <div className="w-48">
            <Progress
              percent={percent}
              status={isLow ? 'exception' : 'active'}
              strokeColor={isLow ? '#ff4d4f' : '#52c41a'}
              format={() => (
                <span className={isLow ? 'text-red-500 font-semibold' : 'text-gray-700'}>
                  {record.quantity}
                </span>
              )}
            />
          </div>
        );
      },
    },
    {
      title: '预警阈值',
      dataIndex: 'warningThreshold',
      key: 'warningThreshold',
      width: 100,
      render: (value: number) => <Tag color="orange">{value}</Tag>,
    },
    {
      title: '有效期',
      dataIndex: 'expiryDate',
      key: 'expiryDate',
      width: 180,
      render: (value: string) => {
        const days = getDaysToExpiry(value);
        const isExpiringSoon = days <= 30 && days > 0;
        const isExpired = days <= 0;
        return (
          <div>
            <div>{formatDate(value)}</div>
            <div
              className={`text-xs mt-1 ${
                isExpired ? 'text-red-500' : isExpiringSoon ? 'text-red-500' : 'text-gray-500'
              }`}
            >
              {isExpired ? '已过期' : `剩余 ${days} 天`}
            </div>
          </div>
        );
      },
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: string) => {
        const config = DRUG_STATUS_MAP[status as keyof typeof DRUG_STATUS_MAP];
        return <Tag color={config.color}>{config.label}</Tag>;
      },
    },
    {
      title: '存储条件',
      dataIndex: 'storageCondition',
      key: 'storageCondition',
      width: 150,
      ellipsis: true,
    },
    {
      title: '生产厂家',
      dataIndex: 'manufacturer',
      key: 'manufacturer',
      width: 150,
      ellipsis: true,
    },
    {
      title: '入库日期',
      dataIndex: 'receivedDate',
      key: 'receivedDate',
      width: 120,
      render: (value: string) => formatDate(value),
    },
    {
      title: '操作',
      key: 'action',
      width: 240,
      fixed: 'right' as const,
      render: (_: unknown, record: DrugBatch) => (
        <Space size="small">
          <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => handleViewBatchDetail(record)}>
            详情
          </Button>
          <Button
            type="link"
            size="small"
            icon={<SendOutlined />}
            onClick={() => handleOpenDispenseModal(record)}
            disabled={record.status === 'expired' || record.quantity <= 0}
          >
            发药
          </Button>
          <Button
            type="link"
            size="small"
            icon={<ShoppingCartOutlined />}
            onClick={() => handleOpenRestockModal(record)}
          >
            补货
          </Button>
        </Space>
      ),
    },
  ];

  const dispenseColumns = [
    {
      title: '发药时间',
      dataIndex: 'dispensedAt',
      key: 'dispensedAt',
      width: 180,
      render: (value: string) => formatDateTime(value),
    },
    {
      title: '受试者',
      dataIndex: 'subjectId',
      key: 'subjectId',
      width: 120,
      render: (value: string) => getSubjectName(value),
    },
    {
      title: '药物名称',
      dataIndex: 'drugBatchId',
      key: 'drugName',
      width: 150,
      render: (value: string) => {
        const batch = drugBatches.find((b) => b.id === value);
        return batch?.drugName || '-';
      },
    },
    {
      title: '批次号',
      dataIndex: 'drugBatchId',
      key: 'batchNo',
      width: 180,
      render: (value: string) => {
        const batch = drugBatches.find((b) => b.id === value);
        return batch?.batchNo || '-';
      },
    },
    {
      title: '发放数量',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 100,
      render: (value: number) => <Tag color="blue">{value}</Tag>,
    },
    {
      title: '发药人',
      dataIndex: 'dispensedBy',
      key: 'dispensedBy',
      width: 120,
    },
    {
      title: '备注',
      dataIndex: 'notes',
      key: 'notes',
      ellipsis: true,
    },
  ];

  const restockColumns = [
    {
      title: '申请时间',
      dataIndex: 'requestedAt',
      key: 'requestedAt',
      width: 180,
      render: (value: string) => formatDateTime(value),
    },
    {
      title: '药物名称',
      dataIndex: 'drugBatchId',
      key: 'drugName',
      width: 150,
      render: (value: string) => {
        const batch = drugBatches.find((b) => b.id === value);
        return batch?.drugName || '-';
      },
    },
    {
      title: '批次号',
      dataIndex: 'drugBatchId',
      key: 'batchNo',
      width: 180,
      render: (value: string) => {
        const batch = drugBatches.find((b) => b.id === value);
        return batch?.batchNo || '-';
      },
    },
    {
      title: '申请数量',
      dataIndex: 'requestedQuantity',
      key: 'requestedQuantity',
      width: 100,
      render: (value: number) => <Tag color="blue">{value}</Tag>,
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status: string) => {
        const config = RESTOCK_STATUS_MAP[status as keyof typeof RESTOCK_STATUS_MAP];
        return <Tag color={config.color}>{config.label}</Tag>;
      },
    },
    {
      title: '审批人',
      dataIndex: 'approvedAt',
      key: 'approver',
      width: 120,
      render: (_: string, record: RestockRequest) => {
        if (record.status === 'pending') return '-';
        return currentUser?.name || '-';
      },
    },
    {
      title: '备注',
      dataIndex: 'notes',
      key: 'notes',
      ellipsis: true,
    },
    {
      title: '操作',
      key: 'action',
      width: 180,
      fixed: 'right' as const,
      render: (_: unknown, record: RestockRequest) => (
        <Space size="small">
          {hasPermission(['admin', 'investigator']) && record.status === 'pending' && (
            <Button
              type="link"
              size="small"
              icon={<CheckCircleOutlined />}
              onClick={() => handleOpenApprovalModal(record)}
            >
              审批
            </Button>
          )}
          <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => handleViewRestockDetail(record)}>
            详情
          </Button>
        </Space>
      ),
    },
  ];

  const renderBatchFilters = () => (
    <Card size="small" className="mb-4">
      <Row gutter={16} align="middle">
        <Col span={6}>
          <Select
            placeholder="筛选项目"
            allowClear
            style={{ width: '100%' }}
            value={batchFilters.projectId}
            onChange={(value) => setBatchFilters({ ...batchFilters, projectId: value })}
          >
            {projects.map((project) => (
              <Option key={project.id} value={project.id}>
                {project.name}
              </Option>
            ))}
          </Select>
        </Col>
        <Col span={6}>
          <Input
            placeholder="搜索药物名称"
            allowClear
            value={batchFilters.drugName}
            onChange={(e) => setBatchFilters({ ...batchFilters, drugName: e.target.value })}
          />
        </Col>
        <Col span={6}>
          <Select
            placeholder="筛选状态"
            allowClear
            style={{ width: '100%' }}
            value={batchFilters.status}
            onChange={(value) => setBatchFilters({ ...batchFilters, status: value })}
          >
            <Option value="normal">正常</Option>
            <Option value="warning">预警</Option>
            <Option value="expired">过期</Option>
          </Select>
        </Col>
        <Col span={6} style={{ textAlign: 'right' }}>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleOpenAddBatchModal}>
            新增批次
          </Button>
        </Col>
      </Row>
    </Card>
  );

  const renderDispenseFilters = () => (
    <Card size="small" className="mb-4">
      <Row gutter={16} align="middle">
        <Col span={8}>
          <RangePicker
            style={{ width: '100%' }}
            placeholder={['开始时间', '结束时间']}
            value={dispenseFilters.timeRange}
            onChange={(dates) =>
              setDispenseFilters({
                ...dispenseFilters,
                timeRange: dates as [Dayjs, Dayjs],
              })
            }
          />
        </Col>
        <Col span={6}>
          <Select
            placeholder="筛选受试者"
            allowClear
            style={{ width: '100%' }}
            value={dispenseFilters.subjectId}
            onChange={(value) => setDispenseFilters({ ...dispenseFilters, subjectId: value })}
          >
            {subjects.map((subject) => (
              <Option key={subject.id} value={subject.id}>
                {subject.name}
              </Option>
            ))}
          </Select>
        </Col>
        <Col span={6}>
          <Input
            placeholder="搜索药物名称"
            allowClear
            value={dispenseFilters.drugName}
            onChange={(e) => setDispenseFilters({ ...dispenseFilters, drugName: e.target.value })}
          />
        </Col>
        <Col span={4} style={{ textAlign: 'right' }}>
          <Button
            onClick={() =>
              setDispenseFilters({
                timeRange: undefined,
                subjectId: undefined,
                drugName: undefined,
              })
            }
          >
            重置
          </Button>
        </Col>
      </Row>
    </Card>
  );

  const tabItems = [
    {
      key: 'batches',
      label: '药物批次管理',
      children: (
        <>
          {renderBatchFilters()}
          <Table
            columns={batchColumns}
            dataSource={filteredBatches}
            rowKey="id"
            scroll={{ x: 1400 }}
            pagination={{
              pageSize: 10,
              showSizeChanger: true,
              showQuickJumper: true,
              showTotal: (total) => `共 ${total} 条记录`,
            }}
          />
        </>
      ),
    },
    {
      key: 'dispenses',
      label: '发药记录',
      children: (
        <>
          {renderDispenseFilters()}
          <Table
            columns={dispenseColumns}
            dataSource={filteredDispenses}
            rowKey="id"
            scroll={{ x: 1000 }}
            pagination={{
              pageSize: 10,
              showSizeChanger: true,
              showQuickJumper: true,
              showTotal: (total) => `共 ${total} 条记录`,
            }}
          />
        </>
      ),
    },
    {
      key: 'restocks',
      label: '补货申请',
      children: (
        <Table
          columns={restockColumns}
          dataSource={restockRequests}
          rowKey="id"
          scroll={{ x: 1100 }}
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 条记录`,
          }}
        />
      ),
    },
  ];

  return (
    <div className="animate-slide-up">
      <Card className="shadow-sm">
        <div className="flex justify-between items-center mb-4">
          <Title level={3} className="!mb-0">
            药物管理
          </Title>
          <Text type="secondary">共 {drugBatches.length} 个批次，{drugDispenses.length} 条发药记录</Text>
        </div>

        <Tabs activeKey={activeTab} onChange={handleTabChange} items={tabItems} type="card" />
      </Card>

      <Modal
        title="新增药物批次"
        open={addBatchModalOpen}
        onOk={handleAddBatch}
        onCancel={() => setAddBatchModalOpen(false)}
        width={600}
        okText="确认新增"
        cancelText="取消"
      >
        <Form form={addBatchForm} layout="vertical">
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="projectId"
                label="所属项目"
                rules={[{ required: true, message: '请选择项目' }]}
              >
                <Select placeholder="请选择项目">
                  {projects.map((project) => (
                    <Option key={project.id} value={project.id}>
                      {project.name}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="drugName"
                label="药物名称"
                rules={[{ required: true, message: '请输入药物名称' }]}
              >
                <Input placeholder="请输入药物名称" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="batchNo"
                label="批次号"
                rules={[{ required: true, message: '请输入批次号' }]}
              >
                <Input placeholder="例如：BATCH-2024-001" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="expiryDate"
                label="有效期"
                rules={[{ required: true, message: '请选择有效期' }]}
              >
                <DatePicker style={{ width: '100%' }} placeholder="选择有效期" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="quantity"
                label="初始库存"
                rules={[{ required: true, message: '请输入初始库存' }]}
              >
                <InputNumber style={{ width: '100%' }} min={1} placeholder="请输入初始库存" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="warningThreshold"
                label="预警阈值"
                rules={[{ required: true, message: '请输入预警阈值' }]}
              >
                <InputNumber style={{ width: '100%' }} min={1} placeholder="库存低于此值将预警" />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="manufacturer"
                label="生产厂家"
                rules={[{ required: true, message: '请输入生产厂家' }]}
              >
                <Input placeholder="请输入生产厂家" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="storageCondition"
                label="存储条件"
                rules={[{ required: true, message: '请输入存储条件' }]}
              >
                <Input placeholder="例如：2-8°C冷藏" />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>

      <Modal
        title={`发药 - ${selectedBatch?.drugName}`}
        open={dispenseModalOpen}
        onOk={handleDispense}
        onCancel={() => {
          setDispenseModalOpen(false);
          setSelectedBatch(null);
          setDispenseCheckResult(null);
        }}
        width={500}
        okText="确认发药"
        cancelText="取消"
        okButtonProps={{
          disabled: !dispenseCheckResult?.canDispense,
        }}
      >
        {selectedBatch && (
          <>
            <Descriptions size="small" column={1} className="mb-4">
              <Descriptions.Item label="批次号">{selectedBatch.batchNo}</Descriptions.Item>
              <Descriptions.Item label="当前库存">
                <Tag color={isLowStock(selectedBatch) ? 'red' : 'green'}>{selectedBatch.quantity}</Tag>
              </Descriptions.Item>
              <Descriptions.Item label="有效期">
                {formatDate(selectedBatch.expiryDate)}
                <Text type={getDaysToExpiry(selectedBatch.expiryDate) <= 30 ? 'danger' : 'secondary'} className="ml-2">
                  (剩余 {getDaysToExpiry(selectedBatch.expiryDate)} 天)
                </Text>
              </Descriptions.Item>
              <Descriptions.Item label="生产厂家">{selectedBatch.manufacturer}</Descriptions.Item>
            </Descriptions>

            <Form form={dispenseForm} layout="vertical">
              <Form.Item
                name="subjectId"
                label="选择受试者"
                rules={[{ required: true, message: '请选择受试者' }]}
              >
                <Select placeholder="请选择受试者" showSearch optionFilterProp="children">
                  {subjects.map((subject) => (
                    <Option key={subject.id} value={subject.id}>
                      {subject.name} - {subject.medicalRecordNo}
                    </Option>
                  ))}
                </Select>
              </Form.Item>

              <Form.Item
                name="quantity"
                label="发放数量"
                rules={[{ required: true, message: '请输入发放数量' }]}
              >
                <InputNumber
                  style={{ width: '100%' }}
                  min={1}
                  max={selectedBatch.quantity}
                  placeholder="请输入发放数量"
                  onChange={handleDispenseQuantityChange}
                />
              </Form.Item>

              {dispenseCheckResult && (
                <Alert
                  message={dispenseCheckResult.canDispense ? '可以发药' : '无法发药'}
                  description={dispenseCheckResult.message}
                  type={dispenseCheckResult.canDispense ? 'success' : 'error'}
                  showIcon
                  className="mb-4"
                />
              )}

              <Form.Item name="notes" label="备注">
                <Input.TextArea rows={2} placeholder="请输入备注（可选）" />
              </Form.Item>
            </Form>
          </>
        )}
      </Modal>

      <Modal
        title="补货审批"
        open={approvalModalOpen}
        footer={
          <Space>
            <Button
              danger
              icon={<CloseCircleOutlined />}
              onClick={() => handleApproval(false)}
            >
              拒绝
            </Button>
            <Button
              type="primary"
              icon={<CheckCircleOutlined />}
              onClick={() => handleApproval(true)}
            >
              批准
            </Button>
          </Space>
        }
        onCancel={() => {
          setApprovalModalOpen(false);
          setSelectedRestock(null);
        }}
        width={500}
      >
        {selectedRestock && (
          <>
            {(() => {
              const batch = drugBatches.find((b) => b.id === selectedRestock.drugBatchId);
              return (
                <Descriptions size="small" column={1} className="mb-4">
                  <Descriptions.Item label="药物名称">{batch?.drugName || '-'}</Descriptions.Item>
                  <Descriptions.Item label="批次号">{batch?.batchNo || '-'}</Descriptions.Item>
                  <Descriptions.Item label="申请数量">
                    <Tag color="blue">{selectedRestock.requestedQuantity}</Tag>
                  </Descriptions.Item>
                  <Descriptions.Item label="申请时间">
                    {formatDateTime(selectedRestock.requestedAt)}
                  </Descriptions.Item>
                  <Descriptions.Item label="申请说明">
                    {selectedRestock.notes || '-'}
                  </Descriptions.Item>
                  <Descriptions.Item label="当前库存">
                    {batch?.quantity || '-'}
                  </Descriptions.Item>
                </Descriptions>
              );
            })()}

            <Form form={approvalForm} layout="vertical">
              <Form.Item name="approvalNotes" label="审批意见">
                <Input.TextArea rows={3} placeholder="请输入审批意见（可选）" />
              </Form.Item>
            </Form>
          </>
        )}
      </Modal>

      <Modal
        title="详情"
        open={detailModalOpen}
        footer={null}
        onCancel={() => {
          setDetailModalOpen(false);
          setSelectedBatch(null);
          setSelectedRestock(null);
        }}
        width={600}
      >
        {selectedBatch && (
          <Descriptions bordered column={1} size="small">
            <Descriptions.Item label="药物名称">{selectedBatch.drugName}</Descriptions.Item>
            <Descriptions.Item label="批次号">{selectedBatch.batchNo}</Descriptions.Item>
            <Descriptions.Item label="所属项目">{getProjectName(selectedBatch.projectId)}</Descriptions.Item>
            <Descriptions.Item label="当前库存">
              <Progress
                percent={getStockPercent(selectedBatch)}
                status={isLowStock(selectedBatch) ? 'exception' : 'active'}
                strokeColor={isLowStock(selectedBatch) ? '#ff4d4f' : '#52c41a'}
                format={() => selectedBatch.quantity}
              />
            </Descriptions.Item>
            <Descriptions.Item label="预警阈值">{selectedBatch.warningThreshold}</Descriptions.Item>
            <Descriptions.Item label="有效期">
              {formatDate(selectedBatch.expiryDate)}
              <Text
                type={getDaysToExpiry(selectedBatch.expiryDate) <= 30 ? 'danger' : 'secondary'}
                className="ml-2"
              >
                (剩余 {getDaysToExpiry(selectedBatch.expiryDate)} 天)
              </Text>
            </Descriptions.Item>
            <Descriptions.Item label="状态">
              {(() => {
                const config = DRUG_STATUS_MAP[selectedBatch.status];
                return <Tag color={config.color}>{config.label}</Tag>;
              })()}
            </Descriptions.Item>
            <Descriptions.Item label="存储条件">{selectedBatch.storageCondition}</Descriptions.Item>
            <Descriptions.Item label="生产厂家">{selectedBatch.manufacturer}</Descriptions.Item>
            <Descriptions.Item label="入库日期">{formatDate(selectedBatch.receivedDate)}</Descriptions.Item>
          </Descriptions>
        )}
        {selectedRestock && !selectedBatch && (
          <Descriptions bordered column={1} size="small">
            <Descriptions.Item label="申请编号">{selectedRestock.id}</Descriptions.Item>
            <Descriptions.Item label="申请时间">{formatDateTime(selectedRestock.requestedAt)}</Descriptions.Item>
            <Descriptions.Item label="状态">
              {(() => {
                const config = RESTOCK_STATUS_MAP[selectedRestock.status];
                return <Tag color={config.color}>{config.label}</Tag>;
              })()}
            </Descriptions.Item>
            <Descriptions.Item label="申请数量">{selectedRestock.requestedQuantity}</Descriptions.Item>
            <Descriptions.Item label="申请说明">{selectedRestock.notes || '-'}</Descriptions.Item>
            {selectedRestock.approvedAt && (
              <Descriptions.Item label="审批时间">
                {formatDateTime(selectedRestock.approvedAt)}
              </Descriptions.Item>
            )}
          </Descriptions>
        )}
      </Modal>
    </div>
  );
};

export default DrugManagement;
