export type BroadcastThemeId = "dark" | "light" | "event" | "atmosphere";
export type AppThemePreference = "system" | "light" | "dark";
export type AppLocale = "fa" | "en";
export type LowerThirdVariant = "editorial" | "minimal" | "event";
export type MessageMode = "bar" | "crawl" | "highlight" | "popup";
export type MessageTheme = "dark" | "light" | "event";
export type MessageIcon = "" | "info" | "website" | "instagram" | "telegram" | "qr";
export type SlateMood =
  | "soon"
  | "interval"
  | "technical"
  | "ending"
  | "thanks"
  | "break"
  | "apology"
  | "promo"
  | "results";

export type LayoutAnchor =
  | "top-left"
  | "top-center"
  | "top-right"
  | "middle-left"
  | "center"
  | "middle-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

export type GraphicKind =
  | "lower"
  | "social"
  | "event"
  | "university"
  | "sponsor"
  | "countdown"
  | "ticker"
  | "message"
  | "qr"
  | "segment"
  | "screen"
  | "results";

export type WorkspaceViewId =
  | "home"
  | "live"
  | "graphics"
  | "projects"
  | "media"
  | "outputs"
  | "settings";

export interface Placement {
  x: number;
  y: number;
  scale: number;
  anchor: LayoutAnchor;
}

export interface SceneMark {
  layout?: Placement;
  opacity?: number;
}

export interface SceneLook {
  backgroundColor?: string;
  accentColor?: string;
  intensity?: number;
  particles?: number;
  font?: string;
  titleSize?: number;
  enter?: number;
  exit?: number;
  logoVariant?: string;
  logoSpacing?: number;
  university?: boolean;
  eventMark?: SceneMark;
  universityMark?: SceneMark;
}

export interface Guest {
  name: string;
  title: string;
  organization: string;
  category: string;
  logo: string;
}

export interface LinkItem {
  platform: string;
  label: string;
  value: string;
}

export interface Sponsor {
  name: string;
  asset: string;
  enabled: boolean;
  opacity?: number;
}

export interface StyleConfig {
  position: string;
  scale: number;
  fontSize: number;
  hold: number;
  enter: number;
  exit: number;
  color: string;
}

export interface BrandingConfig {
  builtInBrand?: string;
  orgLabel?: string;
  thanksEyebrow?: string;
  navy: string;
  orange: string;
  white: string;
  ink: string;
  font: string;
  logoVariant?: string;
  logo: string;
  safe: number;
  opacity: number;
  animate: boolean;
  universityLogo?: string;
  universityOpacity?: number;
  universityScale?: number;
  locale?: string;
}

export interface CountdownConfig {
  heading: string;
  subtitle: string;
  target: string;
  seconds: number;
  mode: "duration" | "target" | string;
  fullscreen: boolean;
  autoHide: boolean;
  theme?: BroadcastThemeId | string;
  background?: string;
  logo: boolean;
  still?: boolean;
  look?: SceneLook;
}

export interface TickerConfig {
  messages: string[];
  scroll: boolean;
  speed: number;
}

export interface QRConfig {
  url: string;
  title: string;
  size: number;
}

export interface PromoConfig {
  format?: "" | "workshop" | "webinar" | string;
  speaker?: string;
  role?: string;
  portrait?: string;
  cutout?: boolean;
  orgLabel?: string;
  date?: string;
  time?: string;
  venue?: string;
  url?: string;
  qr?: string;
  highlights?: string[];
  description?: string;
}

export interface SlateConfig {
  promo?: PromoConfig;
  heading: string;
  subtitle: string;
  background: string;
  logo: boolean;
  countdown: boolean;
  theme?: BroadcastThemeId | string;
  mood?: SlateMood | string;
  still?: boolean;
  layout?: Placement;
  look?: SceneLook;
  returnSeconds?: number;
}

export interface MessageEntry {
  name: string;
  category: string;
  text: string;
  mode: MessageMode;
  theme: MessageTheme;
  label: string;
  icon: MessageIcon;
  lines: number;
  hold: number;
  speed: number;
}

