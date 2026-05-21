import { useEffect, useMemo, useRef, type CSSProperties } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import { MdPreview } from "md-editor-rt";
import "md-editor-rt/lib/style.css";
import "katex/dist/katex.min.css";
import type { MarkdownCodeTheme, MarkdownPreviewTheme } from "../settings/types";
import {
  applyMarkdownHighlightTheme,
  defaultMarkdownCodeTheme,
  defaultMarkdownPreviewTheme,
  ensureMarkdownRuntimeConfigured,
} from "./markdownRuntime";
import { useMarkdownTheme } from "./useMarkdownTheme";

interface MarkdownPreviewProps {
  content: string;
  fontSize?: number;
  previewTheme?: MarkdownPreviewTheme;
  codeTheme?: MarkdownCodeTheme;
}

ensureMarkdownRuntimeConfigured();

export function MarkdownPreview({
  content,
  fontSize = 14,
  previewTheme = defaultMarkdownPreviewTheme,
  codeTheme = defaultMarkdownCodeTheme,
}: MarkdownPreviewProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const theme = useMarkdownTheme();

  useEffect(() => {
    applyMarkdownHighlightTheme(codeTheme, theme);
  }, [codeTheme, theme]);

  const shellStyle = useMemo(
    () =>
      ({
        "--floral-preview-font-size": `${fontSize}px`,
        "--md-color": "var(--color-ink-soft)",
        "--md-hover-color": "var(--color-ink)",
        "--md-bk-color": "transparent",
        "--md-bk-color-outstand": "color-mix(in srgb, var(--color-paper-warm) 88%, transparent)",
        "--md-bk-hover-color": "color-mix(in srgb, var(--color-paper-warm) 92%, transparent)",
        "--md-border-color": "color-mix(in srgb, var(--color-paper-deep) 35%, transparent)",
        "--md-border-hover-color": "color-mix(in srgb, var(--color-paper-deep) 55%, transparent)",
        "--md-border-active-color": "color-mix(in srgb, var(--color-bamboo) 45%, transparent)",
        "--md-theme-link-color": "var(--color-bamboo)",
        "--md-theme-link-hover-color": "var(--color-bamboo-light)",
        "--md-theme-heading-color": "var(--color-ink)",
      }) as CSSProperties,
      [fontSize],
    );

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    const handleClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;

      const anchor = target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;

      event.preventDefault();
      const href = anchor.getAttribute("href");
      if (href) {
        void openUrl(href);
      }
    };

    wrapper.addEventListener("click", handleClick);
    return () => wrapper.removeEventListener("click", handleClick);
  }, []);

  if (!content.trim()) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <p className="text-ink-ghost leading-[1.9]">预览区会显示当前笔记内容</p>
      </div>
    );
  }

  return (
    <div
      ref={wrapperRef}
      className={[
        "h-full w-full overflow-y-auto font-body",
        "[&_.md-editor]:border-none [&_.md-editor]:bg-transparent [&_.md-editor]:h-full",
        "[&_.md-editor]:[--md-bk-color:transparent] [&_.md-editor]:[--md-bk-color-outstand:color-mix(in_srgb,var(--color-paper-warm)_88%,transparent)] [&_.md-editor]:[--md-bk-hover-color:color-mix(in_srgb,var(--color-paper-warm)_92%,transparent)]",
        "[&_.md-editor]:[--md-border-color:color-mix(in_srgb,var(--color-paper-deep)_35%,transparent)] [&_.md-editor]:[--md-border-hover-color:color-mix(in_srgb,var(--color-paper-deep)_55%,transparent)] [&_.md-editor]:[--md-border-active-color:color-mix(in_srgb,var(--color-bamboo)_45%,transparent)]",
        "[&_.md-editor]:[--md-color:var(--color-ink-soft)] [&_.md-editor]:[--md-hover-color:var(--color-ink)]",
        "[&_.md-editor-preview-wrapper]:h-full [&_.md-editor-preview-wrapper]:overflow-y-auto",
        "[&_.md-editor-preview]:min-h-full [&_.md-editor-preview]:px-6 [&_.md-editor-preview]:py-4 [&_.md-editor-preview]:text-[length:var(--floral-preview-font-size)] [&_.md-editor-preview]:leading-[1.9]",
        "[&_.md-editor-preview_h1]:font-display [&_.md-editor-preview_h2]:font-display [&_.md-editor-preview_h3]:font-display [&_.md-editor-preview_h4]:font-display",
        "[&_.md-editor-preview_h1]:tracking-wide [&_.md-editor-preview_h2]:tracking-wide [&_.md-editor-preview_h3]:tracking-wide [&_.md-editor-preview_h4]:tracking-wide",
        "[&_.md-editor-preview_blockquote]:border-l-2 [&_.md-editor-preview_blockquote]:border-bamboo/40 [&_.md-editor-preview_blockquote]:pl-4 [&_.md-editor-preview_blockquote]:italic",
        "[&_.md-editor-preview_ul]:list-disc [&_.md-editor-preview_ul]:ml-4 [&_.md-editor-preview_ol]:list-decimal [&_.md-editor-preview_ol]:ml-4",
        "[&_.md-editor-preview_table]:w-full [&_.md-editor-preview_table]:border-collapse",
      ].join(" ")}
      style={shellStyle}
    >
      <MdPreview
        value={content}
        theme={theme}
        previewTheme={previewTheme}
        codeTheme={codeTheme}
        style={{ backgroundColor: "transparent", height: "100%" }}
      />
    </div>
  );
}

