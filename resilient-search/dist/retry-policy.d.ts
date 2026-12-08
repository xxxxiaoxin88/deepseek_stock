/**
 * 搜索流程中可分类的错误。错误码用于决定是否重试和生成稳定输出。
 */
export declare class SearchRequestError extends Error {
    readonly code: string;
    readonly status?: number;
    readonly retryAfterMs?: number;
    constructor(code: string, message: string, options?: {
        status?: number;
        retryAfterMs?: number;
    });
}
/**
 * 只把限流和服务端临时错误视为可重试状态。
 * 认证失败、参数错误和响应格式错误不会通过重试自行恢复。
 */
export declare function isRetryableStatus(status: number): boolean;
/**
 * 解析 Retry-After 的秒数或 HTTP 日期格式，并转换成毫秒。
 */
export declare function parseRetryAfterMs(value: string | null, now?: number): number | undefined;
/**
 * 计算指数退避时间；服务端提供 Retry-After 时优先采用，并设置上限。
 */
export declare function computeRetryDelayMs(attempt: number, baseDelayMs: number, retryAfterMs?: number): number;
/**
 * 可取消等待。取消信号触发后立即拒绝，不再继续后续重试。
 */
export declare function waitForRetry(delayMs: number, signal?: AbortSignal): Promise<void>;
//# sourceMappingURL=retry-policy.d.ts.map