export interface MessageLook {
  face?: string; motion?: string; palette?: string;
  width: number;
  padding: number;
  margin: number;
  radius: number;
  font: number;
  opacity: number;
  accent: string;
  align: "right" | "center" | "left";
  border: "edge" | "outline" | "none";
}

export interface ResultColumn {
  key: string;
  label: string;
}

export interface ResultRow {
  values: Record<string, string>;
  badge?: string;
  winner?: boolean;
}

export interface ResultBoard {
  id: string;
  name: string;
  eyebrow?: string;
  subtitle?: string;
  footnote?: string;
  theme?: BroadcastThemeId | string;
  accent?: string;
  layout?: "auto" | "podium" | "cards" | "table" | string;
  pageSize?: number;
  autoCycle?: boolean;
  cycleSeconds?: number;
  logo: boolean;
  look?: SceneLook;
  columns: ResultColumn[];
  rows: ResultRow[];
}

export interface ProjectConfig {
  version: number;
  messages: MessageEntry[];
  messageLook: MessageLook;
  presenter: Guest;
  guests: Guest[];
  links: LinkItem[];
  socialMode: "together" | "sequential" | string;
  socialPlatforms: string[];
  socialRepeat: boolean;
  socialInterval: number;
  sponsors: Sponsor[];
  sponsorAuto: boolean;
  sponsorInterval: number;
  countdown: CountdownConfig;
  ticker: TickerConfig;
  qr: QRConfig;
  segments: string[];
  webinarPresetsAdded?: boolean;
  workshopPresetAdded?: boolean;
  judgingPresetsAdded?: boolean;
  promoCountdownAdded?: boolean;
  apologyPresetAdded?: boolean;
  resultsPresetsAdded?: boolean;
  results?: ResultBoard[];
  slates: SlateConfig[];
  styles: Record<string, StyleConfig>;
  brand: BrandingConfig;
  keys: Record<string, string>;
  theme: BroadcastThemeId | string;
  lowerThird: LowerThirdVariant | string;
  layouts?: Record<string, Placement>;
}

export interface ProjectSummary {
  id: string;
  name: string;
  description?: string;
  builtInBrand?: string;
  archived?: boolean;
  createdAt?: string;
  updatedAt?: string;
  lastOpenedAt?: string;
  configVersion?: number;
}

export interface ProfileSummary {
  id: string;
  name: string;
  description?: string;
  builtIn?: boolean;
  builtInBrand?: string;
}

export interface ClockState {
  deadline?: number;
  remaining?: number;
  running?: boolean;
}

export interface LiveGraphic {
  id: number;
  kind: GraphicKind | string;
  cue?: string;
  style: StyleConfig;
  start: number;
  end: number;
  full: boolean;
  heading?: string;
  subtitle?: string;
  detail?: string;
  category?: string;
  asset?: string;
  links?: LinkItem[];
  qr?: string;
  size?: number;
  scroll?: boolean;
  speed?: number;
  logo?: boolean;
  clock?: boolean;
  layout?: Placement;
  theme?: string;
  mood?: string;
  variant?: string;
  still?: boolean;
  opacity?: number;
  look?: SceneLook;
  promo?: PromoConfig;
  message?: MessageEntry;
  messageLook?: MessageLook;
  returnSeconds?: number;
}

export interface StudioSnapshot {
  type: "state";
  boot: string;
  revision: number;
  now: number;
  activeProjectId?: string;
  projects?: ProjectSummary[];
  profiles?: ProfileSummary[];
  brand: BrandingConfig;
  graphics: Record<string, LiveGraphic>;
  clock: ClockState | null;
  live: boolean;
  paused: boolean;
  queued: string[];
  overlays: number;
  messageQueue?: MessageEntry[];
  pendingMessage?: MessageEntry | null;
  warning?: string;
  config?: ProjectConfig;
  configVersion?: number;
}

export interface AckMessage {
  type: "ack";
  id: string;
  ok: boolean;
  error?: string;
}

