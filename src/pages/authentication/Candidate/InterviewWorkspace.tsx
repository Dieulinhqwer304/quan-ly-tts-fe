import {
    CalendarOutlined,
    ClockCircleOutlined,
    MailOutlined,
    ReloadOutlined,
    SearchOutlined,
    SendOutlined,
    TeamOutlined,
    UserOutlined
} from '@ant-design/icons';
import {
    Alert,
    Avatar,
    Badge,
    Button,
    Card,
    Checkbox,
    Col,
    DatePicker,
    Empty,
    Input,
    InputNumber,
    Layout,
    List,
    Modal,
    Row,
    Segmented,
    Select,
    Space,
    Table,
    Tabs,
    Tag,
    TimePicker,
    Typography,
    message
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs, { Dayjs } from 'dayjs';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { InterviewPlanningStudio } from './components/InterviewPlanningStudio';
import { Candidate } from '../../../services/Recruitment/candidates';
import {
    InterviewMailPreviewItem,
    InterviewSchedule as InterviewRecord,
    InterviewStatus,
    InvitationMailStatus,
    createBatchInterviews,
    createInterview,
    getInterviews,
    previewInterviewInvitations,
    updateInterview,
    sendInterviewInvitations
} from '../../../services/Recruitment/interviews';
import { User, getUsers } from '../../../services/System/users';
import { showEmailSuccessToast, showSuccessToast } from '../../../utils';
import { http } from '../../../utils/http';

const { Title, Text } = Typography;
const { Content } = Layout;

interface StatusSummary {
    total: number;
    pending_review: number;
    cv_dat: number;
    interview_scheduled: number;
    offer: number;
    rejected_cv: number;
    rejected_interview: number;
    [key: string]: number;
}

type CandidateRecord = Candidate & {
    name?: string;
    avatar?: string;
    appliedForTitle?: string;
    jobId?: string;
};

interface CandidateListResponse {
    hits?: CandidateRecord[];
    data?: CandidateRecord[];
}

const CANDIDATE_STATUS_OPTIONS = [
    { key: 'all', labelKey: 'candidate.tab_all', summaryKey: 'total' },
    { key: 'pending_review', labelKey: 'candidate.tab_new_cv', summaryKey: 'pending_review' },
    { key: 'cv_dat', labelKey: 'candidate.tab_cv_dat', summaryKey: 'cv_dat' },
    { key: 'interview_scheduled', labelKey: 'candidate.tab_interview', summaryKey: 'interview_scheduled' },
    { key: 'offer', labelKey: 'candidate.tab_offer', summaryKey: 'offer' },
    { key: 'rejected_cv', labelKey: 'candidate.tab_reject_cv', summaryKey: 'rejected_cv' },
    { key: 'rejected_interview', labelKey: 'candidate.tab_reject_pv', summaryKey: 'rejected_interview' }
];

const INTERVIEW_STATUS_META: Record<InterviewStatus, { color: string; label: string }> = {
    scheduled: { color: 'blue', label: 'ÄÃ£ lÃªn lá»‹ch' },
    rescheduled: { color: 'gold', label: 'ÄÃ£ dá»i lá»‹ch' },
    completed: { color: 'green', label: 'ÄÃ£ hoÃ n thÃ nh' },
    cancelled: { color: 'red', label: 'ÄÃ£ há»§y' }
};

const MAIL_STATUS_META: Record<InvitationMailStatus, { color: string; label: string }> = {
    pending: { color: 'default', label: 'ChÆ°a gá»­i mail' },
    sent: { color: 'success', label: 'ÄÃ£ gá»­i mail' },
    failed: { color: 'error', label: 'Gá»­i lá»—i' }
};

const disablePastInterviewDate = (current: Dayjs) => current.endOf('day').isBefore(dayjs().startOf('day'));

export const InterviewSchedule = () => {
    const { t } = useTranslation();

    const [activeMainTab, setActiveMainTab] = useState<'interview' | 'email'>('interview');

    const [candidateStatusFilter, setCandidateStatusFilter] = useState('all');
    const [candidatePositionFilter, setCandidatePositionFilter] = useState('all');
    const [candidateSearch, setCandidateSearch] = useState('');
    const [selectedCandidateIds, setSelectedCandidateIds] = useState<string[]>([]);
    const [candidatesData, setCandidatesData] = useState<CandidateListResponse | null>(null);
    const [summary, setSummary] = useState<StatusSummary>({
        total: 0,
        pending_review: 0,
        cv_dat: 0,
        interview_scheduled: 0,
        offer: 0,
        rejected_cv: 0,
        rejected_interview: 0
    });
    const [isLoadingCandidates, setIsLoadingCandidates] = useState(false);

    const [scheduleMode, setScheduleMode] = useState<'manual' | 'batch'>('manual');
    const [manualDate, setManualDate] = useState<Dayjs | null>(null);
    const [manualTime, setManualTime] = useState<Dayjs | null>(null);
    const [batchDate, setBatchDate] = useState<Dayjs | null>(null);
    const [batchStartTime, setBatchStartTime] = useState<Dayjs | null>(null);
    const [intervalMinutes, setIntervalMinutes] = useState<number>(30);
    const [durationMinutes, setDurationMinutes] = useState<number>(45);
    const [format, setFormat] = useState<'online' | 'in_person'>('online');
    const [location, setLocation] = useState('https://meet.google.com/abc-defg-hij');
    const [notes, setNotes] = useState('');
    const [interviewerId, setInterviewerId] = useState<string>();
    const [interviewers, setInterviewers] = useState<User[]>([]);
    const [isSubmittingSchedule, setIsSubmittingSchedule] = useState(false);

    const [interviewSearch, setInterviewSearch] = useState('');
    const [interviewStatusFilter, setInterviewStatusFilter] = useState<'all' | InterviewStatus>('all');
    const [mailStatusFilter, setMailStatusFilter] = useState<'all' | InvitationMailStatus>('all');
    const [interviewRows, setInterviewRows] = useState<InterviewRecord[]>([]);
    const [interviewTotal, setInterviewTotal] = useState(0);
    const [isLoadingInterviews, setIsLoadingInterviews] = useState(false);
    const [selectedInterviewIds, setSelectedInterviewIds] = useState<string[]>([]);
    const [editingInterviewId, setEditingInterviewId] = useState<string | null>(null);
    const [editingInterviewDate, setEditingInterviewDate] = useState<Dayjs | null>(null);
    const [editingInterviewTime, setEditingInterviewTime] = useState<Dayjs | null>(null);
    const [editingDurationMinutes, setEditingDurationMinutes] = useState<number>(45);
    const [editingFormat, setEditingFormat] = useState<'online' | 'in_person'>('online');
    const [editingLocation, setEditingLocation] = useState('');
    const [editingNotes, setEditingNotes] = useState('');
    const [editingStatus, setEditingStatus] = useState<InterviewStatus>('scheduled');
    const [isUpdatingInterview, setIsUpdatingInterview] = useState(false);

    const [inviteSubject, setInviteSubject] = useState('Thu moi phong van - {{jobTitle}}');
    const [introMessage, setIntroMessage] = useState('Phong HR da xep lich phong van cho ban.');
    const [mailPreview, setMailPreview] = useState<InterviewMailPreviewItem[]>([]);
    const [isLoadingPreview, setIsLoadingPreview] = useState(false);
    const [isSendingMail, setIsSendingMail] = useState(false);

    const fetchSummary = useCallback(async () => {
        try {
            const res = await http.get('/candidates/summary');
            setSummary(res as StatusSummary);
        } catch (error) {
            // ignore
        }
    }, []);

    const fetchCandidates = useCallback(async () => {
        setIsLoadingCandidates(true);

        try {
            const params: Record<string, string> = {
                page: '1',
                pageSize: '200'
            };

            if (candidateSearch.trim()) {
                params.q = candidateSearch.trim();
            }

            if (candidateStatusFilter !== 'all') {
                params.status = candidateStatusFilter;
            }

            const res = await http.get<CandidateListResponse>('/candidates', { params });
            setCandidatesData(res);
        } catch (error) {
            if (isInterviewMailApiMissing(error)) {
                message.error('Backend hiá»‡n táº¡i chÆ°a há»— trá»£ tab Email theo lá»‹ch phá»ng váº¥n. HÃ£y trá» FE sang backend local má»›i hoáº·c deploy backend má»›i.');
                return;
            }
            message.error('KhÃ´ng thá»ƒ táº£i danh sÃ¡ch á»©ng viÃªn');
        } finally {
            setIsLoadingCandidates(false);
        }
    }, [candidateSearch, candidateStatusFilter]);

    const fetchInterviewers = useCallback(async () => {
        try {
            const res = await getUsers();
            const interviewerCandidates = (res.data || []).filter((user) => String(user.role || '').toLowerCase() !== 'tts');
            setInterviewers(interviewerCandidates);
        } catch {
            message.warning('KhÃ´ng thá»ƒ táº£i danh sÃ¡ch interviewer');
        }
    }, []);

    const normalizeInterviewRecord = useCallback((item: InterviewRecord & Record<string, any>): InterviewRecord => {
        const rawDate = item.interviewDate ? String(item.interviewDate) : '';
        const normalizedDate = rawDate ? dayjs(rawDate).format('YYYY-MM-DD') : null;
        const rawTime = item.interviewTime ? String(item.interviewTime) : '';
        const normalizedTime = rawTime ? rawTime.slice(0, 5) : null;

        return {
            ...item,
            candidateId: item.candidateId || item.candidate?.id,
            candidateName: item.candidateName || item.candidate?.fullName || 'N/A',
            candidateEmail: item.candidateEmail || item.candidate?.email || '',
            candidatePhone: item.candidatePhone || item.candidate?.phone || null,
            jobId: item.jobId || item.job?.id,
            jobTitle: item.jobTitle || item.job?.title || 'N/A',
            interviewerId: item.interviewerId || item.interviewer?.id || null,
            interviewerName:
                item.interviewerName && item.interviewerName !== 'N/A'
                    ? item.interviewerName
                    : item.interviewer?.fullName || null,
            title: item.title || item.candidateName || item.candidate?.fullName || item.jobTitle || item.job?.title || 'Interview',
            interviewDate: normalizedDate,
            interviewTime: normalizedTime,
            scheduledAt: normalizedDate && normalizedTime ? `${normalizedDate} ${normalizedTime}` : null,
            calendarStart: item.calendarStart || (normalizedDate && normalizedTime ? `${normalizedDate}T${normalizedTime}:00` : null),
            calendarEnd: item.calendarEnd || null,
            durationMinutes: item.durationMinutes || 45,
            format: item.format || 'online',
            location: item.location || null,
            notes: item.notes || null,
            status: item.status || 'scheduled',
            result: item.result || null,
            feedback: item.feedback || null,
            invitationMailStatus: item.invitationMailStatus || 'pending',
            invitationSentAt: item.invitationSentAt || null,
            invitationMailError: item.invitationMailError || null,
            createdAt: item.createdAt,
            updatedAt: item.updatedAt
        };
    }, []);

    const fetchInterviews = useCallback(async (options?: { pinnedIds?: string[]; ignoreCurrentFilters?: boolean }) => {
        setIsLoadingInterviews(true);

        try {
            const isIgnoreCurrentFilters = options?.ignoreCurrentFilters === true;
            const keyword = interviewSearch.trim().toLowerCase();
            const res = await getInterviews();
            const normalizedRows = (res.hits || res.data || []).map((item) =>
                normalizeInterviewRecord(item as InterviewRecord & Record<string, any>)
            );
            const filteredRows = normalizedRows.filter((row) => {
                if (!isIgnoreCurrentFilters && interviewStatusFilter !== 'all' && row.status !== interviewStatusFilter) {
                    return false;
                }

                if (!isIgnoreCurrentFilters && mailStatusFilter !== 'all' && row.invitationMailStatus !== mailStatusFilter) {
                    return false;
                }

                if (!isIgnoreCurrentFilters && keyword) {
                    const searchTarget = [row.candidateName, row.candidateEmail, row.jobTitle, row.interviewerName]
                        .filter(Boolean)
                        .join(' ')
                        .toLowerCase();

                    if (!searchTarget.includes(keyword)) {
                        return false;
                    }
                }

                return true;
            });

            filteredRows.sort((left, right) => {
                const leftStamp = dayjs(`${left.interviewDate || ''} ${left.interviewTime || '00:00'}`).valueOf();
                const rightStamp = dayjs(`${right.interviewDate || ''} ${right.interviewTime || '00:00'}`).valueOf();
                return leftStamp - rightStamp;
            });

            setInterviewRows(prioritizeInterviewRows(filteredRows, options?.pinnedIds || []));
            setInterviewTotal(filteredRows.length);
        } catch {
            message.error('KhÃ´ng thá»ƒ táº£i danh sÃ¡ch lá»‹ch phá»ng váº¥n');
        } finally {
            setIsLoadingInterviews(false);
        }
    }, [interviewSearch, interviewStatusFilter, mailStatusFilter, normalizeInterviewRecord]);

    const prioritizeInterviewRows = (rows: InterviewRecord[], priorityIds: string[] = []) => {
        if (priorityIds.length === 0) {
            return rows;
        }

        const orderMap = new Map(priorityIds.map((id, index) => [id, index]));

        return [...rows].sort((left, right) => {
            const leftOrder = orderMap.get(left.id);
            const rightOrder = orderMap.get(right.id);

            if (leftOrder !== undefined && rightOrder !== undefined) {
                return leftOrder - rightOrder;
            }

            if (leftOrder !== undefined) {
                return -1;
            }

            if (rightOrder !== undefined) {
                return 1;
            }

            return 0;
        });
    };

    const upsertInterviewRows = useCallback((items: InterviewRecord[], priorityIds: string[] = []) => {
        setInterviewRows((previous) => {
            const nextMap = new Map(previous.map((item) => [item.id, item]));
            items.forEach((item) => nextMap.set(item.id, item));

            const mergedRows = Array.from(nextMap.values()).sort((left, right) => {
                const leftStamp = dayjs(`${left.interviewDate || ''} ${left.interviewTime || '00:00'}`).valueOf();
                const rightStamp = dayjs(`${right.interviewDate || ''} ${right.interviewTime || '00:00'}`).valueOf();
                return leftStamp - rightStamp;
            });

            return prioritizeInterviewRows(mergedRows, priorityIds);
        });
    }, []);

    const openInterviewEditor = useCallback(
        (interviewId: string) => {
            const target = interviewRows.find((item) => item.id === interviewId);
            if (!target) {
                return;
            }

            setEditingInterviewId(target.id);
            setEditingInterviewDate(target.interviewDate ? dayjs(target.interviewDate) : null);
            setEditingInterviewTime(target.interviewTime ? dayjs(`2000-01-01T${target.interviewTime}:00`) : null);
            setEditingDurationMinutes(target.durationMinutes || 45);
            setEditingFormat((target.format as 'online' | 'in_person') || 'online');
            setEditingLocation(target.location || '');
            setEditingNotes(target.notes || '');
            setEditingStatus(target.status || 'scheduled');
            setSelectedInterviewIds((previous) => (previous.includes(target.id) ? previous : [...previous, target.id]));
        },
        [interviewRows]
    );

    const closeInterviewEditor = useCallback(() => {
        setEditingInterviewId(null);
        setEditingInterviewDate(null);
        setEditingInterviewTime(null);
        setEditingDurationMinutes(45);
        setEditingFormat('online');
        setEditingLocation('');
        setEditingNotes('');
        setEditingStatus('scheduled');
    }, []);

    const loadMailPreview = useCallback(async () => {
        if (selectedInterviewIds.length === 0) {
            setMailPreview([]);
            return;
        }

        setIsLoadingPreview(true);
        try {
            const result = await previewInterviewInvitations(selectedInterviewIds);
            setMailPreview(result.schedules || []);
        } catch (error) {
            if (isInterviewMailApiMissing(error)) {
                message.error('Backend hien tai chua ho tro tab Email theo lich phong van. Hay tro FE sang backend local moi hoac deploy backend moi.');
                return;
            }

            message.error('KhÃ´ng thá»ƒ táº£i preview email tá»« lá»‹ch Ä‘Ã£ chá»n');
        } finally {
            setIsLoadingPreview(false);
        }
    }, [selectedInterviewIds]);

    useEffect(() => {
        fetchSummary();
    }, [fetchSummary]);

    useEffect(() => {
        fetchCandidates();
    }, [fetchCandidates]);

    useEffect(() => {
        fetchInterviewers();
    }, [fetchInterviewers]);

    useEffect(() => {
        fetchInterviews();
    }, [fetchInterviews]);

    useEffect(() => {
        if (activeMainTab !== 'email') {
            return;
        }

        if (selectedInterviewIds.length === 0) {
            setMailPreview([]);
            return;
        }

        loadMailPreview();
    }, [activeMainTab, selectedInterviewIds, loadMailPreview]);

    const rawCandidates: CandidateRecord[] = candidatesData?.hits || candidatesData?.data || [];
    const positionOptions = useMemo(() => {
        const uniqueTitles = Array.from(
            new Set(
                rawCandidates
                    .map((candidate) => candidate.job?.title || candidate.appliedForTitle || '')
                    .map((title) => title.trim())
                    .filter(Boolean)
            )
        ).sort((left, right) => left.localeCompare(right));

        return [
            { label: 'Tất cả vị trí', value: 'all' },
            ...uniqueTitles.map((title) => ({
                label: title,
                value: title
            }))
        ];
    }, [rawCandidates]);
    const candidates = useMemo(() => {
        if (candidatePositionFilter === 'all') {
            return rawCandidates;
        }

        return rawCandidates.filter(
            (candidate) => (candidate.job?.title || candidate.appliedForTitle || '').trim() === candidatePositionFilter
        );
    }, [candidatePositionFilter, rawCandidates]);
    const selectedCandidates = useMemo(() => {
        const candidateMap = new Map(rawCandidates.map((candidate) => [candidate.id, candidate]));
        return selectedCandidateIds
            .map((candidateId) => candidateMap.get(candidateId))
            .filter(Boolean) as CandidateRecord[];
    }, [rawCandidates, selectedCandidateIds]);
    const selectedVisibleCount = candidates.filter((candidate) => selectedCandidateIds.includes(candidate.id)).length;
    const isAllVisibleSelected = candidates.length > 0 && selectedVisibleCount === candidates.length;
    const isPartiallyVisibleSelected = selectedVisibleCount > 0 && selectedVisibleCount < candidates.length;
    const selectedInterviewRows = useMemo(
        () => interviewRows.filter((row) => selectedInterviewIds.includes(row.id)),
        [interviewRows, selectedInterviewIds]
    );

    const interviewerOptions = useMemo(
        () =>
            interviewers.map((user) => ({
                label: `${user.fullName} (${user.email})`,
                value: user.id
            })),
        [interviewers]
    );

    const candidateStatusOptions = CANDIDATE_STATUS_OPTIONS.map((tab) => {
        const count = summary[tab.summaryKey] ?? 0;

        return {
            key: tab.key,
            label: count > 0 ? `${t(tab.labelKey)} (${count})` : t(tab.labelKey)
        };
    });

    const interviewColumns: ColumnsType<InterviewRecord> = [
        {
            title: 'á»¨ng viÃªn',
            dataIndex: 'candidateName',
            key: 'candidateName',
            render: (_, record) => (
                <Space size={12}>
                    <Avatar style={{ backgroundColor: '#1677ff' }}>
                        {record.candidateName?.charAt(0)?.toUpperCase() || <UserOutlined />}
                    </Avatar>
                    <div>
                        <Text strong style={{ display: 'block' }}>
                            {record.candidateName}
                        </Text>
                        <Text type='secondary' style={{ fontSize: 12 }}>
                            {record.candidateEmail}
                        </Text>
                    </div>
                </Space>
            )
        },
        {
            title: 'Vá»‹ trÃ­',
            dataIndex: 'jobTitle',
            key: 'jobTitle',
            render: (value: string) => <Text>{value || 'N/A'}</Text>
        },
        {
            title: 'Lá»‹ch phá»ng váº¥n',
            key: 'scheduledAt',
            render: (_, record) => (
                <div>
                    <Text strong style={{ display: 'block' }}>
                        {record.interviewDate || 'ChÆ°a cÃ³ ngÃ y'}
                    </Text>
                    <Text type='secondary'>{record.interviewTime || 'ChÆ°a cÃ³ giá»'}</Text>
                </div>
            )
        },
        {
            title: 'Interviewer',
            dataIndex: 'interviewerName',
            key: 'interviewerName',
            render: (value: string | null | undefined) => value || 'ChÆ°a gÃ¡n'
        },
        {
            title: 'HÃ¬nh thá»©c',
            key: 'format',
            render: (_, record) => (
                <Space direction='vertical' size={2}>
                    <Tag color={record.format === 'online' ? 'blue' : 'purple'}>
                        {record.format === 'online' ? 'Online' : 'Trá»±c tiáº¿p'}
                    </Tag>
                    <Text type='secondary' style={{ fontSize: 12 }}>
                        {record.location || 'ChÆ°a cÃ³ Ä‘á»‹a Ä‘iá»ƒm'}
                    </Text>
                </Space>
            )
        },
        {
            title: 'Tráº¡ng thÃ¡i lá»‹ch',
            dataIndex: 'status',
            key: 'status',
            render: (value: InterviewStatus) => (
                <Tag color={INTERVIEW_STATUS_META[value]?.color || 'default'}>
                    {INTERVIEW_STATUS_META[value]?.label || value}
                </Tag>
            )
        },
        {
            title: 'Tráº¡ng thÃ¡i mail',
            dataIndex: 'invitationMailStatus',
            key: 'invitationMailStatus',
            render: (value: InvitationMailStatus, record) => (
                <Space direction='vertical' size={4}>
                    <Tag color={MAIL_STATUS_META[value]?.color || 'default'}>
                        {MAIL_STATUS_META[value]?.label || value}
                    </Tag>
                    {record.invitationSentAt && (
                        <Text type='secondary' style={{ fontSize: 12 }}>
                            {dayjs(record.invitationSentAt).format('DD/MM/YYYY HH:mm')}
                        </Text>
                    )}
                    {record.invitationMailError && (
                        <Text type='danger' style={{ fontSize: 12 }}>
                            {record.invitationMailError}
                        </Text>
                    )}
                </Space>
            )
        }
    ].filter((column) => !['format', 'interviewerName'].includes(String(column.key)));

    const toggleCandidate = (id: string) => {
        setSelectedCandidateIds((prev) => (prev.includes(id) ? prev.filter((value) => value !== id) : [...prev, id]));
    };

    const toggleAllVisibleCandidates = (checked: boolean) => {
        const visibleCandidateIds = candidates.map((candidate) => candidate.id);

        setSelectedCandidateIds((previous) => {
            if (checked) {
                return Array.from(new Set([...previous, ...visibleCandidateIds]));
            }

            return previous.filter((candidateId) => !visibleCandidateIds.includes(candidateId));
        });
    };

    const resetCandidateSelection = () => setSelectedCandidateIds([]);

    const getCandidateDisplayName = (candidate: CandidateRecord) => candidate.fullName || candidate.name || 'á»©ng viÃªn';

    const getCandidateJobId = (candidate: CandidateRecord) => candidate.job?.id || candidate.jobId;

    const buildCommonSchedulePayload = () => ({
        durationMinutes,
        format,
        location: location.trim() || undefined,
        notes: notes.trim() || undefined
    });

    const isInterviewMailApiMissing = (error: unknown) => {
        const errorPayload = error as { errorCode?: number; path?: string; message?: string };
        const pathText = String(errorPayload?.path || '');
        const messageText = String(errorPayload?.message || '');

        return (
            errorPayload?.errorCode === 1001 &&
            (pathText.includes('/recruitment/mail/interviews/') || messageText.includes('/recruitment/mail/interviews/'))
        );
    };

    const handleCreateManualInterview = async () => {
        if (selectedCandidates.length !== 1) {
            message.warning('LÃªn lá»‹ch thá»§ cÃ´ng cáº§n chá»n Ä‘Ãºng 1 á»©ng viÃªn.');
            return;
        }

        if (!manualDate || !manualTime) {
            message.warning('Vui lÃ²ng chá»n Ä‘áº§y Ä‘á»§ ngÃ y vÃ  giá» phá»ng váº¥n.');
            return;
        }

        const candidate = selectedCandidates[0];
        const jobId = getCandidateJobId(candidate);

        if (!jobId) {
            message.error('á»¨ng viÃªn chÆ°a cÃ³ thÃ´ng tin vá»‹ trÃ­ á»©ng tuyá»ƒn há»£p lá»‡.');
            return;
        }

        try {
            setIsSubmittingSchedule(true);

            const result = await createInterview({
                candidateId: candidate.id,
                jobId,
                interviewDate: manualDate.format('YYYY-MM-DD'),
                interviewTime: manualTime.format('HH:mm'),
                ...buildCommonSchedulePayload()
            });

            const createdInterview = result.data
                ? normalizeInterviewRecord(result.data as InterviewRecord & Record<string, any>)
                : null;
            const createdInterviewIds = createdInterview?.id ? [createdInterview.id] : [];

            setSelectedInterviewIds(createdInterviewIds);
            if (createdInterview) {
                upsertInterviewRows([createdInterview], createdInterviewIds);
            }
            setInterviewSearch('');
            setInterviewStatusFilter('all');
            setMailStatusFilter('all');

            showSuccessToast({
                title: 'Táº¡o lá»‹ch phá»ng váº¥n thÃ nh cÃ´ng',
                description: `ÄÃ£ lÃªn lá»‹ch cho ${getCandidateDisplayName(candidate)}`
            });

            resetCandidateSelection();
            await Promise.all([fetchCandidates(), fetchSummary()]);
            await fetchInterviews({ pinnedIds: createdInterviewIds, ignoreCurrentFilters: true });
        } catch {
            message.error('KhÃ´ng thá»ƒ táº¡o lá»‹ch phá»ng váº¥n thá»§ cÃ´ng');
        } finally {
            setIsSubmittingSchedule(false);
        }
    };

    const handleCreateBatchInterview = async () => {
        if (selectedCandidates.length === 0) {
            message.warning('Vui lÃ²ng chá»n Ã­t nháº¥t 1 á»©ng viÃªn.');
            return;
        }

        if (!batchDate || !batchStartTime) {
            message.warning('Vui lÃ²ng chá»n ngÃ y vÃ  giá» báº¯t Ä‘áº§u.');
            return;
        }

        const invalidCandidate = selectedCandidates.find((candidate) => !getCandidateJobId(candidate));
        if (invalidCandidate) {
            message.error(`á»¨ng viÃªn ${getCandidateDisplayName(invalidCandidate)} chÆ°a cÃ³ job há»£p lá»‡.`);
            return;
        }

        const batchStartAt = batchDate
            .hour(batchStartTime.hour())
            .minute(batchStartTime.minute())
            .second(0)
            .millisecond(0);
        const lastInterviewAt = batchStartAt.add(intervalMinutes * Math.max(0, selectedCandidates.length - 1), 'minute');

        if (!lastInterviewAt.isSame(batchStartAt, 'day')) {
            message.warning('Lá»‹ch hÃ ng loáº¡t Ä‘ang vÆ°á»£t sang ngÃ y hÃ´m sau. Vui lÃ²ng chá»n giá» báº¯t Ä‘áº§u sá»›m hÆ¡n hoáº·c giáº£m sá»‘ á»©ng viÃªn.');
            return;
        }

        try {
            setIsSubmittingSchedule(true);
            const commonPayload = buildCommonSchedulePayload();
            const uniqueJobIds = Array.from(new Set(selectedCandidates.map((candidate) => getCandidateJobId(candidate)).filter(Boolean)));
            let createdInterviewIds: string[] = [];

            if (uniqueJobIds.length === 1) {
                const result = await createBatchInterviews({
                    candidateIds: selectedCandidates.map((candidate) => candidate.id),
                    jobId: uniqueJobIds[0] as string,
                    interviewDate: batchDate.format('YYYY-MM-DD'),
                    startTime: batchStartTime.format('HH:mm'),
                    intervalMinutes,
                    ...commonPayload
                });

                const createdRows = (result.data?.interviews || []).map((interview) =>
                    normalizeInterviewRecord(interview as InterviewRecord & Record<string, any>)
                );
                createdInterviewIds = (result.data?.interviews || []).map((interview) => interview.id).filter(Boolean);
                if (createdRows.length > 0) {
                    upsertInterviewRows(createdRows, createdInterviewIds as string[]);
                }
            } else {
                const createdInterviews = await Promise.all(
                    selectedCandidates.map((candidate, index) => {
                        const slotTime = batchStartAt.add(index * intervalMinutes, 'minute');

                        return createInterview({
                            candidateId: candidate.id,
                            jobId: getCandidateJobId(candidate) as string,
                            interviewDate: slotTime.format('YYYY-MM-DD'),
                            interviewTime: slotTime.format('HH:mm'),
                            ...commonPayload
                        });
                    })
                );

                const createdRows = createdInterviews
                    .map((item) => item.data)
                    .filter(Boolean)
                    .map((interview) => normalizeInterviewRecord(interview as InterviewRecord & Record<string, any>));
                createdInterviewIds = createdInterviews.map((item) => item.data?.id).filter(Boolean);
                if (createdRows.length > 0) {
                    upsertInterviewRows(createdRows, createdInterviewIds as string[]);
                }
            }

            setSelectedInterviewIds(createdInterviewIds as string[]);
            setInterviewSearch('');
            setInterviewStatusFilter('all');
            setMailStatusFilter('all');

            showSuccessToast({
                title: 'Táº¡o lá»‹ch phá»ng váº¥n hÃ ng loáº¡t thÃ nh cÃ´ng',
                description: `ÄÃ£ táº¡o ${selectedCandidates.length} lá»‹ch phá»ng váº¥n`
            });

            resetCandidateSelection();
            await Promise.all([fetchCandidates(), fetchSummary()]);
            await fetchInterviews({
                pinnedIds: createdInterviewIds as string[],
                ignoreCurrentFilters: true
            });
        } catch {
            message.error('KhÃ´ng thá»ƒ táº¡o lá»‹ch phá»ng váº¥n hÃ ng loáº¡t');
        } finally {
            setIsSubmittingSchedule(false);
        }
    };

    const handleUpdateInterview = async () => {
        if (!editingInterviewId || !editingInterviewDate || !editingInterviewTime) {
            message.warning('Vui lòng chọn đầy đủ ngày và giờ phỏng vấn.');
            return;
        }

        try {
            setIsUpdatingInterview(true);

            const result = await updateInterview({
                id: editingInterviewId,
                interviewDate: editingInterviewDate.format('YYYY-MM-DD'),
                interviewTime: editingInterviewTime.format('HH:mm'),
                durationMinutes: editingDurationMinutes,
                format: editingFormat,
                location: editingLocation.trim() || undefined,
                notes: editingNotes.trim() || undefined,
                status: editingStatus
            });

            if (result.data) {
                const updatedRow = normalizeInterviewRecord(result.data as InterviewRecord & Record<string, any>);
                upsertInterviewRows([updatedRow], [updatedRow.id]);
                setSelectedInterviewIds((previous) => (previous.includes(updatedRow.id) ? previous : [...previous, updatedRow.id]));
            }

            closeInterviewEditor();
        } catch {
            message.error('Không thể cập nhật lịch phỏng vấn.');
        } finally {
            setIsUpdatingInterview(false);
        }
    };

    const handleSendInterviewMails = async () => {
        if (selectedInterviewIds.length === 0) {
            message.warning('Vui lÃ²ng chá»n Ã­t nháº¥t 1 lá»‹ch phá»ng váº¥n Ä‘á»ƒ gá»­i mail.');
            return;
        }

        try {
            setIsSendingMail(true);

            const result = await sendInterviewInvitations({
                interviewIds: selectedInterviewIds,
                subject: inviteSubject.trim() || undefined,
                introMessage: introMessage.trim() || undefined
            });

            setMailPreview(result.schedules || []);

            if ((result.failed || 0) > 0) {
                message.warning(`ÄÃ£ gá»­i thÃ nh cÃ´ng ${result.success}/${result.total} email.`);
            } else {
                showEmailSuccessToast(`ÄÃ£ gá»­i thÃ nh cÃ´ng ${result.success} email má»i phá»ng váº¥n.`);
            }

            await fetchInterviews();
        } catch (error) {
            if (isInterviewMailApiMissing(error)) {
                message.error('Backend hien tai chua co API gui mail theo lich phong van. Can tro FE sang backend local moi hoac deploy backend moi len server.');
                return;
            }

            message.error('KhÃ´ng thá»ƒ gá»­i email tá»« danh sÃ¡ch lá»‹ch phá»ng váº¥n Ä‘Ã£ chá»n');
        } finally {
            setIsSendingMail(false);
        }
    };

    const renderCandidateQueue = () => (
        <Card
            style={{ height: '100%', borderRadius: 16 }}
            bodyStyle={{ padding: 0, display: 'flex', flexDirection: 'column', height: 720 }}
            title={
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>Danh sÃ¡ch á»©ng viÃªn</span>
                    <Tag color='blue'>{selectedCandidateIds.length} Ä‘Ã£ chá»n</Tag>
                </div>
            }
        >
            <Tabs
                activeKey={candidateStatusFilter}
                onChange={(value) => {
                    setCandidateStatusFilter(value);
                    setSelectedCandidateIds([]);
                }}
                items={candidateStatusOptions}
                size='small'
                tabBarStyle={{ padding: '0 12px', margin: 0 }}
            />

            <div style={{ padding: 12, background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                <Space direction='vertical' size={8} style={{ width: '100%' }}>
                    <Input
                        prefix={<SearchOutlined />}
                        placeholder={t('candidate.search_placeholder')}
                        value={candidateSearch}
                        onChange={(event) => {
                            setCandidateSearch(event.target.value);
                            setSelectedCandidateIds([]);
                        }}
                    />
                    <Checkbox
                        checked={isAllVisibleSelected}
                        indeterminate={isPartiallyVisibleSelected}
                        disabled={candidates.length === 0}
                        onChange={(event) => toggleAllVisibleCandidates(event.target.checked)}
                    >
                        Chá»n táº¥t cáº£ trong danh sÃ¡ch
                    </Checkbox>
                </Space>
            </div>

            <div style={{ flex: 1, overflowY: 'auto' }}>
                <List
                    locale={{ emptyText: isLoadingCandidates ? 'Äang táº£i...' : 'KhÃ´ng cÃ³ á»©ng viÃªn phÃ¹ há»£p' }}
                    dataSource={candidates}
                    renderItem={(item) => {
                        const isSelected = selectedCandidateIds.includes(item.id);

                        return (
                            <List.Item
                                style={{
                                    padding: '12px 16px',
                                    cursor: 'pointer',
                                    backgroundColor: isSelected ? '#e6f4ff' : 'transparent',
                                    borderBottom: '1px solid #f0f0f0'
                                }}
                                onClick={() => toggleCandidate(item.id)}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', width: '100%' }}>
                                    <span
                                        style={{ marginRight: 12 }}
                                        onClick={(event) => {
                                            event.stopPropagation();
                                        }}
                                    >
                                        <Checkbox
                                            checked={isSelected}
                                            onClick={(event) => event.stopPropagation()}
                                            onChange={() => toggleCandidate(item.id)}
                                        />
                                    </span>
                                    <Avatar src={item.avatarUrl || item.avatar} style={{ marginRight: 12 }}>
                                        {(item.fullName || item.name || 'U').charAt(0).toUpperCase()}
                                    </Avatar>
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <Text strong style={{ display: 'block' }}>
                                            {item.fullName || item.name}
                                        </Text>
                                        <Text type='secondary' style={{ fontSize: 12, display: 'block' }}>
                                            {item.job?.title || item.appliedForTitle || 'ChÆ°a cÃ³ vá»‹ trÃ­'}
                                        </Text>
                                        <Text type='secondary' style={{ fontSize: 12 }}>
                                            {item.email}
                                        </Text>
                                    </div>
                                </div>
                            </List.Item>
                        );
                    }}
                />
            </div>
        </Card>
    );

    const renderInterviewTable = (props: { extra?: React.ReactNode }) => (
        <Card style={{ marginTop: 24, borderRadius: 16 }} title='Báº£ng interview' extra={props.extra}>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
                <Input
                    prefix={<SearchOutlined />}
                    placeholder='TÃ¬m theo á»©ng viÃªn, email, job hoáº·c interviewer'
                    style={{ width: 320 }}
                    value={interviewSearch}
                    onChange={(event) => setInterviewSearch(event.target.value)}
                />
                <Select
                    style={{ width: 180 }}
                    value={interviewStatusFilter}
                    onChange={(value) => setInterviewStatusFilter(value)}
                    options={[
                        { label: 'Táº¥t cáº£ tráº¡ng thÃ¡i lá»‹ch', value: 'all' },
                        { label: 'ÄÃ£ lÃªn lá»‹ch', value: 'scheduled' },
                        { label: 'ÄÃ£ dá»i lá»‹ch', value: 'rescheduled' },
                        { label: 'ÄÃ£ hoÃ n thÃ nh', value: 'completed' },
                        { label: 'ÄÃ£ há»§y', value: 'cancelled' }
                    ]}
                />
                <Select
                    style={{ width: 180 }}
                    value={mailStatusFilter}
                    onChange={(value) => setMailStatusFilter(value)}
                    options={[
                        { label: 'Táº¥t cáº£ tráº¡ng thÃ¡i mail', value: 'all' },
                        { label: 'ChÆ°a gá»­i mail', value: 'pending' },
                        { label: 'ÄÃ£ gá»­i mail', value: 'sent' },
                        { label: 'Gá»­i lá»—i', value: 'failed' }
                    ]}
                />
            </div>

            <Table
                rowKey='id'
                loading={isLoadingInterviews}
                columns={interviewColumns}
                dataSource={interviewRows}
                rowSelection={{
                    selectedRowKeys: selectedInterviewIds,
                    onChange: (keys) => setSelectedInterviewIds(keys as string[])
                }}
                pagination={{
                    pageSize: 10,
                    total: interviewTotal,
                    showSizeChanger: false,
                    showTotal: (total) => `${total} lá»‹ch phá»ng váº¥n`
                }}
                scroll={{ x: 1100 }}
            />
        </Card>
    );

        const renderInterviewTab = () => (
        <InterviewPlanningStudio
            candidates={candidates}
            candidateStatusFilter={candidateStatusFilter}
            candidateStatusOptions={candidateStatusOptions}
            candidatePositionFilter={candidatePositionFilter}
            candidatePositionOptions={positionOptions}
            candidateSearch={candidateSearch}
            isLoadingCandidates={isLoadingCandidates}
            isAllVisibleSelected={isAllVisibleSelected}
            isPartiallyVisibleSelected={isPartiallyVisibleSelected}
            selectedCandidateIds={selectedCandidateIds}
            selectedCandidates={selectedCandidates}
            selectedInterviewIds={selectedInterviewIds}
            interviewRows={interviewRows}
            scheduleMode={scheduleMode}
            durationMinutes={durationMinutes}
            format={format}
            location={location}
            notes={notes}
            manualDate={manualDate}
            manualTime={manualTime}
            batchDate={batchDate}
            batchStartTime={batchStartTime}
            intervalMinutes={intervalMinutes}
            isSubmittingSchedule={isSubmittingSchedule}
            onCandidateStatusChange={setCandidateStatusFilter}
            onCandidatePositionChange={setCandidatePositionFilter}
            onCandidateSearchChange={(value) => {
                setCandidateSearch(value);
                setSelectedCandidateIds([]);
            }}
            onToggleAllVisibleCandidates={toggleAllVisibleCandidates}
            onToggleCandidate={toggleCandidate}
            onResetCandidateSelection={resetCandidateSelection}
            setSelectedCandidateIds={setSelectedCandidateIds}
            onScheduleModeChange={setScheduleMode}
            onDurationChange={setDurationMinutes}
            onFormatChange={setFormat}
            onLocationChange={setLocation}
            onNotesChange={setNotes}
            onManualDateChange={setManualDate}
            onManualTimeChange={setManualTime}
            onBatchDateChange={setBatchDate}
            onBatchStartTimeChange={setBatchStartTime}
            onIntervalChange={setIntervalMinutes}
            onCreateManualInterview={handleCreateManualInterview}
            onCreateBatchInterview={handleCreateBatchInterview}
            onRefreshInterviews={fetchInterviews}
            onGoToEmailTab={() => setActiveMainTab('email')}
            setSelectedInterviewIds={setSelectedInterviewIds}
            onExistingInterviewClick={openInterviewEditor}
            disablePastInterviewDate={disablePastInterviewDate}
        />
    );

    const renderEmailTab = () => (
        <Row gutter={24} align='stretch'>
            <Col xs={24} lg={14}>
                <Card
                    style={{ borderRadius: 16, minHeight: 720 }}
                    title='Lá»‹ch phá»ng váº¥n Ä‘Ã£ chá»n Ä‘á»ƒ gá»­i mail'
                    extra={
                        <Space>
                            <Button icon={<ReloadOutlined />} onClick={fetchInterviews}>
                                Táº£i láº¡i lá»‹ch
                            </Button>
                            <Button onClick={loadMailPreview} disabled={selectedInterviewIds.length === 0}>
                                Náº¡p preview
                            </Button>
                        </Space>
                    }
                >
                    <Alert
                        type='info'
                        showIcon
                        style={{ marginBottom: 16 }}
                        message='Tab Email chá»‰ hiá»ƒn thá»‹ thÃ´ng tin cÆ¡ báº£n cá»§a lá»‹ch Ä‘Ã£ táº¡o'
                        description='KhÃ´ng cÃ²n cáº¥u hÃ¬nh HTML email thá»§ cÃ´ng táº¡i Ä‘Ã¢y. Báº¡n chá»‰ chá»n lá»‹ch, xem thÃ´ng tin vÃ  gá»­i hÃ ng loáº¡t.'
                    />

                    <div style={{ marginBottom: 12 }}>
                        <Text strong>{selectedInterviewRows.length} lá»‹ch Ä‘ang Ä‘Æ°á»£c chá»n</Text>
                    </div>

                    <Table
                        rowKey='id'
                        loading={isLoadingInterviews}
                        columns={interviewColumns}
                        dataSource={interviewRows}
                        rowSelection={{
                            selectedRowKeys: selectedInterviewIds,
                            onChange: (keys) => setSelectedInterviewIds(keys as string[])
                        }}
                        pagination={{
                            pageSize: 8,
                            total: interviewTotal,
                            showSizeChanger: false
                        }}
                        scroll={{ x: 1100 }}
                    />
                </Card>
            </Col>

            <Col xs={24} lg={10}>
                <Card
                    style={{ borderRadius: 16, minHeight: 720 }}
                    title='Gá»­i email hÃ ng loáº¡t'
                    extra={<Tag color='blue'>{selectedInterviewIds.length} lá»‹ch Ä‘Ã£ chá»n</Tag>}
                >
                    <Space direction='vertical' size={16} style={{ width: '100%' }}>
                        <div>
                            <Text strong>TiÃªu Ä‘á» email</Text>
                            <Input
                                style={{ marginTop: 8 }}
                                value={inviteSubject}
                                onChange={(event) => setInviteSubject(event.target.value)}
                                placeholder='Thu moi phong van - {{jobTitle}}'
                            />
                        </div>

                        <div>
                            <Text strong>Lá»i nháº¯n má»Ÿ Ä‘áº§u</Text>
                            <Input.TextArea
                                rows={3}
                                style={{ marginTop: 8 }}
                                value={introMessage}
                                onChange={(event) => setIntroMessage(event.target.value)}
                                placeholder='Phong HR da xep lich phong van cho ban.'
                            />
                        </div>

                        <Alert
                            type='success'
                            showIcon
                            message='Placeholder há»— trá»£'
                            description='Báº¡n cÃ³ thá»ƒ dÃ¹ng {{jobTitle}} trong tiÃªu Ä‘á» Ä‘á»ƒ backend tá»± thay báº±ng vá»‹ trÃ­ tuyá»ƒn dá»¥ng.'
                        />

                        <div
                            style={{
                                background: '#fafcff',
                                border: '1px solid #e2e8f0',
                                borderRadius: 14,
                                padding: 16,
                                minHeight: 320
                            }}
                        >
                            <Space style={{ width: '100%', justifyContent: 'space-between', marginBottom: 12 }}>
                                <Text strong>Preview thÃ´ng tin mail</Text>
                                <Button size='small' onClick={loadMailPreview} disabled={selectedInterviewIds.length === 0}>
                                    LÃ m má»›i preview
                                </Button>
                            </Space>

                            {isLoadingPreview ? (
                                <Text type='secondary'>Äang táº£i preview...</Text>
                            ) : mailPreview.length === 0 ? (
                                <Empty
                                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                                    description='Chá»n lá»‹ch phá»ng váº¥n Ä‘á»ƒ xem preview email'
                                />
                            ) : (
                                <List
                                    dataSource={mailPreview}
                                    renderItem={(item) => (
                                        <List.Item style={{ padding: '12px 0' }}>
                                            <Space direction='vertical' size={4} style={{ width: '100%' }}>
                                                <Space style={{ width: '100%', justifyContent: 'space-between' }}>
                                                    <Text strong>{item.candidateName}</Text>
                                                    <Tag color={MAIL_STATUS_META[item.invitationMailStatus]?.color || 'default'}>
                                                        {MAIL_STATUS_META[item.invitationMailStatus]?.label ||
                                                            item.invitationMailStatus}
                                                    </Tag>
                                                </Space>
                                                <Text type='secondary'>{item.candidateEmail}</Text>
                                                <Text>{item.jobTitle}</Text>
                                                <Space wrap>
                                                    <Tag icon={<CalendarOutlined />}>{item.interviewDate || 'ChÆ°a cÃ³ ngÃ y'}</Tag>
                                                    <Tag icon={<ClockCircleOutlined />}>{item.interviewTime || 'ChÆ°a cÃ³ giá»'}</Tag>
                                                </Space>
                                                <Text type='secondary'>
                                                    {item.interviewerName || 'ChÆ°a gÃ¡n interviewer'} â€¢{' '}
                                                    {item.location || 'ChÆ°a cÃ³ Ä‘á»‹a Ä‘iá»ƒm'}
                                                </Text>
                                                {item.invitationMailError && (
                                                    <Text type='danger'>{item.invitationMailError}</Text>
                                                )}
                                            </Space>
                                        </List.Item>
                                    )}
                                />
                            )}
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
                            <Button onClick={() => setSelectedInterviewIds([])}>Bá» chá»n lá»‹ch</Button>
                            <Button
                                type='primary'
                                icon={<SendOutlined />}
                                loading={isSendingMail}
                                disabled={selectedInterviewIds.length === 0}
                                onClick={handleSendInterviewMails}
                            >
                                Gá»­i mail hÃ ng loáº¡t
                            </Button>
                        </div>
                    </Space>
                </Card>
            </Col>
        </Row>
    );

    const renderInterviewEditorModal = () => (
        <Modal
            title='Cập nhật lịch phỏng vấn'
            open={Boolean(editingInterviewId)}
            onCancel={closeInterviewEditor}
            onOk={handleUpdateInterview}
            confirmLoading={isUpdatingInterview}
            destroyOnClose
            width={640}
        >
            <Space direction='vertical' size={16} style={{ width: '100%', marginTop: 8 }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                    <div>
                        <Text strong>Ngày</Text>
                        <DatePicker
                            value={editingInterviewDate}
                            onChange={setEditingInterviewDate}
                            style={{ width: '100%', marginTop: 8 }}
                            format='DD/MM/YYYY'
                            disabledDate={disablePastInterviewDate}
                        />
                    </div>
                    <div>
                        <Text strong>Giờ</Text>
                        <TimePicker
                            value={editingInterviewTime}
                            onChange={setEditingInterviewTime}
                            style={{ width: '100%', marginTop: 8 }}
                            format='HH:mm'
                        />
                    </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '140px 1fr 180px', gap: 12 }}>
                    <div>
                        <Text strong>Thời lượng</Text>
                        <InputNumber
                            min={15}
                            max={240}
                            value={editingDurationMinutes}
                            onChange={(value) => setEditingDurationMinutes(Number(value) || 45)}
                            style={{ width: '100%', marginTop: 8 }}
                        />
                    </div>
                    <div>
                        <Text strong>Hình thức</Text>
                        <Select
                            value={editingFormat}
                            onChange={(value) => setEditingFormat(value)}
                            style={{ width: '100%', marginTop: 8 }}
                            options={[
                                { label: 'Online', value: 'online' },
                                { label: 'Trực tiếp', value: 'in_person' }
                            ]}
                        />
                    </div>
                    <div>
                        <Text strong>Trạng thái</Text>
                        <Select
                            value={editingStatus}
                            onChange={(value) => setEditingStatus(value)}
                            style={{ width: '100%', marginTop: 8 }}
                            options={[
                                { label: 'Scheduled', value: 'scheduled' },
                                { label: 'Rescheduled', value: 'rescheduled' },
                                { label: 'Completed', value: 'completed' },
                                { label: 'Cancelled', value: 'cancelled' }
                            ]}
                        />
                    </div>
                </div>

                <div>
                    <Text strong>Địa điểm / Link</Text>
                    <Input
                        value={editingLocation}
                        onChange={(event) => setEditingLocation(event.target.value)}
                        style={{ marginTop: 8 }}
                    />
                </div>

                <div>
                    <Text strong>Ghi chú</Text>
                    <Input.TextArea
                        rows={4}
                        value={editingNotes}
                        onChange={(event) => setEditingNotes(event.target.value)}
                        style={{ marginTop: 8 }}
                    />
                </div>
            </Space>
        </Modal>
    );

    return (
        <Layout style={{ minHeight: '100vh', background: '#f6f7f8' }}>
            <Content style={{ padding: 24 }}>
                <div style={{ marginBottom: 24 }}>
                    <Title level={2} style={{ margin: 0 }}>
                        {t('interview.schedule_title')}
                    </Title>
                    <Text type='secondary'>
                        Quáº£n lÃ½ lá»‹ch phá»ng váº¥n táº­p trung: táº¡o lá»‹ch trÆ°á»›c, gá»­i email sau vÃ  theo dÃµi ai phá»ng váº¥n lÃºc nÃ o.
                    </Text>
                </div>

                <Tabs
                    activeKey={activeMainTab}
                    onChange={(value) => setActiveMainTab(value as 'interview' | 'email')}
                    items={[
                        {
                            key: 'interview',
                            label: 'Interview',
                            children: renderInterviewTab()
                        },
                        {
                            key: 'email',
                            label: 'Email',
                            children: renderEmailTab()
                        }
                    ]}
                />
                {renderInterviewEditorModal()}
            </Content>
        </Layout>
    );
};


