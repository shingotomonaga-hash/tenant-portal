// prompts/*.md を文字列として import する（next.config.ts の turbopack.rules と vitest.config.ts で読み込む）
declare module "*.md" {
  const text: string;
  export default text;
}
