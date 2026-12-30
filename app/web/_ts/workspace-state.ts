import type { DesktopBridge } from "./wails-bridge.js";
import type { AppLocale, AppThemePreference, WorkspaceViewId } from "./types/studio.js";
import type { DesktopPreferences } from "./types/desktop.js";

export type AutoSaveMode = "draft-only" | "background-projects";

export interface SplitSizes {
  liveDeskWidth: number;
  graphicsLayersWidth: number;
  graphicsInspectorWidth: number;
  mediaInspectorWidth: number;
}

export interface WorkspaceState {
  activeView: WorkspaceViewId;
  railCollapsed: boolean;
  reducedMotion: boolean;
  autoSaveMode: AutoSaveMode;
  autoSaveDebounceMs: number;
  monitorLayout: "auto" | "dual" | "single";
  previewGuides: boolean;
  previewBackground: "simulated" | "checker" | "transparent" | "black";
  previewSafeArea: boolean;
  messageDeskOpen: boolean;
  splits: SplitSizes;
  recentProjects: string[];
  recentCommands: string[];
  confidenceSource: "overlay" | "preview";
  confidenceChecker: boolean;
}

const STORAGE_KEY = "raya.workspace";
const VALID_VIEWS = new Set<WorkspaceViewId>([
  "home",
  "live",
  "graphics",
  "projects",
  "media",
  "outputs",
  "settings",
]);

export const DEFAULT_SPLITS: SplitSizes = {
  liveDeskWidth: 440,
  graphicsLayersWidth: 220,
  graphicsInspectorWidth: 290,
  mediaInspectorWidth: 280,
};

export const DEFAULT_WORKSPACE: WorkspaceState = {
  activeView: "live",
  railCollapsed: false,
  reducedMotion: false,
  autoSaveMode: "draft-only",
  autoSaveDebounceMs: 1200,
  monitorLayout: "auto",
  previewGuides: true,
  previewBackground: "simulated",
  previewSafeArea: true,
  messageDeskOpen: true,
  splits: { ...DEFAULT_SPLITS },
  recentProjects: [],
  recentCommands: [],
  confidenceSource: "preview",
  confidenceChecker: true,
};

function clampNum(val: unknown, fallback: number, min: number, max: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function normalizeView(raw: unknown): WorkspaceViewId {
  if (typeof raw === "string") {
    if (raw === "design") return "graphics";
    if (raw === "setup") return "settings";
    if (VALID_VIEWS.has(raw as WorkspaceViewId)) return raw as WorkspaceViewId;
  }
  return "live";
}

function loadFromStorage(): WorkspaceState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_WORKSPACE, splits: { ...DEFAULT_SPLITS } };
    const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
    const sp = (parsed.splits ?? {}) as Partial<SplitSizes>;
    return {
      activeView: normalizeView(parsed.activeView),
      railCollapsed: Boolean(parsed.railCollapsed),
      reducedMotion: Boolean(parsed.reducedMotion),
      autoSaveMode: parsed.autoSaveMode === "background-projects" ? "background-projects" : "draft-only",
      autoSaveDebounceMs: clampNum(parsed.autoSaveDebounceMs, 1200, 400, 5000),
      monitorLayout: parsed.monitorLayout === "dual" || parsed.monitorLayout === "single" ? parsed.monitorLayout : "auto",
      previewGuides: parsed.previewGuides !== false,
      previewBackground:
        parsed.previewBackground === "checker" ||
        parsed.previewBackground === "transparent" ||
        parsed.previewBackground === "black"
          ? parsed.previewBackground
          : "simulated",
      previewSafeArea: parsed.previewSafeArea !== false,
      messageDeskOpen: parsed.messageDeskOpen !== false,
      splits: {
        liveDeskWidth: clampNum(sp.liveDeskWidth, DEFAULT_SPLITS.liveDeskWidth, 320, 760),
        graphicsLayersWidth: clampNum(sp.graphicsLayersWidth, DEFAULT_SPLITS.graphicsLayersWidth, 180, 420),
        graphicsInspectorWidth: clampNum(sp.graphicsInspectorWidth, DEFAULT_SPLITS.graphicsInspectorWidth, 240, 480),
        mediaInspectorWidth: clampNum(sp.mediaInspectorWidth, DEFAULT_SPLITS.mediaInspectorWidth, 230, 460),
      },
      recentProjects: Array.isArray(parsed.recentProjects) ? parsed.recentProjects.slice(0, 8).map(String) : [],
      recentCommands: Array.isArray(parsed.recentCommands) ? parsed.recentCommands.slice(0, 10).map(String) : [],
      confidenceSource: parsed.confidenceSource === "overlay" ? "overlay" : "preview",
      confidenceChecker: parsed.confidenceChecker !== false,
    };
  } catch {
    return { ...DEFAULT_WORKSPACE, splits: { ...DEFAULT_SPLITS } };
  }
}

