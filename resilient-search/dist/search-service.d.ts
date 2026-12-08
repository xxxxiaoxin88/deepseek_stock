import type { SearchConfig, SearchResponse } from "./types.js";
interface SearchOptions {
    maxResults: number;
    signal?: AbortSignal;
    fetchImpl?: typeof fetch;
}
/**
 * 执行带超时、重试和取消的搜索。网络错误、超时、429 和 5xx 会重试；
 * 其他 HTTP 错误及响应格式错误会立即失败。
 */
export declare function searchWeb(query: string, config: SearchConfig, options: SearchOptions): Promise<SearchResponse>;
export {};
//# sourceMappingURL=search-service.d.ts.map