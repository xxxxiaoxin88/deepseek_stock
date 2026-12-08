import type { WeatherConfig } from "./types.js";
/**
 * 配置错误用于区分缺少环境变量和普通网络错误。
 */
export declare class WeatherConfigError extends Error {
    readonly code = "INVALID_CONFIG";
    constructor(message: string);
}
/**
 * 从环境变量生成天气配置；密钥和主机地址都是必填项。
 */
export declare function loadWeatherConfig(env?: NodeJS.ProcessEnv): WeatherConfig;
//# sourceMappingURL=config.d.ts.map