export interface PreviewLayerRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PreviewLayerTarget {
  key: string;
  rect: PreviewLayerRect;
}

export interface PreviewLayerMeta {
  id: number;
  kind: string;
  full: boolean;
  mood?: string;
  zIndex: number;
  state: "entering" | "active" | "leaving" | string;
  visible: boolean;
  rect: PreviewLayerRect;
  anchor?: string;
  scale?: number;
  opacity?: number;
  hasClock?: boolean;
  targets?: PreviewLayerTarget[];
}

export interface PreviewStageState {
  width: number;
  height: number;
  scale: number;
  lightSlate: boolean;
  previewFull: boolean;
  design: boolean;
  guides: boolean;
  live: boolean;
  activeCount: number;
}

export interface PreviewOptionsPayload {
  guides?: boolean;
  background?: "simulated" | "checker" | "transparent" | "black";
  safeArea?: boolean;
  crosshair?: boolean;
  pauseAmbient?: boolean;
}

export interface AssetListEntry {
  name: string;
  ext: string;
  mime?: string;
  sizeBytes?: number;
  modTime?: string;
  url?: string;
  usedBy?: string[];
  missing?: boolean;
}

export interface IntegrationStatus {
  id: string;
  name: string;
  kind: string;
  status: "unavailable" | "disconnected" | "connecting" | "connected" | "error" | string;
  description?: string;
  error?: string;
}

export interface LegacyBus {
  send(action: string, fields?: Record<string, unknown>): string | false;
}

export interface LegacyStore {
  bindBus(bus: LegacyBus): void;
  setOnline(nextOnline: boolean): void;
  handleSnapshot(next: StudioSnapshot): void;
  handleAck(result: AckMessage): void;
  markDirty(source?: "setup" | "design" | string): void;
  selectEditingProject(id: string): Promise<boolean>;
  saveEditingProject(opts?: { validate?: () => boolean }): Promise<boolean>;
  reloadEditingProject(): Promise<boolean>;
  importIntoEditingProject(cfg: ProjectConfig): Promise<boolean>;
  restoreActiveDefaults(): Promise<boolean>;
  saveActiveMessages(entries: MessageEntry[]): Promise<boolean>;
  activateProject(id: string, opts?: { clearActive?: boolean; confirm?: boolean }): Promise<boolean>;
  createNewProject(payload: { name: string; profileId: string }): Promise<boolean>;
  renameProject(id: string, name: string): Promise<boolean>;
  duplicateProject(id: string): Promise<boolean>;
  archiveProject(id: string, archived: boolean): Promise<boolean>;
  removeProject(id: string): Promise<boolean>;
  importProjectFile(file: File): Promise<boolean>;
  adoptImportedProject(res: { project: ProjectSummary; config: ProjectConfig; configVersion: number }): void;
  restoreRecoveredDraft(recoveredConfig: ProjectConfig): boolean;
  saveAsProfile(payload: { projectId: string; name: string; description: string }): Promise<boolean>;
  removeProfile(id: string): Promise<boolean>;
  isOnline(): boolean;
  getState(): StudioSnapshot | null;
  getServerNowOffset(): number;
  getActiveProjectId(): string;
  getActiveConfig(): ProjectConfig | null;
  getActiveConfigVersion(): number;
  getEditingProjectId(): string;
  isEditingActive(): boolean;
  getDraft(): ProjectConfig | null;
  getProjects(): ProjectSummary[];
  getProfiles(): ProfileSummary[];
  isDirty(): boolean;
  isSetupDirty(): boolean;
  isOutdated(): boolean;
  isSaving(): boolean;
  hasLiveOutput(): boolean;
}

export interface ThemeManager {
  storageKey: string;
  getPreference(): AppThemePreference;
  getResolved(): "light" | "dark";
  setPreference(pref: AppThemePreference): "light" | "dark";
  subscribe(fn: (pref: AppThemePreference, resolved: "light" | "dark") => void): () => void;
}
