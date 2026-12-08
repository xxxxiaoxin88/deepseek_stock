import { defineTool } from "@deepseek-ai/dsh-tools"
import fs from "node:fs/promises"
import path from "node:path"
import { analyzeMarkdown } from "./markdown.js"

export const name = "markdown-analyzer"
export const inject = ["tools"]

const MAX_FILE_BYTES = 1024 * 1024
const DEFAULT_ALLOWED_ROOT = "D:\\deepseek"

/**
 * 解析允许访问的根目录，并拒绝该目录之外的路径。
 * 默认限制在用户的项目目录中，同时允许通过环境变量显式调整。
 */
function resolveAllowedRoot() {
  return path.resolve(process.env.MARKDOWN_ANALYZER_ALLOWED_ROOT ?? DEFAULT_ALLOWED_ROOT)
}

/**
 * 使用相对路径判断目标是否位于根目录中，而不是直接比较字符串前缀。
 * 这样可以避免误把名称开头相同、实际位于根目录之外的目录当成合法路径。
 */
function isWithinRoot(root, target) {
  const relative = path.relative(root, target)
  return relative === "" || (!relative.startsWith(`..${path.sep}`) && relative !== ".." && !path.isAbsolute(relative))
}

/**
 * 读取 Markdown 文件，并以格式化 JSON 文本返回分析结果。
 * 文件错误会被转换为便于用户处理的提示，不直接暴露原始 Node.js 异常。
 */
async function analyzeMarkdownFile(filePath, summaryLength, signal) {
  if (signal?.aborted) throw new Error("查询被取消。")

  const allowedRoot = resolveAllowedRoot()
  const absolutePath = path.resolve(filePath)
  if (!isWithinRoot(allowedRoot, absolutePath)) {
    return `错误：只能分析 ${allowedRoot} 目录下的 Markdown 文件。`
  }

  try {
    const realPath = await fs.realpath(absolutePath)
    if (!isWithinRoot(allowedRoot, realPath)) {
      return `错误：目标文件通过符号链接指向了允许目录之外：${absolutePath}`
    }

    const stats = await fs.stat(realPath)
    if (stats.isDirectory()) {
      return `错误：${absolutePath} 是一个文件夹，请提供具体的 Markdown 文件路径。`
    }

    if (stats.size > MAX_FILE_BYTES) {
      return `错误：文件过大（${(stats.size / 1024 / 1024).toFixed(2)} MB），只允许分析小于 1 MB 的文件。`
    }

    const content = await fs.readFile(realPath, "utf8")
    if (signal?.aborted) throw new Error("查询被取消。")

    const analysis = analyzeMarkdown(content, { summaryLength })
    return JSON.stringify(
      {
        filePath: realPath.replaceAll("\\", "/"),
        ...analysis,
      },
      null,
      2,
    )
  } catch (error) {
    if (error?.code === "ENOENT") {
      return `错误：找不到文件 ${absolutePath}，请确认路径是否正确。`
    }
    if (error?.code === "EACCES" || error?.code === "EPERM") {
      return `错误：没有权限读取 ${absolutePath}。`
    }
    if (error instanceof Error) {
      return `分析 Markdown 失败：${error.message}`
    }
    return "分析 Markdown 失败：未知错误。"
  }
}

/**
 * 注册 DSH 工具。该工具只负责一项明确操作，
 * 因此用户要求统计或总结 Markdown 笔记时，模型可以直接调用它。
 */
export function apply(ctx) {
  ctx.tools.register(
    defineTool({
      name: "analyze_markdown",
      description:
        "读取并分析本地 Markdown 笔记，提取标题、围栏代码块数量、待办事项统计和正文摘要。用户要求总结 Markdown 文件或统计其内容时调用。",
      parameters: {
        file_path: {
          type: "string",
          required: true,
          description: "Markdown 文件的绝对路径，例如 D:/deepseek/notes/todo.md",
        },
        summary_length: {
          type: "number",
          description: "摘要最大字符数，默认 160，允许范围 20 到 1000。",
        },
      },
      output: {
        schema: { type: "string" },
        render: (_args, value) => [{ type: "text", text: value }],
      },
      async execute(args, exec) {
        const summaryLength = args.summary_length ?? 160
        if (
          !Number.isInteger(summaryLength) ||
          summaryLength < 20 ||
          summaryLength > 1000
        ) {
          return "错误：summary_length 必须是 20 到 1000 之间的整数。"
        }

        try {
          return await analyzeMarkdownFile(args.file_path, summaryLength, exec?.signal)
        } catch (error) {
          if (error instanceof Error && error.name === "AbortError") {
            return "分析被取消。"
          }
          return `分析 Markdown 失败：${error instanceof Error ? error.message : "未知错误"}`
        }
      },
    }),
  )
}
