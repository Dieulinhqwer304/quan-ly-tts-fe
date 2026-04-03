import { message } from 'antd';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
    ModuleAssessmentBoard,
    getInternModuleAssessmentBoard,
    reviewModuleAssessment
} from '../../../services/Internship/moduleAssessments';
import { ModuleAssessmentBoardPanel } from './components/ModuleAssessmentBoardPanel';

export const MentorEvaluation = () => {
    const { id } = useParams<{ id: string }>();
    const [board, setBoard] = useState<ModuleAssessmentBoard | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [savingSubmissionId, setSavingSubmissionId] = useState<string | null>(null);

    const loadBoard = async () => {
        if (!id) {
            return;
        }

        setIsLoading(true);
        try {
            const result = await getInternModuleAssessmentBoard(id);
            setBoard(result);
        } catch (error) {
            console.error(error);
            message.error('Không tải được dữ liệu đánh giá theo học phần.');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        void loadBoard();
    }, [id]);

    const handleSaveReview = async (
        submissionId: string,
        values: { mentorFeedback: string; mentorScore?: number | null },
    ) => {
        if (!submissionId) {
            return;
        }

        setSavingSubmissionId(submissionId);
        try {
            await reviewModuleAssessment(submissionId, values);
            message.success('Đã lưu đánh giá cho học phần.');
            await loadBoard();
        } catch (error) {
            console.error(error);
            message.error('Không thể lưu đánh giá học phần.');
        } finally {
            setSavingSubmissionId(null);
        }
    };

    return (
        <ModuleAssessmentBoardPanel
            board={board}
            loading={isLoading}
            title={board?.internName ? `Đánh giá học phần của ${board.internName}` : 'Đánh giá học phần'}
            subtitle={board?.mentorName ? `Mentor phụ trách: ${board.mentorName}` : undefined}
            emptyDescription='Thực tập sinh này chưa có học phần nào để đánh giá.'
            savingSubmissionId={savingSubmissionId}
            onSaveReview={handleSaveReview}
        />
    );
};

