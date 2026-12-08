/**
 * 天气服务错误携带稳定错误码和可选的 HTTP 状态码。
 */
export class WeatherError extends Error {
    code;
    status;
    constructor(code, message, status) {
        super(message);
        this.name = "WeatherError";
        this.code = code;
        if (status !== undefined)
            this.status = status;
    }
}
//# sourceMappingURL=types.js.map