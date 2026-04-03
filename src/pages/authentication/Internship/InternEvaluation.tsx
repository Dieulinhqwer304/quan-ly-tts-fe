import { message } from 'antd';
import { useEffect, useState } from 'react';
import {
    ModuleAssessmentBoard,
    getMyModuleAssessmentBoard
} from '../../../services/Internship/moduleAssessments';
import { ModuleAssessmentBoardPanel } from './components/ModuleAssessmentBoardPanel';

export const InternEvaluation = () => {
    const [board, setBoard] = useState<ModuleAssessmentBoard | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    const loadBoard = async () => {
        setIsLoading(true);
        try {
            const result = await getMyModuleAssessmentBoard();
            setBoard(result);
        } catch (error) {
            console.error(error);
            message.error('Khong tai duoc phan danh gia cua ban.');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        void loadBoard();
    }, []);

    return (
        <ModuleAssessmentBoardPanel
            board={board}
            loading={isLoading}
            readOnly
            title='Đánh giá học phần của tôi'
            subtitle={board?.mentorName ? `Mentor phu trach: ${board.mentorName}` : undefined}
            emptyDescription='Ban chua co hoc phan nao de xem danh gia.'
        />
    );
};
