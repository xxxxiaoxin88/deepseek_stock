import { randomUUID } from "node:crypto"

const PENDING = "pending"
const COMPLETED = "completed"

/**
 * 待办业务错误携带稳定错误码，DSH 工具层可以据此返回可预测的结果。
 */
export class TodoError extends Error {
  constructor(code, message) {
    super(message)
    this.name = "TodoError"
    this.code = code
  }
}

/**
 * 校验并规范化标题，避免空标题或超长内容进入持久化文件。
 */
function normalizeTitle(title) {
  if (typeof title !== "string") {
    throw new TodoError("INVALID_TITLE", "title 必须是字符串")
  }

  const normalized = title.trim()
  if (normalized.length === 0) {
    throw new TodoError("INVALID_TITLE", "title 不能为空")
  }
  if (normalized.length > 200) {
    throw new TodoError("INVALID_TITLE", "title 不能超过 200 个字符")
  }
  return normalized
}

/**
 * 校验幂等键。相同幂等键的重复创建请求会返回第一次创建的待办。
 */
function normalizeIdempotencyKey(value) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new TodoError("INVALID_IDEMPOTENCY_KEY", "idempotency_key 不能为空")
  }

  const normalized = value.trim()
  if (normalized.length > 128) {
    throw new TodoError(
      "INVALID_IDEMPOTENCY_KEY",
      "idempotency_key 不能超过 128 个字符",
    )
  }
  return normalized
}

/**
 * 创建待办。幂等键已经存在时不会新增记录，而是返回已有结果。
 */
export async function createTodo(store, input) {
  const title = normalizeTitle(input.title)
  const idempotencyKey = normalizeIdempotencyKey(input.idempotencyKey)

  return store.update(async (todos) => {
    const existing = todos.find((todo) => todo.idempotencyKey === idempotencyKey)
    if (existing) {
      return {
        todos,
        result: {
          created: false,
          todo: existing,
        },
      }
    }

    const now = new Date().toISOString()
    const todo = {
      id: randomUUID(),
      title,
      status: PENDING,
      idempotencyKey,
      createdAt: now,
      completedAt: null,
    }

    return {
      todos: [...todos, todo],
      result: {
        created: true,
        todo,
      },
    }
  })
}

/**
 * 将指定待办标记为完成。重复完成不会报错，也不会覆盖第一次完成时间。
 */
export async function completeTodo(store, id) {
  if (typeof id !== "string" || id.trim().length === 0) {
    throw new TodoError("INVALID_ID", "id 不能为空")
  }

  return store.update(async (todos) => {
    const index = todos.findIndex((todo) => todo.id === id)
    if (index === -1) {
      throw new TodoError("NOT_FOUND", `找不到待办 ${id}`)
    }

    const current = todos[index]
    if (current.status === COMPLETED) {
      return {
        todos,
        result: {
          changed: false,
          todo: current,
        },
      }
    }

    const updated = {
      ...current,
      status: COMPLETED,
      completedAt: new Date().toISOString(),
    }
    const nextTodos = [...todos]
    nextTodos[index] = updated

    return {
      todos: nextTodos,
      result: {
        changed: true,
        todo: updated,
      },
    }
  })
}

/**
 * 按状态读取待办；支持的筛选值为 all、pending 和 completed。
 */
export async function listTodos(store, status = "all") {
  const normalizedStatus = status.trim().toLowerCase()
  if (!["all", PENDING, COMPLETED].includes(normalizedStatus)) {
    throw new TodoError(
      "INVALID_STATUS",
      "status 必须是 all、pending 或 completed",
    )
  }

  const todos = await store.readAll()
  if (normalizedStatus === "all") return todos
  return todos.filter((todo) => todo.status === normalizedStatus)
}
