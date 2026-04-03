import { http } from '../../utils/http';

export interface ModuleAssessmentSubmission {
    id: string;
    moduleId: string;
    internId: string;
    submissionFileUrl?: string | null;
    submissionLinkUrl?: string | null;
    submissionDescription?: string | null;
    submittedAt?: string | null;
    mentorFeedback?: string | null;
    mentorScore?: number | null;
    reviewedAt?: string | null;
    reviewerId?: string | null;
    reviewerName?: string | null;
}

export interface ModuleAssessmentBoardItem {
    moduleId: string;
    moduleTitle: string;
    moduleDescription?: string | null;
    orderIndex: number;
    finalAssessmentDescription?: string | null;
    finalAssessmentFileUrl?: string | null;
    finalAssessmentLinkUrl?: string | null;
    submission: ModuleAssessmentSubmission | null;
}

export interface ModuleAssessmentBoard {
    internId: string;
    learningPathId?: string | null;
    learningPathTitle?: string | null;
    internName?: string | null;
    mentorName?: string | null;
    modules: ModuleAssessmentBoardItem[];
}

export interface SubmitModuleAssessmentParams {
    moduleId: string;
    submissionFileUrl?: string;
    submissionLinkUrl?: string;
    submissionDescription?: string;
}

export interface ReviewModuleAssessmentParams {
    mentorFeedback?: string;
    mentorScore?: number | null;
}

export const getMyModuleAssessmentBoard = async (): Promise<ModuleAssessmentBoard> => {
    return http.get<ModuleAssessmentBoard>('/module-assessments/me');
};

export const getInternModuleAssessmentBoard = async (internId: string): Promise<ModuleAssessmentBoard> => {
    return http.get<ModuleAssessmentBoard>(`/module-assessments/intern/${internId}`);
};

export const submitModuleAssessment = async (
    payload: SubmitModuleAssessmentParams,
): Promise<ModuleAssessmentSubmission> => {
    return http.post<ModuleAssessmentSubmission>('/module-assessments/submissions', payload);
};

export const reviewModuleAssessment = async (
    submissionId: string,
    payload: ReviewModuleAssessmentParams,
): Promise<ModuleAssessmentSubmission> => {
    return http.patch<ModuleAssessmentSubmission>(`/module-assessments/submissions/${submissionId}/review`, payload);
};
