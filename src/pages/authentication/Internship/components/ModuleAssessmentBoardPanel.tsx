import { DownloadOutlined, LinkOutlined, SaveOutlined } from '@ant-design/icons';
import { Button, Card, Empty, Input, InputNumber, Skeleton, Space, Tag, Typography } from 'antd';
import { useEffect, useState } from 'react';
import {
    ModuleAssessmentBoard,
    ModuleAssessmentBoardItem
} from '../../../../services/Internship/moduleAssessments';
import { getCompactFileLabel, getCompactLinkLabel } from '../../../../utils';

const { Paragraph, Text, Title } = Typography;
const { TextArea } = Input;

interface ReviewDraft {
    mentorFeedback: string;
    mentorScore?: number | null;
}

interface ModuleAssessmentBoardPanelProps {
    board: ModuleAssessmentBoard | null;
    loading?: boolean;
    readOnly?: boolean;
    title: string;
    subtitle?: string;
    emptyDescription?: string;
    savingSubmissionId?: string | null;
    onSaveReview?: (submissionId: string, values: ReviewDraft) => Promise<void>;
}

const buildReviewDraftMap = (board: ModuleAssessmentBoard | null) => {
    return (board?.modules || []).reduce<Record<string, ReviewDraft>>((accumulator, item) => {
        if (item.submission?.id) {
            accumulator[item.submission.id] = {
                mentorFeedback: item.submission.mentorFeedback || '',
                mentorScore: item.submission.mentorScore ?? null
            };
        }

        return accumulator;
    }, {});
};

const openLink = (url?: string | null) => {
    if (!url) {
        return;
    }

    window.open(url, '_blank', 'noopener,noreferrer');
};

const renderSubmissionMeta = (item: ModuleAssessmentBoardItem) => {
    const submission = item.submission;

    if (!submission) {
        return (
            <Tag color='default' style={{ borderRadius: 999 }}>
                {'Ch\u01b0a c\u00f3 b\u00e0i n\u1ed9p'}
            </Tag>
        );
    }

    return (
        <Space wrap size={[8, 8]}>
            {submission.submittedAt ? (
                <Tag color='processing' style={{ borderRadius: 999 }}>
                    {`\u0110\u00e3 n\u1ed9p ${new Date(submission.submittedAt).toLocaleString('vi-VN')}`}
                </Tag>
            ) : null}
            {submission.reviewedAt ? (
                <Tag color='success' style={{ borderRadius: 999 }}>
                    {'\u0110\u00e3 \u0111\u00e1nh gi\u00e1'}
                </Tag>
            ) : (
                <Tag color='warning' style={{ borderRadius: 999 }}>
                    {'Ch\u1edd mentor \u0111\u00e1nh gi\u00e1'}
                </Tag>
            )}
        </Space>
    );
};

const renderResourceButtons = (
    fileUrl: string | null | undefined,
    linkUrl: string | null | undefined,
    fileFallbackLabel: string,
    linkFallbackLabel: string,
    emptyLabel?: string
) => {
    if (!fileUrl && !linkUrl) {
        return emptyLabel ? <Text type='secondary'>{emptyLabel}</Text> : null;
    }

    return (
        <Space wrap size={[8, 8]}>
            {fileUrl ? (
                <Button icon={<DownloadOutlined />} onClick={() => openLink(fileUrl)}>
                    {getCompactFileLabel(fileUrl, fileFallbackLabel)}
                </Button>
            ) : null}
            {linkUrl ? (
                <Button icon={<LinkOutlined />} onClick={() => openLink(linkUrl)}>
                    {getCompactLinkLabel(linkUrl, linkFallbackLabel)}
                </Button>
            ) : null}
        </Space>
    );
};