export interface WorkspaceStateStore {
  get(): WorkspaceState;
  update(patch: Partial<WorkspaceState>): WorkspaceState;
  updateSplits(patch: Partial<SplitSizes>): WorkspaceState;
  pushRecentProject(id: string): void;
  pushRecentCommand(id: string): void;
  subscribe(fn: (state: WorkspaceState) => void): () => void;
  hydrateFromDesktop(bridge: DesktopBridge, currentTheme: () => AppThemePreference, currentLocale: () => AppLocale): Promise<DesktopPreferences | null>;
  syncDesktopPrefs(bridge: DesktopBridge, theme: AppThemePreference, locale: AppLocale): void;
}

export function createWorkspaceStateStore(): WorkspaceStateStore {
  let state = loadFromStorage();
  let desktopPrefs: DesktopPreferences | null = null;
  let syncTimer: number | undefined;
  const listeners = new Set<(s: WorkspaceState) => void>();

  const applyReducedMotion = () => {
    document.documentElement.dataset.reducedMotion = state.reducedMotion ? "true" : "false";
  };
  applyReducedMotion();

  const persist = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
    applyReducedMotion();
    for (const fn of listeners) {
      try {
        fn(state);
      } catch {
        // isolate subscriber errors
      }
    }
  };

  return {
    get: () => state,

    update(patch) {
      state = {
        ...state,
        ...patch,
        splits: patch.splits ? { ...state.splits, ...patch.splits } : state.splits,
      };
      persist();
      return state;
    },

    updateSplits(patch) {
      state = {
        ...state,
        splits: { ...state.splits, ...patch },
      };
      persist();
      return state;
    },

    pushRecentProject(id) {
      if (!id) return;
      const next = [id, ...state.recentProjects.filter((x) => x !== id)].slice(0, 8);
      state = { ...state, recentProjects: next };
      persist();
    },

    pushRecentCommand(id) {
      if (!id) return;
      const next = [id, ...state.recentCommands.filter((x) => x !== id)].slice(0, 10);
      state = { ...state, recentCommands: next };
      persist();
    },

    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    async hydrateFromDesktop(bridge) {
      const prefs = await bridge.getPreferences();
      if (!prefs) return null;
      desktopPrefs = prefs;
      state = {
        ...state,
        railCollapsed: prefs.sidebarCollapsed ?? state.railCollapsed,
        reducedMotion: prefs.reducedMotion ?? state.reducedMotion,
        autoSaveMode: prefs.autoSaveMode === "background-projects" ? "background-projects" : state.autoSaveMode,
      };
      persist();
      return prefs;
    },

    syncDesktopPrefs(bridge, theme, locale) {
      if (!bridge.isDesktop) return;
      window.clearTimeout(syncTimer);
      syncTimer = window.setTimeout(() => {
        const next: DesktopPreferences = {
          theme,
          locale,
          reducedMotion: state.reducedMotion,
          sidebarCollapsed: state.railCollapsed,
          autoSaveMode: state.autoSaveMode,
          defaultProjectRoot: desktopPrefs?.defaultProjectRoot ?? "",
          mediaRoots: desktopPrefs?.mediaRoots ?? [],
          dismissedMigration: desktopPrefs?.dismissedMigration ?? false,
          window: desktopPrefs?.window ?? { x: 0, y: 0, width: 1440, height: 900, maximized: false, valid: false },
        };
        desktopPrefs = next;
        void bridge.savePreferences(next);
      }, 300);
    },
  };
}

export function normalizeViewHash(rawHash: string): WorkspaceViewId {
  return normalizeView(rawHash.replace(/^#\/?/, "").trim());
}
