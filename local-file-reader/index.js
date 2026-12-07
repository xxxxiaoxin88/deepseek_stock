import { defineTool } from "@deepseek-ai/dsh-tools";
import fs from "node:fs/promises";
import path from "node:path";

export const name = "local-file-reader";
export const inject = ["tools"];

export function apply(ctx) {
  ctx.tools.register(
    defineTool({
      name: "read_local_file",
      description:
        "读取本地计算机上的文本文件内容。当用户要求查看代码、日志或文本文件时必须调用此工具",
      parameters: {
        file_path: {
          type: "string",
          required: true,
          description: "文件的绝对路径，例如 D:/workspace/test.js",
        },
      },
      output: {
        schema: { type: "string" },
        render: (_args, value) => [{ type: "text", text: value }],
      },
      async execute(args) {
        try {
          const allowedDir = "D:/";
          // 解析成真实绝对路径，统一转正斜杠
          const absolutePath = path.resolve(args.file_path);
          const targetPath = absolutePath.replaceAll("\\", "/");

          if (!targetPath.startsWith(allowedDir)) {
            return `权限拒绝：你只能读取 ${allowedDir} 目录下的文件。`;
          }

          const stats = await fs.stat(absolutePath);

          if (stats.isDirectory()) {
            return `错误：${targetPath} 是一个文件夹，请提供具体文件的路径。`;
          }

          if (stats.size > 1024 * 1024) {
            return `错误：文件过大（${(stats.size / 1024 / 1024).toFixed(2)} MB），为了安全起见，只允许读取小于 1MB 的文件。`;
          }

          const content = await fs.readFile(absolutePath, "utf-8");
          const lines = content.split("\n");
          const totalLines = lines.length;
          const previewLines = lines.slice(0, 100).join("\n");

          let result = `文件路径：${targetPath}\n总行数：${totalLines}\n\n`;
          result += `文件内容预览（前 100 行）：\`\`\`\n${previewLines}\n\`\`\``;

          if (totalLines > 100) {
            result += `\n注意：文件内容过长，已截断。`;
          }

          return result;
        } catch (err) {
          if (err.code === "ENOENT") {
            return `错误：找不到文件 ${args.file_path}，请确认路径是否正确。`;
          }
          if (err.code === "EACCES") {
            return `错误：没有权限读取 ${args.file_path}。`;
          }
          return `读取文件失败：${err.message}`;
        }
      },
    }),
  );
}
