// @vitest-environment jsdom

import { render } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import {
  defaultMarkdownCodeTheme,
  defaultMarkdownPreviewTheme,
} from "./markdownRuntime";

const previewSpy = vi.fn();

vi.mock("md-editor-rt", async (importOriginal) => {
  const actual = await importOriginal<typeof import("md-editor-rt")>();
  return {
    ...actual,
    MdPreview(props: unknown) {
      previewSpy(props);
      return <div data-testid="md-preview" />;
    },
  };
});

vi.mock("@tauri-apps/plugin-opener", () => ({
  openUrl: vi.fn(),
}));

import { MarkdownPreview } from "./MarkdownPreview";

describe("MarkdownPreview", () => {
  beforeEach(() => {
    previewSpy.mockClear();
  });

  test("passes the configured preview and code themes into preview rendering", () => {
    render(<MarkdownPreview content={"```ts\nconst value = 1;\n```"} />);

    expect(previewSpy).toHaveBeenCalled();
    const lastCall = previewSpy.mock.calls[previewSpy.mock.calls.length - 1]?.[0];
    expect(lastCall).toMatchObject({
      previewTheme: defaultMarkdownPreviewTheme,
      codeTheme: defaultMarkdownCodeTheme,
    });
  });

  test("does not hardcode code block theme variables that mask codeTheme", () => {
    const markup = renderToStaticMarkup(
      <MarkdownPreview content={"```ts\nconst value = 1;\n```"} />,
    );

    expect(markup).not.toContain("--md-theme-code-inline-color");
    expect(markup).not.toContain("--md-theme-code-inline-bg-color");
    expect(markup).not.toContain("--md-theme-code-block-bg-color");
    expect(markup).not.toContain("--md-theme-code-block-color");
  });
});