export const ModuleAssessmentBoardPanel = ({
    board,
    loading,
    readOnly = false,
    title,
    subtitle,
    emptyDescription = 'Ch\u01b0a c\u00f3 h\u1ecdc ph\u1ea7n \u0111\u1ec3 \u0111\u00e1nh gi\u00e1.',
    savingSubmissionId,
    onSaveReview
}: ModuleAssessmentBoardPanelProps) => {
    const [reviewDrafts, setReviewDrafts] = useState<Record<string, ReviewDraft>>({});

    useEffect(() => {
        setReviewDrafts(buildReviewDraftMap(board));
    }, [board]);

    if (loading) {
        return <Skeleton active paragraph={{ rows: 8 }} />;
    }

    if (!board?.modules?.length) {
        return (
            <Card variant='borderless' style={{ borderRadius: 16, border: '1px solid #E2E8F0' }}>
                <Empty description={emptyDescription} />
            </Card>
        );
    }

    return (
        <Space direction='vertical' size={16} style={{ width: '100%' }}>
            <Card
                variant='borderless'
                style={{ borderRadius: 16, border: '1px solid #E2E8F0', background: '#F8FAFC' }}
            >
                <Space direction='vertical' size={6} style={{ width: '100%' }}>
                    <Tag color='blue' style={{ width: 'fit-content', borderRadius: 999 }}>
                        {'\u0110\u00e1nh gi\u00e1 theo h\u1ecdc ph\u1ea7n'}
                    </Tag>
                    <Title level={3} style={{ margin: 0 }}>
                        {title}
                    </Title>
                    {subtitle ? <Text type='secondary'>{subtitle}</Text> : null}
                    {board.learningPathTitle ? (
                        <Text type='secondary'>{`L\u1ed9 tr\u00ecnh: ${board.learningPathTitle}`}</Text>
                    ) : null}
                </Space>
            </Card>

            {board.modules.map((item, index) => {
                const submissionId = item.submission?.id || '';
                const reviewDraft = reviewDrafts[submissionId] || {
                    mentorFeedback: item.submission?.mentorFeedback || '',
                    mentorScore: item.submission?.mentorScore ?? null
                };
                const canReview = Boolean(item.submission && submissionId);

                return (
                    <Card
                        key={item.moduleId}
                        variant='borderless'
                        style={{ borderRadius: 16, border: '1px solid #D9E2EC' }}
                        bodyStyle={{ display: 'flex', flexDirection: 'column', gap: 18 }}
                    >
                        <Space direction='vertical' size={6} style={{ width: '100%' }}>
                            <Title level={4} style={{ margin: 0 }}>
                                {`Học phần ${index + 1}: ${item.moduleTitle}`}
                            </Title>
                            {item.moduleDescription ? <Text type='secondary'>{item.moduleDescription}</Text> : null}
                            {renderSubmissionMeta(item)}
                        </Space>

                        <div
                            style={{
                                display: 'grid',
                                gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                                gap: 16,
                                alignItems: 'stretch'
                            }}
                        >
                            <div
                                style={{
                                    padding: '16px 18px',
                                    borderRadius: 14,
                                    border: '1px solid #E5E7EB',
                                    background: '#FAFCFF',
                                    height: '100%'
                                }}
                            >
                                <Space direction='vertical' size={12} style={{ width: '100%' }}>
                                    <Text strong>{'\u0110\u1ec1 b\u00e0i cu\u1ed1i module'}</Text>
                                    <Paragraph style={{ marginBottom: 0 }}>
                                        {item.finalAssessmentDescription ||
                                            'Mentor ch\u01b0a c\u1ea5u h\u00ecnh m\u00f4 t\u1ea3 cho b\u00e0i ki\u1ec3m tra cu\u1ed1i.'}
                                    </Paragraph>
                                    {renderResourceButtons(
                                        item.finalAssessmentFileUrl,
                                        item.finalAssessmentLinkUrl,
                                        'T\u00e0i li\u1ec7u b\u00e0i ki\u1ec3m tra',
                                        'M\u1edf link t\u00e0i li\u1ec7u'
                                    )}
                                </Space>
                            </div>

                            <div
                                style={{
                                    padding: '16px 18px',
                                    borderRadius: 14,
                                    border: '1px solid #E5E7EB',
                                    background: '#FFFFFF',
                                    height: '100%'
                                }}
                            >
                                <Space direction='vertical' size={10} style={{ width: '100%' }}>
                                    <Text strong>{'T\u00e0i li\u1ec7u th\u1ef1c t\u1eadp sinh n\u1ed9p:'}</Text>
                                    {item.submission ? (
                                        <>
                                            {renderResourceButtons(
                                                item.submission.submissionFileUrl,
                                                item.submission.submissionLinkUrl,
                                                'T\u00e0i li\u1ec7u th\u1ef1c t\u1eadp sinh n\u1ed9p',
                                                'M\u1edf link b\u00e0i n\u1ed9p',
                                                'Th\u1ef1c t\u1eadp sinh ch\u01b0a \u0111\u00ednh k\u00e8m file ho\u1eb7c link.'
                                            )}
                                            <Paragraph style={{ marginBottom: 0 }}>
                                                {item.submission.submissionDescription ||
                                                    'Th\u1ef1c t\u1eadp sinh kh\u00f4ng \u0111\u1ec3 l\u1ea1i m\u00f4 t\u1ea3 th\u00eam.'}
                                            </Paragraph>
                                        </>
                                    ) : (
                                        null
                                    )}
                                </Space>
                            </div>
                        </div>

                        <Space direction='vertical' size={10} style={{ width: '100%' }}>
                            <Text strong>{'Nh\u1eadn x\u00e9t:'}</Text>
                            {readOnly ? (
                                <TextArea
                                    value={item.submission?.mentorFeedback || ''}
                                    readOnly
                                    autoSize={{ minRows: 6, maxRows: 8 }}
                                />
                            ) : (
                                <TextArea
                                    rows={6}
                                    placeholder='Nh\u1eadp nh\u1eadn x\u00e9t cho h\u1ecdc ph\u1ea7n n\u00e0y'
                                    value={reviewDraft.mentorFeedback}
                                    disabled={!canReview}
                                    onChange={(event) =>
                                        setReviewDrafts((previousDrafts) => ({
                                            ...previousDrafts,
                                            [submissionId]: {
                                                ...reviewDraft,
                                                mentorFeedback: event.target.value
                                            }
                                        }))
                                    }
                                />
                            )}
                        </Space>

                        <div
                            style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: 16,
                                flexWrap: 'wrap'
                            }}
                        >
                            <Space align='center' size={12}>
                                <Text strong>{'\u0110i\u1ec3m'}</Text>
                                {readOnly ? (
                                    <Input
                                        value={
                                            item.submission?.mentorScore !== undefined &&
                                            item.submission?.mentorScore !== null
                                                ? String(item.submission.mentorScore)
                                                : ''
                                        }
                                        readOnly
                                        placeholder='--'
                                        style={{ width: 160 }}
                                    />
                                ) : (
                                    <InputNumber
                                        min={0}
                                        max={10}
                                        step={0.5}
                                        value={reviewDraft.mentorScore ?? undefined}
                                        disabled={!canReview}
                                        style={{ width: 160 }}
                                        onChange={(value) =>
                                            setReviewDrafts((previousDrafts) => ({
                                                ...previousDrafts,
                                                [submissionId]: {
                                                    ...reviewDraft,
                                                    mentorScore:
                                                        value === null || value === undefined
                                                            ? null
                                                            : Number(value)
                                                }
                                            }))
                                        }
                                    />
                                )}
                            </Space>

                            {!readOnly ? (
                                <Button
                                    type='primary'
                                    icon={<SaveOutlined />}
                                    disabled={!canReview}
                                    loading={savingSubmissionId === submissionId}
                                    onClick={() => onSaveReview?.(submissionId, reviewDraft)}
                                >
                                    {'L\u01b0u \u0111\u00e1nh gi\u00e1'}
                                </Button>
                            ) : null}
                        </div>

                        {!canReview ? (
                            <Text type='secondary'>
                                {'Th\u1ef1c t\u1eadp sinh ch\u01b0a n\u1ed9p b\u00e0i n\u00ean mentor ch\u01b0a th\u1ec3 \u0111\u00e1nh gi\u00e1.'}
                            </Text>
                        ) : null}
                    </Card>
                );
            })}
        </Space>
    );
};



