import React, { useState } from 'react';
import { Modal, Form, Checkbox, DatePicker, Input, message, Descriptions, Alert } from 'antd';
import { useSubjectStore } from '../../../store/useSubjectStore';
import { formatDate } from '../../../utils/format';
import type { Subject } from '../../../types';

interface InformedConsentModalProps {
  open: boolean;
  subject: Subject | null;
  onCancel: () => void;
  onSuccess: () => void;
}

const InformedConsentModal: React.FC<InformedConsentModalProps> = ({
  open,
  subject,
  onCancel,
  onSuccess,
}) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const signInformedConsent = useSubjectStore((state) => state.signInformedConsent);

  const handleOk = async () => {
    try {
      const values = await form.validateFields();
      if (!subject) return;

      setLoading(true);
      
      signInformedConsent(subject.id, {
        version: values.version,
        signedAt: values.signedAt.toISOString(),
        signedBy: subject.name,
        witness: values.witness,
      });

      message.success('知情同意书签署成功');
      onSuccess();
      form.resetFields();
    } catch (error) {
      console.error('签署失败:', error);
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
      title="知情同意书签署"
      open={open}
      width={800}
      onOk={handleOk}
      onCancel={handleCancel}
      confirmLoading={loading}
      okText="确认签署"
      cancelText="取消"
    >
      {subject && (
        <div className="space-y-4">
          <Alert
            message="知情同意书"
            description="请仔细阅读以下知情同意书内容，确认您已充分理解研究的目的、过程、风险和收益。"
            type="info"
            showIcon
            className="mb-4"
          />

          <Descriptions
            title="知情同意书模板 v1.0"
            bordered
            column={1}
            size="small"
            className="mb-4"
          >
            <Descriptions.Item label="研究项目">
              {subject.projectId === 'p001' ? '新型抗肿瘤药物III期临床试验' : '糖尿病新药II期临床试验'}
            </Descriptions.Item>
            <Descriptions.Item label="研究目的">
              评估试验药物在目标患者人群中的安全性和有效性
            </Descriptions.Item>
            <Descriptions.Item label="研究过程">
              您将接受为期约12个月的治疗和随访，包括定期体检、实验室检查、药物发放等
            </Descriptions.Item>
            <Descriptions.Item label="可能的风险">
              可能出现恶心、呕吐、肝功能异常等不良反应，研究人员会密切监测并及时处理
            </Descriptions.Item>
            <Descriptions.Item label="可能的收益">
              可能获得最新的治疗方案，相关检查费用由研究承担，同时为医学研究做出贡献
            </Descriptions.Item>
            <Descriptions.Item label="您的权利">
              您可以随时退出研究，无需任何理由，您的医疗权益不受影响
            </Descriptions.Item>
            <Descriptions.Item label="保密承诺">
              您的个人信息将被严格保密，仅用于研究目的
            </Descriptions.Item>
          </Descriptions>

          <Form form={form} layout="vertical">
            <Form.Item
              name="version"
              label="知情同意书版本"
              initialValue="v1.0"
              rules={[{ required: true, message: '请输入版本号' }]}
            >
              <Input placeholder="请输入版本号" />
            </Form.Item>

            <Form.Item
              name="signedAt"
              label="签署日期"
              initialValue={null}
              rules={[{ required: true, message: '请选择签署日期' }]}
            >
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>

            <Form.Item
              name="witness"
              label="见证人（如有）"
            >
              <Input placeholder="请输入见证人姓名" />
            </Form.Item>

            <Form.Item
              name="agreement"
              valuePropName="checked"
              rules={[
                {
                  validator: (_, value) =>
                    value
                      ? Promise.resolve()
                      : Promise.reject(new Error('请确认已阅读并理解知情同意书')),
                },
              ]}
            >
              <Checkbox>
                我已仔细阅读并充分理解以上知情同意书内容，自愿参加本研究，知晓我的权利和可能的风险。
                受试者签名：{subject.name} 日期：{formatDate(new Date())}
              </Checkbox>
            </Form.Item>
          </Form>
        </div>
      )}
    </Modal>
  );
};

export default InformedConsentModal;
