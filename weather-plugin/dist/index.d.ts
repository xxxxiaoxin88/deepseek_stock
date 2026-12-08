export declare const name = "weather-plugin";
export declare const inject: string[];
interface ToolContext {
    tools: {
        register(definition: unknown): void;
    };
}
/**
 * 注册和风天气工具。每次调用重新读取环境变量，便于重启后切换配置。
 */
export declare function apply(ctx: ToolContext): void;
export {};
//# sourceMappingURL=index.d.ts.map