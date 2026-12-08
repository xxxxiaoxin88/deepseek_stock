import fs from "node:fs/promises"
import path from "node:path"

export const REQUIRED_CONFIRMATION = "DELETE"

/**
 * 删除策略错误带有稳定错误码，便于工具层区分参数错误、权限错误和文件错误。
 */
export class DeletePolicyError extends Error {
  constructor(code, message) {
    super(message)
    this.name = "DeletePolicyError"
    this.code = code
  }
}

/**
 * 解析允许删除的根目录。默认限制在 D:\deepseek 下，也可通过环境变量覆盖。
 */
export function resolveAllowedRoot(env = process.env) {
  return path.resolve(
    env.DSH_NOTE_DELETE_ALLOWED_ROOT?.trim() || "D:\\deepseek",
  )
}

/**
 * 通过相对路径检查目标是否仍在根目录内，避免仅比较字符串前缀导致越界。
 */
function isWithinRoot(root, target) {
  const relative = path.relative(root, target)
  return (
    relative === "" ||
    (!relative.startsWith(`..${path.sep}`) &&
      relative !== ".." &&
      !path.isAbsolute(relative))
  )
}

/**
 * 执行删除前的完整校验：确认文本、路径范围、真实路径、文件类型和扩展名。
 * 只有全部通过后才返回规范化路径，实际删除仍由工具入口执行。
 */
export async function validateDeletion(input) {
  if (input.confirmation !== REQUIRED_CONFIRMATION) {
    throw new DeletePolicyError(
      "CONFIRMATION_REQUIRED",
      `必须提供确认参数 confirmation=${REQUIRED_CONFIRMATION}`,
    )
  }

  if (typeof input.filePath !== "string" || input.filePath.trim().length === 0) {
    throw new DeletePolicyError("INVALID_PATH", "file_path 不能为空")
  }

  const allowedRoot = path.resolve(
    input.allowedRoot ?? resolveAllowedRoot(input.env),
  )
  const absolutePath = path.resolve(input.filePath)

  if (!isWithinRoot(allowedRoot, absolutePath)) {
    throw new DeletePolicyError(
      "OUTSIDE_ALLOWED_ROOT",
      `只能删除 ${allowedRoot} 目录下的文件`,
    )
  }

  let realPath
  try {
    realPath = await fs.realpath(absolutePath)
  } catch (error) {
    if (error?.code === "ENOENT") {
      throw new DeletePolicyError(
        "NOT_FOUND",
        `找不到目标文件：${absolutePath}`,
      )
    }
    throw error
  }

  if (!isWithinRoot(allowedRoot, realPath)) {
    throw new DeletePolicyError(
      "OUTSIDE_ALLOWED_ROOT",
      "目标文件通过符号链接指向了允许目录之外",
    )
  }

  const extension = path.extname(realPath).toLowerCase()
  if (extension !== ".md" && extension !== ".markdown") {
    throw new DeletePolicyError(
      "INVALID_FILE_TYPE",
      "只允许删除 .md 或 .markdown 文件",
    )
  }

  const stats = await fs.stat(realPath)
  if (!stats.isFile()) {
    throw new DeletePolicyError("NOT_A_FILE", "删除目标必须是普通文件")
  }

  return {
    allowedRoot,
    absolutePath,
    realPath,
    stats,
  }
}
