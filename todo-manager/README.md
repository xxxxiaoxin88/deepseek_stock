# DSH Todo Manager

持久化、幂等的 DSH 待办管理插件。

## 工具

- `create_todo`：创建待办，要求提供 `title` 和 `idempotency_key`。
- `complete_todo`：按 `id` 完成待办，重复完成是安全的。
- `list_todos`：按 `all`、`pending` 或 `completed` 查询。

## 数据位置

默认保存到：

```text
$DSH_HOME/plugin-data/todo-manager/todos.json
```

未设置 `DSH_HOME` 时使用 `~/.dsh`。也可以通过 `DSH_TODO_DATA_DIR` 指定独立目录。

## 本地安装

```powershell
pnpm dsh plugin --profile web add link:D:/deepseek/deepseek-harness/todo-manager
```

安装后重新启动：

```powershell
pnpm dsh web
```

## 测试

```powershell
pnpm test
```
