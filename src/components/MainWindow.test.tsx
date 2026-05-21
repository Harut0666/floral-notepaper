import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { MainWindow, runEditorUndo } from "./MainWindow";

describe("MainWindow settings", () => {
  test("can render the settings panel with the loaded config", () => {
    const markup = renderToStaticMarkup(
      <MainWindow
        initialSettingsOpen
        initialConfig={{
          notesDir: "D:\\Notes\\花笺",
          globalShortcut: "Ctrl+Space",
          closeToTray: true,
          autostart: false,
          defaultViewMode: "split",
          noteAutoSave: true,
          noteSurfaceAutoSave: true,
          tileColor: "#f6f3ec",
          tileColorMode: "system",
          theme: "light",
          fontSize: 14,
          surfaceFontSize: 14,
          externalFileAutoSave: true,
          rememberSurfaceSize: true,
          tileCtrlClose: true,
          toolbarPosition: "top",
          previewTheme: "default",
          codeTheme: "github",
        }}
      />,
    );

    expect(markup).toContain("应用设置");
    expect(markup).toContain("D:\\Notes\\花笺");
    expect(markup).not.toContain("编辑工具栏位置");
  });

  test("keeps draggable window chrome on the default arrow cursor", () => {
    const markup = renderToStaticMarkup(<MainWindow />);

    expect(markup).toContain("cursor-default");
    expect(markup).not.toContain("cursor-grab");
    expect(markup).not.toContain("cursor-grabbing");
  });

  test("renders the import Markdown icon as a down arrow", () => {
    const markup = renderToStaticMarkup(<MainWindow />);

    expect(markup).toContain('d="M12 21V9"');
    expect(markup).toContain('d="m7 16 5 5 5-5"');
    expect(markup).toContain('d="M5 3h14"');
    expect(markup).not.toContain('d="m7 8 5-5 5 5"');
  });

  test("uses the official md-editor toolbar instead of the custom toolbar", () => {
    const markup = renderToStaticMarkup(
      <MainWindow
        initialConfig={{
          notesDir: "D:\\Notes\\花笺",
          globalShortcut: "Ctrl+Space",
          closeToTray: true,
          autostart: false,
          defaultViewMode: "split",
          noteAutoSave: true,
          noteSurfaceAutoSave: true,
          tileColor: "#f6f3ec",
          tileColorMode: "system",
          theme: "light",
          fontSize: 14,
          surfaceFontSize: 14,
          externalFileAutoSave: true,
          rememberSurfaceSize: true,
          tileCtrlClose: true,
          toolbarPosition: "top",
          previewTheme: "default",
          codeTheme: "github",
        }}
      />,
    );

    expect(markup).toContain('aria-label="加粗"');
    expect(markup).toContain('aria-label="表格"');
    expect(markup).not.toContain("编辑工具栏位置");
    expect(markup).not.toContain("w-[92px]");
    expect(markup).not.toContain("grid grid-cols-2");
  });

  test("uses the built-in md-editor split preview instead of a separate preview pane", () => {
    const markup = renderToStaticMarkup(
      <MainWindow
        initialConfig={{
          notesDir: "D:\\Notes\\花笺",
          globalShortcut: "Ctrl+Space",
          closeToTray: true,
          autostart: false,
          defaultViewMode: "split",
          noteAutoSave: true,
          noteSurfaceAutoSave: true,
          tileColor: "#f6f3ec",
          tileColorMode: "system",
          theme: "light",
          fontSize: 14,
          surfaceFontSize: 14,
          externalFileAutoSave: true,
          rememberSurfaceSize: true,
          tileCtrlClose: true,
          toolbarPosition: "top",
          previewTheme: "default",
          codeTheme: "github",
        }}
      />,
    );

    expect(markup).toContain('id="md-editor-');
    expect(markup).toContain('id="md-editor-');
    expect(markup).toContain('-preview-wrapper');
    expect(markup).not.toContain("预览区会显示当前笔记内容");
    expect(markup).not.toContain("flex-1 overflow-y-auto px-6 pb-6 pt-4");
  });
});

describe("MainWindow editor undo", () => {
  test("renders undo as an icon before save in the editor action bar", () => {
    const markup = renderToStaticMarkup(<MainWindow />);

    expect(markup).toContain('aria-label="撤销"');
    expect(markup).toContain('data-testid="main-editor-undo-icon"');
    expect(markup).not.toContain(">撤销<");
    expect(markup.indexOf('aria-label="撤销"')).toBeLessThan(markup.indexOf(">保存<"));
  });

  test("focuses the editor and runs the browser undo command", () => {
    const focus = vi.fn();
    const undo = vi.fn(() => true);
    const editor = { focus, undo };

    const undone = runEditorUndo(editor);

    expect(undone).toBe(true);
    expect(focus).toHaveBeenCalledOnce();
    expect(undo).toHaveBeenCalledOnce();
  });
});
