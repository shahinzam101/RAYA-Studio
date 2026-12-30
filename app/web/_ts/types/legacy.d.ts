declare module "*api.js" {
  import type { AssetListEntry, IntegrationStatus, ProjectConfig, ProjectSummary } from "./studio.js";
  export function exportProjectUrl(id: string, format?: string): string;
  export function shutdownServer(): Promise<{ ok: boolean }>;
  export function uploadAsset(file: File): Promise<{ asset: string }>;
  export function listAssets(): Promise<AssetListEntry[] | { assets?: AssetListEntry[] }>;
  export function deleteAsset(name: string): Promise<{ ok: boolean }>;
  export function getDiagnostics(): Promise<unknown>;
  export function getIntegrations(): Promise<IntegrationStatus[] | { integrations?: IntegrationStatus[] }>;
  export function checkHealth(): Promise<{ status: string; latencyMs: number }>;
  export function listProjects(): Promise<{ activeProjectId: string; projects: ProjectSummary[] }>;
  export function getProject(id: string): Promise<{ project: ProjectSummary; config: ProjectConfig; configVersion: number }>;
}

declare module "*transport.js" {
  import type { AckMessage, LegacyBus, StudioSnapshot } from "./studio.js";
  export function connect(
    role: "control" | "overlay",
    onState: (next: StudioSnapshot) => void,
    onConnection: (connected: boolean) => void,
    onError?: (message: string) => void,
    onAck?: (result: AckMessage) => void,
    explicitWsUrl?: string,
  ): LegacyBus;
}

declare module "*store.js" {
  import type { LegacyStore, ProjectConfig, StudioSnapshot } from "./studio.js";
  export function createStore(opts?: {
    onState?: (payload: { state: StudioSnapshot; activeConfig: ProjectConfig | null }) => void;
    onActiveConfigChanged?: (payload: { restarted: boolean; activeConfig: ProjectConfig | null }) => void;
    onDraftChanged?: () => void;
    onSaveStateChanged?: () => void;
    onConnectionChanged?: (online: boolean) => void;
    confirm?: (title: string, detail: string) => Promise<boolean>;
    notify?: (message: string, error?: boolean) => void;
  }): LegacyStore;
}

declare module "*editors.js" {
  import type { ProjectConfig } from "./studio.js";
  export const kinds: Record<string, string>;
  export const platforms: Record<string, string>;
  export const SECTION_DEFS: Array<{ id: string; labelFa: string; labelEn: string }>;
  export function getKinds(builtInBrand?: string, en?: boolean): Record<string, string>;
  export function makeEditors(
    container: HTMLElement,
    cfg: ProjectConfig,
    changed: () => void,
    notify: (msg: string, error?: boolean) => void,
    sample: (kind?: string, args?: Record<string, unknown>) => void,
    options?: { sections?: string[] },
  ): void;
}

declare module "*form-primitives.js" {
  export function el(tag: string, text?: string, className?: string): HTMLElement;
  export function button(text: string, onClick: (event: MouseEvent) => void, className?: string): HTMLButtonElement;
  export function setButtonLabel(target: HTMLElement | null, text: string): void;
  export function download(data: unknown, filename: string): void;
  export function normalizePersianSearch(value: string): string;
}

declare module "*studio-ui.js" {
  export const maxCountdownSeconds: number;
  export const appThemes: Record<string, { label: string; swatches: string[] }>;
  export const broadcastThemes: Record<string, { label: string; swatches: string[] }>;
  export function icon(name: string): SVGSVGElement;
  export function formatClockFa(ms: number): string;
  export function eventAgnosticLabels(builtInBrand?: string): Record<string, string>;
}

declare module "*graphics.js" {
  export const defaultLogo: string;
  export function assetURL(name: string): string;
  export function portraitURL(name: string): string;
  export function platformIcon(platform: string): HTMLElement;
}

declare module "*countdown-card.js" {
  import type { ProjectConfig } from "./studio.js";
  export interface CountdownController {
    syncFromConfig(cfg: ProjectConfig | null): void;
    updateReadout(): void;
    relocalize?(): void;
  }
  export function createCountdownController(opts: Record<string, unknown>): CountdownController;
}

declare module "*live-deck.js" {
  export interface LiveDeckController {
    build(): void;
    refresh(): void;
    relocalize?(): void;
    setCategory?(category: string): void;
    getCategory?(): string;
    syncScreenTimer(): void;
  }
  export function createLiveDeck(opts: Record<string, unknown>): LiveDeckController;
}

declare module "*message-desk.js" {
  import type { ProjectConfig, StudioSnapshot } from "./studio.js";
  export interface MessageDeskController {
    refresh(snapshot: StudioSnapshot | null, config: ProjectConfig | null, online: boolean, saving: boolean): void;
    relocalize?(): void;
  }
  export function messageDesk(root: HTMLElement, hooks: Record<string, unknown>): MessageDeskController;
}

declare module "*layout-editor.js" {
  import type { ProjectConfig } from "./studio.js";
  import type { LegacyLayoutEditor } from "../workspaces/graphics.js";
  export function layoutEditor(
    frame: HTMLIFrameElement,
    getConfig: () => ProjectConfig | null,
    preview: (spec: Record<string, unknown>) => void,
    changed: (source?: string) => void,
  ): LegacyLayoutEditor;
}

declare module "*projects-ui.js" {
  export interface ProjectsUIController {
    update(next: Record<string, unknown>): void;
    relocalize?(): void;
    open(): void;
    close(): void;
  }
  export function createProjectsUI(handlers: Record<string, unknown>): ProjectsUIController;
}

declare module "*preview-model.js" {
  import type { PreviewOptionsPayload, ProjectConfig } from "./studio.js";
  export function buildLivePreview(args: Record<string, unknown>): { cue: string; preview: Record<string, unknown> };
  export function buildDesignPreview(args: Record<string, unknown>): {
    label: string;
    needsSyncBeforeExit: boolean;
    preview: Record<string, unknown>;
  };
  export function postPreviewSnapshot(
    frame: HTMLIFrameElement,
    brand: ProjectConfig["brand"] | undefined,
    selection: unknown,
    guides: boolean,
  ): void;
  export function postPreviewExit(frame: HTMLIFrameElement): void;
  export function postPreviewOptions(frame: HTMLIFrameElement, options?: PreviewOptionsPayload): void;
  export function postQueryLayers(frame: HTMLIFrameElement): void;
}
