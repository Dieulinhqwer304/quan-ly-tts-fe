import {
    BookOutlined,
    CheckCircleFilled,
    ClockCircleOutlined,
    CloudUploadOutlined,
    DownOutlined,
    DownloadOutlined,
    FileTextOutlined,
    LinkOutlined,
    PlayCircleOutlined,
    QuestionCircleOutlined,
    RightOutlined
} from '@ant-design/icons';
import { Button, Card, Col, Empty, Input, List, Modal, Row, Skeleton, Space, Tag, Typography, Upload, message } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { UploadFile } from 'antd/es/upload/interface';
import { RouteConfig } from '../../../constants';
import { useLearningPath } from '../../../hooks/Internship/useLearningPath';
import { useMeIntern } from '../../../hooks/Internship/useInterns';
import { useMyProgress } from '../../../hooks/Internship/useStudentProgress';
import { LearningPath } from '../../../services/Internship/learningPath';
import { getMyModuleAssessmentBoard, submitModuleAssessment, type ModuleAssessmentBoard } from '../../../services/Internship/moduleAssessments';
import { StudentProgress } from '../../../services/Internship/studentProgress';
import { http } from '../../../utils/http';
import { getCompactFileLabel, getCompactLinkLabel } from '../../../utils';

const { Title, Text } = Typography;

type DashboardModule = {
    id: string;
    title: string;
    description: string;
    orderIndex: number;
    finalAssessmentDescription?: string | null;
    finalAssessmentFileUrl?: string | null;
    finalAssessmentLinkUrl?: string | null;
    contents?: Array<{
        id?: string;
        title?: string;
        contentUrl?: string;
        type?: string;
        metadata?: { assessmentFileUrl?: string; documentUrls?: string[] };
    }>;
    quizzes?: Array<{ id: string; title?: string }>;
    sequence: number;
    status: 'Completed' | 'In Progress';
};

type LearningMaterialItem = {
    id: string;
    title: string;
    type: 'video' | 'document' | 'quiz' | 'assessment' | 'other';
    contentUrl?: string;
    assessmentFileUrl?: string;
    documentUrls?: string[];
};

type ModuleSubmissionFormState = {
    submissionLinkUrl: string;
    submissionDescription: string;
};

const buildLearningMaterials = (module: DashboardModule | null): LearningMaterialItem[] => {
    if (!module) return [];

    const materialsFromContents = (module.contents || []).map((content, index) => {
        const rawType = String(content.type || '').toLowerCase();
        const normalizedType: LearningMaterialItem['type'] =
            rawType === 'video' ? 'video' : rawType === 'document' || rawType === 'file' ? 'document' : 'other';

        return {
            id: String(content.id || `content-${index}`),
            title: String(content.title || `Bài giảng ${index + 1}`),
            type: normalizedType,
            contentUrl: content.contentUrl,
            assessmentFileUrl: content.metadata?.assessmentFileUrl,
            documentUrls: Array.isArray(content.metadata?.documentUrls) ? content.metadata.documentUrls : []
        };
    });

    const materialsFromQuizzes = (module.quizzes || []).map((quiz, index) => ({
        id: String(quiz.id || `quiz-${index}`),
        title: String(quiz.title || `Bài kiểm tra ${index + 1}`),
        type: 'quiz' as const
    }));

    return [
        ...materialsFromContents,
        ...materialsFromQuizzes,
        {
            id: `final-assessment-${module.id}`,
            title: 'Bài kiểm tra cuối học phần',
            type: 'assessment' as const
        }
    ];
};

