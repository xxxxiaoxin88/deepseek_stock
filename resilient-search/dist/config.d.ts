import type { SearchConfig } from "./types.js";
/**
 * 配置错误用于区分“尚未配置搜索服务”和普通网络错误。
 */
export declare class SearchConfigError extends Error {
    readonly code = "INVALID_CONFIG";
    constructor(message: string);
}
/**
 * 从环境变量生成不可变的搜索配置，并校验 URL 协议。
 */
export declare function loadSearchConfig(env?: NodeJS.ProcessEnv): SearchConfig;
//# sourceMappingURL=config.d.ts.map