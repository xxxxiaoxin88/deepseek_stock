import { createHash } from "node:crypto"
import fs from "node:fs/promises"
import os from "node:os"
import path from "node:path"

/**
 * 解析审计日志路径。日志放在 DSH home 下，不写进插件包。
 */
export function resolveAuditLogPath(env = process.env) {
  if (env.DSH_NOTE_DELETE_AUDIT_LOG?.trim()) {
    return path.resolve(env.DSH_NOTE_DELETE_AUDIT_LOG.trim())
  }

  const dshHome = env.DSH_HOME?.trim() || path.join(os.homedir(), ".dsh")
  return path.join(
    dshHome,
    "plugin-data",
    "note-delete",
    "delete-audit.jsonl",
  )
}

/**
 * 对完整路径生成短指纹。审计日志通过指纹关联操作，但不保存敏感完整路径。
 */
export function fingerprintPath(filePath) {
  return createHash("sha256").update(path.resolve(filePath)).digest("hex").slice(0, 24)
}

/**
 * 以 JSON Lines 追加审计记录。调用方只传允许记录的字段，避免确认文本、
 * 文件内容或其他敏感值进入日志。
 */
export class AuditLog {
  constructor(options = {}) {
    this.filePath = path.resolve(
      options.filePath ?? resolveAuditLogPath(options.env),
    )
  }

  async append(event) {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true })

    const record = {
      timestamp: new Date().toISOString(),
      action: "delete_note",
      outcome: event.outcome,
      pathHash: event.filePath ? fingerprintPath(event.filePath) : null,
      reasonCode: event.reasonCode ?? null,
    }

    await fs.appendFile(this.filePath, `${JSON.stringify(record)}\n`, "utf8")
  }
}
