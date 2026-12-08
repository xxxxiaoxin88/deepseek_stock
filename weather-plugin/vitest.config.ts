import { defineConfig } from "vitest/config"

/**
 * 案例 8 的单元测试全部在 Node 环境运行，并使用 Mock fetch，不访问真实天气 API。
 */
export default defineConfig({
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
    clearMocks: true,
  },
})
