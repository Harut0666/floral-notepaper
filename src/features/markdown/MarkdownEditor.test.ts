import { describe, expect, test } from "vitest";
import { getFencedCodeBlockEnterTransform } from "./MarkdownEditor";

describe("getFencedCodeBlockEnterTransform", () => {
  test("expands a backtick fenced code block opener with language", () => {
    expect(getFencedCodeBlockEnterTransform("```ts", 5)).toEqual({
      insert: "\n\n```",
      selectionOffset: 1,
    });
  });

  test("preserves indentation and supports tilde fences", () => {
    expect(getFencedCodeBlockEnterTransform("  ~~~python", 11)).toEqual({
      insert: "\n  \n  ~~~",
      selectionOffset: 3,
    });
  });

  test("ignores plain Enter cases that are not language fence openers", () => {
    expect(getFencedCodeBlockEnterTransform("```", 3)).toBeNull();
    expect(getFencedCodeBlockEnterTransform("```ts extra", 5)).toBeNull();
  });

  test("does not duplicate a closing fence when one already exists below", () => {
    expect(
      getFencedCodeBlockEnterTransform("```markdown", 11, {
        nextLineText: "",
        nextNextLineText: "```",
      }),
    ).toBeNull();

    expect(
      getFencedCodeBlockEnterTransform("```markdown", 11, {
        nextLineText: "```",
      }),
    ).toBeNull();
  });
});
