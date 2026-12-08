# DSH Weather Plugin

案例 8 的 TypeScript 和风天气插件。网络请求通过依赖注入和 Mock fetch 测试，不需要在单元测试中使用真实 API Key。

## 环境变量

```text
QWEATHER_API_KEY       必填，和风天气 API Key
QWEATHER_API_HOST      必填，API Host，可填写裸域名或完整 URL
QWEATHER_TIMEOUT_MS    可选，默认 10000，范围 100 到 60000
```

## 构建与测试

```powershell
pnpm install
pnpm typecheck
pnpm test
pnpm build
```

## 本地安装

```powershell
pnpm dsh plugin --profile web add link:D:/deepseek/deepseek-harness/weather-plugin
pnpm dsh web
```

## 测试覆盖

- 环境配置读取和主机地址规范化。
- 城市搜索及实时天气查询成功。
- 城市不存在。
- 401/403、429 和 5xx。
- 无效 JSON。
- 请求超时。
- 调用方取消。
- DSH 工具注册和配置错误输出。
