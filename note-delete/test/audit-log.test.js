import assert from "node:assert/strict"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import test from "node:test"
import { AuditLog, fingerprintPath } from "../audit-log.js"

test("审计日志保存路径指纹但不包含完整路径", async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "dsh-delete-audit-"))
  t.after(async () => {
    await rm(directory, { recursive: true, force: true })
  })

  const logPath = path.join(directory, "audit.jsonl")
  const targetPath = path.join(directory, "private", "secret-note.md")
  const audit = new AuditLog({ filePath: logPath })

  await audit.append({
    outcome: "success",
    filePath: targetPath,
  })

  const content = await readFile(logPath, "utf8")
  const record = JSON.parse(content.trim())

  assert.equal(record.action, "delete_note")
  assert.equal(record.outcome, "success")
  assert.equal(record.pathHash, fingerprintPath(targetPath))
  assert.equal(content.includes(targetPath), false)
  assert.equal(content.includes("secret-note.md"), false)
})
