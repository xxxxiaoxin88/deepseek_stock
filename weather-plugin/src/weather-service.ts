import type { CurrentWeather, WeatherConfig } from "./types.js"
import { WeatherError } from "./types.js"

interface WeatherServiceOptions {
  signal?: AbortSignal
  fetchImpl?: typeof fetch
}

/**
 * 将 HTTP 状态映射为稳定错误码，方便测试和调用方按类别处理。
 */
function errorForStatus(status: number): WeatherError {
  if (status === 401 || status === 403) {
    return new WeatherError("AUTH_FAILED", "和风天气鉴权失败", status)
  }
  if (status === 429) {
    return new WeatherError("RATE_LIMITED", "和风天气请求频率受限", status)
  }
  if (status >= 500) {
    return new WeatherError("UPSTREAM_ERROR", "和风天气服务暂时不可用", status)
  }
  return new WeatherError("HTTP_ERROR", `和风天气返回 HTTP ${status}`, status)
}

/**
 * 执行单次 GET JSON 请求，同时应用内部超时与调用方取消信号。
 * 两种中止原因会映射成不同错误码，便于测试超时和主动取消。
 */
async function fetchJson(
  url: URL,
  config: WeatherConfig,
  fetchImpl: typeof fetch,
  externalSignal?: AbortSignal,
): Promise<unknown> {
  if (externalSignal?.aborted) {
    throw new WeatherError("CANCELLED", "天气查询已取消")
  }

  const controller = new AbortController()
  let timedOut = false
  const onExternalAbort = () => controller.abort()
  externalSignal?.addEventListener("abort", onExternalAbort, { once: true })

  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, config.timeoutMs)

  let response: Response
  try {
    response = await fetchImpl(url, {
      method: "GET",
      headers: {
        accept: "application/json",
        "X-QW-Api-Key": config.apiKey,
      },
      signal: controller.signal,
    })
  } catch (error) {
    if (externalSignal?.aborted) {
      throw new WeatherError("CANCELLED", "天气查询已取消")
    }
    if (timedOut) {
      throw new WeatherError("TIMEOUT", "天气查询超时")
    }
    throw new WeatherError(
      "NETWORK_ERROR",
      error instanceof Error ? error.message : "天气网络请求失败",
    )
  } finally {
    clearTimeout(timer)
    externalSignal?.removeEventListener("abort", onExternalAbort)
  }

  if (!response.ok) throw errorForStatus(response.status)

  try {
    return await response.json()
  } catch {
    throw new WeatherError(
      "INVALID_RESPONSE",
      "和风天气没有返回有效 JSON",
      response.status,
    )
  }
}

/**
 * 从 GeoAPI 响应中提取第一个地点，并验证坐标字段。
 */
function parseLocation(payload: unknown): {
  name: string
  latitude: string
  longitude: string
} {
  if (typeof payload !== "object" || payload === null) {
    throw new WeatherError("INVALID_RESPONSE", "城市查询响应格式无效")
  }

  const record = payload as Record<string, unknown>
  const locations = record.location
  if (record.code !== "200" || !Array.isArray(locations) || locations.length === 0) {
    throw new WeatherError("CITY_NOT_FOUND", "未找到指定城市")
  }

  const first = locations[0]
  if (typeof first !== "object" || first === null) {
    throw new WeatherError("INVALID_RESPONSE", "城市位置数据格式无效")
  }

  const location = first as Record<string, unknown>
  if (
    typeof location.name !== "string" ||
    typeof location.lat !== "string" ||
    typeof location.lon !== "string"
  ) {
    throw new WeatherError("INVALID_RESPONSE", "城市名称或经纬度缺失")
  }

  return {
    name: location.name,
    latitude: location.lat,
    longitude: location.lon,
  }
}

/**
 * 从实时天气响应中提取字段，并为湿度换算百分比。
 */
function parseWeather(payload: unknown, city: string): CurrentWeather {
  if (typeof payload !== "object" || payload === null) {
    throw new WeatherError("INVALID_RESPONSE", "天气响应格式无效")
  }

  const record = payload as Record<string, unknown>
  const condition = record.condition
  const temperature = record.temperature
  const feelsLike = record.feelsLike

  const conditionText =
    typeof condition === "object" &&
    condition !== null &&
    typeof (condition as Record<string, unknown>).text === "string"
      ? ((condition as Record<string, unknown>).text as string)
      : "未知"

  const temperatureValue =
    typeof temperature === "object" &&
    temperature !== null &&
    ["number", "string"].includes(
      typeof (temperature as Record<string, unknown>).value,
    )
      ? ((temperature as Record<string, unknown>).value as number | string)
      : "N/A"

  const feelsLikeValue =
    typeof feelsLike === "object" &&
    feelsLike !== null &&
    ["number", "string"].includes(
      typeof (feelsLike as Record<string, unknown>).value,
    )
      ? ((feelsLike as Record<string, unknown>).value as number | string)
      : "N/A"

  const humidity =
    typeof record.humidity === "number"
      ? `${Math.round(record.humidity * 100)}%`
      : "N/A"

  return {
    city,
    condition: conditionText,
    temperature: temperatureValue,
    feelsLike: feelsLikeValue,
    humidity,
  }
}

/**
 * 先通过城市名解析坐标，再查询实时天气。
 */
export async function getWeatherByCity(
  city: string,
  config: WeatherConfig,
  options: WeatherServiceOptions = {},
): Promise<CurrentWeather> {
  const normalizedCity = city.trim()
  if (normalizedCity.length === 0 || normalizedCity.length > 100) {
    throw new WeatherError(
      "INVALID_CITY",
      "city 必须包含 1 到 100 个字符",
    )
  }

  const fetchImpl = options.fetchImpl ?? fetch
  const geoUrl = new URL("/geo/v2/city/lookup", config.apiHost)
  geoUrl.searchParams.set("location", normalizedCity)
  geoUrl.searchParams.set("number", "1")

  const geoPayload = await fetchJson(
    geoUrl,
    config,
    fetchImpl,
    options.signal,
  )
  const location = parseLocation(geoPayload)

  const weatherUrl = new URL(
    `/weather/v1/current/${encodeURIComponent(location.latitude)}/${encodeURIComponent(location.longitude)}`,
    config.apiHost,
  )
  const weatherPayload = await fetchJson(
    weatherUrl,
    config,
    fetchImpl,
    options.signal,
  )

  return parseWeather(weatherPayload, location.name)
}
