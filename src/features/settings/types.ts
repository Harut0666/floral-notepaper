export type ViewMode = "edit" | "split" | "preview";

export type ThemeOption = "light" | "dark" | "system";

export type TileColorMode = "system" | "custom";
export type ToolbarPosition = "top" | "left";
export type MarkdownPreviewTheme =
  | "default"
  | "github"
  | "vuepress"
  | "mk-cute"
  | "smart-blue"
  | "cyanosis";
export type MarkdownCodeTheme =
  | "a11y"
  | "atom"
  | "github"
  | "gradient"
  | "kimbie"
  | "paraiso"
  | "qtcreator"
  | "stackoverflow";

export interface AppConfig {
  notesDir: string;
  globalShortcut: string;
  closeToTray: boolean;
  autostart: boolean;
  defaultViewMode: string;
  noteAutoSave: boolean;
  noteSurfaceAutoSave: boolean;
  tileColor: string;
  tileColorMode: TileColorMode;
  theme: ThemeOption;
  fontSize: number;
  surfaceFontSize: number;
  externalFileAutoSave: boolean;
  rememberSurfaceSize: boolean;
  tileCtrlClose: boolean;
  toolbarPosition: ToolbarPosition;
  previewTheme: MarkdownPreviewTheme;
  codeTheme: MarkdownCodeTheme;
  surfaceWidth?: number;
  surfaceHeight?: number;
}
