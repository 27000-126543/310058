import React, { useEffect } from 'react';
import { Modal, Form, Input, Select, DatePicker, InputNumber, Button, Card, Tabs, Tag } from 'antd';
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons';
import type { Project, Site, Criterion } from '../../../types';
import dayjs from 'dayjs';

interface ProjectModalProps {
  open: boolean;
  onCancel: () => void;
  onSubmit: (values: any) => void;
  initialValues?: Project | null;
  loading?: boolean;
}

const { Option } = Select;
const { TextArea } = Input;
const { RangePicker } = DatePicker;

interface SiteFormValue {
  name: string;
  code: string;
  city: string;
  address: string;
  principalInvestigator: string;
  targetEnrollment: number;
}

const operatorOptions = [
  { label: '等于', value: 'eq' },
  { label: '大于', value: 'gt' },
  { label: '小于', value: 'lt' },
  { label: '大于等于', value: 'gte' },
  { label: '小于等于', value: 'lte' },
  { label: '包含', value: 'contains' },
  { label: '在...之间', value: 'between' },
];

const ProjectModal: React.FC<ProjectModalProps> = ({
  open,
  onCancel,
  onSubmit,
  initialValues,
  loading = false,
}) => {
  const [form] = Form.useForm();

  useEffect(() => {
    if (open && initialValues) {
      form.setFieldsValue({
        name: initialValues.name,
        code: initialValues.code,
        phase: initialValues.phase,
        status: initialValues.status,
        description: initialValues.description,
        targetEnrollment: initialValues.targetEnrollment,
        dateRange: [dayjs(initialValues.startDate), dayjs(initialValues.endDate)],
        inclusionCriteria: initialValues.inclusionCriteria.map(c => ({
          description: c.description,
          field: c.field,
          operator: c.operator,
          value: c.value,
        })),
        exclusionCriteria: initialValues.exclusionCriteria.map(c => ({
          description: c.description,
          field: c.field,
          operator: c.operator,
          value: c.value,
        })),
        sites: initialValues.sites.map(s => ({
          name: s.name,
          code: s.code,
          city: s.city,
          address: s.address,
          principalInvestigator: s.principalInvestigator,
          targetEnrollment: s.targetEnrollment,
        })),
      });
    } else if (open) {
      form.resetFields();
    }
  }, [open, initialValues, form]);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      const dateRange = values.dateRange;
      
      const projectData = {
        name: values.name,
        code: values.code,
        phase: values.phase,
        status: values.status,
        description: values.description,
        targetEnrollment: values.targetEnrollment,
        currentEnrollment: initialValues?.currentEnrollment || 0,
        startDate: dateRange[0].format('YYYY-MM-DD'),
        endDate: dateRange[1].format('YYYY-MM-DD'),
        inclusionCriteria: values.inclusionCriteria || [],
        exclusionCriteria: values.exclusionCriteria || [],
        sites: (values.sites || []).map((s: SiteFormValue, index: number) => ({
          ...s,
          id: initialValues?.sites[index]?.id || `s${Date.now()}-${index}`,
          currentEnrollment: initialValues?.sites[index]?.currentEnrollment || 0,
        })),
        budget: initialValues?.budget || {
          total: 0,
          used: 0,
          items: [],
        },
      };

      onSubmit(projectData);
    } catch {
      // Validation error
    }
  };

  const tabItems = [
    {
      key: 'basic',
      label: '基本信息',
      children: (
        <div className="space-y-4">
          <Form.Item
            name="name"
            label="项目名称"
            rules={[{ required: true, message: '请输入项目名称' }]}
          >
            <Input placeholder="请输入项目名称" />
          </Form.Item>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item
              name="code"
              label="项目编码"
              rules={[{ required: true, message: '请输入项目编码' }]}
            >
              <Input placeholder="例如：ANTIC-001" />
            </Form.Item>
            <Form.Item
              name="phase"
              label="试验分期"
              rules={[{ required: true, message: '请选择试验分期' }]}
            >
              <Select placeholder="请选择">
                <Option value="I">I期</Option>
                <Option value="II">II期</Option>
                <Option value="III">III期</Option>
                <Option value="IV">IV期</Option>
              </Select>
            </Form.Item>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item
              name="status"
              label="项目状态"
              rules={[{ required: true, message: '请选择项目状态' }]}
            >
              <Select placeholder="请选择">
                <Option value="draft">草稿</Option>
                <Option value="recruiting">招募中</Option>
                <Option value="active">进行中</Option>
                <Option value="suspended">已暂停</Option>
                <Option value="completed">已完成</Option>
              </Select>
            </Form.Item>
            <Form.Item
              name="targetEnrollment"
              label="目标入组人数"
              rules={[{ required: true, message: '请输入目标入组人数' }]}
            >
              <InputNumber min={1} className="w-full" placeholder="请输入" />
            </Form.Item>
          </div>
          <Form.Item
            name="dateRange"
            label="试验周期"
            rules={[{ required: true, message: '请选择试验周期' }]}
          >
            <RangePicker className="w-full" />
          </Form.Item>
          <Form.Item
            name="description"
            label="项目描述"
          >
            <TextArea rows={4} placeholder="请输入项目描述" />
          </Form.Item>
        </div>
      ),
    },
    {
      key: 'criteria',
      label: '入排标准',
      children: (
        <div className="space-y-6">
          <Card title="纳入标准" size="small" className="mb-4">
            <Form.List name="inclusionCriteria">
              {(fields, { add, remove }) => (
                <>
                  {fields.map(({ key, name, ...restField }) => (
                    <div key={key} className="mb-4 p-4 bg-gray-50 rounded-lg">
                      <div className="flex justify-between items-center mb-3">
                        <Tag color="green">纳入标准 #{key + 1}</Tag>
                        <Button
                          type="text"
                          danger
                          icon={<DeleteOutlined />}
                          onClick={() => remove(name)}
                        >
                          删除
                        </Button>
                      </div>
                      <div className="grid grid-cols-12 gap-3">
                        <div className="col-span-5">
                          <Form.Item
                            {...restField}
                            name={[name, 'description']}
                            rules={[{ required: true, message: '请输入标准描述' }]}
                          >
                            <Input placeholder="标准描述" />
                          </Form.Item>
                        </div>
                        <div className="col-span-2">
                          <Form.Item
                            {...restField}
                            name={[name, 'field']}
                            rules={[{ required: true, message: '请输入字段名' }]}
                          >
                            <Input placeholder="字段名" />
                          </Form.Item>
                        </div>
                        <div className="col-span-2">
                          <Form.Item
                            {...restField}
                            name={[name, 'operator']}
                            rules={[{ required: true, message: '请选择操作符' }]}
                          >
                            <Select options={operatorOptions} placeholder="操作符" />
                          </Form.Item>
                        </div>
                        <div className="col-span-3">
                          <Form.Item
                            {...restField}
                            name={[name, 'value']}
                            rules={[{ required: true, message: '请输入值' }]}
                          >
                            <Input placeholder="值" />
                          </Form.Item>
                        </div>
                      </div>
                    </div>
                  ))}
                  <Form.Item>
                    <Button type="dashed" onClick={() => add()} block icon={<PlusOutlined />}>
                      添加纳入标准
                    </Button>
                  </Form.Item>
                </>
              )}
            </Form.List>
          </Card>

          <Card title="排除标准" size="small">
            <Form.List name="exclusionCriteria">
              {(fields, { add, remove }) => (
                <>
                  {fields.map(({ key, name, ...restField }) => (
                    <div key={key} className="mb-4 p-4 bg-gray-50 rounded-lg">
                      <div className="flex justify-between items-center mb-3">
                        <Tag color="red">排除标准 #{key + 1}</Tag>
                        <Button
                          type="text"
                          danger
                          icon={<DeleteOutlined />}
                          onClick={() => remove(name)}
                        >
                          删除
                        </Button>
                      </div>
                      <div className="grid grid-cols-12 gap-3">
                        <div className="col-span-5">
                          <Form.Item
                            {...restField}
                            name={[name, 'description']}
                            rules={[{ required: true, message: '请输入标准描述' }]}
                          >
                            <Input placeholder="标准描述" />
                          </Form.Item>
                        </div>
                        <div className="col-span-2">
                          <Form.Item
                            {...restField}
                            name={[name, 'field']}
                            rules={[{ required: true, message: '请输入字段名' }]}
                          >
                            <Input placeholder="字段名" />
                          </Form.Item>
                        </div>
                        <div className="col-span-2">
                          <Form.Item
                            {...restField}
                            name={[name, 'operator']}
                            rules={[{ required: true, message: '请选择操作符' }]}
                          >
                            <Select options={operatorOptions} placeholder="操作符" />
                          </Form.Item>
                        </div>
                        <div className="col-span-3">
                          <Form.Item
                            {...restField}
                            name={[name, 'value']}
                            rules={[{ required: true, message: '请输入值' }]}
                          >
                            <Input placeholder="值" />
                          </Form.Item>
                        </div>
                      </div>
                    </div>
                  ))}
                  <Form.Item>
                    <Button type="dashed" onClick={() => add()} block icon={<PlusOutlined />}>
                      添加排除标准
                    </Button>
                  </Form.Item>
                </>
              )}
            </Form.List>
          </Card>
        </div>
      ),
    },
    {
      key: 'sites',
      label: '中心配置',
      children: (
        <Card title="研究中心" size="small">
          <Form.List name="sites">
            {(fields, { add, remove }) => (
              <>
                {fields.map(({ key, name, ...restField }) => (
                  <div key={key} className="mb-4 p-4 bg-gray-50 rounded-lg">
                    <div className="flex justify-between items-center mb-3">
                      <span className="font-medium">中心 #{key + 1}</span>
                      <Button
                        type="text"
                        danger
                        icon={<DeleteOutlined />}
                        onClick={() => remove(name)}
                      >
                        删除
                      </Button>
                    </div>
                    <div className="grid grid-cols-12 gap-3">
                      <div className="col-span-4">
                        <Form.Item
                          {...restField}
                          name={[name, 'name']}
                          rules={[{ required: true, message: '请输入中心名称' }]}
                        >
                          <Input placeholder="中心名称" />
                        </Form.Item>
                      </div>
                      <div className="col-span-2">
                        <Form.Item
                          {...restField}
                          name={[name, 'code']}
                          rules={[{ required: true, message: '请输入中心编码' }]}
                        >
                          <Input placeholder="中心编码" />
                        </Form.Item>
                      </div>
                      <div className="col-span-2">
                        <Form.Item
                          {...restField}
                          name={[name, 'city']}
                          rules={[{ required: true, message: '请输入城市' }]}
                        >
                          <Input placeholder="城市" />
                        </Form.Item>
                      </div>
                      <div className="col-span-4">
                        <Form.Item
                          {...restField}
                          name={[name, 'principalInvestigator']}
                          rules={[{ required: true, message: '请输入主要研究者' }]}
                        >
                          <Input placeholder="主要研究者" />
                        </Form.Item>
                      </div>
                      <div className="col-span-8">
                        <Form.Item
                          {...restField}
                          name={[name, 'address']}
                          rules={[{ required: true, message: '请输入地址' }]}
                        >
                          <Input placeholder="详细地址" />
                        </Form.Item>
                      </div>
                      <div className="col-span-4">
                        <Form.Item
                          {...restField}
                          name={[name, 'targetEnrollment']}
                          rules={[{ required: true, message: '请输入目标入组' }]}
                        >
                          <InputNumber min={0} className="w-full" placeholder="目标入组人数" />
                        </Form.Item>
                      </div>
                    </div>
                  </div>
                ))}
                <Form.Item>
                  <Button type="dashed" onClick={() => add()} block icon={<PlusOutlined />}>
                    添加研究中心
                  </Button>
                </Form.Item>
              </>
            )}
          </Form.List>
        </Card>
      ),
    },
  ];

  return (
    <Modal
      title={initialValues ? '编辑项目' : '新建项目'}
      open={open}
      onCancel={onCancel}
      onOk={handleSubmit}
      confirmLoading={loading}
      width={900}
      okText={initialValues ? '保存修改' : '创建项目'}
      cancelText="取消"
    >
      <Form
        form={form}
        layout="vertical"
        initialValues={{
          status: 'draft',
          inclusionCriteria: [],
          exclusionCriteria: [],
          sites: [],
        }}
      >
        <Tabs items={tabItems} />
      </Form>
    </Modal>
  );
};

export default ProjectModal;
