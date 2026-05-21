import type { Completion, CompletionContext, CompletionSource } from "@codemirror/autocomplete";
import { EditorSelection } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import hljs from "highlight.js";

const PREFERRED_LANGUAGES = [
  "plaintext",
  "bash",
  "shell",
  "powershell",
  "javascript",
  "typescript",
  "jsx",
  "tsx",
  "json",
  "yaml",
  "toml",
  "ini",
  "markdown",
  "html",
  "xml",
  "css",
  "scss",
  "less",
  "sql",
  "python",
  "java",
  "kotlin",
  "go",
  "rust",
  "c",
  "cpp",
  "csharp",
  "php",
  "ruby",
  "swift",
  "dart",
  "lua",
  "r",
  "dockerfile",
  "nginx",
  "diff",
];

const LANGUAGE_ALIASES: Array<{ label: string; apply: string; detail: string }> = [
  { label: "js", apply: "javascript", detail: "alias → javascript" },
  { label: "ts", apply: "typescript", detail: "alias → typescript" },
  { label: "md", apply: "markdown", detail: "alias → markdown" },
  { label: "py", apply: "python", detail: "alias → python" },
  { label: "rb", apply: "ruby", detail: "alias → ruby" },
  { label: "sh", apply: "bash", detail: "alias → bash" },
  { label: "ps1", apply: "powershell", detail: "alias → powershell" },
  { label: "yml", apply: "yaml", detail: "alias → yaml" },
  { label: "rs", apply: "rust", detail: "alias → rust" },
  { label: "cs", apply: "csharp", detail: "alias → csharp" },
  { label: "kt", apply: "kotlin", detail: "alias → kotlin" },
];

const SPECIAL_BLOCKS: Completion[] = [
  {
    label: "mermaid",
    type: "keyword",
    detail: "diagram",
    info: "Mermaid 图表代码块",
  },
  {
    label: "echarts",
    type: "keyword",
    detail: "chart",
    info: "ECharts 图表配置代码块",
  },
];

function uniqueLanguages() {
  const available = hljs.listLanguages();
  const merged = new Set<string>([...PREFERRED_LANGUAGES, ...available]);
  return [...merged];
}

export function applyCodeFenceLanguageCompletion(
  view: EditorView,
  from: number,
  to: number,
  language: string,
) {
  const line = view.state.doc.lineAt(from);
  const nextLineNumber = line.number + 1;
  const hasNextLine = nextLineNumber <= view.state.doc.lines;
  const nextLine = hasNextLine ? view.state.doc.line(nextLineNumber) : null;
  const alreadyClosed = nextLine?.text === "```";

  if (alreadyClosed) {
    view.dispatch({
      changes: { from, to, insert: language },
      selection: EditorSelection.cursor(from + language.length),
    });
    return;
  }

  const closingFenceBlock = `${language}\n\n\`\`\``;
  view.dispatch({
    changes: { from, to, insert: closingFenceBlock },
    selection: EditorSelection.cursor(from + language.length + 1),
  });
}

export function buildCodeFenceLanguageOptions(): Completion[] {
  const base = uniqueLanguages().map<Completion>((language) => ({
    label: language,
    type: "keyword",
    detail: "code fence",
    info: `插入 \`\`\`${language}`,
    apply(view, completion, from, to) {
      applyCodeFenceLanguageCompletion(view, from, to, String(completion.label));
    },
  }));

  const aliases = LANGUAGE_ALIASES.map<Completion>((item) => ({
    label: item.label,
    type: "keyword",
    detail: item.detail,
    info: `输入 ${item.label}，插入 ${item.apply}`,
    apply(view, _completion, from, to) {
      applyCodeFenceLanguageCompletion(view, from, to, item.apply);
    },
  }));

  return [
    ...SPECIAL_BLOCKS.map((item) => ({
      ...item,
      apply(view: EditorView, completion: Completion, from: number, to: number) {
        applyCodeFenceLanguageCompletion(view, from, to, String(completion.label));
      },
    })),
    ...aliases,
    ...base,
  ];
}

export function detectCodeFenceLanguagePrefix(text: string) {
  const match = /^```([A-Za-z0-9_+#.-]*)$/.exec(text);
  if (!match) return null;
  return {
    fromOffset: 3,
    typed: match[1],
  };
}

const codeFenceLanguageOptions = buildCodeFenceLanguageOptions();

export const markdownCompletions: CompletionSource = (context: CompletionContext) => {
  const line = context.state.doc.lineAt(context.pos);
  const beforeCursor = line.text.slice(0, context.pos - line.from);
  const detected = detectCodeFenceLanguagePrefix(beforeCursor);

  if (!detected) return null;
  if (!context.explicit && detected.typed.length === 0) {
    return {
      from: line.from + detected.fromOffset,
      options: codeFenceLanguageOptions,
      validFor: /^[A-Za-z0-9_+#.-]*$/,
    };
  }

  return {
    from: line.from + detected.fromOffset,
    options: codeFenceLanguageOptions,
    validFor: /^[A-Za-z0-9_+#.-]*$/,
  };
};
