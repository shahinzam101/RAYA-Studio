import type {
  AppInfo,
  BridgeEnvironment,
  DesktopPreferences,
  DiagnosticsBundle,
  DialogFilter,
  DriveHealth,
  ImportResult,
  MediaRef,
  MigrationResult,
  StorageStatus,
  WailsDesktopService,
} from "./types/desktop.js";
import type { IntegrationStatus } from "./types/studio.js";

export interface FileDropPayload {
  x: number;
  y: number;
  paths: string[];
}

export interface DesktopBridge {
  readonly env: BridgeEnvironment;
  readonly isDesktop: boolean;
  readonly isObsDock: boolean;
  getServerBaseUrl(): string;
  getWebSocketUrl(role?: "control" | "overlay"): string;
  getAppInfo(): Promise<AppInfo>;
  getPreferences(): Promise<DesktopPreferences | null>;
  savePreferences(p: DesktopPreferences): Promise<DesktopPreferences | null>;
  getStorageStatus(): Promise<StorageStatus | null>;
  migratePortableData(mode: "copy" | "keep-portable" | "use-appdata"): Promise<MigrationResult | null>;
  setProjectRoot(dir: string): Promise<StorageStatus | null>;
  addMediaRoot(dir: string): Promise<DesktopPreferences | null>;
  removeMediaRoot(dir: string): Promise<DesktopPreferences | null>;
  pickFile(title: string, filters?: DialogFilter[], defaultDir?: string): Promise<string>;
  pickFiles(title: string, filters?: DialogFilter[], defaultDir?: string): Promise<string[]>;
  pickFolder(title: string, defaultDir?: string): Promise<string>;
  pickSaveFile(title: string, defaultName: string, filters?: DialogFilter[], defaultDir?: string): Promise<string>;
  importPaths(paths: string[], copySmallAssets?: boolean): Promise<ImportResult | null>;
  listMediaRefs(): Promise<MediaRef[]>;
  removeMediaRef(id: string): Promise<void>;
  revealInExplorer(targetPath: string): Promise<boolean>;
  getDriveHealth(): Promise<DriveHealth[]>;
  getDiagnostics(limit?: number): Promise<DiagnosticsBundle | null>;
  exportDiagnosticsZIP(): Promise<string>;
  openLogsFolder(): Promise<boolean>;
  copyText(text: string): Promise<boolean>;
  openExternalURL(rawURL: string): Promise<boolean>;
  listIntegrations(): Promise<IntegrationStatus[]>;
  exportProjectToFile(id: string, format: "json" | "zip"): Promise<string>;
  importProjectFromPath(filePath: string): Promise<{ project: import("./types/studio.js").ProjectSummary; config: import("./types/studio.js").ProjectConfig; configVersion: number } | null>;
  windowMinimize(): Promise<void>;
  windowToggleMaximize(): Promise<void>;
  windowIsMaximized(): Promise<boolean>;
  windowClose(): Promise<void>;
  requestQuit(force?: boolean): Promise<boolean>;
  setWindowTitle(title: string): Promise<void>;
  onFileDrop(cb: (payload: FileDropPayload) => void): () => void;
  onConfirmQuit(cb: () => void): () => void;
  onSecondInstance(cb: (args: unknown) => void): () => void;
}

function detectServerMeta(): string {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="raya-server-url"]');
  const raw = meta?.content?.trim();
  if (raw && /^https?:\/\/127\.0\.0\.1(:\d+)?$/i.test(raw)) {
    return raw.replace(/\/+$/, "");
  }
  return "";
}

