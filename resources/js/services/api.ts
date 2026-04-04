import axios, { type AxiosRequestConfig } from 'axios';
import { notifyDataMutation } from '@/lib/data-sync';

const client = axios.create({
    headers: {
        'X-Requested-With': 'XMLHttpRequest',
    },
    timeout: 15000,
});

const inflightGetRequests = new Map<string, Promise<unknown>>();

const extract = <T>(promise: Promise<{ data: T }>) =>
    promise.then((response) => response.data);

function stableSerialize(value: unknown): string {
    if (value === null || value === undefined) {
        return String(value);
    }

    if (Array.isArray(value)) {
        return `[${value.map((item) => stableSerialize(item)).join(',')}]`;
    }

    if (typeof value === 'object') {
        return `{${Object.entries(value as Record<string, unknown>)
            .sort(([left], [right]) => left.localeCompare(right))
            .map(([key, item]) => `${key}:${stableSerialize(item)}`)
            .join(',')}}`;
    }

    return JSON.stringify(value);
}

function buildGetRequestKey(url: string, config?: AxiosRequestConfig): string {
    return `${url}:${stableSerialize({
        params: config?.params ?? null,
        data: config?.data ?? null,
    })}`;
}

export const api = {
    get<T>(url: string, config?: AxiosRequestConfig) {
        const key = buildGetRequestKey(url, config);
        const inflightRequest = inflightGetRequests.get(key);

        if (inflightRequest) {
            return inflightRequest as Promise<T>;
        }

        const request = extract<T>(client.get(url, config))
            .finally(() => {
                inflightGetRequests.delete(key);
            });

        inflightGetRequests.set(key, request as Promise<unknown>);

        return request;
    },
    post<TResponse, TPayload = unknown>(
        url: string,
        payload?: TPayload,
        config?: AxiosRequestConfig,
    ) {
        return extract<TResponse>(client.post(url, payload, config)).then((response) => {
            notifyDataMutation('post', url);

            return response;
        });
    },
    put<TResponse, TPayload = unknown>(
        url: string,
        payload?: TPayload,
        config?: AxiosRequestConfig,
    ) {
        return extract<TResponse>(client.put(url, payload, config)).then((response) => {
            notifyDataMutation('put', url);

            return response;
        });
    },
    delete<TResponse>(url: string, config?: AxiosRequestConfig) {
        return extract<TResponse>(client.delete(url, config)).then((response) => {
            notifyDataMutation('delete', url);

            return response;
        });
    },
};
