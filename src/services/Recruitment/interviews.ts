import { http } from '../../utils/http';
import { PaginateParams, ResponseDetailSuccess, ResponseListSuccess, SearchParams } from '../../utils/types/ServiceResponse';

export type InterviewStatus = 'scheduled' | 'completed' | 'cancelled' | 'rescheduled';
export type InvitationMailStatus = 'pending' | 'sent' | 'failed';

export interface InterviewSchedule {
    id: string;
    candidateId: string;
    candidateName: string;
    candidateEmail: string;
    candidatePhone?: string | null;
    jobId: string;
    jobTitle: string;
    title?: string;
    interviewerId?: string | null;
    interviewerName?: string | null;
    interviewDate: string | null;
    interviewTime: string | null;
    scheduledAt: string | null;
    calendarStart?: string | null;
    calendarEnd?: string | null;
    durationMinutes: number;
    format: 'online' | 'in_person' | string;
    location?: string | null;
    notes?: string | null;
    status: InterviewStatus;
    result?: string | null;
    feedback?: string | null;
    invitationMailStatus: InvitationMailStatus;
    invitationSentAt?: string | null;
    invitationMailError?: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface InterviewListResponse extends ResponseListSuccess<InterviewSchedule> {
    hits: InterviewSchedule[];
    pagination?: {
        page?: number;
        pageSize?: number;
        totalRows: number;
        totalPages: number;
    };
}

export interface GetInterviewsParams {
    pagination?: PaginateParams;
    searcher?: SearchParams;
    status?: InterviewStatus;
    invitationMailStatus?: InvitationMailStatus;
    candidateId?: string;
    jobId?: string;
    interviewerId?: string;
}

export interface CreateInterviewParams {
    candidateId: string;
    jobId: string;
    interviewDate: string;
    interviewTime: string;
    durationMinutes?: number;
    format: string;
    location?: string;
    interviewerId?: string;
    notes?: string;
}

export interface CreateBatchInterviewParams {
    candidateIds: string[];
    jobId: string;
    interviewDate: string;
    startTime: string;
    intervalMinutes: number;
    durationMinutes?: number;
    format: string;
    location?: string;
    interviewerId?: string;
    notes?: string;
}

export interface UpdateInterviewParams {
    id: string;
    interviewDate?: string;
    interviewTime?: string;
    durationMinutes?: number;
    format?: string;
    location?: string;
    interviewerId?: string;
    status?: InterviewStatus;
    notes?: string;
    result?: string;
    feedback?: string;
}

export interface InterviewMailPreviewItem {
    id: string;
    candidateId: string;
    candidateName: string;
    candidateEmail: string;
    jobTitle: string;
    interviewDate: string | null;
    interviewTime: string | null;
    scheduledAt: string | null;
    interviewerName: string | null;
    format: string;
    location: string | null;
    invitationMailStatus: InvitationMailStatus;
    invitationSentAt: string | null;
    invitationMailError: string | null;
}

export interface InterviewMailPreviewResponse {
    total: number;
    schedules: InterviewMailPreviewItem[];
}

export interface InterviewMailSendResponse {
    total: number;
    success: number;
    failed: number;
    details: Array<{
        email: string;
        status: 'sent' | 'failed';
        error?: string;
    }>;
    schedules: InterviewMailPreviewItem[];
}

export const getInterviews = async (params?: GetInterviewsParams): Promise<InterviewListResponse> => {
    const queryParams: Record<string, string | number> = {};
    if (params?.searcher?.keyword) queryParams.q = params.searcher.keyword;
    if (params?.status) queryParams.status = params.status;
    if (params?.invitationMailStatus) queryParams.invitationMailStatus = params.invitationMailStatus;
    if (params?.candidateId) queryParams.candidateId = params.candidateId;
    if (params?.jobId) queryParams.jobId = params.jobId;
    if (params?.interviewerId) queryParams.interviewerId = params.interviewerId;
    if (params?.pagination?.page) queryParams.page = params.pagination.page;
    if (params?.pagination?.pageSize) queryParams.pageSize = params.pagination.pageSize;

    const result = await http.get<any>('/interviews', { params: queryParams });
    const hits = result?.hits || result?.data || [];

    return {
        errorCode: result.errorCode,
        data: hits,
        hits,
        pagination: result.pagination
    };
};

export const getInterview = async (id: string): Promise<ResponseDetailSuccess<InterviewSchedule>> => {
    const result = await http.get<any>(`/interviews/${id}`);

    return {
        errorCode: result.errorCode,
        data: result.data || result
    };
};

export const createInterview = async (params: CreateInterviewParams): Promise<ResponseDetailSuccess<InterviewSchedule>> => {
    const result = await http.post<any>('/interviews', params);

    return {
        errorCode: result.errorCode,
        data: result.data || result
    };
};

export const createBatchInterviews = async (
    params: CreateBatchInterviewParams
): Promise<ResponseDetailSuccess<{ interviews: InterviewSchedule[]; schedule: Array<{ candidateId: string; time: string }> }>> => {
    const result = await http.post<any>('/interviews/batch', params);

    return {
        errorCode: result.errorCode,
        data: result.data || result
    };
};

export const updateInterview = async (params: UpdateInterviewParams): Promise<ResponseDetailSuccess<InterviewSchedule>> => {
    const { id, ...payload } = params;
    const result = await http.patch<any>(`/interviews/${id}`, payload);

    return {
        errorCode: result.errorCode,
        data: result.data || result
    };
};

export const deleteInterview = async (id: string): Promise<ResponseDetailSuccess<null>> => {
    const result = await http.delete<any>(`/interviews/${id}`);

    return {
        errorCode: result.errorCode,
        data: result.data || null
    };
};

export const previewInterviewInvitations = async (interviewIds: string[]): Promise<InterviewMailPreviewResponse> => {
    const result = await http.post<any>('/recruitment/mail/interviews/preview', { interviewIds });

    return result.data || result;
};

export const sendInterviewInvitations = async (params: {
    interviewIds: string[];
    subject?: string;
    introMessage?: string;
}): Promise<InterviewMailSendResponse> => {
    const result = await http.post<any>('/recruitment/mail/interviews/send', params);

    return result.data || result;
};
