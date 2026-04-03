import {
    ArrowDownOutlined,
    ArrowUpOutlined,
    CalendarOutlined,
    ClockCircleOutlined,
    LeftOutlined,
    ReloadOutlined,
    RightOutlined,
    TeamOutlined,
    UserOutlined
} from '@ant-design/icons';
import {
    Avatar,
    Button,
    Card,
    Checkbox,
    DatePicker,
    Empty,
    Input,
    InputNumber,
    List,
    Segmented,
    Select,
    Space,
    Tag,
    TimePicker,
    Typography
} from 'antd';
import dayjs, { Dayjs } from 'dayjs';
import { Dispatch, Fragment, SetStateAction, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
    InterviewSchedule as InterviewRecord,
    InterviewStatus
} from '../../../../services/Recruitment/interviews';

const { Text, Title } = Typography;

const CALENDAR_START_HOUR = 8;
const CALENDAR_END_HOUR = 19;
const HOUR_HEIGHT = 68;

type ScheduleMode = 'manual' | 'batch';

interface CandidateItem {
    id: string;
    fullName?: string;
    name?: string;
    avatar?: string;
    avatarUrl?: string;
    email?: string;
    job?: { title?: string; id?: string };
    appliedForTitle?: string;
}

interface CalendarItem {
    id: string;
    source: 'draft' | 'existing';
    candidateId?: string;
    interviewId?: string;
    title: string;
    subtitle: string;
    date: string;
    time: string;
    durationMinutes: number;
    color: string;
    background: string;
    borderColor: string;
    format?: string;
    location?: string | null;
    status?: InterviewStatus;
}

interface InterviewPlanningStudioProps {
    candidates: CandidateItem[];
    candidateStatusFilter: string;
    candidateStatusOptions: Array<{ key: string; label: ReactNode }>;
    candidatePositionFilter: string;
    candidatePositionOptions: Array<{ label: ReactNode; value: string }>;
    candidateSearch: string;
    isLoadingCandidates: boolean;
    isAllVisibleSelected: boolean;
    isPartiallyVisibleSelected: boolean;
    selectedCandidateIds: string[];
    selectedCandidates: CandidateItem[];
    selectedInterviewIds: string[];
    interviewRows: InterviewRecord[];
    scheduleMode: ScheduleMode;
    durationMinutes: number;
    format: 'online' | 'in_person';
    location: string;
    notes: string;
    manualDate: Dayjs | null;
    manualTime: Dayjs | null;
    batchDate: Dayjs | null;
    batchStartTime: Dayjs | null;
    intervalMinutes: number;
    isSubmittingSchedule: boolean;
    onCandidateStatusChange: (value: string) => void;
    onCandidatePositionChange: (value: string) => void;
    onCandidateSearchChange: (value: string) => void;
    onToggleAllVisibleCandidates: (checked: boolean) => void;
    onToggleCandidate: (id: string) => void;
    onResetCandidateSelection: () => void;
    setSelectedCandidateIds: Dispatch<SetStateAction<string[]>>;
    onScheduleModeChange: (value: ScheduleMode) => void;
    onDurationChange: (value: number) => void;
    onFormatChange: (value: 'online' | 'in_person') => void;
    onLocationChange: (value: string) => void;
    onNotesChange: (value: string) => void;
    onManualDateChange: (value: Dayjs | null) => void;
    onManualTimeChange: (value: Dayjs | null) => void;
    onBatchDateChange: (value: Dayjs | null) => void;
    onBatchStartTimeChange: (value: Dayjs | null) => void;
    onIntervalChange: (value: number) => void;
    onCreateManualInterview: () => void;
    onCreateBatchInterview: () => void;
    onRefreshInterviews: () => void;
    onGoToEmailTab: () => void;
    setSelectedInterviewIds: Dispatch<SetStateAction<string[]>>;
    onExistingInterviewClick: (interviewId: string) => void;
    disablePastInterviewDate: (current: Dayjs) => boolean;
}

const hourRows = Array.from(
    { length: CALENDAR_END_HOUR - CALENDAR_START_HOUR },
    (_, index) => CALENDAR_START_HOUR + index
);

