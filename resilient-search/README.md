# DSH Resilient Search

使用 TypeScript 开发的 DSH 搜索插件，支持超时、临时错误重试、限流和取消。

## 目录

- `src/`：TypeScript 源码。
- `test/`：使用 mock 网络请求的测试。
- `dist/`：运行 `pnpm build` 后生成的 JavaScript。
- `cordis.patch.yml`：DSH profile 加载配置。

## 环境变量

```text
SEARCH_API_BASE_URL      必填，搜索服务基础 URL
SEARCH_API_KEY           可选，以 Bearer Token 发送
SEARCH_TIMEOUT_MS        单次请求超时，默认 10000
SEARCH_MAX_RETRIES       最大重试次数，默认 2
SEARCH_RETRY_BASE_MS     指数退避基数，默认 250
```

搜索请求格式为：

```text
GET {SEARCH_API_BASE_URL}?q={query}&limit={maxResults}
```

响应应返回：

```json
{
  "results": [
    {
      "title": "标题",
      "url": "https://example.com",
      "snippet": "摘要"
    }
  ]
}
```

## 构建与测试

```powershell
pnpm install
pnpm typecheck
pnpm test
pnpm build
```

构建后使用：

```powershell
pnpm dsh plugin --profile web add link:D:/deepseek/deepseek-harness/resilient-search
pnpm dsh web
```
