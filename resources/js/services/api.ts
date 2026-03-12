import axios, { type AxiosRequestConfig } from 'axios';

const extract = <T>(promise: Promise<{ data: T }>) =>
    promise.then((response) => response.data);

export const api = {
    get<T>(url: string, config?: AxiosRequestConfig) {
        return extract<T>(axios.get(url, config));
    },
    post<TResponse, TPayload = unknown>(
        url: string,
        payload?: TPayload,
        config?: AxiosRequestConfig,
    ) {
        return extract<TResponse>(axios.post(url, payload, config));
    },
    put<TResponse, TPayload = unknown>(
        url: string,
        payload?: TPayload,
        config?: AxiosRequestConfig,
    ) {
        return extract<TResponse>(axios.put(url, payload, config));
    },
    delete<TResponse>(url: string, config?: AxiosRequestConfig) {
        return extract<TResponse>(axios.delete(url, config));
    },
};
