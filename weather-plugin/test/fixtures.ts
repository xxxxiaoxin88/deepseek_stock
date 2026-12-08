export const geoSuccess = {
  code: "200",
  location: [
    {
      name: "北京",
      lat: "39.9042",
      lon: "116.4074",
    },
  ],
}

export const weatherSuccess = {
  condition: {
    text: "晴",
  },
  temperature: {
    value: 12,
  },
  feelsLike: {
    value: 10,
  },
  humidity: 0.35,
}

/**
 * 生成带 JSON 内容的 Response，统一测试中的成功和错误响应。
 */
export function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json",
      ...headers,
    },
  })
}
