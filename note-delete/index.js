import { defineTool } from "@deepseek-ai/dsh-tools"
import fs from "node:fs/promises"
import path from "node:path"
import { AuditLog } from "./audit-log.js"
import {
  DeletePolicyError,
  REQUIRED_CONFIRMATION,
  validateDeletion,
} from "./delete-policy.js"

export const name = "note-delete"
export const inject = ["tools"]

const auditLog = new AuditLog()

/**
 * 将工具结果和错误统一编码成 JSON，保证成功与失败都有稳定结构。
 */
function formatResult(payload) {
  return JSON.stringify(payload, null, 2)
}

/**
 * 将异常转换为对外错误对象，不把 Node.js 内部堆栈信息暴露给模型。
 */
function formatError(error) {
  if (error instanceof DeletePolicyError) {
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
      code: error?.code ?? "DELETE_FAILED",
      message: error instanceof Error ? error.message : "未知错误",
    },
  })
}

/**
 * 尽力写入审计日志。日志失败不会改变已经成功完成的删除结果。
 */
async function writeAudit(event) {
  try {
    await auditLog.append(event)
    return true
  } catch {
    return false
  }
}

/**
 * 注册永久删除工具。调用方必须明确提供 DELETE，且目标必须是允许目录内的
 * Markdown 普通文件；取消请求后不会再执行删除。
 */
export function apply(ctx) {
  ctx.tools.register(
    defineTool({
      name: "delete_note",
      description:
        "永久删除允许目录内的 Markdown 笔记。必须提供 confirmation=DELETE，删除前会校验路径和文件类型。",
      parameters: {
        file_path: {
          type: "string",
          required: true,
          description: "要删除的 Markdown 文件绝对路径。",
        },
        confirmation: {
          type: "string",
          required: true,
          description: "危险操作确认值，必须精确填写 DELETE。",
        },
      },
      output: {
        schema: { type: "string" },
        render: (_args, value) => [{ type: "text", text: value }],
      },
      async execute(args, exec) {
        const candidatePath =
          typeof args.file_path === "string" && args.file_path.trim()
            ? path.resolve(args.file_path)
            : null

        try {
          if (exec?.signal?.aborted) {
            throw new DeletePolicyError("CANCELLED", "删除操作已取消")
          }

          const checked = await validateDeletion({
            filePath: args.file_path,
            confirmation: args.confirmation,
          })

          if (exec?.signal?.aborted) {
            throw new DeletePolicyError("CANCELLED", "删除操作已取消")
          }

          await fs.unlink(checked.realPath)
          const auditRecorded = await writeAudit({
            outcome: "success",
            filePath: checked.realPath,
          })

          return formatResult({
            ok: true,
            deleted: true,
            fileName: path.basename(checked.realPath),
            filePath: checked.realPath.replaceAll("\\", "/"),
            auditRecorded,
          })
        } catch (error) {
          const reasonCode = error?.code ?? "DELETE_FAILED"
          const auditRecorded = await writeAudit({
            outcome: "failure",
            filePath: candidatePath,
            reasonCode,
          })

          return formatResult({
            ...JSON.parse(formatError(error)),
            auditRecorded,
          })
        }
      },
    }),
  )
}

export { REQUIRED_CONFIRMATION }
