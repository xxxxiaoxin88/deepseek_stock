/**
 * 为独立插件构建提供最小的 DSH 工具声明。
 * 运行时仍由 DSH 宿主提供真正的 @deepseek-ai/dsh-tools 包。
 */
declare module "@deepseek-ai/dsh-tools" {
  interface ParameterDefinition {
    type: string
    required?: boolean
    description: string
  }

  interface ToolDefinition {
    name: string
    description: string
    parameters: Record<string, ParameterDefinition>
    output: {
      schema: Record<string, unknown>
      render: (args: Record<string, unknown>, value: string) => unknown[]
    }
    execute: (
      args: Record<string, unknown>,
      exec?: { signal?: AbortSignal },
    ) => Promise<string>
  }

  export function defineTool<T extends ToolDefinition>(definition: T): T
}