function detectEnvironment(service: WailsDesktopService | undefined): BridgeEnvironment {
  if (service) return "wails";
  if (window.obsstudio || /OBS\//i.test(navigator.userAgent)) return "obs-dock";
  return "browser";
}

function fallbackCopy(text: string): boolean {
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    area.style.pointerEvents = "none";
    document.body.append(area);
    area.focus();
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

async function fetchJSONOptional<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export function createDesktopBridge(): DesktopBridge {
  const service = window.go?.desktop?.Service;
  const runtime = window.runtime;
  const env = detectEnvironment(service);
  const isDesktop = env === "wails" && !!service;
  let cachedServerUrl = detectServerMeta();

  const getServerBaseUrl = (): string => {
    if (cachedServerUrl) return cachedServerUrl;
    if (location.protocol === "http:" || location.protocol === "https:") {
      return location.origin;
    }
    return "http://127.0.0.1:18765";
  };

  const getWebSocketUrl = (role: "control" | "overlay" = "control"): string => {
    const base = getServerBaseUrl();
    const wsBase = base.replace(/^http:/i, "ws:").replace(/^https:/i, "wss:");
    return `${wsBase}/ws?role=${encodeURIComponent(role)}`;
  };

  const browserAppInfo = (): AppInfo => ({
    name: "RAYA Studio",
    version: "0.19.2",
    buildDate: "",
    goVersion: "",
    os: navigator.platform || "browser",
    arch: "",
    mode: env === "obs-dock" ? "obs-dock" : "browser",
    storageMode: "custom",
    serverUrl: getServerBaseUrl(),
    wsUrl: getWebSocketUrl("control"),
    dataDir: "",
    logsDir: "",
    exeDir: "",
    webview2Version: "",
    pid: 0,
  });

  const subscribeWails = (eventName: string, handler: (...args: unknown[]) => void): (() => void) => {
    if (!isDesktop || !runtime?.EventsOn) return () => {};
    try {
      const off = runtime.EventsOn(eventName, handler);
      return typeof off === "function" ? off : () => runtime.EventsOff?.(eventName);
    } catch {
      return () => {};
    }
  };

  return {
    env,
    isDesktop,
    isObsDock: env === "obs-dock",
    getServerBaseUrl,
    getWebSocketUrl,

    async getAppInfo() {
      if (isDesktop && service) {
        try {
          const info = await service.GetAppInfo();
          if (info?.serverUrl) cachedServerUrl = info.serverUrl.replace(/\/+$/, "");
          return info;
        } catch {
          return browserAppInfo();
        }
      }
      return browserAppInfo();
    },

    async getPreferences() {
      if (!isDesktop || !service) return null;
      try {
        return await service.GetPreferences();
      } catch {
        return null;
      }
    },

    async savePreferences(p) {
      if (!isDesktop || !service) return null;
      try {
        return await service.SavePreferences(p);
      } catch {
        return null;
      }
    },

    async getStorageStatus() {
      if (!isDesktop || !service) return null;
      try {
        return await service.GetStorageStatus();
      } catch {
        return null;
      }
    },

    async migratePortableData(mode) {
      if (!isDesktop || !service) return null;
      return service.MigratePortableData(mode);
    },

    async setProjectRoot(dir) {
      if (!isDesktop || !service) return null;
      return service.SetProjectRoot(dir);
    },

    async addMediaRoot(dir) {
      if (!isDesktop || !service) return null;
      return service.AddMediaRoot(dir);
    },

    async removeMediaRoot(dir) {
      if (!isDesktop || !service) return null;
      return service.RemoveMediaRoot(dir);
    },

    async pickFile(title, filters = [], defaultDir = "") {
      if (!isDesktop || !service) return "";
      return service.PickFile(title, defaultDir, filters);
    },

    async pickFiles(title, filters = [], defaultDir = "") {
      if (!isDesktop || !service) return [];
      return service.PickFiles(title, defaultDir, filters);
    },

    async pickFolder(title, defaultDir = "") {
      if (!isDesktop || !service) return "";
      return service.PickFolder(title, defaultDir);
    },

    async pickSaveFile(title, defaultName, filters = [], defaultDir = "") {
      if (!isDesktop || !service) return "";
      return service.PickSaveFile(title, defaultDir, defaultName, filters);
    },

    async importPaths(paths, copySmallAssets = true) {
      if (!isDesktop || !service || !paths.length) return null;
      return service.ImportPaths(paths, copySmallAssets);
    },

    async listMediaRefs() {
      if (!isDesktop || !service) return [];
      try {
        const list = await service.ListMediaRefs();
        return Array.isArray(list) ? list : [];
      } catch {
        return [];
      }
    },

    async removeMediaRef(id) {
      if (!isDesktop || !service) return;
      await service.RemoveMediaRef(id);
    },

    async revealInExplorer(targetPath) {
      if (!isDesktop || !service || !targetPath) return false;
      try {
        await service.RevealInExplorer(targetPath);
        return true;
      } catch {
        return false;
      }
    },

    async getDriveHealth() {
      if (!isDesktop || !service) return [];
      try {
        const list = await service.GetDriveHealth();
        return Array.isArray(list) ? list : [];
      } catch {
        return [];
      }
    },

    async getDiagnostics(limit = 120) {
      if (isDesktop && service) {
        try {
          return await service.GetDiagnostics(limit);
        } catch {
          return null;
        }
      }
      const remote = await fetchJSONOptional<DiagnosticsBundle>("/api/diagnostics");
      return remote;
    },

    async exportDiagnosticsZIP() {
      if (!isDesktop || !service) return "";
      const target = await service.PickSaveFile(
        "Export Diagnostics ZIP",
        "",
        "raya-diagnostics.zip",
        [{ displayName: "ZIP Archive", pattern: "*.zip" }],
      );
      if (!target) return "";
      return service.ExportDiagnosticsZIP(target);
    },

    async openLogsFolder() {
      if (!isDesktop || !service) return false;
      try {
        await service.OpenLogsFolder();
        return true;
      } catch {
        return false;
      }
    },

    async copyText(text) {
      if (isDesktop && service) {
        try {
          await service.CopyText(text);
          return true;
        } catch {
          // Fall through to browser clipboard
        }
      }
      if (navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(text);
          return true;
        } catch {
          return fallbackCopy(text);
        }
      }
      return fallbackCopy(text);
    },

    async openExternalURL(rawURL) {
      if (!/^https?:\/\//i.test(rawURL)) return false;
      if (isDesktop && service) {
        try {
          await service.OpenExternalURL(rawURL);
          return true;
        } catch {
          return false;
        }
      }
      window.open(rawURL, "_blank", "noopener,noreferrer");
      return true;
    },

    async listIntegrations() {
      if (isDesktop && service) {
        try {
          const items = await service.ListIntegrations();
          return Array.isArray(items) ? items : [];
        } catch {
          // Fall through to HTTP endpoint
        }
      }
      const payload = await fetchJSONOptional<IntegrationStatus[] | { integrations?: IntegrationStatus[] }>("/api/integrations");
      if (Array.isArray(payload)) return payload;
      if (payload && Array.isArray(payload.integrations)) return payload.integrations;
      return [];
    },

    async exportProjectToFile(id, format) {
      if (!isDesktop || !service?.ExportProjectToFile) return "";
      return service.ExportProjectToFile(id, format, "");
    },

    async importProjectFromPath(filePath) {
      if (!isDesktop || !service?.ImportProjectFromPath) return null;
      return service.ImportProjectFromPath(filePath);
    },

    async windowMinimize() {
      if (service?.WindowMinimize) await service.WindowMinimize();
      else runtime?.WindowMinimise?.();
    },

    async windowToggleMaximize() {
      if (service?.WindowToggleMaximize) await service.WindowToggleMaximize();
      else runtime?.WindowToggleMaximise?.();
    },

    async windowIsMaximized() {
      try {
        if (service?.WindowIsMaximized) return await service.WindowIsMaximized();
        if (runtime?.WindowIsMaximised) return await runtime.WindowIsMaximised();
      } catch {
        return false;
      }
      return false;
    },

    async windowClose() {
      if (service?.WindowClose) await service.WindowClose();
      else runtime?.WindowClose?.();
    },

    async requestQuit(force = false) {
      if (service?.RequestQuit) {
        await service.RequestQuit(force);
        return true;
      }
      return false;
    },

    async setWindowTitle(title) {
      document.title = title;
      if (service?.SetWindowTitle) {
        try {
          await service.SetWindowTitle(title);
        } catch {
          // Ignore non-fatal title error
        }
      }
    },

    onFileDrop(cb) {
      return subscribeWails("desktop:file-drop", (raw) => {
        const data = raw as Partial<FileDropPayload> | undefined;
        if (data && Array.isArray(data.paths)) {
          cb({ x: Number(data.x ?? 0), y: Number(data.y ?? 0), paths: data.paths.map(String) });
        }
      });
    },

    onConfirmQuit(cb) {
      return subscribeWails("desktop:confirm-quit", () => cb());
    },

    onSecondInstance(cb) {
      return subscribeWails("desktop:second-instance", (args) => cb(args));
    },
  };
}
