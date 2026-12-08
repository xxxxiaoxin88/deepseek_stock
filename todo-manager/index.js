import { defineTool } from "@deepseek-ai/dsh-tools"
import {
  completeTodo,
  createTodo,
  listTodos,
  TodoError,
} from "./todo-service.js"
import { TodoStore } from "./todo-store.js"

export const name = "todo-manager"
export const inject = ["tools"]

const store = new TodoStore()

/**
 * 将普通结果和业务错误统一编码成 JSON，便于 DSH 前端稳定展示。
 */
function formatResult(payload) {
  return JSON.stringify(payload, null, 2)
}

/**
 * 将业务异常转换成固定错误结构；未知异常仍然保留安全的消息文本。
 */
function formatError(error) {
  if (error instanceof TodoError) {
    return formatResult({
      ok: false,
      error: {
        code: error.code,
        message: error.message,
      },
    })
  }

  return formatResult({
    ok: false,
    error: {
      code: "TODO_OPERATION_FAILED",
      message: error instanceof Error ? error.message : "未知错误",
    },
  })
}

/**
 * 注册创建、完成和查询三个独立工具，让模型每次只执行一个清晰动作。
 */
export function apply(ctx) {
  ctx.tools.register(
    defineTool({
      name: "create_todo",
      description:
        "创建一个持久化待办事项。相同 idempotency_key 的重复请求只创建一次。",
      parameters: {
        title: {
          type: "string",
          required: true,
          description: "待办标题，最多 200 个字符。",
        },
        idempotency_key: {
          type: "string",
          required: true,
          description: "调用方生成的幂等键，用于防止重复创建。",
        },
      },
      output: {
        schema: { type: "string" },
        render: (_args, value) => [{ type: "text", text: value }],
      },
      async execute(args) {
        try {
          const result = await createTodo(store, {
            title: args.title,
            idempotencyKey: args.idempotency_key,
          })
          return formatResult({ ok: true, ...result })
        } catch (error) {
          return formatError(error)
        }
      },
    }),
  )

  ctx.tools.register(
    defineTool({
      name: "complete_todo",
      description: "将指定 ID 的待办标记为完成；重复完成是安全的。",
      parameters: {
        id: {
          type: "string",
          required: true,
          description: "待办的唯一 ID。",
        },
      },
      output: {
        schema: { type: "string" },
        render: (_args, value) => [{ type: "text", text: value }],
      },
      async execute(args) {
        try {
          const result = await completeTodo(store, args.id)
          return formatResult({ ok: true, ...result })
        } catch (error) {
          return formatError(error)
        }
      },
    }),
  )

  ctx.tools.register(
    defineTool({
      name: "list_todos",
      description: "查询待办列表，可按待办或已完成状态筛选。",
      parameters: {
        status: {
          type: "string",
          description: "筛选状态：all、pending 或 completed，默认 all。",
        },
      },
      output: {
        schema: { type: "string" },
        render: (_args, value) => [{ type: "text", text: value }],
      },
      async execute(args) {
        try {
          const todos = await listTodos(store, args.status ?? "all")
          return formatResult({ ok: true, count: todos.length, todos })
        } catch (error) {
          return formatError(error)
        }
      },
    }),
  )
}
