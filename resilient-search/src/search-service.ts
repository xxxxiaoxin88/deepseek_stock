import type { SearchConfig, SearchResponse, SearchResult } from "./types.js"
import {
  computeRetryDelayMs,
  isRetryableStatus,
  parseRetryAfterMs,
  SearchRequestError,
  waitForRetry,
} from "./retry-policy.js"

interface SearchOptions {
  maxResults: number
  signal?: AbortSignal
  fetchImpl?: typeof fetch
}

/**
 * 为单次请求同时应用调用方取消信号和内部超时。两类中止会映射为不同错误码，
 * 从而避免把用户取消误判成可重试的超时。
 */
async function fetchAttempt(
  url: URL,
  config: SearchConfig,
  fetchImpl: typeof fetch,
  externalSignal?: AbortSignal,
): Promise<Response> {
  if (externalSignal?.aborted) {
    throw new SearchRequestError("CANCELLED", "搜索请求已取消")
  }

  const controller = new AbortController()
  let timedOut = false

  const onExternalAbort = () => controller.abort()
  externalSignal?.addEventListener("abort", onExternalAbort, { once: true })
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, config.timeoutMs)

  const headers: Record<string, string> = {
    accept: "application/json",
  }
  if (config.apiKey) headers.authorization = `Bearer ${config.apiKey}`

  try {
    return await fetchImpl(url, {
      method: "GET",
      headers,
      signal: controller.signal,
    })
  } catch (error) {
    if (externalSignal?.aborted) {
      throw new SearchRequestError("CANCELLED", "搜索请求已取消")
    }
    if (timedOut) {
      throw new SearchRequestError("TIMEOUT", "搜索请求超时")
    }
    if (error instanceof SearchRequestError) throw error
    throw new SearchRequestError(
      "NETWORK_ERROR",
      error instanceof Error ? error.message : "网络请求失败",
    )
  } finally {
    clearTimeout(timer)
    externalSignal?.removeEventListener("abort", onExternalAbort)
  }
}

/**
 * 将搜索服务返回的未知 JSON 转换为稳定的结果数组。字段缺失的条目会被跳过，
 * 完全无法识别的响应则抛出不可重试的格式错误。
 */
function normalizeResults(payload: unknown, maxResults: number): SearchResult[] {
  if (
    typeof payload !== "object" ||
    payload === null ||
    !("results" in payload) ||
    !Array.isArray(payload.results)
  ) {
    throw new SearchRequestError(
      "INVALID_RESPONSE",
      "搜索服务响应缺少 results 数组",
    )
  }

  const results: SearchResult[] = []
  for (const item of payload.results) {
    if (typeof item !== "object" || item === null) continue

    const record = item as Record<string, unknown>
    if (
      typeof record.title !== "string" ||
      typeof record.url !== "string" ||
      typeof record.snippet !== "string"
    ) {
      continue
    }

    results.push({
      title: record.title,
      url: record.url,
      snippet: record.snippet,
    })
    if (results.length >= maxResults) break
  }

  return results
}

/**
 * 执行带超时、重试和取消的搜索。网络错误、超时、429 和 5xx 会重试；
 * 其他 HTTP 错误及响应格式错误会立即失败。
 */
export async function searchWeb(
  query: string,
  config: SearchConfig,
  options: SearchOptions,
): Promise<SearchResponse> {
  const normalizedQuery = query.trim()
  if (normalizedQuery.length === 0 || normalizedQuery.length > 200) {
    throw new SearchRequestError(
      "INVALID_QUERY",
      "query 必须包含 1 到 200 个字符",
    )
  }

  const fetchImpl = options.fetchImpl ?? fetch
  const url = new URL(config.baseUrl)
  url.searchParams.set("q", normalizedQuery)
  url.searchParams.set("limit", String(options.maxResults))

  for (let attempt = 0; attempt <= config.maxRetries; attempt += 1) {
    try {
      const response = await fetchAttempt(
        url,
        config,
        fetchImpl,
        options.signal,
      )

      if (!response.ok) {
        const retryAfterMs = parseRetryAfterMs(
          response.headers.get("retry-after"),
        )
        const error = new SearchRequestError(
          "HTTP_ERROR",
          `搜索服务返回 HTTP ${response.status}`,
          retryAfterMs === undefined
            ? { status: response.status }
            : { status: response.status, retryAfterMs },
        )

        if (
          isRetryableStatus(response.status) &&
          attempt < config.maxRetries
        ) {
          await waitForRetry(
            computeRetryDelayMs(
              attempt,
              config.retryBaseDelayMs,
              retryAfterMs,
            ),
            options.signal,
          )
          continue
        }
        throw error
      }

      let payload: unknown
      try {
        payload = await response.json()
      } catch {
        throw new SearchRequestError(
          "INVALID_RESPONSE",
          "搜索服务没有返回有效 JSON",
        )
      }

      return {
        query: normalizedQuery,
        attempts: attempt + 1,
        results: normalizeResults(payload, options.maxResults),
      }
    } catch (error) {
      const errorCode =
        error instanceof SearchRequestError ? error.code : undefined
      if (
        attempt < config.maxRetries &&
        (errorCode === "NETWORK_ERROR" || errorCode === "TIMEOUT")
      ) {
        await waitForRetry(
          computeRetryDelayMs(attempt, config.retryBaseDelayMs),
          options.signal,
        )
        continue
      }
      throw error
    }
  }

  throw new SearchRequestError("RETRIES_EXHAUSTED", "搜索重试次数已耗尽")
}
