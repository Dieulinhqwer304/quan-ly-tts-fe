import { InfoCircleOutlined, SaveOutlined } from '@ant-design/icons';
import { Avatar, Button, Card, Col, Form, Input, InputNumber, Row, Select, Space, Typography, message } from 'antd';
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
    attitudeScore?: number | null;
    teamworkScore?: number | null;
}

export const MentorEvalPhase1 = () => {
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

                const currentEvaluation = (evaluations || []).find((item) => item.type === 'Probation');
                if (currentEvaluation) {
                    const derivedAttitude = currentEvaluation.attitudeScore
                        ? Math.max(1, Math.min(5, Number((currentEvaluation.attitudeScore / 2).toFixed(1))))
                        : undefined;
                    const derivedTechnical = currentEvaluation.technicalScore
                        ? Math.max(1, Math.min(5, Number((currentEvaluation.technicalScore / 2).toFixed(1))))
                        : undefined;
                    const derivedTeamwork = currentEvaluation.teamworkScore
                        ? Math.max(1, Math.min(5, Number((currentEvaluation.teamworkScore / 2).toFixed(1))))
                        : undefined;

                    form.setFieldsValue({
                        learningSpeed: derivedAttitude,
                        punctuality: derivedAttitude,
                        communication: derivedTeamwork,
                        codeQuality: derivedTechnical,
                        strengths: currentEvaluation.strengths || '',
                        improvements: currentEvaluation.weaknesses || '',
                        proceedToPhase2: currentEvaluation.feedback || undefined,
                        overallScore: currentEvaluation.overallScore ?? undefined
                    });
                }
            } catch (error) {
                console.error(error);
                message.error('Khong the tai du lieu danh gia giai doan 1.');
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
            await http.post('/evaluations', {
                internId: id,
                mentorId: mentorProfile?.id,
                mentorName: mentorProfile?.fullName,
                type: 'Probation',
                attitudeScore: Math.round(((Number(values.learningSpeed) + Number(values.punctuality)) / 2) * 2),
                technicalScore: Math.round(Number(values.codeQuality) * 2),
                teamworkScore: Math.round(Number(values.communication) * 2),
                overallScore: Number(values.overallScore),
                strengths: values.strengths,
                weaknesses: values.improvements,
                feedback: values.proceedToPhase2
            });

            showSuccessToast({ title: '\u0110\u00e3 l\u01b0u \u0111\u00e1nh gi\u00e1 giai \u0111o\u1ea1n 1' });
            navigate(RouteConfig.MentorInternList.path);
        } catch (error) {
            console.error(error);
            message.error('Khong the luu danh gia giai doan 1.');
        } finally {
            setIsProcessing(false);
        }
    };

    if (isInternLoading) {
        return (
            <div style={{ padding: '24px', textAlign: 'center' }}>
                <Typography.Text>{'\u0110ang t\u1ea3i d\u1eef li\u1ec7u...'}</Typography.Text>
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
                <Space align='center'>
                    <Title level={3} style={{ margin: 0 }}>
                        {'\u0110\u00e1nh gi\u00e1 giai \u0111o\u1ea1n 1'}
                    </Title>
                </Space>
                <Space>
                    <Button icon={<SaveOutlined />} onClick={() => form.submit()} loading={isProcessing}>
                        {'L\u01b0u \u0111\u00e1nh gi\u00e1'}
                    </Button>
                </Space>
            </div>

            <Card
                bordered={false}
                style={{ borderRadius: '12px', marginBottom: '24px', border: '1px solid #E2E8F0' }}
            >
                <Row align='middle' gutter={24}>
                    <Col>
                        <Avatar size={64} src={intern?.user?.avatarUrl || intern?.avatar} />
                    </Col>
                    <Col flex='1'>
                        <Title level={4} style={{ margin: 0 }}>
                            {intern?.user?.fullName || intern?.name}
                        </Title>
                        <Text type='secondary'>
                            {intern?.track || '\u01afu ti\u00ean ch\u01b0a c\u00f3 track'} | {intern?.user?.email || 'Khong co email'}
                        </Text>
                    </Col>
                </Row>
            </Card>

            <Form form={form} layout='vertical' onFinish={onFinish}>
                <Card
                    title={'Ch\u1ea5m \u0111i\u1ec3m chi ti\u1ebft'}
                    bordered={false}
                    style={{ borderRadius: '12px', marginBottom: '24px', border: '1px solid #E2E8F0' }}
                >
                    <Row gutter={16}>
                        <Col xs={24} md={12}>
                            <Form.Item
                                label={'T\u1ed1c \u0111\u1ed9 h\u1ecdc h\u1ecfi (1-5)'}
                                name='learningSpeed'
                                rules={[{ required: true, message: 'Vui long cham diem.' }]}
                            >
                                <InputNumber min={1} max={5} step={0.5} style={{ width: '100%' }} />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                            <Form.Item
                                label={'Giao ti\u1ebfp (1-5)'}
                                name='communication'
                                rules={[{ required: true, message: 'Vui long cham diem.' }]}
                            >
                                <InputNumber min={1} max={5} step={0.5} style={{ width: '100%' }} />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                            <Form.Item
                                label={'\u0110\u00fang gi\u1edd / k\u1ef7 lu\u1eadt (1-5)'}
                                name='punctuality'
                                rules={[{ required: true, message: 'Vui long cham diem.' }]}
                            >
                                <InputNumber min={1} max={5} step={0.5} style={{ width: '100%' }} />
                            </Form.Item>
                        </Col>
                        <Col xs={24} md={12}>
                            <Form.Item
                                label={'Ch\u1ea5t l\u01b0\u1ee3ng c\u00f4ng vi\u1ec7c (1-5)'}
                                name='codeQuality'
                                rules={[{ required: true, message: 'Vui long cham diem.' }]}
                            >
                                <InputNumber min={1} max={5} step={0.5} style={{ width: '100%' }} />
                            </Form.Item>
                        </Col>
                    </Row>
                </Card>

                <Card
                    title={'Nh\u1eadn x\u00e9t chi ti\u1ebft'}
                    bordered={false}
                    style={{ borderRadius: '12px', marginBottom: '24px', border: '1px solid #E2E8F0' }}
                >
                    <Form.Item
                        label={'\u0110i\u1ec3m m\u1ea1nh'}
                        name='strengths'
                        rules={[{ required: true, message: 'Vui long nhap diem manh.' }]}
                    >
                        <TextArea rows={4} placeholder='Nhap nhung diem manh noi bat cua thuc tap sinh.' />
                    </Form.Item>

                    <Form.Item
                        label={'\u0110i\u1ec3m y\u1ebfu'}
                        name='improvements'
                        rules={[{ required: true, message: 'Vui long nhap diem yeu.' }]}
                    >
                        <TextArea rows={4} placeholder='Nhap nhung diem can cai thien.' />
                    </Form.Item>

                    <Form.Item label={'\u0110\u1ec1 xu\u1ea5t sau giai \u0111o\u1ea1n 1'} name='proceedToPhase2'>
                        <Select
                            options={[
                                {
                                    value: 'san_sang_sang_gd2',
                                    label: 'San sang sang giai doan 2'
                                },
                                { value: 'can_dao_tao_them', label: 'Can dao tao them' },
                                { value: 'chua_dat', label: 'Chua dat yeu cau' }
                            ]}
                        />
                    </Form.Item>

                    <Form.Item
                        label={'\u0110i\u1ec3m t\u1ed5ng k\u1ebft giai \u0111o\u1ea1n 1'}
                        name='overallScore'
                        rules={[{ required: true, message: 'Vui long nhap diem tong ket.' }]}
                    >
                        <InputNumber min={0} max={10} step={0.1} style={{ width: '100%' }} />
                    </Form.Item>

                    <div
                        style={{
                            background: '#F8FAFC',
                            padding: '16px',
                            borderRadius: '8px',
                            border: '1px solid #E2E8F0',
                            marginBottom: '16px'
                        }}
                    >
                        <Space>
                            <InfoCircleOutlined style={{ color: '#2563EB' }} />
                            <Text>
                                {
                                    '\u0110i\u1ec3m t\u1ed5ng k\u1ebft n\u00e0y s\u1ebd \u0111\u01b0\u1ee3c l\u01b0u ri\u00eang \u0111\u1ec3 d\u00f9ng cho c\u00e1c giai \u0111o\u1ea1n ti\u1ebfp theo.'
                                }
                            </Text>
                        </Space>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                        <Button type='primary' onClick={() => form.submit()} loading={isProcessing}>
                            {'G\u1eedi \u0111\u00e1nh gi\u00e1'}
                        </Button>
                    </div>
                </Card>
            </Form>
        </div>
    );
};
