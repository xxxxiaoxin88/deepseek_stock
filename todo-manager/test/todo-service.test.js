import assert from "node:assert/strict"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import test from "node:test"
import {
  completeTodo,
  createTodo,
  listTodos,
  TodoError,
} from "../todo-service.js"
import { TodoStore } from "../todo-store.js"

async function createStore(t) {
  const directory = await mkdtemp(path.join(os.tmpdir(), "dsh-todo-service-"))
  t.after(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  return {
    directory,
    store: new TodoStore({ filePath: path.join(directory, "todos.json") }),
  }
}

test("创建待办并持久化到 JSON 文件", async (t) => {
  const { directory, store } = await createStore(t)
  const result = await createTodo(store, {
    title: "编写 DSH 插件",
    idempotencyKey: "request-1",
  })

  assert.equal(result.created, true)
  assert.equal(result.todo.status, "pending")
  assert.equal(result.todo.title, "编写 DSH 插件")

  const saved = JSON.parse(
    await readFile(path.join(directory, "todos.json"), "utf8"),
  )
  assert.equal(saved.todos.length, 1)
})

test("相同幂等键不会重复创建", async (t) => {
  const { store } = await createStore(t)
  const first = await createTodo(store, {
    title: "检查配置",
    idempotencyKey: "same-request",
  })
  const second = await createTodo(store, {
    title: "检查配置",
    idempotencyKey: "same-request",
  })

  assert.equal(first.created, true)
  assert.equal(second.created, false)
  assert.equal(second.todo.id, first.todo.id)
  assert.equal((await listTodos(store)).length, 1)
})

test("完成任务后重复完成不会改变完成时间", async (t) => {
  const { store } = await createStore(t)
  const created = await createTodo(store, {
    title: "关闭测试进程",
    idempotencyKey: "request-2",
  })
  const first = await completeTodo(store, created.todo.id)
  const second = await completeTodo(store, created.todo.id)

  assert.equal(first.changed, true)
  assert.equal(second.changed, false)
  assert.equal(first.todo.completedAt, second.todo.completedAt)
  assert.equal((await listTodos(store, "completed")).length, 1)
})

test("完成不存在的待办会返回明确错误", async (t) => {
  const { store } = await createStore(t)

  await assert.rejects(
    () => completeTodo(store, "missing-id"),
    (error) =>
      error instanceof TodoError &&
      error.code === "NOT_FOUND" &&
      error.message === "找不到待办 missing-id",
  )
})
