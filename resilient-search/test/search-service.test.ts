import assert from "node:assert/strict"
import test from "node:test"
import { loadSearchConfig } from "../src/config.js"
import { SearchRequestError } from "../src/retry-policy.js"
import { searchWeb } from "../src/search-service.js"

const config = {
  baseUrl: "https://search.example.test/query",
  apiKey: "secret",
  timeoutMs: 1000,
  maxRetries: 2,
  retryBaseDelayMs: 0,
}

test("从环境变量读取并校验搜索配置", () => {
  const result = loadSearchConfig({
    SEARCH_API_BASE_URL: "https://search.example.test/query",
    SEARCH_API_KEY: "secret",
    SEARCH_TIMEOUT_MS: "2000",
    SEARCH_MAX_RETRIES: "3",
    SEARCH_RETRY_BASE_MS: "100",
  })

  assert.equal(result.timeoutMs, 2000)
  assert.equal(result.maxRetries, 3)
  assert.equal(result.apiKey, "secret")
})

test("首次请求成功时返回规范化结果", async () => {
  let calls = 0
  const result = await searchWeb("DSH 插件", config, {
    maxResults: 2,
    fetchImpl: async () => {
      calls += 1
      return new Response(
        JSON.stringify({
          results: [
            {
              title: "DSH 文档",
              url: "https://example.test/dsh",
              snippet: "DeepSeek Harness 文档",
            },
            {
              title: "另一条结果",
              url: "https://example.test/other",
              snippet: "示例",
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      )
    },
  })

  assert.equal(calls, 1)
  assert.equal(result.attempts, 1)
  assert.equal(result.results.length, 2)
})

test("429 或 5xx 临时错误会重试并最终成功", async () => {
  let calls = 0
  const result = await searchWeb("重试测试", config, {
    maxResults: 5,
    fetchImpl: async () => {
      calls += 1
      if (calls === 1) {
        return new Response("busy", {
          status: 503,
          headers: { "retry-after": "0" },
        })
      }
      return new Response(JSON.stringify({ results: [] }), { status: 200 })
    },
  })

  assert.equal(calls, 2)
  assert.equal(result.attempts, 2)
})

test("非重试 HTTP 错误立即失败", async () => {
  let calls = 0

  await assert.rejects(
    () =>
      searchWeb("参数错误", config, {
        maxResults: 5,
        fetchImpl: async () => {
          calls += 1
          return new Response("bad request", { status: 400 })
        },
      }),
    (error) =>
      error instanceof SearchRequestError &&
      error.code === "HTTP_ERROR" &&
      error.status === 400,
  )
  assert.equal(calls, 1)
})
