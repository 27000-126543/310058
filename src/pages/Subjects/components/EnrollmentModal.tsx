import React, { useState, useMemo } from 'react';
import { Modal, Form, Select, message, Descriptions, Alert, Spin } from 'antd';
import { useSubjectStore } from '../../../store/useSubjectStore';
import { useProjectStore } from '../../../store/useProjectStore';
import { formatDate } from '../../../utils/format';
import type { Subject, Site } from '../../../types';

interface EnrollmentModalProps {
  open: boolean;
  subject: Subject | null;
  onCancel: () => void;
  onSuccess: () => void;
}

const EnrollmentModal: React.FC<EnrollmentModalProps> = ({
  open,
  subject,
  onCancel,
  onSuccess,
}) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const enrollSubject = useSubjectStore((state) => state.enrollSubject);
  const projects = useProjectStore((state) => state.projects);

  const availableSites = useMemo(() => {
    if (!subject) return [];
    const project = projects.find(p => p.id === subject.projectId);
    return project?.sites || [];
  }, [subject, projects]);

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      if (!subject) return;

      if (!subject.informedConsent) {
        message.error('请先签署知情同意书');
        return;
      }

      setLoading(true);
      
      const randomization = await enrollSubject(subject.id, values.siteId);
      
      message.success(
        <div>
          <p>入组成功！</p>
          <p>随机号：{randomization.randomNumber}</p>
          <p>试验组：{randomization.group === 'experimental' ? '试验组' : '对照组'}</p>
        </div>
      );
      
      onSuccess();
      form.resetFields();
    } catch (error) {
      console.error('入组失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    form.resetFields();
    onCancel();
  };

  return (
    <Modal
      title="入组登记"
      open={open}
      width={600}
      onOk={handleOk}
      onCancel={handleCancel}
      confirmLoading={loading}
      okText="确认入组"
      cancelText="取消"
    >
      {loading && (
        <div className="absolute inset-0 bg-white/80 flex items-center justify-center z-10">
          <Spin tip="系统正在分配随机号..." />
        </div>
      )}
      
      {subject && (
        <div className="space-y-4">
          {!subject.informedConsent && (
            <Alert
              message="未签署知情同意书"
              description="请先签署知情同意书后再进行入组登记"
              type="warning"
              showIcon
              className="mb-4"
            />
          )}

          <Alert
            message="入组确认"
            description="确认以下信息无误后，系统将自动分配随机号并完成入组"
            type="info"
            showIcon
            className="mb-4"
          />

          <Descriptions bordered column={1} size="small" className="mb-4">
            <Descriptions.Item label="受试者姓名">{subject.name}</Descriptions.Item>
            <Descriptions.Item label="性别">{subject.gender === 'male' ? '男' : '女'}</Descriptions.Item>
            <Descriptions.Item label="年龄">{subject.age}岁</Descriptions.Item>
            <Descriptions.Item label="病历号">{subject.medicalRecordNo}</Descriptions.Item>
            <Descriptions.Item label="筛选日期">{formatDate(subject.screeningDate)}</Descriptions.Item>
            {subject.informedConsent && (
              <>
                <Descriptions.Item label="知情同意书版本">
                  {subject.informedConsent.version}
                </Descriptions.Item>
                <Descriptions.Item label="签署日期">
                  {formatDate(subject.informedConsent.signedAt)}
                </Descriptions.Item>
              </>
            )}
          </Descriptions>

          <Form form={form} layout="vertical">
            <Form.Item
              name="siteId"
              label="选择研究中心"
              rules={[{ required: true, message: '请选择研究中心' }]}
            >
              <Select
                placeholder="请选择研究中心"
                disabled={!subject.informedConsent}
                options={availableSites.map((site: Site) => ({
                  label: `${site.name} (${site.code})`,
                  value: site.id,
                }))}
              />
            </Form.Item>

            <Alert
              message="随机化说明"
              description={
                <div>
                  <p>• 系统将采用中心分层区组随机化方法分配随机号</p>
                  <p>• 随机号格式：{subject.projectId === 'p001' ? 'ANTIC-001-XXX' : 'DIAB-002-XXX'}</p>
                  <p>• 试验组和对照组比例为 1:1</p>
                  <p>• 入组日期：{formatDate(new Date())}</p>
                </div>
              }
              type="info"
              showIcon
            />
          </Form>
        </div>
      )}
    </Modal>
  );
};

export default EnrollmentModal;
