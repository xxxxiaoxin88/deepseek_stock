/**
 * 搜索插件从环境变量读取的运行配置。
 */
export interface SearchConfig {
    baseUrl: string;
    apiKey: string | null;
    timeoutMs: number;
    maxRetries: number;
    retryBaseDelayMs: number;
}
/**
 * 工具对外返回的单条搜索结果。
 */
export interface SearchResult {
    title: string;
    url: string;
    snippet: string;
}
/**
 * 成功搜索返回的稳定结构。
 */
export interface SearchResponse {
    query: string;
    attempts: number;
    results: SearchResult[];
}
//# sourceMappingURL=types.d.ts.map