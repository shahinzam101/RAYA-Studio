import type { WorkspaceViewId } from "./types/studio.js";

export const VIEW_ORDER: readonly WorkspaceViewId[] = [
  "home",
  "live",
  "graphics",
  "projects",
  "media",
  "outputs",
  "settings",
];

export interface ShortcutHandlers {
  openPalette(): void;
  saveProject(): void;
  toggleRail(): void;
  navigate(view: WorkspaceViewId): void;
  hasBlockingOverlay(): boolean;
  isLiveView(): boolean;
  triggerLiveHotkey(key: string, event: KeyboardEvent): boolean;
  clearAll(): void;
}

export function installGlobalShortcuts(handlers: ShortcutHandlers): () => void {
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.isComposing) return;
    const mod = event.ctrlKey || event.metaKey;
    const target = event.target as HTMLElement | null;
    const inEditable = !!target?.closest?.("input, textarea, select, [contenteditable='true']");
    const keyLower = event.key.toLowerCase();

    if (event.ctrlKey && event.shiftKey && !event.altKey && !event.metaKey && event.key === "Backspace") {
      event.preventDefault();
      if (!event.repeat) handlers.clearAll();
      return;
    }

    // Ctrl+K / Cmd+K: Command Palette (always available unless repeating)
    if (mod && !event.altKey && !event.shiftKey && keyLower === "k") {
      event.preventDefault();
      if (!event.repeat) handlers.openPalette();
      return;
    }

    // Ctrl+S / Cmd+S: Explicit save of editing project
    if (mod && !event.altKey && !event.shiftKey && keyLower === "s") {
      event.preventDefault();
      if (!event.repeat) handlers.saveProject();
      return;
    }

    // Ctrl+B / Ctrl+\ : Toggle collapsible navigation rail
    if (mod && !event.altKey && !event.shiftKey && (keyLower === "b" || event.key === "\\")) {
      event.preventDefault();
      if (!event.repeat) handlers.toggleRail();
      return;
    }

    // Ctrl+1..7 or Alt+1..7: Navigate workspaces (F1..F8 are reserved for Broadcast Cue Hotkeys)
    if ((mod || event.altKey) && !event.shiftKey && /^[1-7]$/.test(event.key)) {
      const idx = Number(event.key) - 1;
      const dest = VIEW_ORDER[idx];
      if (dest) {
        event.preventDefault();
        if (!event.repeat) handlers.navigate(dest);
        return;
      }
    }

    if (event.repeat || mod || event.altKey) return;
    if (event.defaultPrevented || handlers.hasBlockingOverlay()) return;
    if (inEditable) {
      if (event.key === "Escape" && target instanceof HTMLElement) {
        event.preventDefault();
        target.blur();
      }
      return;
    }
    if (!handlers.isLiveView()) return;

    // Panic Hide All (Escape) or configured single-key clear/live cues
    if (event.key === "Escape") {
      event.preventDefault();
      handlers.clearAll();
      return;
    }

    handlers.triggerLiveHotkey(keyLower, event);
  };

  document.addEventListener("keydown", onKeyDown);
  return () => document.removeEventListener("keydown", onKeyDown);
}
