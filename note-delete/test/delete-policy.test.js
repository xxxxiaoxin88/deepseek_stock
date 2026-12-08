import assert from "node:assert/strict"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import test from "node:test"
import {
  DeletePolicyError,
  validateDeletion,
} from "../delete-policy.js"

async function createFixture(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), "dsh-note-delete-"))
  t.after(async () => {
    await rm(root, { recursive: true, force: true })
  })

  const filePath = path.join(root, "note.md")
  await writeFile(filePath, "# Note\n", "utf8")
  return { root, filePath }
}

test("确认信息和 Markdown 文件均有效时允许删除", async (t) => {
  const { root, filePath } = await createFixture(t)
  const result = await validateDeletion({
    filePath,
    confirmation: "DELETE",
    allowedRoot: root,
  })

  assert.equal(result.realPath, filePath)
})

test("缺少精确确认文本时拒绝删除", async (t) => {
  const { root, filePath } = await createFixture(t)

  await assert.rejects(
    () =>
      validateDeletion({
        filePath,
        confirmation: "delete",
        allowedRoot: root,
      }),
    (error) =>
      error instanceof DeletePolicyError &&
      error.code === "CONFIRMATION_REQUIRED",
  )
})

test("允许目录之外的文件不能删除", async (t) => {
  const { root, filePath } = await createFixture(t)
  const allowedRoot = path.join(root, "allowed")

  await assert.rejects(
    () =>
      validateDeletion({
        filePath,
        confirmation: "DELETE",
        allowedRoot,
      }),
    (error) =>
      error instanceof DeletePolicyError &&
      error.code === "OUTSIDE_ALLOWED_ROOT",
  )
})

test("非 Markdown 文件不能删除", async (t) => {
  const { root } = await createFixture(t)
  const textPath = path.join(root, "note.txt")
  await writeFile(textPath, "not markdown", "utf8")

  await assert.rejects(
    () =>
      validateDeletion({
        filePath: textPath,
        confirmation: "DELETE",
        allowedRoot: root,
      }),
    (error) =>
      error instanceof DeletePolicyError &&
      error.code === "INVALID_FILE_TYPE",
  )
})
