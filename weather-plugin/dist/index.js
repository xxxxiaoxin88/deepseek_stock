import { defineTool } from "@deepseek-ai/dsh-tools";
import { loadWeatherConfig, WeatherConfigError, } from "./config.js";
import { WeatherError } from "./types.js";
import { getWeatherByCity } from "./weather-service.js";
export const name = "weather-plugin";
export const inject = ["tools"];
/**
 * 统一编码成功结果和结构化错误，避免返回不可解析的自由文本。
 */
function formatResult(payload) {
    return JSON.stringify(payload, null, 2);
}
/**
 * 注册和风天气工具。每次调用重新读取环境变量，便于重启后切换配置。
 */
export function apply(ctx) {
    ctx.tools.register(defineTool({
        name: "get_weather_by_city",
        description: "查询指定城市的实时天气。用户使用中文或英文城市名询问天气时调用此工具。",
        parameters: {
            city: {
                type: "string",
                required: true,
                description: "城市名称，例如北京、Shanghai、广州。",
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
                const city = args.city;
                if (typeof city !== "string") {
                    throw new WeatherError("INVALID_CITY", "city 必须是字符串");
                }
                const config = loadWeatherConfig();
                const options = exec?.signal
                    ? { signal: exec.signal }
                    : {};
                const weather = await getWeatherByCity(city, config, options);
                return formatResult({
                    ok: true,
                    ...weather,
                });
            }
            catch (error) {
                if (error instanceof WeatherError ||
                    error instanceof WeatherConfigError) {
                    return formatResult({
                        ok: false,
                        error: {
                            code: error.code,
                            message: error.message,
                            status: error instanceof WeatherError
                                ? error.status ?? null
                                : null,
                        },
                    });
                }
                return formatResult({
                    ok: false,
                    error: {
                        code: "WEATHER_FAILED",
                        message: error instanceof Error ? error.message : "未知错误",
                        status: null,
                    },
                });
            }
        },
    }));
}
//# sourceMappingURL=index.js.map