const palette = [
    { background: '#dbeafe', color: '#1d4ed8', border: '#60a5fa' },
    { background: '#dcfce7', color: '#166534', border: '#4ade80' },
    { background: '#ffedd5', color: '#c2410c', border: '#fb923c' },
    { background: '#f3e8ff', color: '#7c3aed', border: '#a78bfa' },
    { background: '#ffe4e6', color: '#be123c', border: '#fb7185' }
];

const INTERVIEW_STATUS_THEME: Record<InterviewStatus, { background: string; color: string; border: string }> = {
    scheduled: { background: '#dbeafe', color: '#1d4ed8', border: '#60a5fa' },
    rescheduled: { background: '#fef3c7', color: '#b45309', border: '#fbbf24' },
    completed: { background: '#dcfce7', color: '#166534', border: '#4ade80' },
    cancelled: { background: '#fee2e2', color: '#b91c1c', border: '#f87171' }
};

const getWorkWeekStart = (date: Dayjs) => {
    const weekday = date.day();
    const offset = weekday === 0 ? -6 : 1 - weekday;
    return date.add(offset, 'day').startOf('day');
};

const toMinutes = (time: string) => {
    const [hours, minutes] = time.split(':').map((value) => Number(value) || 0);
    return hours * 60 + minutes;
};

const renderResourceLocation = (item: CalendarItem) =>
    item.location || (item.format === 'online' ? 'Online meeting' : 'Tại văn phòng');

