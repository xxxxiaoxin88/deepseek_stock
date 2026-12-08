/**
 * 搜索流程中可分类的错误。错误码用于决定是否重试和生成稳定输出。
 */
export class SearchRequestError extends Error {
  readonly code: string
  readonly status?: number
  readonly retryAfterMs?: number

  constructor(
    code: string,
    message: string,
    options: { status?: number; retryAfterMs?: number } = {},
  ) {
    super(message)
    this.name = "SearchRequestError"
    this.code = code
    if (options.status !== undefined) this.status = options.status
    if (options.retryAfterMs !== undefined) {
      this.retryAfterMs = options.retryAfterMs
    }
  }
}

/**
 * 只把限流和服务端临时错误视为可重试状态。
 * 认证失败、参数错误和响应格式错误不会通过重试自行恢复。
 */
export function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504
}

/**
 * 解析 Retry-After 的秒数或 HTTP 日期格式，并转换成毫秒。
 */
export function parseRetryAfterMs(
  value: string | null,
  now = Date.now(),
): number | undefined {
  if (!value) return undefined

  const seconds = Number(value)
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.ceil(seconds * 1000)
  }

  const timestamp = Date.parse(value)
  if (Number.isNaN(timestamp)) return undefined
  return Math.max(0, timestamp - now)
}

/**
 * 计算指数退避时间；服务端提供 Retry-After 时优先采用，并设置上限。
 */
export function computeRetryDelayMs(
  attempt: number,
  baseDelayMs: number,
  retryAfterMs?: number,
): number {
  const exponential = baseDelayMs * 2 ** Math.max(0, attempt)
  const chosen = retryAfterMs ?? exponential
  return Math.min(10_000, Math.max(0, chosen))
}

/**
 * 可取消等待。取消信号触发后立即拒绝，不再继续后续重试。
 */
export function waitForRetry(
  delayMs: number,
  signal?: AbortSignal,
): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(
      new SearchRequestError("CANCELLED", "搜索请求已取消"),
    )
  }
  if (delayMs <= 0) return Promise.resolve()

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort)
      resolve()
    }, delayMs)

    const onAbort = () => {
      clearTimeout(timer)
      signal?.removeEventListener("abort", onAbort)
      reject(new SearchRequestError("CANCELLED", "搜索请求已取消"))
    }

    signal?.addEventListener("abort", onAbort, { once: true })
  })
}
