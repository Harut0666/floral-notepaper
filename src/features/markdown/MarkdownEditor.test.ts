// @vitest-environment jsdom

import { createElement, Fragment, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test } from "vitest";
import { applyFormatToText, MarkdownEditor } from "./MarkdownEditor";
import { EditorSelection, EditorState } from "@codemirror/state";
import { applyCodeFenceLanguageCompletion, buildCodeFenceLanguageOptions, detectCodeFenceLanguagePrefix } from "./markdownCompletions";

describe("applyFormatToText", () => {
  test("tab completion path opens for fenced code language input", async () => {
    Range.prototype.getClientRects ??= function getClientRects() {
      return {
        item() {
          return null;
        },
        length: 0,
        [Symbol.iterator]: function* iterate() {},
      } as DOMRectList;
    };

    Range.prototype.getBoundingClientRect ??= function getBoundingClientRect() {
      return new DOMRect(0, 0, 0, 0);
    };

    function Harness() {
      const [value, setValue] = useState("");
      return createElement(
        Fragment,
        null,
        createElement(MarkdownEditor, { value, onChange: setValue }),
        createElement("output", { "data-testid": "markdown-value" }, value),
      );
    }

    const user = userEvent.setup();
    const { container } = render(createElement(Harness));
    const editor = await waitFor(() => {
      const node = container.querySelector(".cm-content[contenteditable='true']");
      expect(node).toBeTruthy();
      return node as HTMLElement;
    });

    await user.click(editor);
    await user.keyboard("`");
    await user.keyboard("`");
    await user.keyboard("`");
    await user.keyboard("j");
    await user.keyboard("a");

    await waitFor(() => {
      expect(screen.getByTestId("markdown-value").textContent).toBe("```ja");
    });
  });

  test("wraps selection in bold markers", () => {
    expect(applyFormatToText("hello", 0, 5, "bold")).toEqual({
      value: "**hello**",
      selectionStart: 2,
      selectionEnd: 7,
    });
  });

  test("cycles heading level for the current line", () => {
    expect(applyFormatToText("## Title", 3, 8, "heading")).toEqual({
      value: "### Title",
      selectionStart: 4,
      selectionEnd: 9,
    });
  });

  test("adds list prefixes across multiple selected lines", () => {
    expect(applyFormatToText("apple\npear", 0, 10, "ol")).toEqual({
      value: "1. apple\n2. pear",
      selectionStart: 0,
      selectionEnd: 16,
    });
  });

  test("wraps multiline selections in fenced code blocks", () => {
    expect(applyFormatToText("a\nb", 0, 3, "code")).toEqual({
      value: "```\na\nb\n```",
      selectionStart: 4,
      selectionEnd: 7,
    });
  });

  test("inserts task list prefix", () => {
    expect(applyFormatToText("todo", 0, 4, "task")).toEqual({
      value: "- [ ] todo",
      selectionStart: 6,
      selectionEnd: 10,
    });
  });

  test("inserts link template", () => {
    expect(applyFormatToText("site", 0, 4, "link")).toEqual({
      value: "[site](https://example.com)",
      selectionStart: 7,
      selectionEnd: 26,
    });
  });

  test("inserts a mermaid fence template", () => {
    expect(applyFormatToText("", 0, 0, "mermaid").value).toContain("```mermaid");
  });

  test("inserts an echarts fence template", () => {
    expect(applyFormatToText("", 0, 0, "echarts").value).toContain("```echarts");
  });

  test("detects fenced code language completion context", () => {
    expect(detectCodeFenceLanguagePrefix("```typ")).toEqual({
      fromOffset: 3,
      typed: "typ",
    });
    expect(detectCodeFenceLanguagePrefix("``` typ")).toBeNull();
  });

  test("offers common fenced code language completions", () => {
    const options = buildCodeFenceLanguageOptions();
    expect(options.some((option) => option.label === "typescript")).toBe(true);
    expect(options.some((option) => option.label === "python")).toBe(true);
    expect(options.some((option) => option.label === "js")).toBe(true);
    expect(options.some((option) => option.label === "mermaid")).toBe(true);
  });

  test("accepting code fence language inserts a closing fence once", () => {
    const dispatches: Array<{ changes?: { from: number; to: number; insert: string }; selection?: EditorSelection }> = [];
    const state = EditorState.create({ doc: "```ja" });
    const view = {
      state,
      dispatch(transaction: { changes?: { from: number; to: number; insert: string }; selection?: EditorSelection }) {
        dispatches.push(transaction);
      },
    } as never;

    applyCodeFenceLanguageCompletion(view, 3, 5, "java");

    expect(dispatches).toHaveLength(1);
    expect(dispatches[0].changes).toEqual({
      from: 3,
      to: 5,
      insert: "java\n\n```",
    });
  });

  test("does not duplicate closing fence when one already exists below", () => {
    const dispatches: Array<{ changes?: { from: number; to: number; insert: string }; selection?: EditorSelection }> = [];
    const state = EditorState.create({ doc: "```ja\n```" });
    const view = {
      state,
      dispatch(transaction: { changes?: { from: number; to: number; insert: string }; selection?: EditorSelection }) {
        dispatches.push(transaction);
      },
    } as never;

    applyCodeFenceLanguageCompletion(view, 3, 5, "java");

    expect(dispatches).toHaveLength(1);
    expect(dispatches[0].changes).toEqual({
      from: 3,
      to: 5,
      insert: "java",
    });
  });

  test("official toolbar keeps edit actions and removes preview actions", () => {
    const markup = renderToStaticMarkup(
      createElement(MarkdownEditor, {
        value: "",
        onChange() {},
        toolbarMode: "official",
      }),
    );

    expect(markup).toContain('aria-label="加粗"');
    expect(markup).toContain('aria-label="图片"');
    expect(markup).toContain('aria-label="表格"');
    expect(markup).toContain('aria-label="mermaid图"');
    expect(markup).toContain('aria-label="美化"');
    expect(markup).toContain('aria-label="同步滚动"');
    expect(markup).toContain("Mark");
    expect(markup).toContain("Emoji");
    expect(markup).toContain("PDF");
    expect(markup).toContain("时间");
    expect(markup).not.toContain('aria-label="预览"');
    expect(markup).not.toContain('aria-label="仅预览"');
    expect(markup).not.toContain('aria-label="html代码预览"');
  });

  test("official toolbar stays on a single scrolling row", () => {
    const markup = renderToStaticMarkup(
      createElement(MarkdownEditor, {
        value: "",
        onChange() {},
        toolbarMode: "official",
      }),
    );

    expect(markup).toContain("[&amp;_.md-editor-toolbar-wrapper]:overflow-x-auto");
    expect(markup).toContain("[&amp;_.md-editor-toolbar-left]:flex-nowrap");
    expect(markup).toContain("[&amp;_.md-editor-toolbar-left]:min-w-max");
    expect(markup).not.toContain("[&amp;_.md-editor-toolbar-left]:flex-wrap");
  });

  test("split mode uses md-editor built-in preview pane", () => {
    const markup = renderToStaticMarkup(
      createElement(MarkdownEditor, {
        value: "# demo",
        onChange() {},
        toolbarMode: "official",
        viewMode: "split",
      }),
    );

    expect(markup).toContain("-preview-wrapper");
    expect(markup).toContain('style="height:100%"');
  });

  test("toolbar dropdown items have non-transparent hover styling", () => {
    const markup = renderToStaticMarkup(
      createElement(MarkdownEditor, {
        value: "",
        onChange() {},
        toolbarMode: "official",
      }),
    );

    expect(markup).toContain(".md-editor-menu-item:hover");
    expect(markup).toContain(".md-editor-dropdown-overlay");
    expect(markup).toContain("color-mix(in srgb, var(--color-paper-warm) 92%, transparent)");
  });

});