export const InterviewPlanningStudio = (props: InterviewPlanningStudioProps) => {
    const {
        candidates,
        candidateStatusFilter,
        candidateStatusOptions,
        candidatePositionFilter,
        candidatePositionOptions,
        candidateSearch,
        isLoadingCandidates,
        isAllVisibleSelected,
        isPartiallyVisibleSelected,
        selectedCandidateIds,
        selectedCandidates,
        selectedInterviewIds,
        interviewRows,
        scheduleMode,
        durationMinutes,
        format,
        location,
        notes,
        manualDate,
        manualTime,
        batchDate,
        batchStartTime,
        intervalMinutes,
        isSubmittingSchedule,
        onCandidateStatusChange,
        onCandidatePositionChange,
        onCandidateSearchChange,
        onToggleAllVisibleCandidates,
        onToggleCandidate,
        onResetCandidateSelection,
        setSelectedCandidateIds,
        onScheduleModeChange,
        onDurationChange,
        onFormatChange,
        onLocationChange,
        onNotesChange,
        onManualDateChange,
        onManualTimeChange,
        onBatchDateChange,
        onBatchStartTimeChange,
        onIntervalChange,
        onCreateManualInterview,
        onCreateBatchInterview,
        onRefreshInterviews,
        onGoToEmailTab,
        setSelectedInterviewIds,
        onExistingInterviewClick,
        disablePastInterviewDate
    } = props;

    const [calendarView, setCalendarView] = useState<'week' | 'day'>('week');
    const [calendarAnchor, setCalendarAnchor] = useState(dayjs());

    useEffect(() => {
        const anchor = scheduleMode === 'manual' ? manualDate : batchDate;
        if (anchor) {
            setCalendarAnchor(anchor);
        }
    }, [scheduleMode, manualDate, batchDate]);

    const visibleDays = useMemo(() => {
        if (calendarView === 'day') {
            return [calendarAnchor.startOf('day')];
        }

        const weekStart = getWorkWeekStart(calendarAnchor);
        return Array.from({ length: 5 }, (_, index) => weekStart.add(index, 'day'));
    }, [calendarAnchor, calendarView]);

    const visibleDateKeys = useMemo(() => visibleDays.map((item) => item.format('YYYY-MM-DD')), [visibleDays]);

    const draftEvents = useMemo<CalendarItem[]>(() => {
        if (scheduleMode === 'manual') {
            if (!manualDate || !manualTime || selectedCandidates.length !== 1) {
                return [];
            }

            const candidate = selectedCandidates[0];
            const theme = palette[0];

            return [
                {
                    id: `draft-${candidate.id}`,
                    source: 'draft',
                    candidateId: candidate.id,
                    title: candidate.fullName || candidate.name || 'Ứng viên',
                    subtitle: candidate.job?.title || candidate.appliedForTitle || 'Phỏng vấn',
                    date: manualDate.format('YYYY-MM-DD'),
                    time: manualTime.format('HH:mm'),
                    durationMinutes,
                    color: theme.color,
                    background: theme.background,
                    borderColor: theme.border,
                    format,
                    location
                }
            ];
        }

        if (!batchDate || !batchStartTime || selectedCandidates.length === 0) {
            return [];
        }

        const start = batchDate
            .hour(batchStartTime.hour())
            .minute(batchStartTime.minute())
            .second(0)
            .millisecond(0);

        return selectedCandidates.map((candidate, index) => {
            const slot = start.add(index * intervalMinutes, 'minute');
            const theme = palette[index % palette.length];

            return {
                id: `draft-${candidate.id}`,
                source: 'draft',
                candidateId: candidate.id,
                title: candidate.fullName || candidate.name || 'Ứng viên',
                subtitle: candidate.job?.title || candidate.appliedForTitle || 'Phỏng vấn',
                date: slot.format('YYYY-MM-DD'),
                time: slot.format('HH:mm'),
                durationMinutes,
                color: theme.color,
                background: theme.background,
                borderColor: theme.border,
                format,
                location
            };
        });
    }, [
        batchDate,
        batchStartTime,
        durationMinutes,
        format,
        intervalMinutes,
        location,
        manualDate,
        manualTime,
        scheduleMode,
        selectedCandidates
    ]);

    const existingEvents = useMemo<CalendarItem[]>(() => {
        return interviewRows
            .filter((item) => item.interviewDate && item.interviewTime)
            .map((item) => {
                const theme = INTERVIEW_STATUS_THEME[item.status] || INTERVIEW_STATUS_THEME.scheduled;

                return {
                    id: `existing-${item.id}`,
                    source: 'existing',
                    interviewId: item.id,
                    title: item.title || item.candidateName,
                    subtitle: item.jobTitle || 'Phỏng vấn',
                    date: item.interviewDate || '',
                    time: item.interviewTime || '00:00',
                    durationMinutes: item.durationMinutes || 45,
                    color: theme.color,
                    background: theme.background,
                    borderColor: theme.border,
                    location: item.location,
                    format: item.format,
                    status: item.status
                };
            })
            .filter((item) => visibleDateKeys.includes(item.date));
    }, [interviewRows, visibleDateKeys]);

    const visibleDraftEvents = useMemo(
        () => draftEvents.filter((item) => visibleDateKeys.includes(item.date)),
        [draftEvents, visibleDateKeys]
    );

    const upcomingVisibleEvents = useMemo(() => {
        return [...existingEvents].sort((left, right) => {
            const leftValue = dayjs(`${left.date} ${left.time}`).valueOf();
            const rightValue = dayjs(`${right.date} ${right.time}`).valueOf();
            return leftValue - rightValue;
        });
    }, [existingEvents]);

    const monthLabel = useMemo(() => {
        if (calendarView === 'day') {
            return calendarAnchor.format('DD MMMM YYYY');
        }

        const firstDay = visibleDays[0];
        const lastDay = visibleDays[visibleDays.length - 1];

        if (firstDay.month() === lastDay.month()) {
            return `${firstDay.format('MMMM')} ${firstDay.format('YYYY')}`;
        }

        return `${firstDay.format('DD MMM')} - ${lastDay.format('DD MMM YYYY')}`;
    }, [calendarAnchor, calendarView, visibleDays]);

    const candidateStatusSelectOptions = useMemo(
        () =>
            candidateStatusOptions.map((item) => ({
                label: item.label,
                value: item.key
            })),
        [candidateStatusOptions]
    );

    const moveSelectedCandidate = (candidateId: string, direction: 'up' | 'down') => {
        setSelectedCandidateIds((previous) => {
            const currentIndex = previous.indexOf(candidateId);
            if (currentIndex === -1) {
                return previous;
            }

            const nextIndex =
                direction === 'up'
                    ? Math.max(0, currentIndex - 1)
                    : Math.min(previous.length - 1, currentIndex + 1);

            if (nextIndex === currentIndex) {
                return previous;
            }

            const next = [...previous];
            const [moved] = next.splice(currentIndex, 1);
            next.splice(nextIndex, 0, moved);
            return next;
        });
    };

    const toggleInterviewSelection = (interviewId: string) => {
        setSelectedInterviewIds((previous) =>
            previous.includes(interviewId)
                ? previous.filter((item) => item !== interviewId)
                : [...previous, interviewId]
        );
    };

    const renderEventCard = (item: CalendarItem) => {
        const dayIndex = visibleDateKeys.findIndex((date) => date === item.date);
        if (dayIndex < 0) {
            return null;
        }

        const startMinute = toMinutes(item.time);
        const calendarStartMinute = CALENDAR_START_HOUR * 60;
        const top = ((startMinute - calendarStartMinute) / 60) * HOUR_HEIGHT;
        const height = Math.max((item.durationMinutes / 60) * HOUR_HEIGHT - 8, 54);
        const widthExpression = `calc((100% - 76px) / ${visibleDays.length})`;
        const leftExpression = `calc(76px + ${dayIndex} * ${widthExpression})`;
        const isSelectedExisting = item.interviewId ? selectedInterviewIds.includes(item.interviewId) : false;

        return (
            <div
                key={item.id}
                onClick={() => {
                    if (item.interviewId) {
                        onExistingInterviewClick(item.interviewId);
                    }
                }}
                style={{
                    position: 'absolute',
                    top,
                    left: leftExpression,
                    width: `calc(${widthExpression} - 14px)`,
                    height,
                    marginLeft: 7,
                    padding: '8px 10px',
                    borderRadius: 16,
                    background: item.background,
                    border:
                        item.source === 'draft'
                            ? `1.5px dashed ${item.borderColor}`
                            : `1.5px solid ${item.borderColor}`,
                    boxShadow: isSelectedExisting ? '0 0 0 2px rgba(37, 99, 235, 0.18)' : 'none',
                    overflow: 'hidden',
                    cursor: item.interviewId ? 'pointer' : 'default'
                }}
            >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <Text strong style={{ color: item.color, fontSize: 12, lineHeight: 1.2 }}>
                        {item.time}
                    </Text>
                    {item.source === 'draft' && scheduleMode === 'batch' && item.candidateId ? (
                        <Space size={2}>
                            <Button
                                type='text'
                                size='small'
                                icon={<ArrowUpOutlined />}
                                style={{ width: 22, height: 22 }}
                                onClick={(event) => {
                                    event.stopPropagation();
                                    moveSelectedCandidate(item.candidateId!, 'up');
                                }}
                            />
                            <Button
                                type='text'
                                size='small'
                                icon={<ArrowDownOutlined />}
                                style={{ width: 22, height: 22 }}
                                onClick={(event) => {
                                    event.stopPropagation();
                                    moveSelectedCandidate(item.candidateId!, 'down');
                                }}
                            />
                        </Space>
                    ) : null}
                </div>
                <Text strong style={{ display: 'block', color: '#0f172a', marginTop: 4, fontSize: 12 }}>
                    {item.title}
                </Text>
                <Text style={{ display: 'block', color: '#475569', fontSize: 11 }}>{item.subtitle}</Text>
            </div>
        );
    };

    return (
        <div
            style={{
                display: 'grid',
                gridTemplateColumns: '360px minmax(0, 1fr)',
                gap: 20,
                alignItems: 'start'
            }}
        >
            <Space direction='vertical' size={16} style={{ width: '100%' }}>
                <Card
                    style={{ borderRadius: 24, overflow: 'hidden' }}
                    bodyStyle={{ padding: 0 }}
                    title={
                        <Space style={{ justifyContent: 'space-between', width: '100%' }}>
                            <Text strong>Danh sách ứng viên</Text>
                            <Tag color='blue'>{selectedCandidateIds.length} đã chọn</Tag>
                        </Space>
                    }
                >
                    <div
                        style={{
                            padding: '0 18px 14px',
                            display: 'grid',
                            gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
                            gap: 10
                        }}
                    >
                        <div>
                            <Text type='secondary' style={{ fontSize: 12 }}>
                                Trạng thái
                            </Text>
                            <Select
                                value={candidateStatusFilter}
                                options={candidateStatusSelectOptions}
                                onChange={onCandidateStatusChange}
                                style={{ width: '100%', marginTop: 6 }}
                                size='middle'
                            />
                        </div>
                        <div>
                            <Text type='secondary' style={{ fontSize: 12 }}>
                                Vị trí
                            </Text>
                            <Select
                                value={candidatePositionFilter}
                                options={candidatePositionOptions}
                                onChange={onCandidatePositionChange}
                                style={{ width: '100%', marginTop: 6 }}
                                size='middle'
                            />
                        </div>
                    </div>

                    <div style={{ padding: '0 18px 16px', borderBottom: '1px solid #E2E8F0' }}>
                        <Space direction='vertical' size={10} style={{ width: '100%' }}>
                            <Input
                                prefix={<UserOutlined />}
                                placeholder='Tìm ứng viên...'
                                value={candidateSearch}
                                onChange={(event) => onCandidateSearchChange(event.target.value)}
                                style={{ borderRadius: 12 }}
                            />
                            <Checkbox
                                checked={isAllVisibleSelected}
                                indeterminate={isPartiallyVisibleSelected}
                                disabled={candidates.length === 0}
                                onChange={(event) => onToggleAllVisibleCandidates(event.target.checked)}
                            >
                                Chọn tất cả
                            </Checkbox>
                        </Space>
                    </div>

                    <div style={{ maxHeight: 330, overflowY: 'auto' }}>
                        <List
                            locale={{
                                emptyText: isLoadingCandidates ? 'Đang tải ứng viên...' : 'Không có ứng viên phù hợp'
                            }}
                            dataSource={candidates}
                            renderItem={(item) => {
                                const isSelected = selectedCandidateIds.includes(item.id);
                                const label = item.fullName || item.name || 'Ứng viên';
                                const subtitle = item.job?.title || item.appliedForTitle || 'Chưa có vị trí';

                                return (
                                    <List.Item
                                        onClick={() => onToggleCandidate(item.id)}
                                        style={{
                                            padding: '14px 18px',
                                            cursor: 'pointer',
                                            background: isSelected ? '#eff6ff' : '#fff',
                                            borderLeft: isSelected ? '3px solid #2563EB' : '3px solid transparent'
                                        }}
                                    >
                                        <Space align='start' size={12} style={{ width: '100%' }}>
                                            <Checkbox
                                                checked={isSelected}
                                                onClick={(event) => event.stopPropagation()}
                                                onChange={() => onToggleCandidate(item.id)}
                                            />
                                            <Avatar src={item.avatarUrl || item.avatar} size={38}>
                                                {label.charAt(0).toUpperCase()}
                                            </Avatar>
                                            <div style={{ flex: 1, minWidth: 0 }}>
                                                <Text strong style={{ display: 'block' }}>
                                                    {label}
                                                </Text>
                                                <Text type='secondary' style={{ display: 'block', fontSize: 12 }}>
                                                    {subtitle}
                                                </Text>
                                                <Text type='secondary' style={{ fontSize: 11 }}>
                                                    {item.email || 'Chưa có email'}
                                                </Text>
                                            </div>
                                        </Space>
                                    </List.Item>
                                );
                            }}
                        />
                    </div>
                </Card>

                <Card
                    style={{ borderRadius: 24 }}
                    title={
                        <Space style={{ justifyContent: 'space-between', width: '100%' }}>
                            <Text strong>Thiết lập lịch</Text>
                            <Segmented
                                size='small'
                                value={scheduleMode}
                                onChange={(value) => onScheduleModeChange(value as ScheduleMode)}
                                options={[
                                    { label: 'Thủ công', value: 'manual' },
                                    { label: 'Hàng loạt', value: 'batch' }
                                ]}
                            />
                        </Space>
                    }
                >
                    <Space direction='vertical' size={14} style={{ width: '100%' }}>
                        {scheduleMode === 'manual' ? (
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                                <div>
                                    <Text strong>Ngày</Text>
                                    <DatePicker
                                        value={manualDate}
                                        onChange={onManualDateChange}
                                        style={{ width: '100%', marginTop: 8 }}
                                        format='DD/MM/YYYY'
                                        disabledDate={disablePastInterviewDate}
                                    />
                                </div>
                                <div>
                                    <Text strong>Giờ</Text>
                                    <TimePicker
                                        value={manualTime}
                                        onChange={onManualTimeChange}
                                        style={{ width: '100%', marginTop: 8 }}
                                        format='HH:mm'
                                    />
                                </div>
                            </div>
                        ) : (
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 112px', gap: 12 }}>
                                <div>
                                    <Text strong>Ngày</Text>
                                    <DatePicker
                                        value={batchDate}
                                        onChange={onBatchDateChange}
                                        style={{ width: '100%', marginTop: 8 }}
                                        format='DD/MM/YYYY'
                                        disabledDate={disablePastInterviewDate}
                                    />
                                </div>
                                <div>
                                    <Text strong>Giờ bắt đầu</Text>
                                    <TimePicker
                                        value={batchStartTime}
                                        onChange={onBatchStartTimeChange}
                                        style={{ width: '100%', marginTop: 8 }}
                                        format='HH:mm'
                                    />
                                </div>
                                <div>
                                    <Text strong>Giãn cách</Text>
                                    <InputNumber
                                        min={5}
                                        max={180}
                                        value={intervalMinutes}
                                        onChange={(value) => onIntervalChange(Number(value) || 30)}
                                        style={{ width: '100%', marginTop: 8 }}
                                    />
                                </div>
                            </div>
                        )}

                        <div
                            style={{
                                padding: 14,
                                borderRadius: 18,
                                background: '#f8fafc',
                                border: '1px solid #E2E8F0'
                            }}
                        >
                            <Space direction='vertical' size={4}>
                                <Text strong>Quy tắc xếp lịch</Text>
                                <Text type='secondary'>
                                    {scheduleMode === 'manual'
                                        ? `Chế độ thủ công cần đúng 1 ứng viên, hiện tại bạn đang chọn ${selectedCandidateIds.length}.`
                                        : `Chế độ hàng loạt sẽ xếp ${selectedCandidateIds.length} ứng viên theo khoảng cách ${intervalMinutes} phút.`}
                                </Text>
                            </Space>
                        </div>

                        <Space direction='vertical' size={10} style={{ width: '100%' }}>
                            <Button
                                type='primary'
                                size='large'
                                icon={scheduleMode === 'manual' ? <CalendarOutlined /> : <TeamOutlined />}
                                block
                                loading={isSubmittingSchedule}
                                onClick={scheduleMode === 'manual' ? onCreateManualInterview : onCreateBatchInterview}
                            >
                                {scheduleMode === 'manual' ? 'Tạo lịch thủ công' : 'Xếp lịch hàng loạt'}
                            </Button>
                            <Space style={{ width: '100%', justifyContent: 'space-between' }}>
                                <Button onClick={onResetCandidateSelection}>Làm lại</Button>
                                <Button
                                    icon={<ClockCircleOutlined />}
                                    disabled={selectedInterviewIds.length === 0}
                                    onClick={onGoToEmailTab}
                                >
                                    Sang tab Email
                                </Button>
                            </Space>
                        </Space>
                    </Space>
                </Card>
            </Space>

            <Space direction='vertical' size={16} style={{ width: '100%' }}>
                <Card style={{ borderRadius: 24 }} bodyStyle={{ padding: 20 }}>
                    <Space direction='vertical' size={18} style={{ width: '100%' }}>
                        <div
                            style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: 16,
                                flexWrap: 'wrap'
                            }}
                        >
                            <div>
                                <Text type='secondary'>Lên lịch phỏng vấn</Text>
                                <Title level={3} style={{ margin: '4px 0 0' }}>
                                    Calendar interview studio
                                </Title>
                            </div>
                            <Space>
                                <Button icon={<LeftOutlined />} onClick={() => setCalendarAnchor((prev) => prev.subtract(1, 'week'))} />
                                <Button onClick={() => setCalendarAnchor(dayjs())}>Hôm nay</Button>
                                <Button icon={<RightOutlined />} onClick={() => setCalendarAnchor((prev) => prev.add(1, 'week'))} />
                                <Segmented
                                    value={calendarView}
                                    onChange={(value) => setCalendarView(value as 'week' | 'day')}
                                    options={[
                                        { label: 'Ngày', value: 'day' },
                                        { label: 'Tuần', value: 'week' }
                                    ]}
                                />
                                <Button icon={<ReloadOutlined />} onClick={onRefreshInterviews}>
                                    Làm mới
                                </Button>
                            </Space>
                        </div>

                        <div
                            style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: 12,
                                flexWrap: 'wrap'
                            }}
                        >
                            <Space direction='vertical' size={2}>
                                <Text type='secondary'>Khung thời gian</Text>
                                <Title level={4} style={{ margin: 0 }}>
                                    {monthLabel}
                                </Title>
                            </Space>
                            <Space wrap size={[8, 8]}>
                                <Tag color='blue'>{visibleDraftEvents.length} lịch nháp</Tag>
                                <Tag color='green'>{upcomingVisibleEvents.length} lịch đã tạo</Tag>
                                <Tag color='gold'>{selectedInterviewIds.length} lịch đang chọn</Tag>
                            </Space>
                        </div>

                        <div
                            style={{
                                border: '1px solid #E2E8F0',
                                borderRadius: 24,
                                overflow: 'hidden',
                                background: '#fff'
                            }}
                        >
                            <div
                                style={{
                                    display: 'grid',
                                    gridTemplateColumns: `76px repeat(${visibleDays.length}, minmax(0, 1fr))`,
                                    background: '#f8fafc',
                                    borderBottom: '1px solid #E2E8F0'
                                }}
                            >
                                <div style={{ padding: '16px 12px' }} />
                                {visibleDays.map((dayItem) => (
                                    <div
                                        key={dayItem.format('YYYY-MM-DD')}
                                        style={{
                                            padding: '14px 12px',
                                            borderLeft: '1px solid #E2E8F0'
                                        }}
                                    >
                                        <Text type='secondary' style={{ display: 'block', fontSize: 12 }}>
                                            {dayItem.format('ddd').toUpperCase()}
                                        </Text>
                                        <Title level={4} style={{ margin: '4px 0 0' }}>
                                            {dayItem.format('DD')}
                                        </Title>
                                    </div>
                                ))}
                            </div>

                            <div style={{ position: 'relative' }}>
                                <div
                                    style={{
                                        display: 'grid',
                                        gridTemplateColumns: `76px repeat(${visibleDays.length}, minmax(0, 1fr))`
                                    }}
                                >
                                    {hourRows.map((hour) => (
                                        <Fragment key={hour}>
                                            <div
                                                style={{
                                                    height: HOUR_HEIGHT,
                                                    padding: '8px 12px',
                                                    borderBottom: '1px solid #E2E8F0',
                                                    background: '#f8fafc'
                                                }}
                                            >
                                                <Text type='secondary'>{dayjs().hour(hour).minute(0).format('HH:mm')}</Text>
                                            </div>
                                            {visibleDays.map((dayItem) => (
                                                <div
                                                    key={`${dayItem.format('YYYY-MM-DD')}-${hour}`}
                                                    style={{
                                                        height: HOUR_HEIGHT,
                                                        borderLeft: '1px solid #E2E8F0',
                                                        borderBottom: '1px solid #E2E8F0',
                                                        background:
                                                            hour % 2 === 0
                                                                ? 'rgba(248, 250, 252, 0.38)'
                                                                : '#FFFFFF'
                                                    }}
                                                />
                                            ))}
                                        </Fragment>
                                    ))}
                                </div>

                                <div
                                    style={{
                                        position: 'absolute',
                                        inset: 0,
                                        pointerEvents: 'none'
                                    }}
                                >
                                    {existingEvents.map((item) => (
                                        <div key={item.id} style={{ pointerEvents: 'auto' }}>
                                            {renderEventCard(item)}
                                        </div>
                                    ))}
                                    {visibleDraftEvents.map((item) => (
                                        <div key={item.id} style={{ pointerEvents: 'auto' }}>
                                            {renderEventCard(item)}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </Space>
                </Card>

                <div style={{ display: 'none', gridTemplateColumns: '1.1fr 1fr 0.9fr', gap: 16 }}>
                    <Card
                        style={{ borderRadius: 22 }}
                        title='Danh sách ứng viên đang chọn'
                        extra={<Tag color='blue'>{selectedCandidates.length}</Tag>}
                    >
                        {selectedCandidates.length === 0 ? (
                            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description='Chưa chọn ứng viên để lên lịch' />
                        ) : (
                            <List
                                dataSource={selectedCandidates}
                                renderItem={(item, index) => (
                                    <List.Item
                                        actions={
                                            scheduleMode === 'batch'
                                                ? [
                                                      <Button
                                                          key='up'
                                                          type='text'
                                                          icon={<ArrowUpOutlined />}
                                                          disabled={index === 0}
                                                          onClick={() => moveSelectedCandidate(item.id, 'up')}
                                                      />,
                                                      <Button
                                                          key='down'
                                                          type='text'
                                                          icon={<ArrowDownOutlined />}
                                                          disabled={index === selectedCandidates.length - 1}
                                                          onClick={() => moveSelectedCandidate(item.id, 'down')}
                                                      />
                                                  ]
                                                : undefined
                                        }
                                    >
                                        <List.Item.Meta
                                            avatar={
                                                <Avatar src={item.avatarUrl || item.avatar}>
                                                    {(item.fullName || item.name || 'U').charAt(0).toUpperCase()}
                                                </Avatar>
                                            }
                                            title={item.fullName || item.name}
                                            description={item.job?.title || item.appliedForTitle || 'Chưa có vị trí'}
                                        />
                                    </List.Item>
                                )}
                            />
                        )}
                    </Card>

                    <Card
                        style={{ borderRadius: 22 }}
                        title='Lịch đã tạo trong tuần'
                        extra={<Tag color='green'>{upcomingVisibleEvents.length}</Tag>}
                    >
                        {upcomingVisibleEvents.length === 0 ? (
                            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description='Chưa có lịch phỏng vấn trong khung đang xem' />
                        ) : (
                            <List
                                dataSource={upcomingVisibleEvents.slice(0, 6)}
                                renderItem={(item) => (
                                    <List.Item
                                        style={{ cursor: item.interviewId ? 'pointer' : 'default' }}
                                        onClick={() => item.interviewId && onExistingInterviewClick(item.interviewId)}
                                    >
                                        <Space direction='vertical' size={2} style={{ width: '100%' }}>
                                            <Space style={{ width: '100%', justifyContent: 'space-between' }}>
                                                <Text strong>{item.title}</Text>
                                                <Tag color={item.interviewId && selectedInterviewIds.includes(item.interviewId) ? 'blue' : 'default'}>
                                                    {item.time}
                                                </Tag>
                                            </Space>
                                            <Text type='secondary'>{item.subtitle}</Text>
                                            <Text type='secondary' style={{ fontSize: 12 }}>
                                                {dayjs(item.date).format('DD/MM/YYYY')} • {item.location || 'Chưa có địa điểm'}
                                            </Text>
                                        </Space>
                                    </List.Item>
                                )}
                            />
                        )}
                    </Card>

                    <Card style={{ borderRadius: 22 }} title='Tổng quan nhanh'>
                        <Space direction='vertical' size={14} style={{ width: '100%' }}>
                            <div
                                style={{
                                    padding: 14,
                                    borderRadius: 16,
                                    background: '#eff6ff',
                                    border: '1px solid #bfdbfe'
                                }}
                            >
                                <Text type='secondary'>Ứng viên đang chọn</Text>
                                <Title level={3} style={{ margin: '6px 0 0' }}>
                                    {selectedCandidateIds.length}
                                </Title>
                            </div>
                            <div
                                style={{
                                    padding: 14,
                                    borderRadius: 16,
                                    background: '#ecfdf5',
                                    border: '1px solid #bbf7d0'
                                }}
                            >
                                <Text type='secondary'>Lịch nháp hiển thị</Text>
                                <Title level={3} style={{ margin: '6px 0 0' }}>
                                    {visibleDraftEvents.length}
                                </Title>
                            </div>
                            <div
                                style={{
                                    padding: 14,
                                    borderRadius: 16,
                                    background: '#fff7ed',
                                    border: '1px solid #fdba74'
                                }}
                            >
                                <Text type='secondary'>Sẵn sàng gửi email</Text>
                                <Title level={3} style={{ margin: '6px 0 0' }}>
                                    {selectedInterviewIds.length}
                                </Title>
                            </div>
                        </Space>
                    </Card>
                </div>
            </Space>
        </div>
    );
};
