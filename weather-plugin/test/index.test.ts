import { describe, expect, it, vi } from "vitest"

vi.mock("@deepseek-ai/dsh-tools", () => ({
  defineTool: (definition: unknown) => definition,
}))

import { apply } from "../src/index.js"

interface RegisteredDefinition {
  name: string
  execute: (
    args: Record<string, unknown>,
    exec?: { signal?: AbortSignal },
  ) => Promise<string>
}

describe("weather plugin registration", () => {
  it("注册 get_weather_by_city 工具", () => {
    const register = vi.fn()
    apply({ tools: { register } })

    expect(register).toHaveBeenCalledTimes(1)
    const definition = register.mock.calls[0]?.[0] as RegisteredDefinition
    expect(definition.name).toBe("get_weather_by_city")
  })

  it("缺少配置时返回结构化配置错误", async () => {
    vi.stubEnv("QWEATHER_API_KEY", "")
    vi.stubEnv("QWEATHER_API_HOST", "")

    const register = vi.fn()
    apply({ tools: { register } })
    const definition = register.mock.calls[0]?.[0] as RegisteredDefinition
    const result = JSON.parse(await definition.execute({ city: "北京" }))

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "INVALID_CONFIG",
        message: "未配置 QWEATHER_API_KEY",
      },
    })
  })
})
