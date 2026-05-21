import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import type {
  AppConfig,
  MarkdownCodeTheme,
  MarkdownPreviewTheme,
  ToolbarPosition,
  ViewMode,
} from "./types";

export function getConfig(): Promise<AppConfig> {
  return invoke("config_get");
}

export function saveConfig(config: AppConfig): Promise<AppConfig> {
  return invoke("config_save", { config });
}

export async function chooseNotesDirectory(): Promise<string | null> {
  const path = await open({
    directory: true,
    multiple: false,
  });

  return typeof path === "string" ? path : null;
}

export function normalizeViewMode(value: string): ViewMode {
  if (value === "edit" || value === "split" || value === "preview") {
    return value;
  }

  return "split";
}

export function normalizeToolbarPosition(value: string | undefined | null): ToolbarPosition {
  if (value === "top" || value === "left") {
    return value;
  }

  return "top";
}

export function normalizePreviewTheme(value: string | undefined | null): MarkdownPreviewTheme {
  if (
    value === "default" ||
    value === "github" ||
    value === "vuepress" ||
    value === "mk-cute" ||
    value === "smart-blue" ||
    value === "cyanosis"
  ) {
    return value;
  }

  return "default";
}

export function normalizeCodeTheme(value: string | undefined | null): MarkdownCodeTheme {
  if (
    value === "a11y" ||
    value === "atom" ||
    value === "github" ||
    value === "gradient" ||
    value === "kimbie" ||
    value === "paraiso" ||
    value === "qtcreator" ||
    value === "stackoverflow"
  ) {
    return value;
  }

  return "github";
}
