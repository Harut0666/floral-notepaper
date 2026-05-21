import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, type CSSProperties } from "react";
import { acceptCompletion, completionStatus } from "@codemirror/autocomplete";
import { EditorSelection } from "@codemirror/state";
import { undo } from "@codemirror/commands";
import { EditorView } from "@codemirror/view";
import { Emoji, ExportPDF, Mark } from "@vavt/rt-extension";
import "@vavt/rt-extension/lib/asset/style.css";
import { MdEditor, type ExposeParam } from "md-editor-rt";
import "md-editor-rt/lib/style.css";
import "katex/dist/katex.min.css";
import type { MarkdownCodeTheme, MarkdownPreviewTheme } from "../settings/types";
import {
  applyMarkdownHighlightTheme,
  defaultMarkdownCodeTheme,
  defaultMarkdownPreviewTheme,
  ensureMarkdownRuntimeConfigured,
} from "./markdownRuntime";
import { markdownCompletions } from "./markdownCompletions";
import { useMarkdownTheme } from "./useMarkdownTheme";

const directExecActions = [
  "flow",
  "sequence",
  "gantt",
  "class",
  "state",
  "pie",
  "relationship",
  "journey",
  "prettier",
] as const;

type DirectExecAction = (typeof directExecActions)[number];

export type FormatAction =
  | "bold"
  | "underline"
  | "italic"
  | "strikeThrough"
  | "heading"
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "h5"
  | "h6"
  | "hr"
  | "ul"
  | "ol"
  | "task"
  | "codeRow"
  | "code"
  | "link"
  | "image"
  | "table"
  | "quote"
  | "sub"
  | "sup"
  | "mermaid"
  | "echarts"
  | "flow"
  | "sequence"
  | "gantt"
  | "class"
  | "state"
  | "pie"
  | "relationship"
  | "journey"
  | "inlineMath"
  | "blockMath"
  | "prettier";

export interface MarkdownEditorHandle {
  focus: () => void;
  undo: () => boolean;
  insert: ExposeParam["insert"];
  applyFormat: (action: FormatAction) => boolean;
}

interface MarkdownEditorProps {
  value: string;
  fontSize?: number;
  disabled?: boolean;
  toolbarMode?: "none" | "official";
  viewMode?: "edit" | "split";
  previewTheme?: MarkdownPreviewTheme;
  codeTheme?: MarkdownCodeTheme;
  onChange: (value: string) => void;
}

interface FormatTransform {
  value: string;
  selectionStart: number;
  selectionEnd: number;
}

