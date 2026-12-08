import type { WeatherConfig } from "./types.js"

/**
 * 配置错误用于区分缺少环境变量和普通网络错误。
 */
export class WeatherConfigError extends Error {
  readonly code = "INVALID_CONFIG"

  constructor(message: string) {
    super(message)
    this.name = "WeatherConfigError"
  }
}

/**
 * 读取限定范围内的整数环境变量，避免超时配置导致请求长期挂起。
 */
function readTimeout(env: NodeJS.ProcessEnv): number {
  const raw = env.QWEATHER_TIMEOUT_MS?.trim()
  if (!raw) return 10_000

  const value = Number(raw)
  if (!Number.isInteger(value) || value < 100 || value > 60_000) {
    throw new WeatherConfigError(
      "QWEATHER_TIMEOUT_MS 必须是 100 到 60000 之间的整数",
    )
  }
  return value
}

/**
 * 将 QWEATHER_API_HOST 规范化为 origin。允许填写裸域名或完整 http/https URL。
 */
function normalizeApiHost(value: string): string {
  const candidate = /^https?:\/\//i.test(value) ? value : `https://${value}`

  let parsed: URL
  try {
    parsed = new URL(candidate)
  } catch {
    throw new WeatherConfigError("QWEATHER_API_HOST 不是有效主机地址")
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new WeatherConfigError("QWEATHER_API_HOST 只支持 http 或 https")
  }
  return parsed.origin
}

/**
 * 从环境变量生成天气配置；密钥和主机地址都是必填项。
 */
export function loadWeatherConfig(
  env: NodeJS.ProcessEnv = process.env,
): WeatherConfig {
  const apiKey = env.QWEATHER_API_KEY?.trim()
  const apiHost = env.QWEATHER_API_HOST?.trim()

  if (!apiKey) throw new WeatherConfigError("未配置 QWEATHER_API_KEY")
  if (!apiHost) throw new WeatherConfigError("未配置 QWEATHER_API_HOST")

  return {
    apiKey,
    apiHost: normalizeApiHost(apiHost),
    timeoutMs: readTimeout(env),
  }
}
