import { forwardRef, useImperativeHandle, useMemo, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import {
  acceptCompletion,
  autocompletion,
  completionStatus,
  type Completion,
  type CompletionContext,
} from "@codemirror/autocomplete";
import { EditorSelection, Prec } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { undo } from "@codemirror/commands";
import { markdown, markdownLanguage, insertNewlineContinueMarkup } from "@codemirror/lang-markdown";
import { languages } from "@codemirror/language-data";

export type FormatAction =
  | "bold"
  | "italic"
  | "heading"
  | "hr"
  | "ul"
  | "ol"
  | "code"
  | "quote"
  | "inlineMath"
  | "blockMath";

export interface MarkdownEditorHandle {
  focus: () => void;
  undo: () => boolean;
  applyFormat: (action: FormatAction) => boolean;
}

interface MarkdownEditorProps {
  value: string;
  fontSize?: number;
  disabled?: boolean;
  onChange: (value: string) => void;
}

interface FormatTransform {
  value: string;
  selectionStart: number;
  selectionEnd: number;
}

interface FencedCodeBlockEnterTransform {
  insert: string;
  selectionOffset: number;
}

interface ExistingFenceContext {
  nextLineText?: string;
  nextNextLineText?: string;
}

// 避免在 ```markdown 代码块内递归启用 Markdown 语言支持，导致输入/渲染状态异常。
const fencedCodeLanguageSupport = languages.filter((language) => language.name !== "Markdown");

const fencedCodeLanguageOptions: Completion[] = Array.from(
  new Map(
    languages.flatMap((language) => {
      const names = Array.from(new Set([language.name, ...language.alias]))
        .map((name) => name.trim())
        .filter(Boolean);

      return names.map((name, index) => [
        name.toLowerCase(),
        {
          label: name,
          type: "keyword",
          detail: index === 0 ? "代码块语言" : `${language.name} 别名`,
          boost: index === 0 ? 100 : 90,
        } satisfies Completion,
      ] as const);
    }),
  ).values(),
).sort((a, b) => a.label.localeCompare(b.label));

function completeFencedCodeLanguage(context: CompletionContext) {
  const line = context.state.doc.lineAt(context.pos);
  const beforeCursor = line.text.slice(0, context.pos - line.from);
  const match = beforeCursor.match(/^\s*(```|~~~)([\w-]*)$/);

  if (!match) return null;

  const typed = match[2].toLowerCase();
  const from = context.pos - match[2].length;
  const options = fencedCodeLanguageOptions.filter((option) =>
    option.label.toLowerCase().startsWith(typed),
  );

  if (!options.length && !context.explicit) return null;

  return {
    from,
    options,
    validFor: /^[\w-]*$/,
  };
}

export function getFencedCodeBlockEnterTransform(
  lineText: string,
  cursorOffset: number,
  existingFenceContext: ExistingFenceContext = {},
): FencedCodeBlockEnterTransform | null {
  const beforeCursor = lineText.slice(0, cursorOffset);
  const afterCursor = lineText.slice(cursorOffset);

  if (afterCursor.trim().length > 0) return null;

  const match = beforeCursor.match(/^(\s*)(```|~~~)(\S+)\s*$/);

  if (!match) return null;

  const [, indent, fence] = match;
  const closingFence = `${indent}${fence}`;
  const nextLine = existingFenceContext.nextLineText?.trim() ?? "";
  const nextNextLine = existingFenceContext.nextNextLineText?.trim() ?? "";

  if (nextLine === fence || nextLine === closingFence.trim()) return null;
  if (nextLine === "" && (nextNextLine === fence || nextNextLine === closingFence.trim())) {
    return null;
  }

  return {
    insert: `\n${indent}\n${indent}${fence}`,
    selectionOffset: indent.length + 1,
  };
}

function insertNewlineInsideFencedCodeBlock(view: EditorView) {
  const selection = view.state.selection.main;

  if (!selection.empty) return false;

  const line = view.state.doc.lineAt(selection.from);
  const nextLineText =
    line.number < view.state.doc.lines ? view.state.doc.line(line.number + 1).text : undefined;
  const nextNextLineText =
    line.number + 1 < view.state.doc.lines ? view.state.doc.line(line.number + 2).text : undefined;
  const transform = getFencedCodeBlockEnterTransform(line.text, selection.from - line.from, {
    nextLineText,
    nextNextLineText,
  });

  if (!transform) return false;

  view.dispatch({
    changes: {
      from: selection.from,
      to: selection.to,
      insert: transform.insert,
    },
    selection: EditorSelection.cursor(selection.from + transform.selectionOffset),
  });

  return true;
}

function acceptCompletionOrBlockIndent(view: EditorView) {
  const status = completionStatus(view.state);
  if (!status) return false;
  return acceptCompletion(view) || true;
}

function applyFormatToText(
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
    case "italic": {
      const wrapped = `*${selected || "斜体文本"}*`;
      result = before + wrapped + after;
      nextSelectionStart = selectionStart + 1;
      nextSelectionEnd = nextSelectionStart + (selected || "斜体文本").length;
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

export const MarkdownEditor = forwardRef<MarkdownEditorHandle, MarkdownEditorProps>(
  function MarkdownEditor({ value, onChange, fontSize = 14, disabled = false }, ref) {
    const [view, setView] = useState<EditorView | null>(null);

    const extensions = useMemo(
      () => [
        markdown({
          base: markdownLanguage,
          codeLanguages: fencedCodeLanguageSupport,
        }),
        autocompletion({
          override: [completeFencedCodeLanguage],
          activateOnTyping: true,
          selectOnOpen: true,
        }),
        Prec.highest(
          keymap.of([
            {
              key: "Tab",
              run: acceptCompletionOrBlockIndent,
            },
            {
              key: "Enter",
              run: (view) =>
                insertNewlineInsideFencedCodeBlock(view) || insertNewlineContinueMarkup(view),
            },
          ]),
        ),
      ],
      [],
    );

    const theme = useMemo(
      () =>
        EditorView.theme({
          "&": {
            height: "100%",
            backgroundColor: "transparent",
            color: "var(--color-ink-soft)",
            fontSize: `${fontSize}px`,
            fontFamily: "inherit",
          },
          "&.cm-focused": {
            outline: "none",
          },
          ".cm-scroller": {
            overflow: "auto",
            fontFamily: "inherit",
            lineHeight: "1.9",
          },
          ".cm-content": {
            minHeight: "100%",
            padding: "0",
            caretColor: "var(--color-bamboo)",
          },
          ".cm-line": {
            padding: "0",
          },
          ".cm-gutters": {
            display: "none",
          },
          ".cm-activeLine": {
            backgroundColor: "transparent",
          },
          ".cm-selectionBackground, ::selection": {
            backgroundColor: "color-mix(in srgb, var(--color-bamboo) 16%, transparent)",
          },
          ".cm-cursor": {
            borderLeftColor: "var(--color-bamboo)",
          },
          ".cm-placeholder": {
            color: "color-mix(in srgb, var(--color-ink-ghost) 40%, transparent)",
          },
          ".cm-tooltip-autocomplete": {
            border: "1px solid color-mix(in srgb, var(--color-paper-deep) 55%, transparent)",
            backgroundColor: "color-mix(in srgb, var(--color-cloud) 98%, white 25%)",
            boxShadow: "0 14px 40px color-mix(in srgb, var(--color-ink) 8%, transparent)",
            backdropFilter: "blur(18px)",
            color: "var(--color-ink-soft)",
            padding: "6px",
            maxWidth: "320px",
          },
          ".cm-completionIcon": {
            display: "none",
          },
          ".cm-tooltip-autocomplete ul": {
            fontFamily: "inherit",
            padding: "0",
            maxHeight: "240px",
          },
          ".cm-tooltip-autocomplete ul li": {
            borderRadius: "10px",
            padding: "8px 10px",
            margin: "2px 0",
            display: "flex",
            alignItems: "center",
            gap: "10px",
          },
          ".cm-tooltip-autocomplete ul li[aria-selected]": {
            backgroundColor: "color-mix(in srgb, var(--color-bamboo) 10%, white)",
            color: "var(--color-ink)",
          },
          ".cm-tooltip-autocomplete ul li[aria-selected] .cm-completionDetail": {
            color: "var(--color-bamboo)",
          },
          ".cm-completionLabel": {
            fontWeight: "600",
            letterSpacing: "0.01em",
          },
          ".cm-completionMatchedText": {
            color: "var(--color-bamboo)",
            textDecoration: "none",
            fontWeight: "700",
          },
          ".cm-completionDetail": {
            color: "var(--color-ink-ghost)",
            marginLeft: "auto",
            fontSize: "11px",
          },
          ".cm-tooltip": {
            borderRadius: "12px",
            overflow: "hidden",
          },
          ".cm-panels": {
            backgroundColor: "transparent",
          },
          ".cm-content .tok-processingInstruction": {
            color: "var(--color-bamboo)",
          },
          ".cm-content .tok-heading": {
            color: "var(--color-ink)",
            fontWeight: "700",
          },
          ".cm-content .tok-emphasis": {
            color: "var(--color-bamboo-light)",
            fontStyle: "italic",
          },
          ".cm-content .tok-strong": {
            color: "var(--color-ink)",
            fontWeight: "700",
          },
          ".cm-content .tok-monospace, .cm-content .tok-literal, .cm-content .tok-string": {
            color: "#7b4f2f",
          },
          ".cm-content .tok-keyword, .cm-content .tok-operatorKeyword": {
            color: "#8a4fff",
          },
          ".cm-content .tok-comment": {
            color: "color-mix(in srgb, var(--color-ink-ghost) 85%, white)",
            fontStyle: "italic",
          },
          ".cm-content .tok-number, .cm-content .tok-bool": {
            color: "#c25f2c",
          },
          ".cm-content .tok-variableName, .cm-content .tok-propertyName": {
            color: "#2b5f8d",
          },
          ".cm-content .tok-typeName, .cm-content .tok-className": {
            color: "#006f86",
          },
        }),
      [fontSize],
    );

    useImperativeHandle(
      ref,
      () => ({
        focus() {
          view?.focus();
        },
        undo() {
          if (!view || !view.state.facet(EditorView.editable)) return false;
          return undo(view);
        },
        applyFormat(action: FormatAction) {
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
          view.focus();
          return true;
        },
      }),
      [view],
    );

    return (
      <div
        className={`h-full w-full overflow-hidden font-mono ${disabled ? "opacity-60" : ""}`}
      >
        <CodeMirror
          value={value}
          height="100%"
          theme={theme}
          editable={!disabled}
          readOnly={disabled}
          placeholder="开始写作……"
          basicSetup={{
            lineNumbers: false,
            foldGutter: false,
            dropCursor: false,
            allowMultipleSelections: false,
            indentOnInput: true,
            syntaxHighlighting: true,
            closeBrackets: true,
            autocompletion: true,
            highlightActiveLine: false,
            highlightActiveLineGutter: false,
            highlightSelectionMatches: false,
          }}
          indentWithTab
          extensions={extensions}
          onCreateEditor={(editorView) => setView(editorView)}
          onChange={(nextValue) => onChange(nextValue)}
          className="h-full"
        />
      </div>
    );
  },
);
