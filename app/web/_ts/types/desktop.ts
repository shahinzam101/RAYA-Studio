import type { AppLocale, AppThemePreference, IntegrationStatus } from "./studio.js";

export interface AppInfo {
  name: string;
  version: string;
  buildDate: string;
  goVersion: string;
  os: string;
  arch: string;
  mode: "desktop" | "headless" | "server-only" | string;
  storageMode: "appdata" | "portable" | "custom" | string;
  serverUrl: string;
  wsUrl: string;
  dataDir: string;
  logsDir: string;
  exeDir: string;
  webview2Version: string;
  pid: number;
}

export interface WindowBounds {
  x: number;
  y: number;
  width: number;
  height: number;
  maximized: boolean;
  valid: boolean;
}

export interface DesktopPreferences {
  theme: AppThemePreference;
  locale: AppLocale;
  reducedMotion: boolean;
  sidebarCollapsed: boolean;
  autoSaveMode: "draft-only" | "background-projects" | string;
  defaultProjectRoot: string;
  mediaRoots: string[];
  dismissedMigration: boolean;
  window: WindowBounds;
}

export interface DialogFilter {
  displayName: string;
  pattern: string;
}

export interface MediaRef {
  id: string;
  mode: "linked" | "managed" | string;
  assetName?: string;
  sourcePath?: string;
  fileName: string;
  ext: string;
  mime: string;
  sizeBytes: number;
  modTime?: string;
  driveRoot?: string;
  url: string;
  available: boolean;
  addedAt: string;
}

export interface ImportResult {
  importedAssets: MediaRef[];
  linkedMedia: MediaRef[];
  projectBundles: string[];
  skipped: string[];
  errors: string[];
}

export interface DriveHealth {
  label: string;
  path: string;
  volume: string;
  status: "ok" | "low-space" | "offline" | "read-only" | "error" | string;
  freeBytes: number;
  totalBytes: number;
  error?: string;
}

export interface StorageStatus {
  mode: "appdata" | "portable" | "custom" | string;
  activeDataDir: string;
  appDataDir: string;
  portableDir: string;
  logsDir: string;
  portableDetected: boolean;
  portableHasV1: boolean;
  migrationRequired: boolean;
  migratedFrom?: string;
  defaultProjectRoot?: string;
  mediaRoots: string[];
}

export interface MigrationResult {
  action: "copied" | "kept-portable" | "using-appdata" | "skipped" | string;
  sourceDir?: string;
  targetDir: string;
  filesCopied: number;
  bytesCopied: number;
  restartRequired: boolean;
}

export interface DiagnosticsEntry {
  ts: string;
  level: string;
  component: string;
  event: string;
  msg: string;
  fields?: Record<string, unknown>;
}

export interface DiagnosticsStats {
  uptimeSeconds?: number;
  goroutines?: number;
  heapAllocBytes?: number;
  sysBytes?: number;
  [key: string]: unknown;
}

export interface DiagnosticsBundle {
  app: AppInfo;
  runtime: DiagnosticsStats;
  storage: StorageStatus;
  drives: DriveHealth[];
  overlays: number;
  logs: DiagnosticsEntry[];
}

/** Exact Wails v2 binding surface exposed on window.go.desktop.Service */
export interface WailsDesktopService {
  GetAppInfo(): Promise<AppInfo>;
  GetPreferences(): Promise<DesktopPreferences>;
  SavePreferences(p: DesktopPreferences): Promise<DesktopPreferences>;
  GetWindowBounds(): Promise<WindowBounds>;
  SaveWindowBounds(b: WindowBounds): Promise<void>;
  GetStorageStatus(): Promise<StorageStatus>;
  MigratePortableData(mode: "copy" | "keep-portable" | "use-appdata"): Promise<MigrationResult>;
  SetProjectRoot(dir: string): Promise<StorageStatus>;
  AddMediaRoot(dir: string): Promise<DesktopPreferences>;
  RemoveMediaRoot(dir: string): Promise<DesktopPreferences>;
  PickFile(title: string, defaultDir: string, filters: DialogFilter[]): Promise<string>;
  PickFiles(title: string, defaultDir: string, filters: DialogFilter[]): Promise<string[]>;
  PickFolder(title: string, defaultDir: string): Promise<string>;
  PickSaveFile(title: string, defaultDir: string, defaultName: string, filters: DialogFilter[]): Promise<string>;
  ImportPaths(paths: string[], copySmallAssets: boolean): Promise<ImportResult>;
  ListMediaRefs(): Promise<MediaRef[]>;
  RemoveMediaRef(id: string): Promise<void>;
  RevealInExplorer(targetPath: string): Promise<void>;
  GetDriveHealth(): Promise<DriveHealth[]>;
  GetDiagnostics(limit: number): Promise<DiagnosticsBundle>;
  ExportDiagnosticsZIP(targetPath: string): Promise<string>;
  OpenLogsFolder(): Promise<void>;
  CopyText(text: string): Promise<void>;
  OpenExternalURL(rawURL: string): Promise<void>;
  ListIntegrations(): Promise<IntegrationStatus[]>;
  ExportProjectToFile(id: string, format: string, targetPath: string): Promise<string>;
  ImportProjectFromPath(filePath: string): Promise<{ project: import("./studio.js").ProjectSummary; config: import("./studio.js").ProjectConfig; configVersion: number }>;
  WindowMinimize(): Promise<void> | void;
  WindowToggleMaximize(): Promise<void> | void;
  WindowIsMaximized(): Promise<boolean>;
  WindowClose(): Promise<void> | void;
  SetWindowTitle(title: string): Promise<void> | void;
  RequestQuit(force: boolean): Promise<void>;
}

export interface WailsRuntime {
  EventsOn?(eventName: string, cb: (...data: unknown[]) => void): () => void;
  EventsOff?(eventName: string): void;
  WindowMinimise?(): void;
  WindowToggleMaximise?(): void;
  WindowIsMaximised?(): Promise<boolean>;
  WindowClose?(): void;
  Quit?(): void;
}

export type BridgeEnvironment = "wails" | "obs-dock" | "browser";

declare global {
  interface Window {
    __rayaTheme?: import("./studio.js").ThemeManager;
    go?: {
      desktop?: {
        Service?: WailsDesktopService;
      };
    };
    runtime?: WailsRuntime;
    obsstudio?: unknown;
  }
}
