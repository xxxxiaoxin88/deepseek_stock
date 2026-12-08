# DSH Note Delete

受目录、文件类型和确认参数保护的 Markdown 笔记删除插件。

## 工具

`delete_note`：

- `file_path`：要删除的 Markdown 文件绝对路径。
- `confirmation`：必须精确填写 `DELETE`。

默认只允许删除 `D:\deepseek` 下的 `.md` 或 `.markdown` 普通文件。可通过
`DSH_NOTE_DELETE_ALLOWED_ROOT` 调整根目录。

## 删除行为

校验成功后使用 `fs.unlink` 永久删除文件。审计日志默认写入：

```text
$DSH_HOME/plugin-data/note-delete/delete-audit.jsonl
```

日志只保存路径哈希、操作结果和错误码，不保存完整路径或确认参数。

## 本地安装

```powershell
pnpm dsh plugin --profile web add link:D:/deepseek/deepseek-harness/note-delete
```

## 测试

```powershell
pnpm test
```
