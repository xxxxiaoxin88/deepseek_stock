import assert from "node:assert/strict"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import test from "node:test"
import { resolveTodoDataDir, TodoStore } from "../todo-store.js"

test("默认数据目录位于 DSH home 下", () => {
  const result = resolveTodoDataDir({
    DSH_HOME: "D:\\example-dsh-home",
  })
  assert.equal(
    result,
    path.join("D:\\example-dsh-home", "plugin-data", "todo-manager"),
  )
})

test("文件不存在时读取结果为空数组", async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "dsh-todo-store-"))
  t.after(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  const store = new TodoStore({
    filePath: path.join(directory, "missing", "todos.json"),
  })
  assert.deepEqual(await store.readAll(), [])
})

test("损坏的 JSON 文件会返回可识别错误", async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "dsh-todo-store-"))
  t.after(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  const filePath = path.join(directory, "todos.json")
  await writeFile(filePath, "{invalid", "utf8")
  const store = new TodoStore({ filePath })

  await assert.rejects(() => store.readAll(), /不是有效 JSON/)
})
