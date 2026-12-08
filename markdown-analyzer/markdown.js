/**
 * Markdown 分析辅助函数，不依赖 DSH 和文件系统。
 * 保持该模块为纯函数，便于直接测试解析行为。
 */

const MAX_SUMMARY_LENGTH = 1000
const MIN_SUMMARY_LENGTH = 20

/**
 * 读取可选的 YAML frontmatter，并将其从正文中移除。
 * 这里只解析常用的 `title` 字段，其他 frontmatter 内容保持原样。
 */
function splitFrontmatter(markdown) {
  const match = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(markdown)
  if (match === null) {
    return { body: markdown, title: null }
  }

  const titleMatch = /^title\s*:\s*(?:"([^"]*)"|'([^']*)'|(.+?))\s*$/m.exec(match[1])
  const rawTitle = titleMatch?.[1] ?? titleMatch?.[2] ?? titleMatch?.[3] ?? null
  const title = rawTitle?.trim() || null

  return {
    body: markdown.slice(match[0].length),
    title,
  }
}

/**
 * 查找第一个一级标题；当 frontmatter 没有 title 时使用它作为文档标题。
 */
function findFirstH1(body) {
  const match = /^\s{0,3}#\s+(.+?)\s*#*\s*$/m.exec(body)
  return match?.[1]?.trim() || null
}

/**
 * 通过跟踪开始和结束围栏标记来统计围栏代码块。
 * 同时支持反引号和波浪线围栏，并允许围栏长度不同。
 */
function countFencedCodeBlocks(lines) {
  let openFenceCharacter = null
  let count = 0

  for (const line of lines) {
    const match = /^\s{0,3}(`{3,}|~{3,})(.*)$/.exec(line)
    if (match === null) continue

    const marker = match[1]
    const markerCharacter = marker[0]

    if (openFenceCharacter === null) {
      openFenceCharacter = markerCharacter
      count += 1
      continue
    }

    if (markerCharacter === openFenceCharacter) {
      openFenceCharacter = null
    }
  }

  return count
}

/**
 * 统计 GitHub 风格的任务列表，并分别计算已完成和未完成数量。
 */
function countTodos(lines) {
  let completed = 0
  let pending = 0
  let openFenceCharacter = null

  for (const line of lines) {
    const fenceMatch = /^\s{0,3}(`{3,}|~{3,})(.*)$/.exec(line)
    if (fenceMatch !== null) {
      if (openFenceCharacter === null) {
        openFenceCharacter = fenceMatch[1][0]
      } else if (fenceMatch[1][0] === openFenceCharacter) {
        openFenceCharacter = null
      }
      continue
    }

    if (openFenceCharacter !== null) continue

    const match = /^\s{0,3}[-*+]\s+\[([ xX])\]\s*.*$/.exec(line)
    if (match === null) continue

    if (match[1].toLowerCase() === "x") {
      completed += 1
    } else {
      pending += 1
    }
  }

  return {
    total: completed + pending,
    completed,
    pending,
  }
}

/**
 * 收集普通正文段落，同时忽略标题、列表、引用、表格、HTML、图片和围栏代码。
 * 第一段有效正文会作为摘要。
 */
function collectProseParagraphs(lines) {
  const paragraphs = []
  let current = []
  let openFenceCharacter = null

  const flush = () => {
    if (current.length === 0) return
    paragraphs.push(current.join(" ").replace(/\s+/g, " ").trim())
    current = []
  }

  for (const line of lines) {
    const fenceMatch = /^\s{0,3}(`{3,}|~{3,})(.*)$/.exec(line)
    if (fenceMatch !== null) {
      if (openFenceCharacter === null) {
        flush()
        openFenceCharacter = fenceMatch[1][0]
      } else if (fenceMatch[1][0] === openFenceCharacter) {
        openFenceCharacter = null
      }
      continue
    }

    if (openFenceCharacter !== null) continue

    const trimmed = line.trim()
    if (trimmed.length === 0) {
      flush()
      continue
    }

    const isNonProse =
      /^#{1,6}\s+/.test(trimmed) ||
      /^[-*+]\s+/.test(trimmed) ||
      /^\d+[.)]\s+/.test(trimmed) ||
      /^>/.test(trimmed) ||
      /^\|/.test(trimmed) ||
      /^</.test(trimmed) ||
      /^!\[/.test(trimmed) ||
      /^(-{3,}|\*{3,}|_{3,})$/.test(trimmed) ||
      /^\[[^\]]+\]:\s+/.test(trimmed)

    if (isNonProse) {
      flush()
      continue
    }

    current.push(trimmed)
  }

  flush()
  return paragraphs
}

/**
 * 生成单行摘要，并按 Unicode 码点而不是 UTF-16 单元截断，
 * 从而保证中文字符的数量计算正确。
 */
function buildSummary(lines, maxLength) {
  const summary = collectProseParagraphs(lines)[0] ?? ""
  const characters = [...summary]

  if (characters.length <= maxLength) return summary
  return `${characters.slice(0, maxLength).join("").trimEnd()}…`
}

/**
 * 分析 Markdown 文本，并返回字段稳定、便于 JSON 序列化的结果。
 *
 * @param {string} markdown Markdown 源文本。
 * @param {{ summaryLength?: number }} [options] 摘要的最大字符数。
 */
export function analyzeMarkdown(markdown, options = {}) {
  if (typeof markdown !== "string") {
    throw new TypeError("markdown must be a string")
  }

  const summaryLength = options.summaryLength ?? 160
  if (
    !Number.isInteger(summaryLength) ||
    summaryLength < MIN_SUMMARY_LENGTH ||
    summaryLength > MAX_SUMMARY_LENGTH
  ) {
    throw new RangeError(
      `summaryLength must be an integer between ${MIN_SUMMARY_LENGTH} and ${MAX_SUMMARY_LENGTH}`,
    )
  }

  const normalized = markdown.replace(/\r\n?/g, "\n")
  const frontmatter = splitFrontmatter(normalized)
  const lines = frontmatter.body.split("\n")
  const title = frontmatter.title ?? findFirstH1(frontmatter.body)

  return {
    title,
    codeBlocks: countFencedCodeBlocks(lines),
    todos: countTodos(lines),
    summary: buildSummary(lines, summaryLength),
  }
}
