export declare function setTokens(next: {
    accessToken?: string;
    refreshToken?: string;
}): void;
export declare function getApiUrl(): string;
export type APIError = {
    status: number;
    code: string;
    message: string;
};
export declare function request<T>(method: string, path: string, opts?: {
    body?: unknown;
    ifMatch?: string;
    skipAuth?: boolean;
}): Promise<T>;
//# sourceMappingURL=client.d.ts.map