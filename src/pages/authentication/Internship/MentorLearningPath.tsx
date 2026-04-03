import {
  DownloadOutlined,
  DeleteOutlined,
  EditOutlined,
  FileTextOutlined,
  LinkOutlined,
  PlusOutlined,
  SaveOutlined,
} from '@ant-design/icons';
import {
  Button,
  Card,
  Col,
  Empty,
  Form,
  Input,
  InputNumber,
  List,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Typography,
  Upload,
  message,
} from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { http } from '../../../utils/http';
import type { UploadFile } from 'antd/es/upload/interface';
import {
  getCompactFileLabel,
  getCompactLinkLabel,
  showCreateSuccessToast,
  showUpdateSuccessToast,
} from '../../../utils';

const { Title, Text } = Typography;

interface ModuleContentItem {
  id: string;
  title: string;
  type: string;
  contentUrl?: string;
  metadata?: { assessmentFileUrl?: string; documentUrls?: string[] };
}

interface LearningModuleItem {
  id: string;
  title: string;
  description?: string;
  orderIndex: number;
  finalAssessmentDescription?: string | null;
  finalAssessmentFileUrl?: string | null;
  finalAssessmentLinkUrl?: string | null;
  contents?: ModuleContentItem[];
}

interface LearningPathItem {
  id: string;
  title: string;
  track: string;
  description?: string;
}

interface LearningPathFormValues {
  title: string;
  description?: string;
}

interface ModuleAssessmentFormValues {
  finalAssessmentDescription?: string;
  finalAssessmentLinkUrl?: string;
}

