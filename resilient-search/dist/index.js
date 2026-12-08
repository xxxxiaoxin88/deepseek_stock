import { defineTool } from "@deepseek-ai/dsh-tools";
import { loadSearchConfig } from "./config.js";
import { searchWeb } from "./search-service.js";
import { SearchRequestError } from "./retry-policy.js";
export const name = "resilient-search";
export const inject = ["tools"];
/**
 * 将搜索成功结果和结构化错误统一编码为 JSON 字符串。
 */
function formatResult(payload) {
    return JSON.stringify(payload, null, 2);
}
/**
 * 注册搜索工具。配置在每次调用时读取，修改环境变量后重启 DSH 即可生效。
 */
export function apply(ctx) {
    ctx.tools.register(defineTool({
        name: "search_with_retry",
        description: "调用配置好的搜索服务，自动处理超时、临时错误重试、限流和请求取消。",
        parameters: {
            query: {
                type: "string",
                required: true,
                description: "搜索关键词，最多 200 个字符。",
            },
            max_results: {
                type: "number",
                description: "最多返回结果数，默认 5，允许范围 1 到 10。",
            },
        },
        output: {
            schema: { type: "string" },
            render: (_args, value) => [
                { type: "text", text: value },
            ],
        },
        async execute(args, exec) {
            try {
                const config = loadSearchConfig();
                const query = args.query;
                const maxResults = args.max_results ?? 5;
                if (typeof query !== "string") {
                    throw new SearchRequestError("INVALID_QUERY", "query 必须是字符串");
                }
                if (typeof maxResults !== "number" ||
                    !Number.isInteger(maxResults) ||
                    maxResults < 1 ||
                    maxResults > 10) {
                    throw new SearchRequestError("INVALID_MAX_RESULTS", "max_results 必须是 1 到 10 之间的整数");
                }
                const options = exec?.signal
                    ? { maxResults, signal: exec.signal }
                    : { maxResults };
                const result = await searchWeb(query, config, options);
                return formatResult({ ok: true, ...result });
            }
            catch (error) {
                if (error instanceof SearchRequestError) {
                    return formatResult({
                        ok: false,
                        error: {
                            code: error.code,
                            message: error.message,
                            status: error.status ?? null,
                        },
                    });
                }
                return formatResult({
                    ok: false,
                    error: {
                        code: "SEARCH_FAILED",
                        message: error instanceof Error ? error.message : "未知错误",
                        status: null,
                    },
                });
            }
        },
    }));
}
//# sourceMappingURL=index.js.map