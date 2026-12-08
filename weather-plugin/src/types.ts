/**
 * 和风天气插件从环境变量读取的运行配置。
 */
export interface WeatherConfig {
  apiKey: string
  apiHost: string
  timeoutMs: number
}

/**
 * 工具返回给模型和界面的当前天气结构。
 */
export interface CurrentWeather {
  city: string
  condition: string
  temperature: number | string
  feelsLike: number | string
  humidity: string
}

/**
 * 天气服务错误携带稳定错误码和可选的 HTTP 状态码。
 */
export class WeatherError extends Error {
  readonly code: string
  readonly status?: number

  constructor(code: string, message: string, status?: number) {
    super(message)
    this.name = "WeatherError"
    this.code = code
    if (status !== undefined) this.status = status
  }
}
