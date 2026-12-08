import assert from "node:assert/strict"
import test from "node:test"
import { SearchRequestError } from "../src/retry-policy.js"
import { searchWeb } from "../src/search-service.js"

const config = {
  baseUrl: "https://search.example.test/query",
  apiKey: null,
  timeoutMs: 1000,
  maxRetries: 3,
  retryBaseDelayMs: 0,
}

test("已经取消的信号不会发起网络请求", async () => {
  const controller = new AbortController()
  controller.abort()
  let called = false

  await assert.rejects(
    () =>
      searchWeb("取消测试", config, {
        maxResults: 5,
        signal: controller.signal,
        fetchImpl: async () => {
          called = true
          return new Response(JSON.stringify({ results: [] }))
        },
      }),
    (error) =>
      error instanceof SearchRequestError && error.code === "CANCELLED",
  )
  assert.equal(called, false)
})

test("网络请求期间取消会映射为 CANCELLED", async () => {
  const controller = new AbortController()

  const request = searchWeb("取消测试", config, {
    maxResults: 5,
    signal: controller.signal,
    fetchImpl: async (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener(
          "abort",
          () => reject(new DOMException("aborted", "AbortError")),
          { once: true },
        )
      }),
  })

  controller.abort()

  await assert.rejects(
    request,
    (error) =>
      error instanceof SearchRequestError && error.code === "CANCELLED",
  )
})
