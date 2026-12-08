# DSH Markdown Analyzer

一个独立的 DSH 插件包，用于读取本地 Markdown 笔记并返回：

- 标题：优先读取 YAML frontmatter 的 `title`，否则读取第一个一级标题。
- 围栏代码块数量：支持反引号和波浪线代码围栏。
- 待办事项统计：总数、已完成数和未完成数。
- 正文摘要：取代码块以外的第一段正文，并按指定长度截断。

## 本地安装

在 `D:\deepseek\deepseek-harness` 下执行：

```powershell
pnpm dsh plugin --profile web add link:D:/deepseek/deepseek-harness/markdown-analyzer
```

然后重新启动 Web：

```powershell
pnpm dsh web
```

## 工具参数

```text
analyze_markdown
  file_path       必填，Markdown 文件绝对路径
  summary_length  可选，默认 160，范围 20 到 1000
```

默认只允许读取 `D:\deepseek` 下的文件。如果确需调整，可在启动 DSH 前设置：

```powershell
$env:MARKDOWN_ANALYZER_ALLOWED_ROOT = "D:\notes"
pnpm dsh web
```

## 测试

解析器使用 Node.js 内置测试运行器：

```powershell
pnpm test
```

## 打包内容

`package.json` 的 `files` 字段只包含运行时入口、解析器、Cordis patch 和说明文档。执行打包后应确保 `index.js`、`markdown.js` 与 `cordis.patch.yml` 都在压缩包内。
