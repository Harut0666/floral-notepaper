// @vitest-environment jsdom

import { beforeEach, describe, expect, test, vi } from "vitest";
import type { MarkdownCodeTheme } from "../settings/types";

const configSpy = vi.fn();

vi.mock("md-editor-rt", () => ({
  config: configSpy,
}));

describe("markdownRuntime", () => {
  beforeEach(() => {
    configSpy.mockReset();
    vi.resetModules();
    document.head.innerHTML = "";
  });

  test("configures markdown highlight themes with local css assets instead of remote cdn urls", async () => {
    const runtime = await import("./markdownRuntime");

    runtime.ensureMarkdownRuntimeConfigured();

    expect(configSpy).toHaveBeenCalledTimes(1);
    const firstCall = configSpy.mock.calls[0]?.[0];
    const cssThemes = firstCall?.editorExtensions?.highlight?.css;

    expect(cssThemes).toBeTruthy();
    expect(cssThemes.github.light).toBeDefined();
    expect(cssThemes.github.dark).toBeDefined();
    expect(cssThemes.atom.light).toBeDefined();
    expect(cssThemes.stackoverflow.dark).toBeDefined();

    for (const theme of Object.values(cssThemes as Record<string, Record<string, string>>)) {
      for (const href of Object.values(theme)) {
        expect(href).not.toContain("unpkg.com");
        expect(href).not.toContain("http://");
        expect(href).not.toContain("https://");
      }
    }
  });

  test("applies the active local highlight theme css link for the selected code theme", async () => {
    const runtime = await import("./markdownRuntime");

    runtime.applyMarkdownHighlightTheme("github", "light");

    const link = document.head.querySelector<HTMLLinkElement>(
      'link[data-floral-markdown-highlight="true"]',
    );
    expect(link).toBeTruthy();
    expect(link?.rel).toBe("stylesheet");
    expect(link?.dataset.floralMarkdownCodeTheme).toBe("github");
    expect(link?.dataset.floralMarkdownUiTheme).toBe("light");

    runtime.applyMarkdownHighlightTheme("stackoverflow" satisfies MarkdownCodeTheme, "dark");

    const updatedLink = document.head.querySelector<HTMLLinkElement>(
      'link[data-floral-markdown-highlight="true"]',
    );
    expect(updatedLink).toBeTruthy();
    expect(updatedLink?.dataset.floralMarkdownCodeTheme).toBe("stackoverflow");
    expect(updatedLink?.dataset.floralMarkdownUiTheme).toBe("dark");
    expect(
      document.head.querySelectorAll('link[data-floral-markdown-highlight="true"]').length,
    ).toBe(1);
  });
});
