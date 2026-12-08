import { describe, expect, it, vi } from "vitest"
import { loadWeatherConfig } from "../src/config.js"
import { WeatherError } from "../src/types.js"
import { getWeatherByCity } from "../src/weather-service.js"
import {
  geoSuccess,
  jsonResponse,
  weatherSuccess,
} from "./fixtures.js"

const config = {
  apiKey: "test-key",
  apiHost: "https://weather.example.test",
  timeoutMs: 1000,
}

describe("loadWeatherConfig", () => {
  it("读取环境变量并规范化裸域名", () => {
    const result = loadWeatherConfig({
      QWEATHER_API_KEY: "secret",
      QWEATHER_API_HOST: "abc.qweatherapi.com",
      QWEATHER_TIMEOUT_MS: "2500",
    })

    expect(result).toEqual({
      apiKey: "secret",
      apiHost: "https://abc.qweatherapi.com",
      timeoutMs: 2500,
    })
  })

  it("缺少 API Key 时返回配置错误", () => {
    expect(() =>
      loadWeatherConfig({
        QWEATHER_API_HOST: "abc.qweatherapi.com",
      }),
    ).toThrow("未配置 QWEATHER_API_KEY")
  })
})

describe("getWeatherByCity", () => {
  it("解析城市坐标并返回实时天气", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse(geoSuccess))
      .mockResolvedValueOnce(jsonResponse(weatherSuccess))

    const result = await getWeatherByCity("北京", config, {
      fetchImpl: fetchMock,
    })

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(result).toEqual({
      city: "北京",
      condition: "晴",
      temperature: 12,
      feelsLike: 10,
      humidity: "35%",
    })

    const firstUrl = fetchMock.mock.calls[0]?.[0] as URL
    expect(firstUrl.pathname).toBe("/geo/v2/city/lookup")
    expect(firstUrl.searchParams.get("location")).toBe("北京")
  })

  it("城市不存在时不调用天气接口", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse({ code: "404", location: [] }))

    await expect(
      getWeatherByCity("不存在", config, { fetchImpl: fetchMock }),
    ).rejects.toMatchObject({ code: "CITY_NOT_FOUND" })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("401 返回鉴权失败", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse({}, 401))

    await expect(
      getWeatherByCity("北京", config, { fetchImpl: fetchMock }),
    ).rejects.toMatchObject({ code: "AUTH_FAILED", status: 401 })
  })

  it("429 返回限流错误", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse({}, 429))

    await expect(
      getWeatherByCity("北京", config, { fetchImpl: fetchMock }),
    ).rejects.toMatchObject({ code: "RATE_LIMITED", status: 429 })
  })

  it("5xx 返回上游服务错误", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse({}, 503))

    await expect(
      getWeatherByCity("北京", config, { fetchImpl: fetchMock }),
    ).rejects.toMatchObject({ code: "UPSTREAM_ERROR", status: 503 })
  })

  it("无效 JSON 返回响应格式错误", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("{invalid", { status: 200 }))

    await expect(
      getWeatherByCity("北京", config, { fetchImpl: fetchMock }),
    ).rejects.toMatchObject({ code: "INVALID_RESPONSE" })
  })

  it("超过超时时间返回 TIMEOUT", async () => {
    vi.useFakeTimers()
    try {
      const fetchMock = vi.fn<typeof fetch>(
        (_input, init) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener(
              "abort",
              () => reject(new DOMException("aborted", "AbortError")),
              { once: true },
            )
          }),
      )

      const request = getWeatherByCity(
        "北京",
        { ...config, timeoutMs: 100 },
        { fetchImpl: fetchMock },
      )
      const expectation = expect(request).rejects.toMatchObject({
        code: "TIMEOUT",
      })

      await vi.advanceTimersByTimeAsync(100)
      await expectation
    } finally {
      vi.useRealTimers()
    }
  })

  it("取消信号不会发起请求", async () => {
    const controller = new AbortController()
    controller.abort()
    const fetchMock = vi.fn<typeof fetch>()

    await expect(
      getWeatherByCity("北京", config, {
        fetchImpl: fetchMock,
        signal: controller.signal,
      }),
    ).rejects.toEqual(
      expect.objectContaining<Partial<WeatherError>>({
        code: "CANCELLED",
      }),
    )
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
