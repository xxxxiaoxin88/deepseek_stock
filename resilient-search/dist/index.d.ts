export declare const name = "resilient-search";
export declare const inject: string[];
interface ToolContext {
    tools: {
        register(definition: unknown): void;
    };
}
/**
 * 注册搜索工具。配置在每次调用时读取，修改环境变量后重启 DSH 即可生效。
 */
export declare function apply(ctx: ToolContext): void;
export {};
//# sourceMappingURL=index.d.ts.map