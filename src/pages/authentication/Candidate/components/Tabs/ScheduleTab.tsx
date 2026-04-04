import {
    InputNumber,
    DatePicker,
    Button,
    List,
    Checkbox,
    Col,
    Card,
    Row,
    Select,
    Typography,
    Avatar,
    Modal,
    Tag,
    Input,
    TimePicker,
    Tooltip
} from 'antd';
import { useEffect, useState } from 'react';
import { http } from '../../../../../utils/http';
import dayjs, { Dayjs } from 'dayjs';
import { notify } from '../../../../../utils/notify';
import { DepartmentSelect } from '../../../../../components/CommonSelect/DepartmentSelect';
import { getErrorMessage } from '../../../../../utils/getErrorMessage';

const { Text } = Typography;

/* ===== CONFIG CALENDAR ===== */
const START_HOUR = 9;
const END_HOUR = 17;
const HOURS = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i);

interface ICandidate {
    id: string;
    fullName?: string;
    name?: string;
    avatarUrl?: string;
    avatar?: string;
    job?: { department?: string; title?: string };
}

const LUNCH_START = 12 * 60;
const LUNCH_END = 13 * 60 + 30;

export const ScheduleTab = () => {
    const [formData, setFormData] = useState({
        date: dayjs(),
        time: dayjs(),
        duration: 30,
        type: 'Online',
        status: 'Scheduled',
        location: '',
        note: ''
    });
    const [candidates, setCandidates] = useState<ICandidate[]>([]);
    const [selectedCandidates, setSelectedCandidates] = useState<string[]>([]);

    const [department, setDepartment] = useState<string>();
    const [duration, setDuration] = useState(30);
    const [interval, setInterval] = useState(10);

    const [timeRange, setTimeRange] = useState<[Dayjs, Dayjs] | null>(null);
    const [schedule, setSchedule] = useState<any[]>([]);
    const [selectedEvent, setSelectedEvent] = useState<any>(null);

    const [currentWeek, setCurrentWeek] = useState(dayjs());
    const [contextEvent, setContextEvent] = useState<any>(null);
    const [selectedCandidateId, setSelectedCandidateId] = useState<string>();

    useEffect(() => {
        http.get('/candidates', {
            params: {
                status: 'cv_dat',
                page: 1,
                pageSize: 200,
                department
            }
        }).then((res) => {
            const data = res.data || res.hits || [];
            setCandidates(data);

            if (!department && data.length) {
                const firstDept = data[0]?.job?.department;
                if (firstDept) setDepartment(firstDept);
            }
        });
    }, [department]);

    useEffect(() => {
        http.get('/interviews').then((res) => {
            setSchedule(res.data?.hits || []);
        });
    }, []);

    const toMinutes = (d: Dayjs) => d.hour() * 60 + d.minute();

    const fromMinutes = (m: number, base: Dayjs) => base.hour(Math.floor(m / 60)).minute(m % 60);

    const isCandidateScheduled = (candidateId: string) => {
        return schedule.some((ev) => ev.candidate?.id === candidateId);
    };

    const calculateWorkingMinutes = (start: Dayjs, end: Dayjs) => {
        let total = 0;
        let current = start.startOf('day');

        while (current.isBefore(end)) {
            const dayStart = current.hour(START_HOUR).minute(0);
            const dayEnd = current.hour(END_HOUR).minute(0);

            const rangeStart = dayStart.isBefore(start) ? start : dayStart;
            const rangeEnd = dayEnd.isAfter(end) ? end : dayEnd;

            if (rangeEnd.isAfter(rangeStart)) {
                let minutes = rangeEnd.diff(rangeStart, 'minute');

                const startM = toMinutes(rangeStart);
                const endM = toMinutes(rangeEnd);

                if (startM < LUNCH_END && endM > LUNCH_START) {
                    minutes -= LUNCH_END - LUNCH_START;
                }

                total += minutes;
            }

            current = current.add(1, 'day');
        }

        return total;
    };

    const isCandidateAlreadyScheduled = (candidateId: string, currentEventId?: string) => {
        return schedule.some((ev) => ev.candidate?.id === candidateId && ev.id !== currentEventId);
    };

    const isConflictGlobal = (start: Dayjs, end: Dayjs, department?: string) => {
        return schedule.some((ev) => {
            const s = dayjs(ev.start);
            const e = dayjs(ev.end);

            if (department && ev.candidate?.job?.department !== department) return false;

            return start.isBefore(e) && end.isAfter(s);
        });
    };

    const generateSchedule = () => {
        if (!selectedCandidates.length) {
            notify.warning('Chọn ứng viên');
            return;
        }

        if (!timeRange) {
            notify.warning('Chọn khoảng thời gian');
            return;
        }

        const [start, end] = timeRange;

        const selected = candidates.filter(
            (c) => selectedCandidates.includes(c.id) && !schedule.some((ev) => ev.candidate?.id === c.id)
        );

        if (!selected.length) {
            notify.warning('Tất cả ứng viên được chọn đã được xếp lịch trước đó');
            return;
        }

        const workingTime = calculateWorkingMinutes(start, end);

        const totalTime = selected.length * duration + (selected.length - 1) * interval;

        if (workingTime < totalTime) {
            notify.error('Không đủ thời gian');
            return;
        }

        let current = start.clone().hour(START_HOUR).minute(0);

        let hasConflict = false;
        const result: any[] = [];
        const isConflictAll = (start: Dayjs, end: Dayjs) => {
            return [...schedule, ...result].some((ev) => {
                const s = dayjs(ev.start);
                const e = dayjs(ev.end);
                return start.isBefore(e) && end.isAfter(s);
            });
        };

        for (const c of selected) {
            let current = start.clone().hour(START_HOUR).minute(0);

            while (current.isBefore(end)) {
                if (current.hour() >= END_HOUR) {
                    current = current.add(1, 'day').hour(START_HOUR).minute(0);
                    continue;
                }

                if (current.hour() < START_HOUR) {
                    current = current.hour(START_HOUR).minute(0);
                    continue;
                }

                const currentM = toMinutes(current);
                if (currentM >= LUNCH_START && currentM < LUNCH_END) {
                    current = current.hour(13).minute(30);
                    continue;
                }

                const endTime = current.add(duration, 'minute');

                if (endTime.hour() >= END_HOUR) {
                    current = current.add(1, 'day').hour(START_HOUR).minute(0);
                    continue;
                }

                const nextStart = endTime.add(interval, 'minute');

                const isBlocked = [...schedule, ...result].some((ev) => {
                    const s = dayjs(ev.start);
                    const e = dayjs(ev.end);

                    return current.isBefore(e.add(interval, 'minute')) && nextStart.isAfter(s);
                });

                if (isBlocked) {
                    current = current.add(5, 'minute');
                    continue;
                }

                result.push({
                    id: crypto.randomUUID(),
                    title: c.fullName || c.name,
                    candidate: c,
                    start: current.toDate(),
                    end: endTime.toDate()
                });

                break;
            }
        }
        if (!result.length) {
            notify.error('Không tìm được khung giờ phù hợp');
            return;
        }

        if (hasConflict) {
            notify.warning('Một số khung giờ bị trùng, hệ thống đã tự động dời lịch');
        }

        setSchedule((prev) => [...prev, ...result]);
    };

    /* ===== WEEK ===== */
    const startOfWeek = currentWeek.startOf('week').add(1, 'day');
    const days = Array.from({ length: 7 }).map((_, i) => startOfWeek.add(i, 'day'));

    const isConflict = (newStart: Dayjs, newEnd: Dayjs, currentId: string) => {
        return schedule.some((ev) => {
            if (ev.id === currentId) return false;

            const start = dayjs(ev.start);
            const end = dayjs(ev.end);

            return newStart.isBefore(end) && newEnd.isAfter(start);
        });
    };

    const handleUpdate = async () => {
        if (!selectedEvent) return;

        const newStart = formData.date.hour(formData.time.hour()).minute(formData.time.minute());
        const newEnd = newStart.add(formData.duration, 'minute');

        if (isConflict(newStart, newEnd, selectedEvent.id)) {
            notify.error('Lịch bị trùng với ứng viên khác!');
            return;
        }

        const isDup = isCandidateAlreadyScheduled(selectedCandidateId!, selectedEvent.id);

        const doUpdate = async () => {
            try {
                await http.patch(`/interviews/${selectedEvent.id}`, {
                    candidateId: selectedCandidateId,
                    interviewDate: newStart.format('YYYY-MM-DD'),
                    interviewTime: newStart.format('HH:mm'),
                    durationMinutes: formData.duration,
                    format: formData.type === 'Online' ? 'online' : 'in_person',
                    location: formData.location,
                    notes: formData.note
                });

                notify.success('Cập nhật thành công');

                const res = await http.get('/interviews');
                setSchedule(res.data?.hits || []);

                setSelectedEvent(null);
            } catch (err: any) {
                console.log(err);
                notify.error(getErrorMessage(err));
            }
        };

        if (isDup) {
            Modal.confirm({
                title: 'Ứng viên đã có lịch',
                content: 'Ứng viên đã có lịch phỏng vấn, bạn có chắc chắn muốn cập nhật không?',
                okText: 'Vẫn cập nhật',
                cancelText: 'Hủy',
                onOk: doUpdate
            });
        } else {
            await doUpdate();
        }
    };

    /* ===== DRAG ===== */
    const handleDrop = (e: any, day: Dayjs) => {
        const id = e.dataTransfer.getData('eventId');

        const rect = e.currentTarget.getBoundingClientRect();
        const offsetY = e.clientY - rect.top;

        const totalMinutes = Math.floor(offsetY);
        const hour = Math.floor(totalMinutes / 60) + START_HOUR;
        const minute = Math.round((totalMinutes % 60) / 5) * 5;

        const newStart = day.hour(hour).minute(minute);
        const newEnd = newStart.add(duration, 'minute');

        if (isConflict(newStart, newEnd, id)) {
            notify.error('Khung giờ này đã có lịch phỏng vấn khác, vui lòng chọn giờ khác');
            return;
        }

        setSchedule((prev) =>
            prev.map((ev) =>
                ev.id === id
                    ? {
                          ...ev,
                          start: newStart.toDate(),
                          end: newEnd.toDate()
                      }
                    : ev
            )
        );
    };

    /* ===== CREATE ===== */
    const handleCreate = (e: any, day: Dayjs) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const offsetY = e.clientY - rect.top;

        const hour = Math.floor(offsetY / 60) + START_HOUR;

        const newEvent = {
            id: Date.now(),
            title: 'New',
            start: day.hour(hour).toDate(),
            end: day.hour(hour + 1).toDate()
        };

        setSchedule((prev) => [...prev, newEvent]);
    };

    const now = dayjs();

    return (
        <Row gutter={24}>
            <Col span={8}>
                <Card
                    title='Ứng viên'
                    styles={{
                        body: {
                            display: 'flex',
                            flexDirection: 'column',
                            height: 600
                        }
                    }}
                >
                    <div style={{ position: 'sticky', top: 0, zIndex: 2, background: '#fff' }}>
                        <DepartmentSelect
                            value={department}
                            onChange={setDepartment}
                            style={{ width: '100%', marginBottom: 12 }}
                        />

                        <div
                            style={{
                                marginBottom: 12,
                                display: 'flex',
                                gap: 8,
                                flexWrap: 'wrap'
                            }}
                        >
                            <InputNumber
                                addonBefore='Thời gian PV'
                                value={duration}
                                onChange={(v) => setDuration(v || 30)}
                                style={{
                                    flex: '1 1 40%'
                                }}
                            />

                            <InputNumber
                                addonBefore='Khoảng cách'
                                value={interval}
                                onChange={(v) => setInterval(v || 10)}
                                style={{
                                    flex: '1 1 40%'
                                }}
                            />
                        </div>
                        <Row gutter={8}>
                            <Col span={24}>
                                <DatePicker.RangePicker
                                    style={{ width: '100%', marginBottom: 12 }}
                                    onChange={(v) => {
                                        if (!v) return;
                                        setTimeRange([v[0].startOf('day'), v[1].endOf('day')]);
                                    }}
                                />
                            </Col>
                        </Row>
                    </div>

                    {/* LIST SCROLL */}
                    <div style={{ flex: 1, overflow: 'auto' }}>
                        <List
                            dataSource={candidates}
                            renderItem={(item: any) => (
                                <List.Item
                                    style={{
                                        padding: 12,
                                        display: 'flex',
                                        justifyContent: 'flex-start',
                                        cursor: isCandidateScheduled(item.id) ? 'not-allowed' : 'pointer',
                                        background: selectedCandidates.includes(item.id) ? '#e6f7ff' : 'transparent',
                                        opacity: isCandidateScheduled(item.id) ? 0.5 : 1
                                    }}
                                    onClick={() => {
                                        if (isCandidateScheduled(item.id)) {
                                            notify.warning('Ứng viên này đã có lịch phỏng vấn');
                                            return;
                                        }

                                        setSelectedCandidates((prev) =>
                                            prev.includes(item.id)
                                                ? prev.filter((i) => i !== item.id)
                                                : [...prev, item.id]
                                        );
                                    }}
                                >
                                    <Checkbox
                                        checked={selectedCandidates.includes(item.id)}
                                        disabled={isCandidateScheduled(item.id)}
                                    />
                                    <Avatar
                                        src={item.avatarUrl || item.avatar}
                                        style={{ margin: '0 8px', marginRight: '20px' }}
                                    />
                                    <div>
                                        <Text strong>{item.fullName || item.name}</Text>
                                        <br />
                                        <Text type='secondary'>{item.job?.title}</Text>
                                    </div>
                                </List.Item>
                            )}
                        />
                    </div>

                    <div style={{ marginTop: 12 }}>
                        <Button type='primary' block disabled={!department} onClick={generateSchedule}>
                            Xếp lịch tự động
                        </Button>
                    </div>
                </Card>
            </Col>

            <Col span={16}>
                <Card title='Lịch phỏng vấn'>
                    <div style={{ display: 'flex', alignItems: 'center', marginBottom: 12 }}>
                        <div style={{ display: 'flex', gap: 6 }}>
                            <Button onClick={() => setCurrentWeek((p) => p.subtract(1, 'week'))}>‹</Button>

                            <Button onClick={() => setCurrentWeek(dayjs())}>Hôm nay</Button>

                            <Button onClick={() => setCurrentWeek((p) => p.add(1, 'week'))}>›</Button>
                        </div>

                        <div style={{ marginLeft: 12, fontWeight: 600 }}>
                            {startOfWeek.format('DD/MM')} - {startOfWeek.add(4, 'day').format('DD/MM/YYYY')}
                        </div>

                        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
                            <Tag color='green'>{schedule.length} lịch</Tag>
                            <Tag color='gold'>{selectedCandidates.length} chọn</Tag>
                        </div>
                    </div>

                    <div style={{ border: '1px solid #eee', borderRadius: 12, overflow: 'hidden' }}>
                        <div style={{ display: 'flex', borderBottom: '1px solid #eee', background: '#fafafa' }}>
                            <div style={{ width: 80, height: 42, borderRight: '1px solid #eee' }} />

                            <div style={{ flex: 1, display: 'flex' }}>
                                {days.slice(0, 5).map((day) => (
                                    <div
                                        key={day.toString()}
                                        style={{
                                            flex: 1,
                                            textAlign: 'center',
                                            padding: '6px 0',
                                            borderLeft: '1px solid #eee'
                                        }}
                                    >
                                        <div style={{ fontSize: 12, color: '#888' }}>
                                            {day.format('ddd').toUpperCase()}
                                        </div>
                                        <div style={{ fontWeight: 600 }}>{day.format('DD')}</div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div style={{ display: 'flex', height: 558 }}>
                            <div style={{ width: 80, background: '#fafafa' }}>
                                {HOURS.map((h) => (
                                    <div key={h} style={{ height: 60, padding: 6 }}>
                                        {h}:00
                                    </div>
                                ))}
                            </div>

                            <div style={{ flex: 1, display: 'flex' }}>
                                {days.slice(0, 5).map((day) => {
                                    const dayEvents = schedule.filter(
                                        (e) => dayjs(e.start).format('YYYY-MM-DD') === day.format('YYYY-MM-DD')
                                    );

                                    return (
                                        <div
                                            key={day.toString()}
                                            style={{ flex: 1, borderLeft: '1px solid #eee', position: 'relative' }}
                                            onDrop={(e) => handleDrop(e, day)}
                                            onDragOver={(e) => e.preventDefault()}
                                            onDoubleClick={(e) => handleCreate(e, day)}
                                        >
                                            <div>
                                                {HOURS.map((h) => (
                                                    <div
                                                        key={h}
                                                        style={{ height: 60, borderTop: '1px solid #f0f0f0' }}
                                                    />
                                                ))}
                                            </div>

                                            {day.isSame(now, 'day') && (
                                                <div
                                                    style={{
                                                        position: 'absolute',
                                                        top: (now.hour() - START_HOUR) * 60 + now.minute(),
                                                        left: 0,
                                                        right: 0,
                                                        height: 2,
                                                        background: 'red'
                                                    }}
                                                />
                                            )}

                                            {/* EVENTS */}
                                            {dayEvents.map((event) => {
                                                const start = dayjs(event.start);
                                                const end = dayjs(event.end);

                                                return (
                                                    <Tooltip
                                                        title={
                                                            <div>
                                                                <div>
                                                                    <b>{event.title}</b>
                                                                </div>
                                                                <div>{event.candidate?.email || 'no-email'}</div>
                                                            </div>
                                                        }
                                                    >
                                                        <div
                                                            key={event.id}
                                                            draggable
                                                            onDragStart={(e) =>
                                                                e.dataTransfer.setData('eventId', event.id)
                                                            }
                                                            onContextMenu={(e) => {
                                                                e.preventDefault();
                                                                setContextEvent(event);
                                                            }}
                                                            onClick={() => {
                                                                setSelectedEvent(event);
                                                                setSelectedCandidateId(event.candidate?.id);
                                                                setFormData({
                                                                    date: dayjs(event.start),
                                                                    time: dayjs(event.start),
                                                                    duration: dayjs(event.end).diff(
                                                                        dayjs(event.start),
                                                                        'minute'
                                                                    ),
                                                                    type: 'Online',
                                                                    status: 'Scheduled',
                                                                    location: '',
                                                                    note: ''
                                                                });
                                                            }}
                                                            style={{
                                                                position: 'absolute',
                                                                top: (start.hour() - START_HOUR) * 60 + start.minute(),
                                                                left: 6,
                                                                right: 6,
                                                                height: end.diff(start, 'minute'),
                                                                background: '#e6f4ff',
                                                                border: '1px solid #91caff',
                                                                borderRadius: 10,
                                                                padding: 6,
                                                                fontSize: 12,
                                                                cursor: 'move',
                                                                boxShadow: '0 2px 6px rgba(0,0,0,0.08)'
                                                            }}
                                                        >
                                                            <b>
                                                                {start.format('HH:mm')} - {end.format('HH:mm')}
                                                            </b>
                                                        </div>
                                                    </Tooltip>
                                                );
                                            })}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </Card>
            </Col>

            {/* MODAL */}
            <Modal
                open={!!selectedEvent}
                onCancel={() => setSelectedEvent(null)}
                onOk={handleUpdate}
                title='Cập nhật lịch phỏng vấn'
                okText='OK'
                cancelText='Cancel'
            >
                <Row gutter={12}>
                    <Col span={12}>
                        <Select
                            style={{ width: '100%', marginBottom: 12 }}
                            value={selectedCandidateId}
                            onChange={setSelectedCandidateId}
                            options={candidates.map((c) => ({
                                label: c.fullName || c.name,
                                value: c.id
                            }))}
                        />
                    </Col>
                </Row>
                <Row gutter={12}>
                    <Col span={12}>
                        <DatePicker
                            value={formData.date}
                            style={{ width: '100%' }}
                            onChange={(v) => setFormData({ ...formData, date: v! })}
                        />
                    </Col>
                    <Col span={12}>
                        <TimePicker
                            value={formData.time}
                            style={{ width: '100%' }}
                            onChange={(v) => setFormData({ ...formData, time: v! })}
                        />
                    </Col>
                </Row>

                <Row gutter={12} style={{ marginTop: 12 }}>
                    <Col span={8}>
                        <InputNumber
                            value={formData.duration}
                            style={{ width: '100%' }}
                            onChange={(v) => setFormData({ ...formData, duration: v || 30 })}
                            addonBefore='Phút'
                        />
                    </Col>

                    <Col span={8}>
                        <Select
                            value={formData.type}
                            style={{ width: '100%' }}
                            onChange={(v) => setFormData({ ...formData, type: v })}
                            options={[
                                { label: 'Online', value: 'Online' },
                                { label: 'Offline', value: 'Offline' }
                            ]}
                        />
                    </Col>

                    <Col span={8}>
                        <Select
                            value={formData.status}
                            style={{ width: '100%' }}
                            onChange={(v) => setFormData({ ...formData, status: v })}
                            options={[
                                { label: 'Scheduled', value: 'Scheduled' },
                                { label: 'Done', value: 'Done' }
                            ]}
                        />
                    </Col>
                </Row>

                <Input
                    style={{ marginTop: 12 }}
                    placeholder='Địa điểm / Link'
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                />

                <Input.TextArea
                    style={{ marginTop: 12 }}
                    placeholder='Ghi chú'
                    value={formData.note}
                    onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                />
            </Modal>

            <Modal
                open={!!contextEvent}
                onCancel={() => setContextEvent(null)}
                onOk={() => {
                    setSchedule((prev) => prev.filter((ev) => ev.id !== contextEvent.id));
                    notify.success('Đã xóa lịch phỏng vấn');
                    setContextEvent(null);
                }}
                title='Xóa lịch phỏng vấn'
                okText='Xóa'
                cancelText='Hủy'
            >
                Bạn có chắc muốn xóa lịch phỏng vấn này không?
            </Modal>
        </Row>
    );
};
