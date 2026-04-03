import { message } from 'antd';
import axios, { AxiosInstance } from 'axios';
import Cookies from 'js-cookie';

const DEFAULT_API_BASE_URL = 'http://localhost:10010/';

const normalizeBaseUrl = (value?: string) => {
    const baseUrl = String(value || '').trim() || DEFAULT_API_BASE_URL;
    return baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
};

const API_BASE_URL = normalizeBaseUrl(import.meta.env.VITE_API_BASE_URL);

const redirectToLogin = () => {
    Cookies.remove('accessToken', { path: '/' });

    if (window.location.pathname !== '/login') {
        window.location.href = '/login';
    }
};

class Http {
    instance: AxiosInstance;
    private instancePublic: AxiosInstance;

    private normalizeSuccessResponse(res: { errorCode?: number; traceId?: string; data?: unknown }) {
        const payload = res?.data;

        if (Array.isArray(payload)) {
            return {
                errorCode: res?.errorCode,
                traceId: res?.traceId,
                data: payload,
                hits: payload
            };
        }

        if (payload && typeof payload === 'object') {
            const payloadRecord = payload as Record<string, unknown>;
            const hits = payloadRecord.hits;

            if (Array.isArray(hits)) {
                return {
                    ...payloadRecord,
                    errorCode: res?.errorCode,
                    traceId: res?.traceId,
                    data: hits,
                    hits,
                    pagination: payloadRecord.pagination
                };
            }

            return {
                ...payloadRecord,
                errorCode: res?.errorCode,
                traceId: res?.traceId,
                data: payloadRecord
            };
        }

        return {
            errorCode: res?.errorCode,
            traceId: res?.traceId,
            data: payload,
            value: payload
        };
    }

    constructor() {
        this.instance = axios.create({
            baseURL: API_BASE_URL,
            timeout: 10000,
            headers: {
                'Content-Type': 'application/json'
            },
            withCredentials: true
        });

        this.instancePublic = axios.create({
            baseURL: API_BASE_URL,
            timeout: 10000,
            headers: {
                'Content-Type': 'application/json'
            },
            withCredentials: false
        });

        this.instancePublic.interceptors.response.use(
            (response) => {
                const res = response.data;
                if (res.errorCode !== 0) {
                    message.error(res.message || 'Co loi xay ra');
                    return Promise.reject(res);
                }
                return this.normalizeSuccessResponse(res);
            },
            (error) => {
                if (error.response) {
                    message.error(error.response.data?.message || 'Co loi xay ra');
                }
                return Promise.reject(error);
            }
        );

        this.instance.interceptors.request.use(
            (config) => {
                const token = Cookies.get('accessToken');
                if (token && config.headers) {
                    config.headers.Authorization = `Bearer ${token}`;
                }
                return config;
            },
            (error) => Promise.reject(error)
        );

        this.instance.interceptors.response.use(
            (response) => {
                const res = response.data;
                if (res.errorCode !== 0) {
                    if (res.errorCode === 1003) {
                        message.error(res.message || 'Phien dang nhap da het han');
                        redirectToLogin();
                    } else {
                        message.error(res.message || 'Co loi xay ra');
                    }
                    return Promise.reject(res);
                }
                return this.normalizeSuccessResponse(res);
            },
            (error) => {
                if (error.response) {
                    const { status, data } = error.response;
                    switch (status) {
                        case 401:
                            message.error(data?.message || 'Phien dang nhap da het han');
                            redirectToLogin();
                            break;
                        case 403:
                            message.error('Ban khong co quyen truy cap');
                            break;
                        default:
                            message.error(data?.message || 'Co loi xay ra');
                            break;
                    }
                } else {
                    message.error('Khong the ket noi den server');
                }
                return Promise.reject(error);
            }
        );
    }

    get public() {
        return this.instancePublic;
    }
}

export interface HttpClient {
    get<T = unknown>(url: string, config?: unknown): Promise<T>;
    post<T = unknown>(url: string, data?: unknown, config?: unknown): Promise<T>;
    patch<T = unknown>(url: string, data?: unknown, config?: unknown): Promise<T>;
    put<T = unknown>(url: string, data?: unknown, config?: unknown): Promise<T>;
    delete<T = unknown>(url: string, config?: unknown): Promise<T>;
    interceptors: unknown;
}

export const http = new Http().instance as unknown as HttpClient;
export const httpPublic = new Http().public as unknown as HttpClient;
