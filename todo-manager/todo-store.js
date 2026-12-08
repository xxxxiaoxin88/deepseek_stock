import fs from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { randomUUID } from "node:crypto"

/**
 * 解析待办数据目录。默认放在 DSH home 下，避免把用户数据写进插件源码。
 */
export function resolveTodoDataDir(env = process.env) {
  if (env.DSH_TODO_DATA_DIR?.trim()) {
    return path.resolve(env.DSH_TODO_DATA_DIR.trim())
  }

  const dshHome = env.DSH_HOME?.trim() || path.join(os.homedir(), ".dsh")
  return path.join(dshHome, "plugin-data", "todo-manager")
}

/**
 * 使用 JSON 文件保存待办。所有修改都会串行执行，并通过临时文件加改名
 * 完成原子替换，避免并发请求互相覆盖或留下半写文件。
 */
export class TodoStore {
  constructor(options = {}) {
    this.filePath = path.resolve(
      options.filePath ?? path.join(resolveTodoDataDir(options.env), "todos.json"),
    )
    this.writeChain = Promise.resolve()
  }

  /**
   * 读取全部待办；首次使用时文件不存在会返回空列表。
   */
  async readAll() {
    try {
      const content = await fs.readFile(this.filePath, "utf8")
      const parsed = JSON.parse(content)
      if (!Array.isArray(parsed?.todos)) {
        throw new Error("待办数据格式无效：缺少 todos 数组")
      }
      return parsed.todos
    } catch (error) {
      if (error?.code === "ENOENT") return []
      if (error instanceof SyntaxError) {
        throw new Error(`待办数据文件不是有效 JSON：${this.filePath}`)
      }
      throw error
    }
  }

  /**
   * 原子写入完整待办列表。临时文件与目标文件位于同一目录，保证改名操作有效。
   */
  async writeAll(todos) {
    const directory = path.dirname(this.filePath)
    await fs.mkdir(directory, { recursive: true })

    const temporaryPath = `${this.filePath}.${process.pid}.${randomUUID()}.tmp`
    const payload = JSON.stringify({ version: 1, todos }, null, 2)

    try {
      await fs.writeFile(temporaryPath, payload, "utf8")
      await fs.rename(temporaryPath, this.filePath)
    } finally {
      await fs.rm(temporaryPath, { force: true }).catch(() => undefined)
    }
  }

  /**
   * 在串行队列中完成一次“读取、修改、写回”事务。
   * mutator 返回 result 和下一版 todos，调用方只拿到 result。
   */
  async update(mutator) {
    const task = this.writeChain.then(async () => {
      const todos = await this.readAll()
      const next = await mutator(todos)
      await this.writeAll(next.todos)
      return next.result
    })

    this.writeChain = task.catch(() => undefined)
    return task
  }
}
