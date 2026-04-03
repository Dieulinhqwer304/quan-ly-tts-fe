import { Avatar, Button, Card, Form, Input, InputNumber, Space, Typography, message } from 'antd';
import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { RouteConfig } from '../../../constants';
import { getProfile } from '../../../services/auth/profile';
import { http } from '../../../utils/http';
import { showSuccessToast } from '../../../utils';

const { Title, Text } = Typography;
const { TextArea } = Input;

interface EvaluationRecord {
    id: string;
    type: string;
    strengths?: string | null;
    weaknesses?: string | null;
    feedback?: string | null;
    overallScore?: number | null;
    technicalScore?: number | null;
}

export const MentorEvalPhase2 = () => {
    const navigate = useNavigate();
    const { id } = useParams<{ id: string }>();
    const [form] = Form.useForm();

    const [internData, setInternData] = useState<any>(null);
    const [isInternLoading, setIsInternLoading] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [mentorProfile, setMentorProfile] = useState<any>(null);

    useEffect(() => {
        const loadData = async () => {
            if (!id) return;

            setIsInternLoading(true);
            try {
                const [internRes, evaluations] = await Promise.all([
                    http.get(`/interns/${id}`),
                    http.get<EvaluationRecord[]>(`/evaluations/intern/${id}`)
                ]);

                setInternData(internRes);

                const currentEvaluation = (evaluations || []).find((item) => item.type === 'Mid-term');
                if (currentEvaluation) {
                    form.setFieldsValue({
                        strengths: currentEvaluation.strengths || '',
                        weaknesses: currentEvaluation.weaknesses || '',
                        summary: currentEvaluation.feedback || '',
                        overallScore: currentEvaluation.overallScore ?? currentEvaluation.technicalScore ?? undefined
                    });
                }
            } catch (error) {
                console.error(error);
                message.error('\u004b\u0068\u00f4\u006e\u0067 \u0074\u0068\u1ec3 \u0074\u1ea3\u0069 \u0064\u1eef \u006c\u0069\u1ec7\u0075 \u0111\u00e1\u006e\u0068 \u0067\u0069\u00e1 \u0067\u0069\u0061\u0069 \u0111\u006f\u1ea1\u006e \u0032\u002e');
            } finally {
                setIsInternLoading(false);
            }
        };

        void loadData();
    }, [form, id]);

    useEffect(() => {
        void getProfile()
            .then((res) => setMentorProfile(res))
            .catch(() => setMentorProfile(null));
    }, []);

    const onFinish = async (values: any) => {
        if (!id || !internData) return;

        setIsProcessing(true);
        try {
            const score = Number(values.overallScore);

            await http.post('/evaluations', {
                internId: id,
                internName: internData.user?.fullName || internData.name,
                mentorId: mentorProfile?.id,
                mentorName: mentorProfile?.fullName,
                type: 'Mid-term',
                strengths: values.strengths,
                weaknesses: values.weaknesses,
                feedback: values.summary,
                technicalScore: score,
                attitudeScore: score,
                teamworkScore: score,
                overallScore: score,
                date: new Date().toISOString()
            });

            showSuccessToast({ title: '\u0110\u00e3 \u006c\u01b0\u0075 \u0111\u00e1\u006e\u0068 \u0067\u0069\u00e1 \u0067\u0069\u0061\u0069 \u0111\u006f\u1ea1\u006e \u0032' });
            navigate(RouteConfig.MentorInternList.path);
        } catch (error) {
            console.error(error);
            message.error('\u004b\u0068\u00f4\u006e\u0067 \u0074\u0068\u1ec3 \u006c\u01b0\u0075 \u0111\u00e1\u006e\u0068 \u0067\u0069\u00e1 \u0067\u0069\u0061\u0069 \u0111\u006f\u1ea1\u006e \u0032\u002e');
        } finally {
            setIsProcessing(false);
        }
    };

    if (isInternLoading) {
        return (
            <div style={{ padding: '24px', textAlign: 'center' }}>
                <Typography.Text>{'\u0110\u0061\u006e\u0067 \u0074\u1ea3\u0069 \u0064\u1eef \u006c\u0069\u1ec7\u0075\u002e\u002e\u002e'}</Typography.Text>
            </div>
        );
    }

    const intern = internData;

    return (
        <div style={{ padding: '24px', maxWidth: '900px', margin: '0 auto' }}>
            <div
                style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '24px',
                    flexWrap: 'wrap',
                    gap: '16px'
                }}
            >
                <Title level={3} style={{ margin: 0 }}>
                    {'\u0110\u00e1\u006e\u0068 \u0067\u0069\u00e1 \u0067\u0069\u0061\u0069 \u0111\u006f\u1ea1\u006e \u0032'}
                </Title>
                <Button type='primary' onClick={() => form.submit()} loading={isProcessing}>
                    {'L\u01b0u \u0111\u00e1nh gi\u00e1'}
                </Button>
            </div>

            <Card bordered={false} style={{ borderRadius: '12px', marginBottom: '24px', border: '1px solid #E2E8F0' }}>
                <Space size={16} align='center'>
                    <Avatar size={64} src={intern?.user?.avatarUrl || intern?.avatar} />
                    <div>
                        <Title level={4} style={{ margin: 0 }}>
                            {intern?.user?.fullName || intern?.name}
                        </Title>
                        <Text type='secondary'>
                            {intern?.track || '\u0043\u0068\u01b0\u0061 \u0063\u00f3 \u0074\u0072\u0061\u0063\u006b'} | {intern?.user?.email || '\u004b\u0068\u00f4\u006e\u0067 \u0063\u00f3 \u0065\u006d\u0061\u0069\u006c'}
                        </Text>
                    </div>
                </Space>
            </Card>

            <Form form={form} layout='vertical' onFinish={onFinish}>
                <Card
                    title={'\u004e\u1ed9\u0069 \u0064\u0075\u006e\u0067 \u0111\u00e1\u006e\u0068 \u0067\u0069\u00e1'}
                    bordered={false}
                    style={{ borderRadius: '12px', border: '1px solid #E2E8F0' }}
                >
                    <Form.Item
                        label={'\u0110\u0069\u1ec3\u006d \u006d\u1ea1\u006e\u0068'}
                        name='strengths'
                        rules={[{ required: true, message: '\u0056\u0075\u0069 \u006c\u00f2\u006e\u0067 \u006e\u0068\u1ead\u0070 \u0111\u0069\u1ec3\u006d \u006d\u1ea1\u006e\u0068\u002e' }]}
                    >
                        <TextArea rows={4} placeholder='Nhap diem manh cua thuc tap sinh.' />
                    </Form.Item>

                    <Form.Item
                        label={'\u0110\u0069\u1ec3\u006d \u0079\u1ebf\u0075'}
                        name='weaknesses'
                        rules={[{ required: true, message: '\u0056\u0075\u0069 \u006c\u00f2\u006e\u0067 \u006e\u0068\u1ead\u0070 \u0111\u0069\u1ec3\u006d \u0079\u1ebf\u0075\u002e' }]}
                    >
                        <TextArea rows={4} placeholder='Nhap diem yeu can cai thien.' />
                    </Form.Item>

                    <Form.Item
                        label={'\u004d\u00f4 \u0074\u1ea3 \u0063\u0068\u0075\u006e\u0067'}
                        name='summary'
                        rules={[{ required: true, message: '\u0056\u0075\u0069 \u006c\u00f2\u006e\u0067 \u006e\u0068\u1ead\u0070 \u006d\u00f4 \u0074\u1ea3 \u0063\u0068\u0075\u006e\u0067\u002e' }]}
                    >
                        <TextArea rows={5} placeholder='Nhap nhan xet tong quan ve giai doan 2.' />
                    </Form.Item>

                    <Form.Item
                        label={'\u0110\u0069\u1ec3\u006d'}
                        name='overallScore'
                        rules={[{ required: true, message: '\u0056\u0075\u0069 \u006c\u00f2\u006e\u0067 \u006e\u0068\u1ead\u0070 \u0111\u0069\u1ec3\u006d\u002e' }]}
                    >
                        <InputNumber min={0} max={10} step={0.1} style={{ width: '100%' }} />
                    </Form.Item>
                </Card>
            </Form>
        </div>
    );
};