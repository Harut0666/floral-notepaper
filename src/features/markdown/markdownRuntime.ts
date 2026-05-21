import { config } from "md-editor-rt";
import type { MarkdownCodeTheme, MarkdownPreviewTheme } from "../settings/types";
import * as echarts from "echarts";
import hljs from "highlight.js";
import a11yDarkUrl from "highlight.js/styles/a11y-dark.min.css?url";
import a11yLightUrl from "highlight.js/styles/a11y-light.min.css?url";
import atomOneDarkUrl from "highlight.js/styles/atom-one-dark.min.css?url";
import atomOneLightUrl from "highlight.js/styles/atom-one-light.min.css?url";
import githubDarkUrl from "highlight.js/styles/github-dark.min.css?url";
import githubUrl from "highlight.js/styles/github.min.css?url";
import gradientDarkUrl from "highlight.js/styles/gradient-dark.min.css?url";
import gradientLightUrl from "highlight.js/styles/gradient-light.min.css?url";
import kimbieDarkUrl from "highlight.js/styles/kimbie-dark.min.css?url";
import kimbieLightUrl from "highlight.js/styles/kimbie-light.min.css?url";
import katex from "katex";
import mermaid from "mermaid";
import paraisoDarkUrl from "highlight.js/styles/paraiso-dark.min.css?url";
import paraisoLightUrl from "highlight.js/styles/paraiso-light.min.css?url";
import qtcreatorDarkUrl from "highlight.js/styles/qtcreator-dark.min.css?url";
import qtcreatorLightUrl from "highlight.js/styles/qtcreator-light.min.css?url";
import stackoverflowDarkUrl from "highlight.js/styles/stackoverflow-dark.min.css?url";
import stackoverflowLightUrl from "highlight.js/styles/stackoverflow-light.min.css?url";

let configured = false;
const markdownHighlightThemeLinkId = "floral-markdown-highlight-theme";
export const defaultMarkdownCodeTheme: MarkdownCodeTheme = "github";
export const defaultMarkdownPreviewTheme: MarkdownPreviewTheme = "default";

const markdownHighlightThemeUrls: Record<
  MarkdownCodeTheme,
  { light: string; dark: string }
> = {
  a11y: {
    light: a11yLightUrl,
    dark: a11yDarkUrl,
  },
  atom: {
    light: atomOneLightUrl,
    dark: atomOneDarkUrl,
  },
  github: {
    light: githubUrl,
    dark: githubDarkUrl,
  },
  gradient: {
    light: gradientLightUrl,
    dark: gradientDarkUrl,
  },
  kimbie: {
    light: kimbieLightUrl,
    dark: kimbieDarkUrl,
  },
  paraiso: {
    light: paraisoLightUrl,
    dark: paraisoDarkUrl,
  },
  qtcreator: {
    light: qtcreatorLightUrl,
    dark: qtcreatorDarkUrl,
  },
  stackoverflow: {
    light: stackoverflowLightUrl,
    dark: stackoverflowDarkUrl,
  },
};

export function ensureMarkdownRuntimeConfigured() {
  if (configured) return;

  config({
    editorExtensions: {
      highlight: {
        instance: hljs,
        css: markdownHighlightThemeUrls,
      },
      katex: {
        instance: katex,
      },
      mermaid: {
        instance: mermaid,
      },
      echarts: {
        instance: echarts,
      },
    },
  });

  configured = true;
}

export function applyMarkdownHighlightTheme(
  codeTheme: MarkdownCodeTheme,
  theme: "light" | "dark",
) {
  if (typeof document === "undefined") return;

  const href = markdownHighlightThemeUrls[codeTheme][theme];
  let link = document.head.querySelector<HTMLLinkElement>(
    `#${markdownHighlightThemeLinkId}`,
  );

  if (!link) {
    link = document.createElement("link");
    link.id = markdownHighlightThemeLinkId;
    link.rel = "stylesheet";
    link.dataset.floralMarkdownHighlight = "true";
    document.head.appendChild(link);
  }

  if (link.href !== href) {
    link.href = href;
  }

  link.dataset.floralMarkdownCodeTheme = codeTheme;
  link.dataset.floralMarkdownUiTheme = theme;
}