export function applyFormatToText(
  value: string,
  selectionStart: number,
  selectionEnd: number,
  action: FormatAction,
): FormatTransform {
  const selected = value.slice(selectionStart, selectionEnd);
  const before = value.slice(0, selectionStart);
  const after = value.slice(selectionEnd);

  const lineStart = before.lastIndexOf("\n") + 1;
  const currentLine = before.slice(lineStart);

  let result: string;
  let nextSelectionStart: number;
  let nextSelectionEnd: number;

  switch (action) {
    case "bold": {
      const wrapped = `**${selected || "粗体文本"}**`;
      result = before + wrapped + after;
      nextSelectionStart = selectionStart + 2;
      nextSelectionEnd = nextSelectionStart + (selected || "粗体文本").length;
      break;
    }
    case "underline": {
      const wrapped = `<u>${selected || "下划线文本"}</u>`;
      result = before + wrapped + after;
      nextSelectionStart = selectionStart + 3;
      nextSelectionEnd = nextSelectionStart + (selected || "下划线文本").length;
      break;
    }
    case "italic": {
      const wrapped = `*${selected || "斜体文本"}*`;
      result = before + wrapped + after;
      nextSelectionStart = selectionStart + 1;
      nextSelectionEnd = nextSelectionStart + (selected || "斜体文本").length;
      break;
    }
    case "strikeThrough": {
      const wrapped = `~~${selected || "删除线文本"}~~`;
      result = before + wrapped + after;
      nextSelectionStart = selectionStart + 2;
      nextSelectionEnd = nextSelectionStart + (selected || "删除线文本").length;
      break;
    }
    case "heading": {
      const prefix = currentLine.match(/^(#{1,5})\s/);
      if (prefix) {
        const newLevel = prefix[1].length < 5 ? "#".repeat(prefix[1].length + 1) : "#";
        const beforeLine = value.slice(0, lineStart);
        const afterPrefix = value.slice(lineStart + prefix[0].length);
        result = beforeLine + newLevel + " " + afterPrefix;
        const offset = newLevel.length + 1 - prefix[0].length;
        nextSelectionStart = selectionStart + offset;
        nextSelectionEnd = selectionEnd + offset;
      } else if (currentLine.length > 0 && selectionStart === selectionEnd) {
        result = value.slice(0, lineStart) + "## " + value.slice(lineStart);
        nextSelectionStart = selectionStart + 3;
        nextSelectionEnd = nextSelectionStart;
      } else if (selected) {
        result = before + `## ${selected}` + after;
        nextSelectionStart = selectionStart + 3;
        nextSelectionEnd = nextSelectionStart + selected.length;
      } else {
        result = before + "## 标题" + after;
        nextSelectionStart = selectionStart + 3;
        nextSelectionEnd = nextSelectionStart + 2;
      }
      break;
    }
    case "h1":
    case "h2":
    case "h3":
    case "h4":
    case "h5":
    case "h6": {
      const level = Number(action.slice(1));
      const prefix = `${"#".repeat(level)} `;
      result = before + prefix + (selected || `标题 ${level}`) + after;
      nextSelectionStart = selectionStart + prefix.length;
      nextSelectionEnd = nextSelectionStart + (selected || `标题 ${level}`).length;
      break;
    }
    case "hr": {
      const newlineBefore = before.endsWith("\n") || before === "" ? "" : "\n";
      const newlineAfter = after.startsWith("\n") || after === "" ? "" : "\n";
      result = before + `${newlineBefore}---${newlineAfter}` + after;
      nextSelectionStart = before.length + newlineBefore.length + 3;
      nextSelectionEnd = nextSelectionStart;
      break;
    }
    case "ul": {
      if (selected.includes("\n")) {
        const lines = selected.split("\n").map((line) => `- ${line}`).join("\n");
        result = before + lines + after;
        nextSelectionStart = selectionStart;
        nextSelectionEnd = selectionStart + lines.length;
      } else {
        const item = `- ${selected || "列表项"}`;
        result = before + item + after;
        nextSelectionStart = selectionStart + 2;
        nextSelectionEnd = nextSelectionStart + (selected || "列表项").length;
      }
      break;
    }
    case "ol": {
      if (selected.includes("\n")) {
        const lines = selected.split("\n").map((line, index) => `${index + 1}. ${line}`).join("\n");
        result = before + lines + after;
        nextSelectionStart = selectionStart;
        nextSelectionEnd = selectionStart + lines.length;
      } else {
        const item = `1. ${selected || "列表项"}`;
        result = before + item + after;
        nextSelectionStart = selectionStart + 3;
        nextSelectionEnd = nextSelectionStart + (selected || "列表项").length;
      }
      break;
    }
    case "task": {
      if (selected.includes("\n")) {
        const lines = selected.split("\n").map((line) => `- [ ] ${line}`).join("\n");
        result = before + lines + after;
        nextSelectionStart = selectionStart;
        nextSelectionEnd = selectionStart + lines.length;
      } else {
        const item = `- [ ] ${selected || "待办事项"}`;
        result = before + item + after;
        nextSelectionStart = selectionStart + 6;
        nextSelectionEnd = nextSelectionStart + (selected || "待办事项").length;
      }
      break;
    }
    case "codeRow": {
      const wrapped = `\`${selected || "行内代码"}\``;
      result = before + wrapped + after;
      nextSelectionStart = selectionStart + 1;
      nextSelectionEnd = nextSelectionStart + (selected || "行内代码").length;
      break;
    }
    case "code": {
      if (selected.includes("\n")) {
        const wrapped = `\`\`\`\n${selected}\n\`\`\``;
        result = before + wrapped + after;
        nextSelectionStart = selectionStart + 4;
        nextSelectionEnd = nextSelectionStart + selected.length;
      } else {
        const wrapped = `\`${selected || "代码"}\``;
        result = before + wrapped + after;
        nextSelectionStart = selectionStart + 1;
        nextSelectionEnd = nextSelectionStart + (selected || "代码").length;
      }
      break;
    }
    case "link": {
      const text = selected || "链接文本";
      const wrapped = `[${text}](https://example.com)`;
      result = before + wrapped + after;
      nextSelectionStart = selectionStart + text.length + 3;
      nextSelectionEnd = nextSelectionStart + "https://example.com".length;
      break;
    }
    case "image": {
      const alt = selected || "图片描述";
      const wrapped = `![${alt}](https://example.com/image.png)`;
      result = before + wrapped + after;
      nextSelectionStart = selectionStart + alt.length + 4;
      nextSelectionEnd = nextSelectionStart + "https://example.com/image.png".length;
      break;
    }
    case "table": {
      const wrapped = `| 列 1 | 列 2 |\n| --- | --- |\n| 内容 | 内容 |`;
      result = before + wrapped + after;
      nextSelectionStart = selectionStart + 2;
      nextSelectionEnd = nextSelectionStart + 3;
      break;
    }
    case "quote": {
      if (selected.includes("\n")) {
        const lines = selected.split("\n").map((line) => `> ${line}`).join("\n");
        result = before + lines + after;
        nextSelectionStart = selectionStart;
        nextSelectionEnd = selectionStart + lines.length;
      } else {
        const item = `> ${selected || "引用文本"}`;
        result = before + item + after;
        nextSelectionStart = selectionStart + 2;
        nextSelectionEnd = nextSelectionStart + (selected || "引用文本").length;
      }
      break;
    }
    case "sub": {
      const wrapped = `~${selected || "下标"}~`;
      result = before + wrapped + after;
      nextSelectionStart = selectionStart + 1;
      nextSelectionEnd = nextSelectionStart + (selected || "下标").length;
      break;
    }
    case "sup": {
      const wrapped = `^${selected || "上标"}^`;
      result = before + wrapped + after;
      nextSelectionStart = selectionStart + 1;
      nextSelectionEnd = nextSelectionStart + (selected || "上标").length;
      break;
    }
    case "mermaid": {
      const block = `\`\`\`mermaid\ngraph TD\n  A[开始] --> B[结束]\n\`\`\``;
      result = before + block + after;
      nextSelectionStart = selectionStart + 12;
      nextSelectionEnd = nextSelectionStart + "graph TD\n  A[开始] --> B[结束]".length;
      break;
    }
    case "echarts": {
      const block = `\`\`\`echarts\n{\n  xAxis: { type: 'category', data: ['Mon', 'Tue', 'Wed'] },\n  yAxis: { type: 'value' },\n  series: [{ type: 'bar', data: [120, 200, 150] }]\n}\n\`\`\``;
      result = before + block + after;
      nextSelectionStart = selectionStart + 12;
      nextSelectionEnd =
        nextSelectionStart +
        "{\n  xAxis: { type: 'category', data: ['Mon', 'Tue', 'Wed'] },\n  yAxis: { type: 'value' },\n  series: [{ type: 'bar', data: [120, 200, 150] }]\n}".length;
      break;
    }
    case "flow":
    case "sequence":
    case "gantt":
    case "class":
    case "state":
    case "pie":
    case "relationship":
    case "journey":
    case "prettier": {
      return {
        value,
        selectionStart,
        selectionEnd,
      };
    }
    case "inlineMath": {
      const wrapped = `$${selected || "E=mc^2"}$`;
      result = before + wrapped + after;
      nextSelectionStart = selectionStart + 1;
      nextSelectionEnd = nextSelectionStart + (selected || "E=mc^2").length;
      break;
    }
    case "blockMath": {
      const wrapped = `\n$$\n${selected || "x^2 + y^2 = r^2"}\n$$\n`;
      result = before + wrapped + after;
      nextSelectionStart = selectionStart + 4;
      nextSelectionEnd = nextSelectionStart + (selected || "x^2 + y^2 = r^2").length;
      break;
    }
  }

  return {
    value: result,
    selectionStart: nextSelectionStart,
    selectionEnd: nextSelectionEnd,
  };
}

ensureMarkdownRuntimeConfigured();

const officialToolbarItems = [
  "bold",
  "underline",
  "italic",
  "strikeThrough",
  "-",
  "title",
  "sub",
  "sup",
  "quote",
  "unorderedList",
  "orderedList",
  "task",
  "-",
  "codeRow",
  "code",
  "link",
  "image",
  "table",
  "mermaid",
  "katex",
  "-",
  "revoke",
  "next",
  "=",
  "prettier",
] as const;

export const MarkdownEditor = forwardRef<MarkdownEditorHandle, MarkdownEditorProps>(
  function MarkdownEditor(
    {
      value,
      onChange,
      fontSize = 14,
      disabled = false,
      toolbarMode = "none",
      viewMode = "edit",
      previewTheme = defaultMarkdownPreviewTheme,
      codeTheme = defaultMarkdownCodeTheme,
    },
    ref,
  ) {
    const editorRef = useRef<ExposeParam | null>(null);
    const shellRef = useRef<HTMLDivElement | null>(null);
    const theme = useMarkdownTheme();

    useEffect(() => {
      applyMarkdownHighlightTheme(codeTheme, theme);
    }, [codeTheme, theme]);

    const toolbarExtensions = useMemo(
      () => [
        <Mark key="toolbar-mark" title="Mark" />,
        <Emoji key="toolbar-emoji" title="Emoji" />,
        <ExportPDF
          key="toolbar-export-pdf"
          title="PDF"
          modalTitle="导出为 PDF"
          exportBtnText="导出"
          value={value}
          theme={theme}
          language="zh-CN"
          previewTheme={previewTheme}
          codeTheme={codeTheme}
          noMermaid={false}
          noEcharts={false}
        />,
      ],
      [codeTheme, previewTheme, theme, value],
    );

    const shellStyle = useMemo(
      () =>
        ({
          "--floral-editor-font-size": `${fontSize}px`,
          "--md-color": "var(--color-ink-soft)",
          "--md-hover-color": "var(--color-ink)",
          "--md-bk-color": "transparent",
          "--md-bk-color-outstand": "color-mix(in srgb, var(--color-paper-warm) 85%, transparent)",
          "--md-bk-hover-color": "color-mix(in srgb, var(--color-paper-warm) 92%, transparent)",
          "--md-border-color": "transparent",
          "--md-border-hover-color": "color-mix(in srgb, var(--color-paper-deep) 55%, transparent)",
          "--md-border-active-color": "color-mix(in srgb, var(--color-bamboo) 45%, transparent)",
        }) as CSSProperties,
      [fontSize],
    );

    useImperativeHandle(
      ref,
      () => ({
        focus() {
          editorRef.current?.focus();
        },
        undo() {
          const view = editorRef.current?.getEditorView();
          if (!view || !view.state.facet(EditorView.editable)) return false;
          return undo(view);
        },
        insert(generate) {
          editorRef.current?.insert(generate);
        },
        applyFormat(action) {
          const directCommands = new Set<DirectExecAction>(directExecActions);

          if (directCommands.has(action as DirectExecAction)) {
            editorRef.current?.execCommand(action as DirectExecAction);
            editorRef.current?.focus();
            return true;
          }

          const view = editorRef.current?.getEditorView();
          if (!view || !view.state.facet(EditorView.editable)) return false;

          const selection = view.state.selection.main;
          const transformed = applyFormatToText(
            view.state.doc.toString(),
            selection.from,
            selection.to,
            action,
          );

          view.dispatch({
            changes: {
              from: 0,
              to: view.state.doc.length,
              insert: transformed.value,
            },
            selection: EditorSelection.single(
              transformed.selectionStart,
              transformed.selectionEnd,
            ),
          });
          editorRef.current?.focus();
          return true;
        },
      }),
      [],
    );

    useEffect(() => {
      const shell = shellRef.current;
      if (!shell) return;

      const repositionAutocomplete = () => {
        const view = editorRef.current?.getEditorView();
        const tooltip = shell.querySelector<HTMLElement>(".cm-tooltip-autocomplete");
        if (
          !view ||
          !tooltip ||
          tooltip.dataset.floralPinned === "below" ||
          !tooltip.classList.contains("cm-tooltip-above")
        ) {
          return;
        }

        const cursor = view.coordsAtPos(view.state.selection.main.head);
        if (!cursor) return;

        tooltip.classList.remove("cm-tooltip-above");
        tooltip.classList.add("cm-tooltip-below");
        tooltip.style.top = `${cursor.bottom + 8}px`;
        tooltip.style.bottom = "auto";
        tooltip.dataset.floralPinned = "below";
      };

      const observer = new MutationObserver((mutations) => {
        const addedTooltip = mutations.some((mutation) =>
          [...mutation.addedNodes].some(
            (node) =>
              node instanceof HTMLElement &&
              (node.matches(".cm-tooltip-autocomplete") ||
                node.querySelector?.(".cm-tooltip-autocomplete")),
          ),
        );

        if (addedTooltip) {
          requestAnimationFrame(() => {
            requestAnimationFrame(repositionAutocomplete);
          });
        }
      });

      observer.observe(shell, {
        childList: true,
        subtree: true,
      });

      return () => observer.disconnect();
    }, []);

    useEffect(() => {
      let cancelled = false;

      const installDomHandlers = () => {
        const editor = editorRef.current;
        if (!editor) {
          if (!cancelled) {
            requestAnimationFrame(installDomHandlers);
          }
          return;
        }

        editor.domEventHandlers({
          keydown(event, view) {
            if (event.key !== "Tab") return false;
            if (completionStatus(view.state) !== "active") return false;

            event.preventDefault();
            return acceptCompletion(view);
          },
        });
      };

      installDomHandlers();

      return () => {
        cancelled = true;
        editorRef.current?.domEventHandlers({});
      };
    }, []);

    return (
      <div
        ref={shellRef}
        className={[
          "floral-md-editor-reset h-full w-full overflow-hidden rounded-2xl font-mono",
          "[&_.md-editor]:h-full [&_.md-editor]:rounded-2xl [&_.md-editor]:bg-transparent [&_.md-editor]:border-none",
          "[&_.md-editor]:[--md-bk-color:transparent] [&_.md-editor]:[--md-bk-color-outstand:color-mix(in_srgb,var(--color-paper-warm)_85%,transparent)] [&_.md-editor]:[--md-bk-hover-color:color-mix(in_srgb,var(--color-paper-warm)_92%,transparent)]",
          "[&_.md-editor]:[--md-border-color:transparent] [&_.md-editor]:[--md-border-hover-color:color-mix(in_srgb,var(--color-paper-deep)_55%,transparent)] [&_.md-editor]:[--md-border-active-color:color-mix(in_srgb,var(--color-bamboo)_45%,transparent)]",
          "[&_.md-editor]:[--md-color:var(--color-ink-soft)] [&_.md-editor]:[--md-hover-color:var(--color-ink)]",
          "[&_.md-editor-toolbar-wrapper]:overflow-x-auto [&_.md-editor-toolbar-wrapper]:overflow-y-hidden [&_.md-editor-toolbar-wrapper]:scroll-smooth",
          "[&_.md-editor-toolbar]:min-w-max [&_.md-editor-toolbar]:flex-nowrap [&_.md-editor-toolbar]:items-center [&_.md-editor-toolbar]:gap-1.5 [&_.md-editor-toolbar]:whitespace-nowrap",
          "[&_.md-editor-toolbar-left]:min-w-max [&_.md-editor-toolbar-left]:flex-nowrap [&_.md-editor-toolbar-left]:items-center [&_.md-editor-toolbar-left]:gap-1 [&_.md-editor-toolbar-left]:whitespace-nowrap",
          "[&_.md-editor-toolbar-right]:shrink-0 [&_.md-editor-toolbar-right]:flex-nowrap [&_.md-editor-toolbar-right]:items-center [&_.md-editor-toolbar-right]:gap-1",
          "[&_.md-editor-content]:h-full [&_.md-editor-content]:bg-inherit [&_.md-editor-content-wrapper]:h-full [&_.md-editor-content-wrapper]:bg-inherit [&_.md-editor-input-wrapper]:h-full [&_.md-editor-input-wrapper]:w-full [&_.md-editor-input-wrapper]:bg-inherit",
          "[&_.md-editor-preview-wrapper]:h-full [&_.md-editor-preview-wrapper]:bg-inherit [&_.md-editor-preview-wrapper]:overflow-y-auto",
          "[&_.md-editor-preview]:min-h-full [&_.md-editor-preview]:bg-inherit [&_.md-editor-preview]:px-6 [&_.md-editor-preview]:py-4 [&_.md-editor-preview]:text-[length:var(--floral-editor-font-size)] [&_.md-editor-preview]:leading-[1.9]",
          "[&_.md-editor-input]:bg-inherit [&_.md-editor-input]:text-[var(--color-ink-soft)] [&_.md-editor-resize-operate]:bg-transparent",
          "[&_.cm-editor]:bg-transparent [&_.cm-editor]:text-[length:var(--floral-editor-font-size)]",
          "[&_.cm-scroller]:font-mono [&_.cm-scroller]:leading-[1.9] [&_.cm-scroller]:text-[var(--color-ink-soft)]",
          "[&_.cm-content[contenteditable=true]]:!m-0 [&_.cm-content[contenteditable=true]]:min-h-full",
          "[&_.cm-line]:px-0 [&_.cm-gutters]:hidden",
          "[&_.cm-tooltip]:rounded-xl [&_.cm-tooltip]:border [&_.cm-tooltip]:border-paper-deep/40 [&_.cm-tooltip]:bg-cloud/95 [&_.cm-tooltip]:backdrop-blur-md",
          disabled ? "opacity-60" : "",
        ].join(" ")}
        style={shellStyle}
      >
        <style>
          {`
            .floral-md-editor-reset,
            .floral-md-editor-reset .md-editor,
            .floral-md-editor-reset .md-editor-content,
            .floral-md-editor-reset .md-editor-content-wrapper,
            .floral-md-editor-reset .md-editor-input-wrapper,
            .floral-md-editor-reset .md-editor-input,
            .floral-md-editor-reset .cm-editor,
            .floral-md-editor-reset .cm-scroller,
            .floral-md-editor-reset .cm-gutters,
            .floral-md-editor-reset .cm-activeLine,
            .floral-md-editor-reset .cm-activeLineGutter {
              background: transparent !important;
              background-color: transparent !important;
              background-image: none !important;
            }

            .floral-md-editor-reset .md-editor,
            .floral-md-editor-reset .md-editor-dark {
              --md-bk-color: transparent !important;
              --md-bk-color-outstand: color-mix(in srgb, var(--color-paper-warm) 85%, transparent) !important;
              --md-bk-hover-color: color-mix(in srgb, var(--color-paper-warm) 92%, transparent) !important;
              --md-border-color: transparent !important;
              --md-border-hover-color: color-mix(in srgb, var(--color-paper-deep) 55%, transparent) !important;
              --md-border-active-color: color-mix(in srgb, var(--color-bamboo) 45%, transparent) !important;
              --md-color: var(--color-ink-soft) !important;
              --md-hover-color: var(--color-ink) !important;
            }

            .floral-md-editor-reset .md-editor-dropdown-overlay {
              border: 1px solid color-mix(in srgb, var(--color-paper-deep) 28%, transparent);
              border-radius: 12px;
              background: color-mix(in srgb, var(--color-cloud) 94%, transparent);
              box-shadow: 0 12px 28px rgba(45, 54, 38, 0.12);
              backdrop-filter: blur(14px);
              padding: 6px;
            }

            .floral-md-editor-reset .md-editor-menu-item {
              border-radius: 8px;
              color: var(--color-ink-soft);
              transition: background-color 160ms ease, color 160ms ease;
            }

            .floral-md-editor-reset .md-editor-menu-item:hover,
            .floral-md-editor-reset .md-editor-menu-item:focus,
            .floral-md-editor-reset .md-editor-menu-item-active {
              background: color-mix(in srgb, var(--color-paper-warm) 92%, transparent) !important;
              color: var(--color-ink) !important;
              outline: none;
            }
          `}
        </style>
        <MdEditor
          ref={editorRef}
          value={value}
          onChange={onChange}
          completions={[markdownCompletions]}
          theme={theme}
          preview={viewMode === "split"}
          placeholder="开始写作……"
          toolbars={toolbarMode === "official" ? [...officialToolbarItems] : []}
          defToolbars={toolbarMode === "official" ? toolbarExtensions : []}
          footers={[]}
          noPrettier={false}
          noMermaid={false}
          noEcharts={false}
          noKatex={false}
          autoFocus={false}
          disabled={disabled}
          readOnly={disabled}
          previewTheme={previewTheme}
          codeTheme={codeTheme}
          inputBoxWidth={viewMode === "split" ? "50%" : "100%"}
          style={{ height: "100%" }}
        />
      </div>
    );
  },
);
