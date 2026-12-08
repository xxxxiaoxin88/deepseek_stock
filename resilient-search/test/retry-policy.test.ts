import assert from "node:assert/strict"
import test from "node:test"
import {
  computeRetryDelayMs,
  isRetryableStatus,
  parseRetryAfterMs,
  SearchRequestError,
  waitForRetry,
} from "../src/retry-policy.js"

test("只重试限流和服务端临时错误", () => {
  assert.equal(isRetryableStatus(429), true)
  assert.equal(isRetryableStatus(503), true)
  assert.equal(isRetryableStatus(400), false)
  assert.equal(isRetryableStatus(401), false)
})

test("解析 Retry-After 秒数和 HTTP 日期", () => {
  assert.equal(parseRetryAfterMs("2"), 2000)
  assert.equal(
    parseRetryAfterMs("Wed, 21 Oct 2015 07:28:00 GMT", Date.parse("Wed, 21 Oct 2015 07:27:58 GMT")),
    2000,
  )
})

test("指数退避优先采用 Retry-After 且不超过上限", () => {
  assert.equal(computeRetryDelayMs(2, 100, 500), 500)
  assert.equal(computeRetryDelayMs(20, 100), 10_000)
})

test("取消信号会立即终止等待", async () => {
  const controller = new AbortController()
  const waiting = waitForRetry(10_000, controller.signal)
  controller.abort()

  await assert.rejects(
    waiting,
    (error) =>
      error instanceof SearchRequestError && error.code === "CANCELLED",
  )
})