export const InternLearningPath = () => {
    const navigate = useNavigate();
    const [selectedLearningModuleId, setSelectedLearningModuleId] = useState<string>('');
    const [selectedMaterialId, setSelectedMaterialId] = useState<string>('');
    const [assessmentBoard, setAssessmentBoard] = useState<ModuleAssessmentBoard | null>(null);
    const [isLoadingAssessmentBoard, setIsLoadingAssessmentBoard] = useState(false);
    const [submissionModalOpen, setSubmissionModalOpen] = useState(false);
    const [submissionFileList, setSubmissionFileList] = useState<UploadFile[]>([]);
    const [submissionForm, setSubmissionForm] = useState<ModuleSubmissionFormState>({
        submissionLinkUrl: '',
        submissionDescription: ''
    });
    const [isSubmittingAssessment, setIsSubmittingAssessment] = useState(false);

    const { data: internRes, isLoading: isLoadingIntern } = useMeIntern();
    const { data: progressRes, isLoading: isLoadingProgress } = useMyProgress();

    const intern = useMemo(() => (internRes?.data || internRes) as { track?: string } | null, [internRes]);
    const progress = useMemo(() => (progressRes?.data || progressRes) as StudentProgress | null, [progressRes]);
    const learningTrack = intern?.track || progress?.learningPath?.track || '';

    const { data: learningPathRes, isLoading: isLoadingLearningPath } = useLearningPath(learningTrack);
    const learningPath = useMemo(() => (learningPathRes?.data || learningPathRes) as LearningPath | null, [learningPathRes]);

    const modules = useMemo<DashboardModule[]>(() => {
        if (!learningPath?.modules) return [];

        const completedSet = new Set(progress?.modulesCompleted || []);
        const orderedModules = [...learningPath.modules].sort((firstModule, secondModule) => {
            if (firstModule.orderIndex !== secondModule.orderIndex) {
                return firstModule.orderIndex - secondModule.orderIndex;
            }

            return firstModule.createdAt.localeCompare(secondModule.createdAt);
        });
        const fallbackCurrentModule = orderedModules.find((module) => !completedSet.has(module.id));
        const activeModuleId = progress?.currentModuleId || fallbackCurrentModule?.id;

        return orderedModules.map((module, index) => ({
            id: module.id,
            title: module.title,
            description: module.description,
            orderIndex: module.orderIndex,
            finalAssessmentDescription: module.finalAssessmentDescription,
            finalAssessmentFileUrl: module.finalAssessmentFileUrl,
            finalAssessmentLinkUrl: module.finalAssessmentLinkUrl,
            contents: Array.isArray(module.contents)
                ? (module.contents as Array<{
                      id?: string;
                      title?: string;
                      contentUrl?: string;
                      type?: string;
                      metadata?: { assessmentFileUrl?: string; documentUrls?: string[] };
                  }>)
                : [],
            quizzes: Array.isArray(module.quizzes) ? (module.quizzes as Array<{ id: string; title?: string }>) : [],
            sequence: index + 1,
            status: completedSet.has(module.id) ? 'Completed' : 'In Progress'
        }));
    }, [learningPath, progress]);

    const selectedLearningModule = useMemo(
        () => modules.find((module) => module.id === selectedLearningModuleId) || null,
        [modules, selectedLearningModuleId]
    );

    const selectedLearningMaterials = useMemo<LearningMaterialItem[]>(() => {
        if (!selectedLearningModule) return [];

        const materialsFromContents = (selectedLearningModule.contents || []).map((content, index) => {
            const rawType = String(content.type || '').toLowerCase();
            const normalizedType: LearningMaterialItem['type'] =
                rawType === 'video' ? 'video' : rawType === 'document' || rawType === 'file' ? 'document' : 'other';

            return {
                id: String(content.id || `content-${index}`),
                title: String(content.title || `Bài giảng ${index + 1}`),
                type: normalizedType,
                contentUrl: content.contentUrl,
                assessmentFileUrl: content.metadata?.assessmentFileUrl,
                documentUrls: Array.isArray(content.metadata?.documentUrls) ? content.metadata.documentUrls : []
            };
        });

        const materialsFromQuizzes = (selectedLearningModule.quizzes || []).map((quiz, index) => ({
            id: String(quiz.id || `quiz-${index}`),
            title: String(quiz.title || `Bài kiểm tra ${index + 1}`),
            type: 'quiz' as const
        }));

        return buildLearningMaterials(selectedLearningModule);
    }, [selectedLearningModule]);

    const assessmentByModuleId = useMemo(() => {
        return (assessmentBoard?.modules || []).reduce<Record<string, ModuleAssessmentBoard['modules'][number]>>(
            (accumulator, item) => {
                accumulator[item.moduleId] = item;
                return accumulator;
            },
            {}
        );
    }, [assessmentBoard]);

    const selectedAssessment = selectedLearningModule ? assessmentByModuleId[selectedLearningModule.id] : undefined;

    const isLoading = isLoadingIntern || isLoadingProgress || (Boolean(learningTrack) && isLoadingLearningPath);

    const uploadAssessmentFile = async (file: File): Promise<string> => {
        const uploadFormData = new FormData();
        uploadFormData.append('file', file);

        const uploadResult = await http.post<{ fileName?: string; data?: { fileName?: string } }>(
            '/storage/upload',
            uploadFormData,
            {
                headers: {
                    'Content-Type': 'multipart/form-data'
                }
            }
        );
        const fileName = uploadResult?.fileName || uploadResult?.data?.fileName;
        if (!fileName) {
            throw new Error('Upload tai lieu that bai');
        }

        const urlResult = await http.get<{ url?: string; data?: { url?: string } }>(
            `/storage/url/${encodeURIComponent(fileName)}`
        );
        return urlResult?.url || urlResult?.data?.url || fileName;
    };

    const loadAssessmentBoard = async () => {
        setIsLoadingAssessmentBoard(true);
        try {
            const board = await getMyModuleAssessmentBoard();
            setAssessmentBoard(board);
        } catch (error) {
            console.error(error);
            message.error('Không thể tải dữ liệu bài kiểm tra cuối theo học phần.');
        } finally {
            setIsLoadingAssessmentBoard(false);
        }
    };

    useEffect(() => {
        if (!selectedLearningMaterials.length) {
            setSelectedMaterialId('');
            return;
        }

        const selectedStillExists = selectedLearningMaterials.some((material) => material.id === selectedMaterialId);
        if (selectedStillExists) {
            return;
        }

        setSelectedMaterialId(selectedLearningMaterials[0].id);
    }, [selectedLearningMaterials, selectedMaterialId]);

    useEffect(() => {
        void loadAssessmentBoard();
    }, []);

    const selectedMaterial = useMemo(
        () => selectedLearningMaterials.find((material) => material.id === selectedMaterialId) || null,
        [selectedLearningMaterials, selectedMaterialId],
    );

    const getYoutubeEmbedUrl = (url?: string): string | null => {
        if (!url) return null;

        try {
            const parsedUrl = new URL(url);
            const host = parsedUrl.hostname.toLowerCase();

            if (host.includes('youtu.be')) {
                const id = parsedUrl.pathname.split('/').filter(Boolean)[0];
                return id ? `https://www.youtube.com/embed/${id}` : null;
            }

            if (host.includes('youtube.com')) {
                const watchId = parsedUrl.searchParams.get('v');
                if (watchId) {
                    return `https://www.youtube.com/embed/${watchId}`;
                }

                const pathParts = parsedUrl.pathname.split('/').filter(Boolean);
                const embedIndex = pathParts.findIndex((part) => part === 'embed');
                if (embedIndex >= 0 && pathParts[embedIndex + 1]) {
                    return `https://www.youtube.com/embed/${pathParts[embedIndex + 1]}`;
                }
            }
        } catch {
            return null;
        }

        return null;
    };

    const selectedYoutubeEmbedUrl =
        selectedMaterial && !['quiz', 'assessment'].includes(selectedMaterial.type)
            ? getYoutubeEmbedUrl(selectedMaterial.contentUrl)
            : null;

    const moduleAssessmentCard = selectedLearningModule ? (
        <Card
            size='small'
            title='Bài kiểm tra cuối học phần'
            style={{ borderRadius: '12px', border: '1px solid #E2E8F0', background: '#FAFCFF' }}
            loading={isLoadingAssessmentBoard}
            extra={
                <Space wrap>
                    <Button type='link' onClick={() => navigate(RouteConfig.InternEvaluation.path)}>
                        Xem đánh giá của tôi
                    </Button>
                    <Button type='primary' onClick={openSubmissionModal} disabled={!selectedLearningModule}>
                        {selectedAssessment?.submission ? 'Nộp lại bài' : 'Nộp bài'}
                    </Button>
                </Space>
            }
        >
            <Space direction='vertical' size={12} style={{ width: '100%' }}>
                <Text>
                    {selectedAssessment?.finalAssessmentDescription ||
                        selectedLearningModule.finalAssessmentDescription ||
                        'Mentor chưa cập nhật mô tả bài kiểm tra cuối cho học phần này.'}
                </Text>
                <Space wrap size={[8, 8]}>
                    {selectedAssessment?.finalAssessmentFileUrl || selectedLearningModule.finalAssessmentFileUrl ? (
                        <Button
                            icon={<DownloadOutlined />}
                            onClick={() =>
                                window.open(
                                    selectedAssessment?.finalAssessmentFileUrl ||
                                        selectedLearningModule.finalAssessmentFileUrl ||
                                        '',
                                    '_blank',
                                    'noopener,noreferrer'
                                )
                            }
                        >
                            {getCompactFileLabel(
                                selectedAssessment?.finalAssessmentFileUrl ||
                                    selectedLearningModule.finalAssessmentFileUrl ||
                                    '',
                                'Tài liệu bài kiểm tra'
                            )}
                        </Button>
                    ) : null}
                    {selectedAssessment?.finalAssessmentLinkUrl || selectedLearningModule.finalAssessmentLinkUrl ? (
                        <Button
                            icon={<LinkOutlined />}
                            onClick={() =>
                                window.open(
                                    selectedAssessment?.finalAssessmentLinkUrl ||
                                        selectedLearningModule.finalAssessmentLinkUrl ||
                                        '',
                                    '_blank',
                                    'noopener,noreferrer'
                                )
                            }
                        >
                            {getCompactLinkLabel(
                                selectedAssessment?.finalAssessmentLinkUrl ||
                                    selectedLearningModule.finalAssessmentLinkUrl ||
                                    '',
                                'Mở link tài liệu'
                            )}
                        </Button>
                    ) : null}
                    {!selectedAssessment?.finalAssessmentFileUrl &&
                    !selectedLearningModule.finalAssessmentFileUrl &&
                    !selectedAssessment?.finalAssessmentLinkUrl &&
                    !selectedLearningModule.finalAssessmentLinkUrl ? (
                        <Text type='secondary'>Chưa có file hoặc link tài liệu được giao.</Text>
                    ) : null}
                </Space>

                <Card
                    size='small'
                    title='Bài nộp'
                    style={{ borderRadius: '12px', background: '#FFFFFF' }}
                >
                    {selectedAssessment?.submission ? (
                        <Space direction='vertical' size={10} style={{ width: '100%' }}>
                            <Space wrap size={[8, 8]}>
                                {selectedAssessment.submission.submissionFileUrl ? (
                                    <Button
                                        icon={<FileTextOutlined />}
                                        onClick={() =>
                                            window.open(
                                                selectedAssessment.submission?.submissionFileUrl || '',
                                                '_blank',
                                                'noopener,noreferrer'
                                            )
                                        }
                                    >
                                        {getCompactFileLabel(
                                            selectedAssessment.submission.submissionFileUrl,
                                            'Tài liệu đã nộp'
                                        )}
                                    </Button>
                                ) : null}
                                {selectedAssessment.submission.submissionLinkUrl ? (
                                    <Button
                                        icon={<LinkOutlined />}
                                        onClick={() =>
                                            window.open(
                                                selectedAssessment.submission?.submissionLinkUrl || '',
                                                '_blank',
                                                'noopener,noreferrer'
                                            )
                                        }
                                    >
                                        {getCompactLinkLabel(
                                            selectedAssessment.submission.submissionLinkUrl,
                                            'Mở link bài nộp'
                                        )}
                                    </Button>
                                ) : null}
                            </Space>
                            <Text>
                                {selectedAssessment.submission.submissionDescription ||
                                    'Bạn không để lại mô tả cho bài nộp này.'}
                            </Text>
                            <Space wrap size={[8, 8]}>
                                <Tag color='processing'>
                                    Đã nộp {selectedAssessment.submission.submittedAt
                                        ? new Date(selectedAssessment.submission.submittedAt).toLocaleString('vi-VN')
                                        : 'gần đây'}
                                </Tag>
                                {selectedAssessment.submission.reviewedAt ? (
                                    <Tag color='success'>Đã có đánh giá</Tag>
                                ) : (
                                    <Tag color='warning'>Đang chờ mentor đánh giá</Tag>
                                )}
                            </Space>
                            <Text type='secondary'>
                                Nhận xét: {selectedAssessment.submission.mentorFeedback || 'Chưa có nhận xét từ mentor.'}
                            </Text>
                            <Text strong>Điểm: {selectedAssessment.submission.mentorScore ?? '--'}</Text>
                        </Space>
                    ) : (
                        <Text type='secondary'>Bạn chưa nộp bài cho học phần này.</Text>
                    )}
                </Card>
            </Space>
        </Card>
    ) : null;

    function openSubmissionModal() {
        setSubmissionFileList([]);
        setSubmissionForm({
            submissionLinkUrl: selectedAssessment?.submission?.submissionLinkUrl || '',
            submissionDescription: selectedAssessment?.submission?.submissionDescription || ''
        });
        setSubmissionModalOpen(true);
    }

    const closeSubmissionModal = () => {
        setSubmissionModalOpen(false);
        setSubmissionFileList([]);
    };

    const handleSubmitAssessment = async () => {
        if (!selectedLearningModule) {
            return;
        }

        if (!submissionForm.submissionLinkUrl.trim() && submissionFileList.length === 0) {
            message.warning('Vui lòng nhập link hoặc tải tài liệu lên trước khi nộp.');
            return;
        }

        setIsSubmittingAssessment(true);
        try {
            const submissionFileUrl = submissionFileList[0]?.originFileObj
                ? await uploadAssessmentFile(submissionFileList[0].originFileObj as File)
                : selectedAssessment?.submission?.submissionFileUrl || undefined;

            await submitModuleAssessment({
                moduleId: selectedLearningModule.id,
                submissionFileUrl,
                submissionLinkUrl: submissionForm.submissionLinkUrl.trim() || undefined,
                submissionDescription: submissionForm.submissionDescription.trim() || undefined
            });

            message.success('Đã nộp bài cho học phần này.');
            closeSubmissionModal();
            await loadAssessmentBoard();
        } catch (error) {
            console.error(error);
            message.error('Không thể nộp bài cho học phần này.');
        } finally {
            setIsSubmittingAssessment(false);
        }
    };

    const handleOpenMaterial = (material: LearningMaterialItem) => {
        if (material.type === 'quiz') {
            navigate(RouteConfig.InternTest.getPath(material.id, selectedLearningModule?.id));
            return;
        }

        if (material.contentUrl) {
            window.open(material.contentUrl, '_blank', 'noopener,noreferrer');
            return;
        }
    };

    const getMaterialMeta = (type: LearningMaterialItem['type']) => {
        switch (type) {
            case 'video':
                return {
                    label: 'Video bài giảng',
                    color: 'red',
                    icon: <PlayCircleOutlined style={{ color: '#EF4444', marginTop: '4px' }} />
                };
            case 'quiz':
                return {
                    label: 'Bài kiểm tra học phần',
                    color: 'purple',
                    icon: <QuestionCircleOutlined style={{ color: '#7C3AED', marginTop: '4px' }} />
                };
            case 'assessment':
                return {
                    label: 'Bài kiểm tra cuối học phần',
                    color: 'cyan',
                    icon: <FileTextOutlined style={{ color: '#0891B2', marginTop: '4px' }} />
                };
            case 'document':
                return {
                    label: 'Tài liệu học tập',
                    color: 'orange',
                    icon: <FileTextOutlined style={{ color: '#F59E0B', marginTop: '4px' }} />
                };
            default:
                return {
                    label: 'Nội dung học tập',
                    color: 'default',
                    icon: <BookOutlined style={{ color: '#64748B', marginTop: '4px' }} />
                };
        }
    };

    const getMaterialActionLabel = (material: LearningMaterialItem) =>
        material.type === 'quiz' ? 'Làm bài kiểm tra' : material.type === 'assessment' ? 'Xem bài tập' : 'Mở nội dung';

    if (isLoading) {
        return (
            <div style={{ padding: '24px', maxWidth: '1400px', margin: '0 auto' }}>
                <Skeleton active paragraph={{ rows: 8 }} />
            </div>
        );
    }

    return (
        <div style={{ padding: '24px', maxWidth: '1400px', margin: '0 auto' }}>
            <Card
                variant='borderless'
                style={{ borderRadius: '12px', border: '1px solid #E2E8F0', marginBottom: '24px' }}
            >
                <Space direction='vertical' style={{ width: '100%' }}>
                    <Tag color='blue' style={{ width: 'fit-content' }}>
                        Lộ trình học tập
                    </Tag>
                    <Title level={3} style={{ margin: 0 }}>
                        {learningPath?.title || intern?.track || 'Chưa có lộ trình'}
                    </Title>
                    <Text type='secondary'>{learningPath?.description || 'Theo dõi học phần và nội dung đào tạo theo lộ trình.'}</Text>
                </Space>
            </Card>

            {!modules.length ? (
                <Card variant='borderless' style={{ borderRadius: '12px', border: '1px solid #E2E8F0' }}>
                    <Empty description='Bạn chưa được gán lộ trình hoặc lộ trình chưa có học phần.' />
                </Card>
            ) : (
                <>
                <Row gutter={[16, 16]} align='stretch'>
                    <Col xs={24} lg={10}>
                        <Space direction='vertical' size={16} style={{ width: '100%' }}>
                            <Card
                                variant='borderless'
                                style={{ borderRadius: '12px', border: '1px solid #E2E8F0' }}
                                title='Danh sách học phần'
                                extra={<Tag color='blue'>{`${modules.length} học phần`}</Tag>}
                            >
                                <List
                                    dataSource={modules}
                                    renderItem={(module) => {
                                        const isActive = module.id === selectedLearningModule?.id;
                                        const moduleMaterials = buildLearningMaterials(module);
                                        const moduleMaterialCount = moduleMaterials.length;

                                        return (
                                            <List.Item style={{ padding: 0, border: 'none', marginBottom: '12px' }}>
                                                <div
                                                    style={{
                                                        width: '100%',
                                                        cursor: 'pointer',
                                                        border: isActive ? '1px solid #1E40AF' : '1px solid #E2E8F0',
                                                        borderRadius: '12px',
                                                        padding: '14px 16px',
                                                        background: isActive ? '#EFF6FF' : '#FFFFFF',
                                                        transition: 'all 0.2s ease'
                                                    }}
                                                    onClick={() => {
                                                        if (isActive) {
                                                            setSelectedLearningModuleId('');
                                                            setSelectedMaterialId('');
                                                            return;
                                                        }

                                                        setSelectedLearningModuleId(module.id);
                                                        setSelectedMaterialId('');
                                                    }}
                                                >
                                                    <div style={{ width: '100%' }}>
                                                        <div
                                                            style={{
                                                                display: 'flex',
                                                                justifyContent: 'space-between',
                                                                alignItems: 'flex-start',
                                                                gap: 12
                                                            }}
                                                        >
                                                            <Space align='start' size={12}>
                                                                {module.status === 'Completed' ? (
                                                                    <CheckCircleFilled style={{ color: '#10B981', marginTop: '4px' }} />
                                                                ) : (
                                                                    <PlayCircleOutlined style={{ color: '#1E40AF', marginTop: '4px' }} />
                                                                )}
                                                                <div style={{ width: '100%' }}>
                                                                    <Text strong>{`Học phần ${module.sequence}: ${module.title}`}</Text>
                                                                    <div style={{ marginTop: '6px' }}>
                                                                        <Text type='secondary'>
                                                                            {module.description || 'Học phần này chưa có mô tả chi tiết.'}
                                                                        </Text>
                                                                    </div>
                                                                    <Space wrap size={[8, 8]} style={{ marginTop: '10px' }}>
                                                                        <Tag color={module.status === 'Completed' ? 'success' : 'processing'}>
                                                                            {module.status === 'Completed' ? 'Hoàn thành' : 'Đang học'}
                                                                        </Tag>
                                                                        <Tag color='default'>{`${moduleMaterialCount} nội dung`}</Tag>
                                                                    </Space>
                                                                </div>
                                                            </Space>

                                                            <div style={{ color: '#1E40AF', marginTop: '2px' }}>
                                                                {isActive ? <DownOutlined /> : <RightOutlined />}
                                                            </div>
                                                        </div>

                                                        {isActive ? (
                                                            <div
                                                                style={{
                                                                    marginTop: 14,
                                                                    paddingTop: 14,
                                                                    borderTop: '1px solid #D6E4FF'
                                                                }}
                                                            >
                                                                {!moduleMaterials.length ? (
                                                                    <Text type='secondary'>Học phần này chưa có bài giảng.</Text>
                                                                ) : (
                                                                    <Space direction='vertical' size={10} style={{ width: '100%' }}>
                                                                        {moduleMaterials.map((item) => {
                                                                            const materialMeta = getMaterialMeta(item.type);
                                                                            const isSelected = item.id === selectedMaterial?.id;

                                                                            return (
                                                                                <div
                                                                                    key={item.id}
                                                                                    style={{
                                                                                        border: isSelected
                                                                                            ? '1px solid #1E40AF'
                                                                                            : '1px solid #D9E2EC',
                                                                                        borderRadius: '10px',
                                                                                        padding: '12px 14px',
                                                                                        background: isSelected ? '#DBEAFE' : '#FFFFFF'
                                                                                    }}
                                                                                    onClick={(event) => {
                                                                                        event.stopPropagation();
                                                                                        setSelectedLearningModuleId(module.id);
                                                                                        setSelectedMaterialId(item.id);
                                                                                    }}
                                                                                >
                                                                                    <div
                                                                                        style={{
                                                                                            display: 'flex',
                                                                                            justifyContent: 'space-between',
                                                                                            alignItems: 'flex-start',
                                                                                            gap: 12
                                                                                        }}
                                                                                    >
                                                                                        <Space align='start' size={10}>
                                                                                            {materialMeta.icon}
                                                                                            <div>
                                                                                                <Text strong>{item.title}</Text>
                                                                                                <div style={{ marginTop: '4px' }}>
                                                                                                    <Text
                                                                                                        type='secondary'
                                                                                                        style={{ fontSize: '12px' }}
                                                                                                    >
                                                                                                        {materialMeta.label}
                                                                                                    </Text>
                                                                                                </div>
                                                                                            </div>
                                                                                        </Space>
                                                                                    </div>
                                                                                </div>
                                                                            );
                                                                        })}
                                                                    </Space>
                                                                )}
                                                            </div>
                                                        ) : null}
                                                    </div>
                                                </div>
                                            </List.Item>
                                        );
                                    }}
                                />
                            </Card>

                            <Card
                                variant='borderless'
                                style={{ borderRadius: '12px', border: '1px solid #E2E8F0', display: 'none' }}
                                title={
                                    selectedLearningModule
                                        ? `Danh sách bài giảng - ${selectedLearningModule.title}`
                                        : 'Danh sách bài giảng'
                                }
                                extra={
                                    selectedLearningModule ? (
                                        <Tag color='blue'>{`${selectedLearningMaterials.length} nội dung`}</Tag>
                                    ) : null
                                }
                            >
                                {!selectedLearningModule ? (
                                    <Empty description='Chọn học phần để hiển thị danh sách bài giảng.' />
                                ) : !selectedLearningMaterials.length ? (
                                    <Empty description='Học phần này chưa có bài giảng, video hoặc quiz.' />
                                ) : (
                                    <Space direction='vertical' size={14} style={{ width: '100%' }}>
                                        <Text type='secondary'>
                                            {selectedLearningModule.description ||
                                                'Chọn một bài giảng bên dưới để xem thông tin chi tiết ở khung bên phải.'}
                                        </Text>
                                        <List
                                            dataSource={selectedLearningMaterials}
                                            locale={{ emptyText: 'Học phần này chưa có bài giảng.' }}
                                            renderItem={(item) => {
                                                const materialMeta = getMaterialMeta(item.type);
                                                const isSelected = item.id === selectedMaterial?.id;

                                                return (
                                                    <List.Item style={{ padding: 0, border: 'none', marginBottom: '12px' }}>
                                                        <div
                                                            style={{
                                                                width: '100%',
                                                                border: isSelected ? '1px solid #1E40AF' : '1px solid #E2E8F0',
                                                                borderRadius: '12px',
                                                                padding: '14px 16px',
                                                                background: isSelected ? '#EFF6FF' : '#FFFFFF',
                                                                cursor: 'pointer',
                                                                transition: 'all 0.2s ease'
                                                            }}
                                                            onClick={() => setSelectedMaterialId(item.id)}
                                                        >
                                                            <div
                                                                style={{
                                                                    display: 'flex',
                                                                    justifyContent: 'space-between',
                                                                    alignItems: 'flex-start',
                                                                    gap: 12
                                                                }}
                                                            >
                                                                <Space align='start' size={12}>
                                                                    {materialMeta.icon}
                                                                    <div>
                                                                        <Text strong>{item.title}</Text>
                                                                        <div style={{ marginTop: '6px' }}>
                                                                            <Text type='secondary' style={{ fontSize: '12px' }}>
                                                                                <ClockCircleOutlined style={{ marginRight: '4px' }} />
                                                                                {materialMeta.label}
                                                                            </Text>
                                                                        </div>
                                                                        <div style={{ marginTop: '8px' }}>
                                                                            <Tag color={materialMeta.color}>{materialMeta.label}</Tag>
                                                                            {item.documentUrls?.length ? (
                                                                                <Tag color='default'>{`${item.documentUrls.length} tài liệu`}</Tag>
                                                                            ) : null}
                                                                        </div>
                                                                    </div>
                                                                </Space>
                                                                <Button
                                                                    type='link'
                                                                    onClick={(event) => {
                                                                        event.stopPropagation();
                                                                        handleOpenMaterial(item);
                                                                    }}
                                                                >
                                                                    {getMaterialActionLabel(item)}
                                                                </Button>
                                                            </div>
                                                        </div>
                                                    </List.Item>
                                                );
                                            }}
                                        />
                                    </Space>
                                )}
                            </Card>
                        </Space>
                    </Col>

                    <Col xs={24} lg={14}>
                        <Space direction='vertical' size={16} style={{ width: '100%' }}>
                            <Card
                                variant='borderless'
                                style={{ borderRadius: '12px', border: '1px solid #E2E8F0' }}
                                title={selectedMaterial ? 'Chi tiết nội dung' : 'Thông tin nội dung'}
                                extra={
                                    selectedMaterial?.type === 'quiz' ? (
                                        <Button
                                            type={selectedMaterial.type === 'quiz' ? 'primary' : 'default'}
                                            onClick={() => handleOpenMaterial(selectedMaterial)}
                                            disabled={selectedMaterial.type !== 'quiz' && !selectedMaterial.contentUrl}
                                        >
                                            {getMaterialActionLabel(selectedMaterial)}
                                        </Button>
                                    ) : null
                                }
                            >
                                {!selectedLearningModule ? (
                                    <Empty description='Chọn học phần để xem nội dung học tập.' />
                                ) : !selectedLearningMaterials.length ? (
                                    <Empty description='Học phần đang chọn chưa có nội dung để hiển thị.' />
                                ) : !selectedMaterial ? (
                                    <Empty description='Chọn một nội dung ở bên trái để xem chi tiết.' />
                                ) : (
                                    <Space direction='vertical' size={16} style={{ width: '100%' }}>
                                        {selectedLearningModule.description ? (
                                            <Text type='secondary'>{selectedLearningModule.description}</Text>
                                        ) : null}

                                        {selectedMaterial.type === 'assessment' ? (
                                            moduleAssessmentCard
                                        ) : selectedMaterial.type === 'quiz' ? (
                                            <Card
                                                size='small'
                                                title='Bài kiểm tra'
                                                style={{ borderRadius: '12px', border: '1px solid #E2E8F0' }}
                                            >
                                                <Space direction='vertical' size={12}>
                                                    <Text>Đây là quiz của học phần. Bấm nút dưới để vào làm bài.</Text>
                                                    <Button type='primary' onClick={() => handleOpenMaterial(selectedMaterial)}>
                                                        Làm bài kiểm tra
                                                    </Button>
                                                </Space>
                                            </Card>
                                        ) : selectedYoutubeEmbedUrl ? (
                                            <Card
                                                size='small'
                                                title='Video bài giảng'
                                                style={{ borderRadius: '12px', border: '1px solid #E2E8F0' }}
                                            >
                                                <Space direction='vertical' size={16} style={{ width: '100%' }}>
                                                    <div style={{ position: 'relative', width: '100%', paddingTop: '56.25%' }}>
                                                        <iframe
                                                            src={selectedYoutubeEmbedUrl}
                                                            title={selectedMaterial.title}
                                                            style={{
                                                                position: 'absolute',
                                                                top: 0,
                                                                left: 0,
                                                                width: '100%',
                                                                height: '100%',
                                                                border: 0,
                                                                borderRadius: '8px'
                                                            }}
                                                            allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share'
                                                            referrerPolicy='strict-origin-when-cross-origin'
                                                            allowFullScreen
                                                        />
                                                    </div>
                                                    <Text type='secondary'>Bạn có thể xem nhanh video tại đây.</Text>
                                                </Space>
                                            </Card>
                                        ) : selectedMaterial.contentUrl ? (
                                            <Card
                                                size='small'
                                                title='Nội dung bài giảng'
                                                style={{ borderRadius: '12px', border: '1px solid #E2E8F0' }}
                                            >
                                                <Space direction='vertical' size={12}>
                                                    <Text type='secondary'>
                                                        Bài giảng này được mở ở tab mới để bạn xem tài liệu hoặc nội dung đầy đủ.
                                                    </Text>
                                                </Space>
                                            </Card>
                                        ) : (
                                            <Card
                                                size='small'
                                                title='Nội dung bài giảng'
                                                style={{ borderRadius: '12px', border: '1px solid #E2E8F0' }}
                                            >
                                                <Text type='secondary'>Bài giảng này chưa có URL để mở trực tiếp.</Text>
                                            </Card>
                                        )}

                                        {selectedMaterial.documentUrls?.length || selectedMaterial.assessmentFileUrl ? (
                                            <Card
                                                size='small'
                                                title='Tài liệu'
                                                style={{ borderRadius: '12px', border: '1px solid #E2E8F0' }}
                                            >
                                                <Space direction='vertical' size={14} style={{ width: '100%' }}>
                                                    {selectedMaterial.documentUrls?.length ? (
                                                        <div>
                                                            <div style={{ marginTop: '10px' }}>
                                                                <Space wrap size={[8, 8]}>
                                                                    {selectedMaterial.documentUrls.map((url, index) => (
                                                                        <Button
                                                                            key={`${url}-${index}`}
                                                                            icon={<FileTextOutlined />}
                                                                            onClick={() =>
                                                                                window.open(url, '_blank', 'noopener,noreferrer')
                                                                            }
                                                                        >
                                                                            Tài liệu
                                                                        </Button>
                                                                    ))}
                                                                </Space>
                                                            </div>
                                                        </div>
                                                    ) : null}

                                                    {selectedMaterial.assessmentFileUrl ? (
                                                        <div>
                                                            <div style={{ marginTop: '10px' }}>
                                                                <Button
                                                                    icon={<LinkOutlined />}
                                                                    onClick={() =>
                                                                        window.open(
                                                                            selectedMaterial.assessmentFileUrl,
                                                                            '_blank',
                                                                            'noopener,noreferrer'
                                                                        )
                                                                    }
                                                                >
                                                                    Tài liệu
                                                                </Button>
                                                            </div>
                                                        </div>
                                                    ) : null}
                                                </Space>
                                            </Card>
                                        ) : null}
                                    </Space>
                                )}
                            </Card>

                        </Space>
                    </Col>
                </Row>

                {false && (<Row gutter={[16, 16]}>
                    <Col xs={24} md={10}>
                        <Card
                            variant='borderless'
                            style={{ borderRadius: '12px', border: '1px solid #E2E8F0' }}
                            title='Danh sách học phần'
                        >
                            <List
                                dataSource={modules}
                                renderItem={(module) => (
                                    <List.Item
                                        style={{
                                            cursor: 'pointer',
                                            border: module.id === selectedLearningModule?.id ? '1px solid #1E40AF' : '1px solid #E2E8F0',
                                            borderRadius: '8px',
                                            marginBottom: '8px',
                                            padding: '12px',
                                            background: module.id === selectedLearningModule?.id ? '#f0f7ff' : '#fff'
                                        }}
                                        onClick={() => setSelectedLearningModuleId(module.id)}
                                    >
                                        <div style={{ width: '100%' }}>
                                            <Space align='start'>
                                                {module.status === 'Completed' ? (
                                                    <CheckCircleFilled style={{ color: '#10B981', marginTop: '4px' }} />
                                                ) : (
                                                    <PlayCircleOutlined style={{ color: '#1E40AF', marginTop: '4px' }} />
                                                )}
                                                <div>
                                                    <Text strong>{`Học phần ${module.sequence}: ${module.title}`}</Text>
                                                    <div>
                                                        <Tag
                                                            color={
                                                                module.status === 'Completed'
                                                                    ? 'success'
                                                                    : 'processing'
                                                            }
                                                            style={{ marginTop: '6px' }}
                                                        >
                                                            {module.status === 'Completed' ? 'Hoàn thành' : 'Đang học'}
                                                        </Tag>
                                                    </div>
                                                </div>
                                            </Space>
                                        </div>
                                    </List.Item>
                                )}
                            />
                        </Card>
                    </Col>
                    <Col xs={24} md={14}>
                        <Card
                            variant='borderless'
                            style={{ borderRadius: '12px', border: '1px solid #E2E8F0' }}
                            title={selectedLearningModule ? `Nội dung: ${selectedLearningModule.title}` : 'Nội dung học phần'}
                        >
                            {!selectedLearningModule ? (
                                <Empty description='Chọn học phần để xem bài giảng và video.' />
                            ) : (
                                <Space direction='vertical' style={{ width: '100%' }} size={16}>
                                    <Card
                                        size='small'
                                        title='Bài kiểm tra cuối học phần'
                                        style={{
                                            borderRadius: '12px',
                                            border: '1px solid #E2E8F0',
                                            background: '#FAFCFF',
                                            display: 'none'
                                        }}
                                        loading={isLoadingAssessmentBoard}
                                        extra={
                                            <Space wrap>
                                                <Button type='link' onClick={() => navigate(RouteConfig.InternEvaluation.path)}>
                                                    Xem đánh giá của tôi
                                                </Button>
                                                <Button type='primary' onClick={openSubmissionModal} disabled={!selectedLearningModule}>
                                                    {selectedAssessment?.submission ? 'Nộp lại bài' : 'Nộp bài'}
                                                </Button>
                                            </Space>
                                        }
                                    >
                                        <Space direction='vertical' size={12} style={{ width: '100%' }}>
                                            <Text>
                                                {selectedAssessment?.finalAssessmentDescription ||
                                                    selectedLearningModule.finalAssessmentDescription ||
                                                    'Mentor chưa cập nhật mô tả bài kiểm tra cuối cho học phần này.'}
                                            </Text>
                                            <Space wrap size={[8, 8]}>
                                                {selectedAssessment?.finalAssessmentFileUrl || selectedLearningModule.finalAssessmentFileUrl ? (
                                                    <Button
                                                        icon={<DownloadOutlined />}
                                                        onClick={() =>
                                                            window.open(
                                                                selectedAssessment?.finalAssessmentFileUrl ||
                                                                    selectedLearningModule.finalAssessmentFileUrl ||
                                                                    '',
                                                                '_blank',
                                                                'noopener,noreferrer'
                                                            )
                                                        }
                                                    >
                                                        {getCompactFileLabel(
                                                            selectedAssessment?.finalAssessmentFileUrl ||
                                                                selectedLearningModule.finalAssessmentFileUrl ||
                                                                '',
                                                            'Tài liệu bài kiểm tra'
                                                        )}
                                                    </Button>
                                                ) : null}
                                                {selectedAssessment?.finalAssessmentLinkUrl || selectedLearningModule.finalAssessmentLinkUrl ? (
                                                    <Button
                                                        icon={<LinkOutlined />}
                                                        onClick={() =>
                                                            window.open(
                                                                selectedAssessment?.finalAssessmentLinkUrl ||
                                                                    selectedLearningModule.finalAssessmentLinkUrl ||
                                                                    '',
                                                                '_blank',
                                                                'noopener,noreferrer'
                                                            )
                                                        }
                                                    >
                                                        {getCompactLinkLabel(
                                                            selectedAssessment?.finalAssessmentLinkUrl ||
                                                                selectedLearningModule.finalAssessmentLinkUrl ||
                                                                '',
                                                            'Mở link tài liệu'
                                                        )}
                                                    </Button>
                                                ) : null}
                                                {!selectedAssessment?.finalAssessmentFileUrl &&
                                                !selectedLearningModule.finalAssessmentFileUrl &&
                                                !selectedAssessment?.finalAssessmentLinkUrl &&
                                                !selectedLearningModule.finalAssessmentLinkUrl ? (
                                                    <Text type='secondary'>Chưa có file hoặc link tài liệu được giao.</Text>
                                                ) : null}
                                            </Space>

                                            <Card
                                                size='small'
                                                title='Bài bạn đã nộp'
                                                style={{ borderRadius: '12px', background: '#FFFFFF' }}
                                            >
                                                {selectedAssessment?.submission ? (
                                                    <Space direction='vertical' size={10} style={{ width: '100%' }}>
                                                        <Space wrap size={[8, 8]}>
                                                            {selectedAssessment.submission.submissionFileUrl ? (
                                                                <Button
                                                                    icon={<FileTextOutlined />}
                                                                    onClick={() =>
                                                                        window.open(
                                                                            selectedAssessment.submission?.submissionFileUrl || '',
                                                                            '_blank',
                                                                            'noopener,noreferrer'
                                                                        )
                                                                    }
                                                                >
                                                                    {getCompactFileLabel(
                                                                        selectedAssessment.submission.submissionFileUrl,
                                                                        'Tài liệu đã nộp'
                                                                    )}
                                                                </Button>
                                                            ) : null}
                                                            {selectedAssessment.submission.submissionLinkUrl ? (
                                                                <Button
                                                                    icon={<LinkOutlined />}
                                                                    onClick={() =>
                                                                        window.open(
                                                                            selectedAssessment.submission?.submissionLinkUrl || '',
                                                                            '_blank',
                                                                            'noopener,noreferrer'
                                                                        )
                                                                    }
                                                                >
                                                                    {getCompactLinkLabel(
                                                                        selectedAssessment.submission.submissionLinkUrl,
                                                                        'Mở link bài nộp'
                                                                    )}
                                                                </Button>
                                                            ) : null}
                                                        </Space>
                                                        <Text>
                                                            {selectedAssessment.submission.submissionDescription ||
                                                                'Bạn không để lại mô tả cho bài nộp này.'}
                                                        </Text>
                                                        <Space wrap size={[8, 8]}>
                                                            <Tag color='processing'>
                                                                Đã nộp {selectedAssessment.submission.submittedAt
                                                                    ? new Date(selectedAssessment.submission.submittedAt).toLocaleString('vi-VN')
                                                                    : 'gần đây'}
                                                            </Tag>
                                                            {selectedAssessment.submission.reviewedAt ? (
                                                                <Tag color='success'>Đã có đánh giá</Tag>
                                                            ) : (
                                                                <Tag color='warning'>Đang chờ mentor đánh giá</Tag>
                                                            )}
                                                        </Space>
                                                        <Text type='secondary'>
                                                            Nhận xét: {selectedAssessment.submission.mentorFeedback || 'Chưa có nhận xét từ mentor.'}
                                                        </Text>
                                                        <Text strong>
                                                            Điểm: {selectedAssessment.submission.mentorScore ?? '--'}
                                                        </Text>
                                                    </Space>
                                                ) : (
                                                    <Text type='secondary'>Bạn chưa nộp bài cho học phần này.</Text>
                                                )}
                                            </Card>
                                        </Space>
                                    </Card>
                                    <List
                                        dataSource={selectedLearningMaterials}
                                        locale={{ emptyText: 'Học phần này chưa có bài giảng/video.' }}
                                        renderItem={(item) => (
                                            <List.Item
                                                style={{
                                                    border: item.id === selectedMaterial?.id ? '1px solid #1E40AF' : '1px solid #E2E8F0',
                                                    borderRadius: '8px',
                                                    padding: '12px',
                                                    marginBottom: '8px',
                                                    background: item.id === selectedMaterial?.id ? '#f0f7ff' : '#fff',
                                                    cursor: 'pointer'
                                                }}
                                                onClick={() => setSelectedMaterialId(item.id)}
                                                actions={[
                                                    <Button type='link' onClick={() => handleOpenMaterial(item)}>
                                                        {item.type === 'quiz' ? 'Làm bài kiểm tra' : 'Mở nội dung'}
                                                    </Button>
                                                ]}
                                            >
                                                <Space align='start'>
                                                    {item.type === 'video' ? (
                                                        <PlayCircleOutlined style={{ color: '#ef4444', marginTop: '4px' }} />
                                                    ) : item.type === 'quiz' ? (
                                                        <QuestionCircleOutlined style={{ color: '#722ed1', marginTop: '4px' }} />
                                                    ) : item.type === 'document' ? (
                                                        <FileTextOutlined style={{ color: '#fa8c16', marginTop: '4px' }} />
                                                    ) : (
                                                        <BookOutlined style={{ color: '#64748b', marginTop: '4px' }} />
                                                    )}
                                                    <div>
                                                        <Text strong>{item.title}</Text>
                                                        <div>
                                                            <Text type='secondary' style={{ fontSize: '12px' }}>
                                                                <ClockCircleOutlined style={{ marginRight: '4px' }} />
                                                                {item.type === 'video'
                                                                    ? 'Video bài giảng'
                                                                    : item.type === 'quiz'
                                                                      ? 'Bài kiểm tra học phần'
                                                                : 'Tài liệu học tập'}
                                                            </Text>
                                                        </div>
                                                        {item.assessmentFileUrl ? (
                                                            <div style={{ marginTop: '6px' }}>
                                                                <Button
                                                                    type='link'
                                                                    size='small'
                                                                    style={{ padding: 0 }}
                                                                    onClick={() =>
                                                                        window.open(item.assessmentFileUrl, '_blank', 'noopener,noreferrer')
                                                                    }
                                                                >
                                                                    {`Mở ${getCompactLinkLabel(item.assessmentFileUrl, 'đánh giá')}`}
                                                                </Button>
                                                            </div>
                                                        ) : null}
                                                    </div>
                                                </Space>
                                            </List.Item>
                                        )}
                                    />
                                    <Card
                                        variant='borderless'
                                        style={{ borderRadius: '12px', border: '1px solid #E2E8F0' }}
                                        title='Xem trước nội dung'
                                    >
                                        {!selectedMaterial ? (
                                            <Empty description='Chọn nội dung để xem trước.' />
                                        ) : selectedMaterial.type === 'quiz' ? (
                                            <Space direction='vertical'>
                                                <Text>Bài này là quiz, bấm nút dưới để vào làm bài.</Text>
                                                <Button type='primary' onClick={() => handleOpenMaterial(selectedMaterial)}>
                                                    Làm bài kiểm tra
                                                </Button>
                                            </Space>
                                        ) : selectedYoutubeEmbedUrl ? (
                                            <Space direction='vertical' style={{ width: '100%' }} size={16}>
                                                <div style={{ position: 'relative', width: '100%', paddingTop: '56.25%' }}>
                                                    <iframe
                                                        src={selectedYoutubeEmbedUrl}
                                                        title={selectedMaterial.title}
                                                        style={{
                                                            position: 'absolute',
                                                            top: 0,
                                                            left: 0,
                                                            width: '100%',
                                                            height: '100%',
                                                            border: 0,
                                                            borderRadius: '8px'
                                                        }}
                                                        allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share'
                                                        referrerPolicy='strict-origin-when-cross-origin'
                                                        allowFullScreen
                                                    />
                                                </div>
                                                {selectedMaterial.documentUrls?.length ? (
                                                    <Space direction='vertical' size={8} style={{ width: '100%' }}>
                                                        <Text strong>Tài liệu đính kèm</Text>
                                                        {selectedMaterial.documentUrls.map((url, index) => (
                                                            <Button
                                                                key={`${url}-${index}`}
                                                                onClick={() => window.open(url, '_blank', 'noopener,noreferrer')}
                                                            >
                                                                {getCompactFileLabel(url, `Tài liệu ${index + 1}`)}
                                                            </Button>
                                                        ))}
                                                    </Space>
                                                ) : null}
                                                {selectedMaterial.assessmentFileUrl ? (
                                                    <Button
                                                        onClick={() =>
                                                            window.open(
                                                                selectedMaterial.assessmentFileUrl,
                                                                '_blank',
                                                                'noopener,noreferrer',
                                                            )
                                                        }
                                                    >
                                                        {`Mở ${getCompactLinkLabel(selectedMaterial.assessmentFileUrl, 'đánh giá')}`}
                                                    </Button>
                                                ) : null}
                                            </Space>
                                        ) : selectedMaterial.contentUrl ? (
                                            <Space direction='vertical'>
                                                <Button type='primary' onClick={() => handleOpenMaterial(selectedMaterial)}>
                                                    Mở nội dung
                                                </Button>
                                                {selectedMaterial.documentUrls?.length ? (
                                                    <Space direction='vertical' size={8}>
                                                        <Text strong>Tài liệu đính kèm</Text>
                                                        {selectedMaterial.documentUrls.map((url, index) => (
                                                            <Button
                                                                key={`${url}-${index}`}
                                                                onClick={() => window.open(url, '_blank', 'noopener,noreferrer')}
                                                            >
                                                                {getCompactFileLabel(url, `Tài liệu ${index + 1}`)}
                                                            </Button>
                                                        ))}
                                                    </Space>
                                                ) : null}
                                                {selectedMaterial.assessmentFileUrl ? (
                                                    <Button
                                                        onClick={() =>
                                                            window.open(
                                                                selectedMaterial.assessmentFileUrl,
                                                                '_blank',
                                                                'noopener,noreferrer',
                                                            )
                                                        }
                                                    >
                                                        {`Mở ${getCompactLinkLabel(selectedMaterial.assessmentFileUrl, 'đánh giá')}`}
                                                    </Button>
                                                ) : null}
                                            </Space>
                                        ) : (
                                            <Space direction='vertical'>
                                                <Text type='secondary'>Nội dung này chưa có URL.</Text>
                                                {selectedMaterial.documentUrls?.length ? (
                                                    <Space direction='vertical' size={8}>
                                                        <Text strong>Tài liệu đính kèm</Text>
                                                        {selectedMaterial.documentUrls.map((url, index) => (
                                                            <Button
                                                                key={`${url}-${index}`}
                                                                onClick={() => window.open(url, '_blank', 'noopener,noreferrer')}
                                                            >
                                                                {getCompactFileLabel(url, `Tài liệu ${index + 1}`)}
                                                            </Button>
                                                        ))}
                                                    </Space>
                                                ) : null}
                                                {selectedMaterial.assessmentFileUrl ? (
                                                    <Button
                                                        onClick={() =>
                                                            window.open(
                                                                selectedMaterial.assessmentFileUrl,
                                                                '_blank',
                                                                'noopener,noreferrer',
                                                            )
                                                        }
                                                    >
                                                        {`Mở ${getCompactLinkLabel(selectedMaterial.assessmentFileUrl, 'đánh giá')}`}
                                                    </Button>
                                                ) : null}
                                            </Space>
                                        )}
                                    </Card>
                                    {moduleAssessmentCard}
                                </Space>
                            )}
                        </Card>
                    </Col>
                </Row>)}
                </>
            )}
            <Modal
                title={selectedLearningModule ? `Nộp bài cho ${selectedLearningModule.title}` : 'Nộp bài cuối học phần'}
                open={submissionModalOpen}
                onCancel={closeSubmissionModal}
                onOk={handleSubmitAssessment}
                confirmLoading={isSubmittingAssessment}
                destroyOnClose
            >
                <Space direction='vertical' size={16} style={{ width: '100%' }}>
                    <Text type='secondary'>Bạn có thể nộp file, link, hoặc kết hợp cả hai. Mô tả giúp mentor hiểu cách bạn thực hiện bài.</Text>
                    <Input
                        prefix={<LinkOutlined style={{ color: '#94A3B8' }} />}
                        placeholder='https://github.com/... hoặc link bài làm'
                        value={submissionForm.submissionLinkUrl}
                        onChange={(event) =>
                            setSubmissionForm((previous) => ({
                                ...previous,
                                submissionLinkUrl: event.target.value
                            }))
                        }
                    />
                    <Upload.Dragger
                        beforeUpload={() => false}
                        maxCount={1}
                        fileList={submissionFileList}
                        onChange={({ fileList }) => setSubmissionFileList(fileList.slice(-1))}
                        style={{ background: '#F8FAFC', border: '1px dashed #CBD5E1' }}
                    >
                        <p className='ant-upload-drag-icon'>
                            <CloudUploadOutlined style={{ color: '#2563EB' }} />
                        </p>
                        <p className='ant-upload-text'>Kéo file vào đây hoặc bấm để chọn tài liệu bài làm</p>
                    </Upload.Dragger>
                    {selectedAssessment?.submission?.submissionFileUrl ? (
                        <Button
                            type='link'
                            style={{ paddingInline: 0, justifyContent: 'flex-start' }}
                            onClick={() =>
                                window.open(
                                    selectedAssessment.submission?.submissionFileUrl || '',
                                    '_blank',
                                    'noopener,noreferrer'
                                )
                            }
                        >
                            {getCompactFileLabel(selectedAssessment.submission.submissionFileUrl, 'Tài liệu đã nộp trước đó')}
                        </Button>
                    ) : null}
                    <Input.TextArea
                        rows={4}
                        placeholder='Mô tả ngắn về bài làm, cách tiếp cận hoặc ghi chú cho mentor.'
                        value={submissionForm.submissionDescription}
                        onChange={(event) =>
                            setSubmissionForm((previous) => ({
                                ...previous,
                                submissionDescription: event.target.value
                            }))
                        }
                    />
                </Space>
            </Modal>
        </div>
    );
};

