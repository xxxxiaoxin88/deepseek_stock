// 1. 移除了 import type { Context } from '@deepseek-ai/cordis'
//    因为 Context 只是一个类型，运行时不需要，纯 JS 里直接删掉
import { defineTool } from "@deepseek-ai/dsh-tools";

export const name = "code-stats";
export const inject = ["tools"];

// 2. 移除了 apply(ctx: Context) 里的 : Context 类型标注
export function apply(ctx) {
  ctx.tools.register(
    defineTool({
      name: "count_code_lines",
      description: "统计代码文本的总行数、非空行数和注释行数",
      parameters: {
        code: {
          type: "string",
          required: true,
          description: "要分析的代码文本",
        },
      },
      output: {
        schema: { type: "string" },
        render: (_args, value) => [{ type: "text", text: value }],
      },
      async execute(args) {
        // 3. 移除了 execute 参数里可能存在的类型标注（如果你写了的话）
        const lines = args.code.split("\n");
        const total = lines.length;
        let nonEmpty = 0;
        let comments = 0;
        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed.length === 0) continue;
          nonEmpty++;
          if (trimmed.startsWith("//") || trimmed.startsWith("#")) comments++;
        }
        return `总行数: ${total}，非空行: ${nonEmpty}，注释行: ${comments}`;
      },
    }),
  );
}