export const MentorLearningPath = () => {
  const [paths, setPaths] = useState<LearningPathItem[]>([]);
  const [selectedPathId, setSelectedPathId] = useState<string>('');

  const [modules, setModules] = useState<LearningModuleItem[]>([]);
  const [selectedModuleId, setSelectedModuleId] = useState<string>('');

  const [isLoading, setIsLoading] = useState(false);
  const [isSavingPath, setIsSavingPath] = useState(false);
  const [isCreatingPath, setIsCreatingPath] = useState(false);
  const [isDeletingPath, setIsDeletingPath] = useState(false);

  const [moduleModalOpen, setModuleModalOpen] = useState(false);
  const [editingModule, setEditingModule] = useState<LearningModuleItem | null>(null);
  const [contentModalOpen, setContentModalOpen] = useState(false);
  const [editingContent, setEditingContent] = useState<ModuleContentItem | null>(null);
  const [documentFileList, setDocumentFileList] = useState<UploadFile[]>([]);
  const [existingDocumentUrls, setExistingDocumentUrls] = useState<string[]>([]);
  const [assessmentModalOpen, setAssessmentModalOpen] = useState(false);
  const [assessmentFileList, setAssessmentFileList] = useState<UploadFile[]>([]);
  const [existingAssessmentFileUrl, setExistingAssessmentFileUrl] = useState<string>('');
  const [pathModalOpen, setPathModalOpen] = useState(false);

  const [pathForm] = Form.useForm();
  const [moduleForm] = Form.useForm();
  const [contentForm] = Form.useForm();
  const [assessmentForm] = Form.useForm<ModuleAssessmentFormValues>();
  const [createPathForm] = Form.useForm();

  const selectedModule = useMemo(
    () => modules.find((module) => module.id === selectedModuleId) || null,
    [modules, selectedModuleId],
  );

  const buildPathPayload = ({ title, description }: LearningPathFormValues) => ({
    title,
    description,
    // Keep backend compatibility while removing the separate Track field from the UI.
    track: title,
  });

  const loadPaths = async () => {
    setIsLoading(true);
    try {
      const res = await http.get<{ hits?: LearningPathItem[]; data?: LearningPathItem[] }>('/learning-paths');
      const records = res?.hits || res?.data || [];
      setPaths(records);

      const hasCurrentPath = records.some((path) => path.id === selectedPathId);
      const nextId = hasCurrentPath ? selectedPathId : records[0]?.id;
      if (nextId) {
        setSelectedPathId(nextId);
      } else {
        setSelectedPathId('');
        setModules([]);
        setSelectedModuleId('');
        pathForm.resetFields();
      }
    } catch {
      message.error('Không tải được danh sách lộ trình đào tạo');
    } finally {
      setIsLoading(false);
    }
  };

  const loadPathDetail = async (pathId: string) => {
    if (!pathId) return;
    setIsLoading(true);
    try {
      const detail = await http.get<any>(`/learning-paths/${pathId}`);
      setModules((detail?.modules || []).sort((a: LearningModuleItem, b: LearningModuleItem) => a.orderIndex - b.orderIndex));
      setSelectedModuleId((detail?.modules || [])[0]?.id || '');

      pathForm.setFieldsValue({
        title: detail?.title,
        description: detail?.description,
      });
    } catch {
      message.error('Không tải được chi tiết lộ trình đào tạo');
      setModules([]);
      setSelectedModuleId('');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadPaths();
  }, []);

  useEffect(() => {
    if (!selectedPathId) return;
    loadPathDetail(selectedPathId);
  }, [selectedPathId]);

  const savePathMetadata = async () => {
    if (!selectedPathId) return;
    try {
      pathForm.setFieldValue('track', pathForm.getFieldValue('title'));
      const values = (await pathForm.validateFields()) as LearningPathFormValues;
      setIsSavingPath(true);
      await http.patch(`/learning-paths/${selectedPathId}`, buildPathPayload(values));
      showUpdateSuccessToast('lộ trình đào tạo');
      await loadPaths();
      await loadPathDetail(selectedPathId);
    } catch {
      message.error('Không thể cập nhật lộ trình');
    } finally {
      setIsSavingPath(false);
    }
  };

  const openCreatePath = () => {
    createPathForm.resetFields();
    setPathModalOpen(true);
  };

  const submitCreatePath = async () => {
    try {
      createPathForm.setFieldValue('track', createPathForm.getFieldValue('title'));
      const values = (await createPathForm.validateFields()) as LearningPathFormValues;
      setIsCreatingPath(true);
      const created = await http.post<{ id?: string; data?: { id?: string } }>(
        '/learning-paths',
        buildPathPayload(values),
      );
      const createdId = created?.id || created?.data?.id;

      showCreateSuccessToast('lộ trình đào tạo');
      setPathModalOpen(false);
      await loadPaths();

      if (createdId) {
        setSelectedPathId(createdId);
      }
    } catch (error: any) {
      if (!error?.errorFields) {
        message.error('Không thể tạo lộ trình đào tạo');
      }
    } finally {
      setIsCreatingPath(false);
    }
  };

  const removePath = async () => {
    if (!selectedPathId) return;

    try {
      setIsDeletingPath(true);
      await http.delete(`/learning-paths/${selectedPathId}`);
      message.success('Đã xóa lộ trình đào tạo');
      await loadPaths();
    } catch {
      message.error('Không thể xóa lộ trình đào tạo');
    } finally {
      setIsDeletingPath(false);
    }
  };

  const openCreateModule = () => {
    setEditingModule(null);
    moduleForm.resetFields();
    moduleForm.setFieldValue('orderIndex', modules.length + 1);
    setModuleModalOpen(true);
  };

  const openEditModule = (module: LearningModuleItem) => {
    setEditingModule(module);
    moduleForm.setFieldsValue(module);
    setModuleModalOpen(true);
  };

  const submitModule = async () => {
    if (!selectedPathId) return;

    try {
      const values = await moduleForm.validateFields();
      if (editingModule) {
        await http.patch(`/modules/${editingModule.id}`, { ...values, learningPathId: selectedPathId });
        showUpdateSuccessToast('học phần');
      } else {
        await http.post('/modules', { ...values, learningPathId: selectedPathId });
        showCreateSuccessToast('học phần');
      }
      setModuleModalOpen(false);
      await loadPathDetail(selectedPathId);
    } catch (error: any) {
      if (!error?.errorFields) {
        message.error('Không thể lưu học phần');
      }
    }
  };

  const removeModule = async (moduleId: string) => {
    try {
      await http.delete(`/modules/${moduleId}`);
      message.success('Đã xóa học phần');
      await loadPathDetail(selectedPathId);
    } catch {
      message.error('Không thể xóa học phần');
    }
  };

  const moveModule = async (moduleId: string, direction: 'up' | 'down') => {
    const currentIndex = modules.findIndex((module) => module.id === moduleId);
    if (currentIndex < 0) return;

    const nextIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (nextIndex < 0 || nextIndex >= modules.length) return;

    const reordered = [...modules];
    const [item] = reordered.splice(currentIndex, 1);
    reordered.splice(nextIndex, 0, item);

    const payload = reordered.map((module, index) => ({
      id: module.id,
      orderIndex: index + 1,
    }));

    try {
      await http.put(`/modules/learning-path/${selectedPathId}/order`, { modules: payload });
      setModules(
        reordered.map((module, index) => ({
          ...module,
          orderIndex: index + 1,
        })),
      );
      message.success('Đã cập nhật thứ tự học phần');
    } catch {
      message.error('Không thể cập nhật thứ tự học phần');
    }
  };

  const openCreateContent = () => {
    setEditingContent(null);
    contentForm.resetFields();
    setDocumentFileList([]);
    setExistingDocumentUrls([]);
    setContentModalOpen(true);
  };

  const openAssessmentModal = () => {
    if (!selectedModule) return;

    assessmentForm.setFieldsValue({
      finalAssessmentDescription: selectedModule.finalAssessmentDescription || '',
      finalAssessmentLinkUrl: selectedModule.finalAssessmentLinkUrl || '',
    });
    setExistingAssessmentFileUrl(selectedModule.finalAssessmentFileUrl || '');
    setAssessmentFileList([]);
    setAssessmentModalOpen(true);
  };

  const openEditContent = (content: ModuleContentItem) => {
    setEditingContent(content);
    contentForm.setFieldsValue({
      title: content.title,
      contentUrl: content.contentUrl,
      assessmentFileUrl: content.metadata?.assessmentFileUrl,
    });
    setDocumentFileList([]);
    setExistingDocumentUrls(Array.isArray(content.metadata?.documentUrls) ? content.metadata.documentUrls : []);
    setContentModalOpen(true);
  };

  const uploadStoredFile = async (file: File): Promise<string> => {
    const uploadFormData = new FormData();
    uploadFormData.append('file', file);

    const uploadResult = await http.post<{ fileName?: string; data?: { fileName?: string } }>(
      '/storage/upload',
      uploadFormData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      },
    );
    const fileName = uploadResult?.fileName || uploadResult?.data?.fileName;
    if (!fileName) {
      throw new Error('Upload tài liệu thất bại');
    }

    const urlResult = await http.get<{ url?: string; data?: { url?: string } }>(`/storage/url/${encodeURIComponent(fileName)}`);
    const fileUrl = urlResult?.url || urlResult?.data?.url;
    return fileUrl || fileName;
  };

  const submitAssessment = async () => {
    if (!selectedModule || !selectedPathId) return;

    try {
      const values = await assessmentForm.validateFields();
      const uploadedAssessmentFileUrl = assessmentFileList[0]?.originFileObj
        ? await uploadStoredFile(assessmentFileList[0].originFileObj as File)
        : existingAssessmentFileUrl || null;

      await http.patch(`/modules/${selectedModule.id}`, {
        learningPathId: selectedPathId,
        finalAssessmentDescription: values.finalAssessmentDescription?.trim() || null,
        finalAssessmentLinkUrl: values.finalAssessmentLinkUrl?.trim() || null,
        finalAssessmentFileUrl: uploadedAssessmentFileUrl,
      });

      showUpdateSuccessToast('bài kiểm tra cuối module');
      setAssessmentModalOpen(false);
      setAssessmentFileList([]);
      await loadPathDetail(selectedPathId);
    } catch (error: any) {
      if (!error?.errorFields) {
        message.error('Không thể lưu bài kiểm tra cuối module');
      }
    }
  };

  const submitContent = async () => {
    if (!selectedModuleId) return;

    try {
      const values = await contentForm.validateFields();
      const uploadedDocumentUrls = await Promise.all(
        documentFileList
          .map((fileItem) => fileItem.originFileObj)
          .filter(Boolean)
          .map((file) => uploadStoredFile(file as File)),
      );
      const documentUrls = Array.from(new Set([...existingDocumentUrls, ...uploadedDocumentUrls]));
      const payload = {
        moduleId: selectedModuleId,
        type: 'video',
        title: values.title,
        contentUrl: values.contentUrl,
        assessmentFileUrl: values.assessmentFileUrl,
        documentUrls,
      };

      if (editingContent) {
        await http.patch(`/training-content/contents/${editingContent.id}`, payload);
        showUpdateSuccessToast('bài giảng');
      } else {
        await http.post('/training-content/contents', payload);
        showCreateSuccessToast('bài giảng');
      }
      setContentModalOpen(false);
      setDocumentFileList([]);
      setExistingDocumentUrls([]);
      await loadPathDetail(selectedPathId);
    } catch (error: any) {
      if (!error?.errorFields) {
        message.error('Không thể lưu bài giảng');
      }
    }
  };

  const removeContent = async (contentId: string) => {
    try {
      await http.delete(`/training-content/contents/${contentId}`);
      message.success('Đã xóa bài giảng');
      await loadPathDetail(selectedPathId);
    } catch {
      message.error('Không thể xóa bài giảng');
    }
  };

  return (
    <div style={{ padding: 24 }}>
      <style>{`
        .learning-path-create-form .ant-form-item:nth-child(2) {
          display: none;
        }
      `}</style>
      <Space direction='vertical' style={{ width: '100%' }} size={16}>
        <Title level={3} style={{ margin: 0 }}>
          Quản lý lộ trình đào tạo
        </Title>

        <Card loading={isLoading} bodyStyle={{ padding: 20 }}>
          <Form form={pathForm} layout='vertical'>
            <Row gutter={[20, 20]} align='top'>
              <Col xs={24} lg={8}>
                <div
                  style={{
                    height: '100%',
                    padding: 16,
                    border: '1px solid #eef2ff',
                    borderRadius: 12,
                    background: '#fafbff',
                  }}
                >
                  <Text strong style={{ display: 'block', marginBottom: 12 }}>
                    Chọn lộ trình
                  </Text>
                  <Space direction='vertical' size={12} style={{ width: '100%' }}>
                    <Select
                      style={{ width: '100%' }}
                      value={selectedPathId}
                      onChange={setSelectedPathId}
                      options={paths.map((path) => ({
                        value: path.id,
                        label: path.title,
                      }))}
                    />
                    <Button icon={<PlusOutlined />} type='primary' onClick={openCreatePath} block>
                      Thêm
                    </Button>
                  </Space>
                </div>
              </Col>
              <Col xs={24} lg={16}>
                <div
                  style={{
                    height: '100%',
                    padding: 16,
                    border: '1px solid #f1f5f9',
                    borderRadius: 12,
                    background: '#fff',
                  }}
                >
                  <Row gutter={[12, 0]}>
                    <Col xs={24} md={14} xl={14}>
                      <Form.Item label='Tên lộ trình' name='title' rules={[{ required: true, message: 'Bắt buộc' }]}>
                        <Input />
                      </Form.Item>
                    </Col>
                    <Col xs={0} style={{ display: 'none' }}>
                      <Form.Item label='Track' name='track' rules={[{ required: true, message: 'Bắt buộc' }]}>
                        <Input />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={10} xl={10}>
                      <Form.Item label='Mô tả' name='description'>
                        <Input />
                      </Form.Item>
                    </Col>
                  </Row>
                  <Row justify='end' align='middle' gutter={12} style={{ marginTop: 4 }}>
                    <Col flex='none'>
                      <Popconfirm
                        title='Xóa lộ trình này?'
                        description='Lộ trình và danh sách học phần của lộ trình này sẽ không còn hiển thị nữa.'
                        okText='Xóa'
                        cancelText='Hủy'
                        onConfirm={removePath}
                        disabled={!selectedPathId}
                      >
                        <Button
                          danger
                          type='text'
                          icon={<DeleteOutlined />}
                          loading={isDeletingPath}
                          disabled={!selectedPathId}
                          aria-label='Xóa lộ trình'
                          style={{ paddingInline: 6 }}
                        />
                      </Popconfirm>
                    </Col>
                    <Col xs={24} sm={14} md={10} xl={8}>
                      <Button
                        type='primary'
                        icon={<SaveOutlined />}
                        onClick={savePathMetadata}
                        loading={isSavingPath}
                        disabled={!selectedPathId}
                        style={{ width: '100%' }}
                      >
                        Lưu thông tin lộ trình
                      </Button>
                    </Col>
                  </Row>
                </div>
              </Col>
            </Row>
          </Form>
        </Card>

        <Row gutter={[16, 16]}>
          <Col xs={24} lg={10}>
            <Card
              title={`Danh sách học phần (${modules.length})`}
              style={{ height: '100%' }}
              bodyStyle={{ minHeight: 220 }}
              extra={
                <Button icon={<PlusOutlined />} type='primary' onClick={openCreateModule} disabled={!selectedPathId}>
                  Thêm học phần
                </Button>
              }
              loading={isLoading}
            >
              <List
                dataSource={modules}
                locale={{ emptyText: 'Chưa có học phần' }}
                renderItem={(module, index) => (
                  <List.Item
                    onClick={() => setSelectedModuleId(module.id)}
                    style={{
                      cursor: 'pointer',
                      background: selectedModuleId === module.id ? '#f0f5ff' : 'transparent',
                      borderRadius: 8,
                      paddingLeft: 12,
                      alignItems: 'center',
                    }}
                    actions={[
                      <Button type='text' icon={<EditOutlined />} onClick={() => openEditModule(module)} style={{ paddingInline: 6 }} />,
                      <Popconfirm
                        title='Xóa học phần này?'
                        description='Dữ liệu bài giảng trong học phần có thể bị ảnh hưởng.'
                        okText='Xóa'
                        cancelText='Hủy'
                        onConfirm={() => removeModule(module.id)}
                      >
                        <Button danger type='text' icon={<DeleteOutlined />} style={{ paddingInline: 6 }} />
                      </Popconfirm>,
                    ]}
                  >
                    <List.Item.Meta
                      title={`#${module.orderIndex} - ${module.title}`}
                      description={module.description || 'Không có mô tả'}
                    />
                  </List.Item>
                )}
              />
            </Card>
          </Col>

          <Col xs={24} lg={14}>
            <Card
              title={selectedModule ? `Bài giảng của: ${selectedModule.title}` : 'Bài giảng'}
              style={{ height: '100%' }}
              bodyStyle={{ minHeight: 220 }}
              extra={
                <Space wrap>
                  <Button
                    icon={<PlusOutlined />}
                    type='primary'
                    onClick={openAssessmentModal}
                    disabled={!selectedModuleId}
                  >
                    Bai kiem tra cuoi
                  </Button>
                  <Button icon={<PlusOutlined />} type='primary' onClick={openCreateContent} disabled={!selectedModuleId}>
                    Them bai giang
                  </Button>
                </Space>
              }
              loading={isLoading}
            >
              {!selectedModule ? (
                <Empty description='Hay chon hoc phan de quan ly bai giang' />
              ) : (
                <Space direction='vertical' size={16} style={{ width: '100%' }}>
                  <List
                    dataSource={selectedModule.contents || []}
                    locale={{ emptyText: 'Chua co bai giang trong hoc phan nay' }}
                    renderItem={(content) => (
                      <List.Item
                        actions={[
                          <Button type='text' icon={<EditOutlined />} onClick={() => openEditContent(content)} />,
                          <Popconfirm
                            title='Xoa bai giang nay?'
                            okText='Xoa'
                            cancelText='Huy'
                            onConfirm={() => removeContent(content.id)}
                          >
                            <Button danger type='text' icon={<DeleteOutlined />} />
                          </Popconfirm>,
                        ]}
                      >
                        <List.Item.Meta
                          title={content.title}
                          description={
                            <Space direction='vertical' size={6} style={{ width: '100%' }}>
                              <Text type='secondary' style={{ wordBreak: 'break-all' }}>
                                Video: {content.contentUrl ? getCompactLinkLabel(content.contentUrl, 'Khong co URL') : 'Khong co URL'}
                              </Text>
                              {content.metadata?.assessmentFileUrl ? (
                                <Text type='secondary' style={{ wordBreak: 'break-word' }}>
                                  Danh gia: {getCompactLinkLabel(content.metadata.assessmentFileUrl, 'Mo danh gia')}
                                </Text>
                              ) : null}
                              {Array.isArray(content.metadata?.documentUrls) && content.metadata.documentUrls.length > 0 ? (
                                <Text type='secondary'>
                                  Tai lieu dinh kem:{' '}
                                  {content.metadata.documentUrls
                                    .slice(0, 2)
                                    .map((url) => getCompactFileLabel(url))
                                    .join(', ')}
                                  {content.metadata.documentUrls.length > 2
                                    ? ` +${content.metadata.documentUrls.length - 2} file`
                                    : ''}
                                </Text>
                              ) : null}
                            </Space>
                          }
                        />
                      </List.Item>
                    )}
                  />

                  <Card
                    size='small'
                    title='Bai kiem tra cuoi module'
                    style={{ borderRadius: 12, background: '#FAFCFF', border: '1px solid #E2E8F0' }}
                    extra={
                      <Button type='link' style={{ paddingInline: 0 }} onClick={openAssessmentModal}>
                        Cap nhat
                      </Button>
                    }
                  >
                    <Space direction='vertical' size={12} style={{ width: '100%' }}>
                      <Text>
                        {selectedModule.finalAssessmentDescription || 'Chua co mo ta cho bai kiem tra cuoi module nay.'}
                      </Text>
                      <Space wrap size={[8, 8]}>
                        {selectedModule.finalAssessmentFileUrl ? (
                          <Button
                            icon={<DownloadOutlined />}
                            onClick={() => window.open(selectedModule.finalAssessmentFileUrl!, '_blank', 'noopener,noreferrer')}
                          >
                            {getCompactFileLabel(selectedModule.finalAssessmentFileUrl, 'Tai lieu bai kiem tra')}
                          </Button>
                        ) : null}
                        {selectedModule.finalAssessmentLinkUrl ? (
                          <Button
                            icon={<LinkOutlined />}
                            onClick={() => window.open(selectedModule.finalAssessmentLinkUrl!, '_blank', 'noopener,noreferrer')}
                          >
                            {getCompactLinkLabel(selectedModule.finalAssessmentLinkUrl, 'Mo link tai lieu')}
                          </Button>
                        ) : null}
                        {!selectedModule.finalAssessmentFileUrl && !selectedModule.finalAssessmentLinkUrl ? (
                          <Text type='secondary'>Chua co file hoac link tai lieu cho module nay.</Text>
                        ) : null}
                      </Space>
                    </Space>
                  </Card>
                </Space>
              )}
            </Card>
          </Col>
        </Row>
      </Space>

      <Modal
        title='Thêm lộ trình đào tạo'
        open={pathModalOpen}
        onCancel={() => setPathModalOpen(false)}
        onOk={submitCreatePath}
        confirmLoading={isCreatingPath}
        destroyOnClose
      >
        <Form form={createPathForm} layout='vertical' className='learning-path-create-form'>
          <Form.Item label='Tên lộ trình' name='title' rules={[{ required: true, message: 'Bắt buộc' }]}>
            <Input placeholder='Ví dụ: Lộ trình Backend' />
          </Form.Item>
          <Form.Item label='Track' name='track' rules={[{ required: true, message: 'Bắt buộc' }]}>
            <Input placeholder='Ví dụ: Backend Development' />
          </Form.Item>
          <Form.Item label='Mô tả' name='description'>
            <Input.TextArea rows={3} placeholder='Mô tả ngắn về mục tiêu đào tạo' />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={editingModule ? 'Cập nhật học phần' : 'Thêm học phần'}
        open={moduleModalOpen}
        onCancel={() => setModuleModalOpen(false)}
        onOk={submitModule}
        destroyOnClose
      >
        <Form form={moduleForm} layout='vertical'>
          <Form.Item label='Tên học phần' name='title' rules={[{ required: true, message: 'Bắt buộc' }]}>
            <Input />
          </Form.Item>
          <Form.Item label='Mô tả' name='description'>
            <Input.TextArea rows={3} />
          </Form.Item>
          <Form.Item label='Thứ tự' name='orderIndex' rules={[{ required: true, message: 'Bắt buộc' }]}>
            <InputNumber style={{ width: '100%' }} min={1} />
          </Form.Item>
          <Form.Item label='Điểm qua môn' name='passingScore' initialValue={80}>
            <InputNumber style={{ width: '100%' }} min={0} max={100} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={selectedModule ? `Bai kiem tra cuoi: ${selectedModule.title}` : 'Bai kiem tra cuoi module'}
        open={assessmentModalOpen}
        onCancel={() => {
          setAssessmentModalOpen(false);
          setAssessmentFileList([]);
        }}
        onOk={submitAssessment}
        destroyOnClose
      >
        <Form form={assessmentForm} layout='vertical'>
          <Form.Item label='Upload tai lieu'>
            <Upload
              maxCount={1}
              fileList={assessmentFileList}
              beforeUpload={() => false}
              onChange={({ fileList }) => setAssessmentFileList(fileList.slice(-1))}
            >
              <Button icon={<FileTextOutlined />}>Chon tai lieu</Button>
            </Upload>
            {existingAssessmentFileUrl ? (
              <Button
                type='link'
                style={{ paddingInline: 0, marginTop: 8 }}
                onClick={() => window.open(existingAssessmentFileUrl, '_blank', 'noopener,noreferrer')}
              >
                {getCompactFileLabel(existingAssessmentFileUrl, 'Tai lieu hien tai')}
              </Button>
            ) : null}
          </Form.Item>
          <Form.Item label='Duong link tai lieu' name='finalAssessmentLinkUrl'>
            <Input placeholder='https://...' />
          </Form.Item>
          <Form.Item label='Mo ta' name='finalAssessmentDescription'>
            <Input.TextArea rows={4} placeholder='Mo ta yeu cau, cach nop va tieu chi danh gia.' />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        title={editingContent ? 'Cập nhật bài giảng' : 'Thêm bài giảng'}
        open={contentModalOpen}
        onCancel={() => setContentModalOpen(false)}
        onOk={submitContent}
        destroyOnClose
      >
        <Form form={contentForm} layout='vertical'>
          <Form.Item label='Tên bài giảng' name='title' rules={[{ required: true, message: 'Bắt buộc' }]}>
            <Input />
          </Form.Item>
          <Form.Item label='URL link vid' name='contentUrl' rules={[{ required: true, message: 'Bắt buộc' }]}>
            <Input />
          </Form.Item>
          <Form.Item label='Upload tài liệu'>
            <Upload
              multiple
              fileList={documentFileList}
              beforeUpload={() => false}
              onChange={({ fileList }) => setDocumentFileList(fileList)}
            >
              <Button>Chọn tài liệu</Button>
            </Upload>
          </Form.Item>
          <Form.Item label='URL link đánh giá' name='assessmentFileUrl'>
            <Input placeholder='Ví dụ: link Google Form/Quiz/Test đánh giá' />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};
