import assert from "node:assert/strict"
import test from "node:test"
import { analyzeMarkdown } from "../markdown.js"

test("extracts a heading, fenced code blocks, todos, and the first prose paragraph", () => {
  const markdown = `# 项目笔记

这是第一段正文，用来生成摘要。

第二段不会被选为摘要。

\`\`\`js
console.log("one")
\`\`\`

\`\`\`
plain text
\`\`\`

- [ ] 编写接口
- [x] 创建目录
`

  assert.deepEqual(analyzeMarkdown(markdown), {
    title: "项目笔记",
    codeBlocks: 2,
    todos: {
      total: 2,
      completed: 1,
      pending: 1,
    },
    summary: "这是第一段正文，用来生成摘要。",
  })
})

test("prefers a frontmatter title and still handles a document without an H1", () => {
  const markdown = `---
title: "发布计划"
---

这是一份没有一级标题的发布计划。
`

  const result = analyzeMarkdown(markdown)
  assert.equal(result.title, "发布计划")
  assert.equal(result.summary, "这是一份没有一级标题的发布计划。")
})

test("returns null when the document has no title", () => {
  const result = analyzeMarkdown("只有正文，没有标题。\n")
  assert.equal(result.title, null)
})

test("does not count task markers or prose inside fenced code", () => {
  const markdown = `# 代码示例

\`\`\`md
- [ ] 这行位于代码块内
这段文字也不应该成为摘要。
\`\`\`

- [X] 真实待办

真正的正文摘要。`

  assert.deepEqual(analyzeMarkdown(markdown), {
    title: "代码示例",
    codeBlocks: 1,
    todos: {
      total: 1,
      completed: 1,
      pending: 0,
    },
    summary: "真正的正文摘要。",
  })
})

test("truncates the summary by Unicode characters", () => {
  const result = analyzeMarkdown(
    "这是用于验证摘要截断行为的一段中文正文，它应该被正确截断。",
    { summaryLength: 20 },
  )

  assert.equal(result.summary, "这是用于验证摘要截断行为的一段中文正文，…")
})

test("rejects an invalid summary length", () => {
  assert.throws(
    () => analyzeMarkdown("正文", { summaryLength: 10 }),
    /summaryLength must be an integer between 20 and 1000/,
  )
})
