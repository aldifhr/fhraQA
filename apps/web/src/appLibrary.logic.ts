// FILE: appLibrary.logic.ts
// Purpose: The local app/extension catalog, install rules, filtering, and the theme packs
//          those apps bundle for the App Themes library.
// Layer: Web app domain logic
// Exports: catalog types, APP_CATALOG, APP_THEMES, FONT_CATALOG, install/filter helpers,
//          theme and font matching.

import type { ThemePack } from "./theme/theme.logic";

export type AppCategory = "workspace" | "design" | "productivity" | "developer";

/** In-app route an installed catalog app can open. */
export type AppRoute =
  | "/excalidraw"
  | "/infinite-canvas"
  | "/knowledge-graph"
  | "/diagram-studio"
  | "/workflow-builder";

export interface CatalogApp {
  readonly id: string;
  readonly name: string;
  readonly tagline: string;
  readonly publisher: string;
  readonly category: AppCategory;
  readonly icon: string;
  readonly accent: string;
  /** Built-in apps ship with Fhra and cannot be removed. */
  readonly builtIn: boolean;
  readonly themeIds: readonly string[];
  /** In-app route that opens the app, when it has its own surface. */
  readonly route?: AppRoute;
}

export interface AppThemePalette {
  readonly accent: string;
  readonly surface: string;
  readonly ink: string;
}

export interface AppTheme {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly appId: string;
  readonly light: AppThemePalette;
  readonly dark: AppThemePalette;
}

export const APP_CATALOG: readonly CatalogApp[] = [
  {
    id: "notes",
    name: "Notes",
    tagline: "Markdown notes stored beside the workspace.",
    publisher: "Fhra",
    category: "workspace",
    icon: "notes",
    accent: "#d99a2b",
    builtIn: true,
    themeIds: ["paper-trail", "margin-note", "mauve-study", "quiet-sage", "dusty-rose"],
  },
  {
    id: "whiteboards",
    name: "Whiteboards",
    tagline: "Freeform sticky notes for sorting ideas out loud.",
    publisher: "Fhra",
    category: "workspace",
    icon: "board",
    accent: "#3f8f6b",
    builtIn: true,
    themeIds: ["studio-cork", "marker-board", "coral-tide", "studio-lilac", "mint-citrus"],
  },
  {
    id: "kanban",
    name: "Kanban",
    tagline: "The board that ships with every project.",
    publisher: "Fhra",
    category: "workspace",
    icon: "kanban-view",
    accent: "#4d7fd6",
    builtIn: true,
    themeIds: ["swimlane", "dusk-harbor", "chartreuse-lane", "sunlit-pastel"],
  },
  {
    id: "canvas",
    name: "Canvas",
    tagline: "Design documents, frames, and pages.",
    publisher: "Fhra",
    category: "design",
    icon: "canvas-grid",
    accent: "#8a6ad4",
    builtIn: true,
    themeIds: ["blueprint", "grid-paper", "sunset-indigo", "berry-dusk", "salt-air"],
  },
  {
    id: "excalidraw",
    name: "Excalidraw",
    tagline: "A hand-drawn whiteboard for sketches, diagrams, and quick drafts.",
    publisher: "Excalidraw",
    category: "design",
    icon: "draw",
    accent: "#6965db",
    builtIn: false,
    themeIds: [],
    route: "/excalidraw",
  },
  {
    id: "infinite-canvas",
    name: "Infinite Canvas",
    tagline: "A free canvas for images, text, documents, nodes, and agent output.",
    publisher: "Fhra",
    category: "workspace",
    icon: "layers-three",
    accent: "#2f8f83",
    builtIn: false,
    themeIds: [],
    route: "/infinite-canvas",
  },
  {
    id: "knowledge-graph",
    name: "Knowledge Graph",
    tagline: "Connect notes, follow backlinks, and see the graph of what you know.",
    publisher: "Fhra",
    category: "workspace",
    icon: "agent-network",
    accent: "#b06a3f",
    builtIn: false,
    themeIds: [],
    route: "/knowledge-graph",
  },
  {
    id: "diagram-studio",
    name: "Diagram Studio",
    tagline: "Mermaid editor for flowcharts, sequence, state, and architecture diagrams.",
    publisher: "Fhra",
    category: "design",
    icon: "sketchbook",
    accent: "#4d7fd6",
    builtIn: false,
    themeIds: [],
    route: "/diagram-studio",
  },
  {
    id: "workflow-builder",
    name: "Workflow Builder",
    tagline: "A visual node editor for automations that connect several AI agents.",
    publisher: "Fhra",
    category: "productivity",
    icon: "webflow",
    accent: "#8b5cf6",
    builtIn: false,
    themeIds: [],
    route: "/workflow-builder",
  },
];

export const APP_THEMES: readonly AppTheme[] = [
  {
    id: "paper-trail",
    name: "Paper Trail",
    description: "Warm paper and deep ink for long writing sessions.",
    appId: "notes",
    light: { accent: "#b0741f", surface: "#fbf3e2", ink: "#2c2418" },
    dark: { accent: "#e0b35f", surface: "#211d17", ink: "#f4ecdd" },
  },
  {
    id: "studio-cork",
    name: "Studio Cork",
    description: "Corkboard warmth with a green marker accent.",
    appId: "whiteboards",
    light: { accent: "#2f7d5b", surface: "#f4efe4", ink: "#2b2a26" },
    dark: { accent: "#6fc39b", surface: "#1d211e", ink: "#edf2ee" },
  },
  {
    id: "blueprint",
    name: "Blueprint",
    description: "Drafting-table blue for frames and measurements.",
    appId: "canvas",
    light: { accent: "#2b5fd9", surface: "#f4f7ff", ink: "#172033" },
    dark: { accent: "#7ea6ff", surface: "#111827", ink: "#e8eefc" },
  },
  {
    id: "margin-note",
    name: "Margin Note",
    description: "Amber pencil marks in the margin of warm paper.",
    appId: "notes",
    light: { accent: "#9c631f", surface: "#fdf6e8", ink: "#2a2114" },
    dark: { accent: "#e6b568", surface: "#201b14", ink: "#f6eedd" },
  },
  {
    id: "marker-board",
    name: "Marker Board",
    description: "Whiteboard green with a dry-erase sheen.",
    appId: "whiteboards",
    light: { accent: "#2f7a5d", surface: "#f1f8f4", ink: "#14261e" },
    dark: { accent: "#6fc7a1", surface: "#101e18", ink: "#e6f5ed" },
  },
  {
    id: "swimlane",
    name: "Swimlane",
    description: "Column blue for boards that never stop moving.",
    appId: "kanban",
    light: { accent: "#3d6cc2", surface: "#f2f6fd", ink: "#141f33" },
    dark: { accent: "#7fa8ff", surface: "#0f1624", ink: "#e6eeff" },
  },
  {
    id: "grid-paper",
    name: "Grid Paper",
    description: "Drafting blue on a fresh sheet of graph paper.",
    appId: "canvas",
    light: { accent: "#3266b8", surface: "#f3f7ff", ink: "#152136" },
    dark: { accent: "#84aefc", surface: "#101827", ink: "#e6eefc" },
  },
  // Palettes from colorhunt.co's popular collection, mixed into Fhra's accent,
  // surface, and ink roles for the built-in apps. The palette URL above each
  // theme names the four colorhunt colors its light and dark variants come from.
  {
    id: "mauve-study",
    name: "Mauve Study",
    description: "Plum annotations on warm cream for notes kept in the margins.",
    appId: "notes",
    // colorhunt.co/palette/774d78af8eb1b7d0ccf1e3c4
    light: { accent: "#725c73", surface: "#faf5ea", ink: "#3c273c" },
    dark: { accent: "#bfa5c1", surface: "#211622", ink: "#f4e9d0" },
  },
  {
    id: "quiet-sage",
    name: "Quiet Sage",
    description: "Cream stock and olive ink for notes read back a week later.",
    appId: "notes",
    // colorhunt.co/palette/654d3e8d9059c5c598f5eecd
    light: { accent: "#717347", surface: "#f7f1d5", ink: "#382a22" },
    dark: { accent: "#cbcba2", surface: "#2d231c", ink: "#f7f1d5" },
  },
  {
    id: "dusty-rose",
    name: "Dusty Rose",
    description: "Mauve and blush ink for soft drafts and second passes.",
    appId: "notes",
    // colorhunt.co/palette/fbebdaf8bed7c092ad92745b
    light: { accent: "#7d5f70", surface: "#fceee0", ink: "#493a2e" },
    dark: { accent: "#f9c5db", surface: "#2b221b", ink: "#fcefe1" },
  },
  {
    id: "coral-tide",
    name: "Coral Tide",
    description: "Coral markers on a board washed in sea teal.",
    appId: "whiteboards",
    // colorhunt.co/palette/194350ff8882ffc2b49dbeb8
    light: { accent: "#99524e", surface: "#ecf3f1", ink: "#143640" },
    dark: { accent: "#ffc8bc", surface: "#102c34", ink: "#c9dbd8" },
  },
  {
    id: "studio-lilac",
    name: "Studio Lilac",
    description: "Lilac and indigo on cream for late planning sessions.",
    appId: "whiteboards",
    // colorhunt.co/palette/00105b6061b6c9b5e0fcf9ec
    light: { accent: "#5657a4", surface: "#fdfaf0", ink: "#000d49" },
    dark: { accent: "#d1c0e5", surface: "#000a37", ink: "#fcf9ed" },
  },
  {
    id: "mint-citrus",
    name: "Mint Citrus",
    description: "Mint board with citrus markers for quick sorting.",
    appId: "whiteboards",
    // colorhunt.co/palette/e65747f5c46bfaeb9590dcca
    light: { accent: "#c44a3c", surface: "#def5ef", ink: "#511e19" },
    dark: { accent: "#f6c772", surface: "#230d0b", ink: "#fbefaa" },
  },
  {
    id: "dusk-harbor",
    name: "Dusk Harbor",
    description: "Harbour teal against night navy for boards after hours.",
    appId: "kanban",
    // colorhunt.co/palette/0b132b1c25413a506b5bc0be
    light: { accent: "#356f6e", surface: "#ecf7f7", ink: "#161e34" },
    dark: { accent: "#6bc6c5", surface: "#080d1e", ink: "#b5e3e2" },
  },
  {
    id: "chartreuse-lane",
    name: "Chartreuse Lane",
    description: "Deep blue lanes edged in chartreuse for busy boards.",
    appId: "kanban",
    // colorhunt.co/palette/fbfdd8cfd66153a2c7324e90
    light: { accent: "#2d4682", surface: "#fcfde0", ink: "#0e1628" },
    dark: { accent: "#d1d869", surface: "#0f172b", ink: "#fcfdde" },
  },
  {
    id: "sunlit-pastel",
    name: "Sunlit Pastel",
    description: "Sunlit cream and teal for a board that stays calm.",
    appId: "kanban",
    // colorhunt.co/palette/ffefd26ab0aff5a89afff2a5
    light: { accent: "#457272", surface: "#fff3dd", ink: "#203535" },
    dark: { accent: "#f6b1a4", surface: "#101a1a", ink: "#fff2db" },
  },
  {
    id: "sunset-indigo",
    name: "Sunset Indigo",
    description: "Sunset orange over deep indigo for frame studies.",
    appId: "canvas",
    // colorhunt.co/palette/16115e3730aaff653fffc85c
    light: { accent: "#943b25", surface: "#fff0d1", ink: "#110d47" },
    dark: { accent: "#ffcb64", surface: "#0d0a38", ink: "#ffde9d" },
  },
  {
    id: "berry-dusk",
    name: "Berry Dusk",
    description: "Berry magenta and indigo for color explorations.",
    appId: "canvas",
    // colorhunt.co/palette/1d356d52366f86396ec23e73
    light: { accent: "#8c2d53", surface: "#faf0f4", ink: "#14254c" },
    dark: { accent: "#dd95b2", surface: "#101d3c", ink: "#f2d5e0" },
  },
  {
    id: "salt-air",
    name: "Salt Air",
    description: "Sky blue and sun-bleached sand for open pages.",
    appId: "canvas",
    // colorhunt.co/palette/f4baa3f4f0e2a6c8e2619dc6
    light: { accent: "#446e8b", surface: "#f5f2e5", ink: "#253c4b" },
    dark: { accent: "#f6c4b1", surface: "#15232c", ink: "#f5f2e5" },
  },
];

const APP_BY_ID = new Map(APP_CATALOG.map((app) => [app.id, app]));

export function appById(id: string): CatalogApp | null {
  return APP_BY_ID.get(id) ?? null;
}

/** Built-in apps are always available; installed ids only track the extras. */
export function isAppInstalled(
  app: Pick<CatalogApp, "id" | "builtIn">,
  installedAppIds: readonly string[],
): boolean {
  return app.builtIn || installedAppIds.includes(app.id);
}

export function canUninstallApp(app: Pick<CatalogApp, "builtIn">): boolean {
  return !app.builtIn;
}

/** Toggles an extra app; built-in apps keep their install state. */
export function toggleInstalledApp(
  installedAppIds: readonly string[],
  app: Pick<CatalogApp, "id" | "builtIn">,
): string[] {
  if (!canUninstallApp(app)) return [...installedAppIds];
  return installedAppIds.includes(app.id)
    ? installedAppIds.filter((id) => id !== app.id)
    : [...installedAppIds, app.id];
}

export type RailApp = CatalogApp & { readonly route: AppRoute };

/**
 * Installed extra apps that open their own route, so the rail lists them
 * automatically. Built-in apps already own their fixed rail items.
 */
export function installedRailApps(
  installedAppIds: readonly string[],
  apps: readonly CatalogApp[] = APP_CATALOG,
): RailApp[] {
  return apps.filter(
    (app): app is RailApp =>
      canUninstallApp(app) && app.route !== undefined && installedAppIds.includes(app.id),
  );
}

export function appRouteMatchesPathname(pathname: string, route: AppRoute): boolean {
  return pathname === route || pathname.startsWith(`${route}/`);
}

/** The catalog app route that owns this pathname, or null for a non-app route. */
export function appRouteForPathname(
  pathname: string,
  apps: readonly CatalogApp[] = APP_CATALOG,
): AppRoute | null {
  return (
    apps.find(
      (app): app is RailApp =>
        app.route !== undefined && appRouteMatchesPathname(pathname, app.route),
    )?.route ?? null
  );
}

/** The installed rail app whose route owns this pathname, or null. */
export function installedRailAppForPathname(
  pathname: string,
  installedAppIds: readonly string[],
  apps: readonly CatalogApp[] = APP_CATALOG,
): RailApp | null {
  return (
    installedRailApps(installedAppIds, apps).find((app) =>
      appRouteMatchesPathname(pathname, app.route),
    ) ?? null
  );
}

export interface AppFilter {
  readonly query: string;
  readonly category: AppCategory | null;
  readonly installedOnly?: boolean;
  readonly installedAppIds?: readonly string[];
}

/**
 * Filters the catalog and lists installed apps first, so a saved install stays visible
 * above the rest of the shelf. Built-in apps always count as installed.
 */
export function filterApps(apps: readonly CatalogApp[], input: AppFilter): CatalogApp[] {
  const query = input.query.trim().toLowerCase();
  const installedAppIds = input.installedAppIds ?? [];
  return apps
    .filter((app) => {
      if (input.installedOnly === true && !isAppInstalled(app, installedAppIds)) return false;
      if (input.category !== null && app.category !== input.category) return false;
      if (query.length === 0) return true;
      return (
        app.name.toLowerCase().includes(query) ||
        app.tagline.toLowerCase().includes(query) ||
        app.publisher.toLowerCase().includes(query)
      );
    })
    .toSorted(
      (left, right) =>
        Number(isAppInstalled(right, installedAppIds)) -
        Number(isAppInstalled(left, installedAppIds)),
    );
}

export function installedAppCount(apps: readonly CatalogApp[], installedAppIds: readonly string[]) {
  return apps.filter((app) => isAppInstalled(app, installedAppIds)).length;
}

export const APP_CATEGORY_LABELS: Record<AppCategory, string> = {
  workspace: "apps_category_workspace",
  design: "apps_category_design",
  productivity: "apps_category_productivity",
  developer: "apps_category_developer",
};

export function themesForApp(appId: string): AppTheme[] {
  return APP_THEMES.filter((theme) => theme.appId === appId);
}

export function themeById(id: string): AppTheme | null {
  return APP_THEMES.find((theme) => theme.id === id) ?? null;
}

/** Themes whose app is installed (built-ins count as installed). */
export function availableThemes(
  installedAppIds: readonly string[],
  input?: { readonly installedOnly?: boolean },
): AppTheme[] {
  if (!input?.installedOnly) return [...APP_THEMES];
  return APP_THEMES.filter((theme) => {
    const app = appById(theme.appId);
    return app !== null && isAppInstalled(app, installedAppIds);
  });
}

/** Whether the active theme pack already carries this app theme's palette. */
export function themeMatchesPack(theme: AppTheme, pack: ThemePack, variant: "light" | "dark") {
  const palette = variant === "light" ? theme.light : theme.dark;
  const color = pack.theme;
  return (
    color.accent.toLowerCase() === palette.accent.toLowerCase() &&
    color.surface.toLowerCase() === palette.surface.toLowerCase() &&
    color.ink.toLowerCase() === palette.ink.toLowerCase()
  );
}

// ─── Font catalog ────────────────────────────────────────────────────────

export type AppFontKind = "interface" | "display" | "code";

/** Which theme face an applied font takes: the interface face or the code face. */
export type AppFontTarget = "ui" | "code";

export interface CatalogFont {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  /** CSS font-family value written to the theme pack when the font is applied. */
  readonly family: string;
  readonly kind: AppFontKind;
  /** Faces this font can take, so a mono is never offered as the interface face. */
  readonly targets: readonly AppFontTarget[];
  /** Bundled with Fhra (a webfont or the self-hosted variable font) vs a system font. */
  readonly bundled: boolean;
}

export const FONT_CATALOG: readonly CatalogFont[] = [
  {
    id: "dm-sans",
    name: "DM Sans",
    description: "Fhra's default interface face: a low-contrast geometric sans.",
    family: "DM Sans",
    kind: "interface",
    targets: ["ui"],
    bundled: true,
  },
  {
    id: "inter",
    name: "Inter",
    description: "Screen-tuned grotesque that stays legible at dense UI sizes.",
    family: "Inter",
    kind: "interface",
    targets: ["ui"],
    bundled: true,
  },
  {
    id: "geist",
    name: "Geist",
    description: "A restrained neutral sans for a quieter, flatter shell.",
    family: "Geist",
    kind: "interface",
    targets: ["ui"],
    bundled: true,
  },
  {
    id: "system-ui",
    name: "System UI",
    description: "The native stack (SF Pro on macOS) instead of a bundled face.",
    family: "system-ui",
    kind: "interface",
    targets: ["ui"],
    bundled: false,
  },
  {
    id: "cal-sans",
    name: "Cal Sans",
    description: "A tall display sans for mastheads and panel titles.",
    family: "Cal Sans",
    kind: "display",
    targets: ["ui"],
    bundled: true,
  },
  {
    id: "fraunces",
    name: "Fraunces",
    description: "The editorial serif Fhra already uses for panel titles.",
    family: "Fraunces",
    kind: "display",
    targets: ["ui"],
    bundled: true,
  },
  {
    id: "geist-mono",
    name: "Geist Mono",
    description: "The default code face: even spacing with a short x-height.",
    family: "Geist Mono",
    kind: "code",
    targets: ["code"],
    bundled: true,
  },
  {
    id: "jetbrains-mono",
    name: "JetBrains Mono",
    description: "Tall x-height and wide punctuation for long code reading.",
    family: "JetBrains Mono Variable",
    kind: "code",
    targets: ["code"],
    bundled: true,
  },
  {
    id: "sf-mono",
    name: "SF Mono",
    description: "macOS's own monospace face, sized for the system UI.",
    family: "SF Mono",
    kind: "code",
    targets: ["code"],
    bundled: false,
  },
  {
    id: "menlo",
    name: "Menlo",
    description: "The dependable macOS fallback monospace.",
    family: "Menlo",
    kind: "code",
    targets: ["code"],
    bundled: false,
  },
];

export const FONT_KIND_LABELS: Record<AppFontKind, string> = {
  interface: "fonts_kindInterface",
  display: "fonts_kindDisplay",
  code: "fonts_kindCode",
};

export interface FontFilter {
  readonly query: string;
  readonly kind: AppFontKind | null;
}

export function filterFonts(fonts: readonly CatalogFont[], input: FontFilter): CatalogFont[] {
  const query = input.query.trim().toLowerCase();
  return fonts.filter((font) => {
    if (input.kind !== null && font.kind !== input.kind) return false;
    if (query.length === 0) return true;
    return (
      font.name.toLowerCase().includes(query) ||
      font.description.toLowerCase().includes(query) ||
      font.family.toLowerCase().includes(query)
    );
  });
}

function normalizeFontFamilyName(value: string | null): string {
  return value?.trim().replaceAll('"', "").replaceAll("'", "").toLowerCase() ?? "";
}

/** Compares family names the way CSS does: case and quotes do not distinguish them. */
export function sameFontFamily(left: string | null, right: string | null): boolean {
  const normalizedLeft = normalizeFontFamilyName(left);
  return normalizedLeft.length > 0 && normalizedLeft === normalizeFontFamilyName(right);
}

/** Whether the active theme pack already renders this face in `target` position. */
export function fontMatchesPack(font: CatalogFont, pack: ThemePack, target: AppFontTarget) {
  const packFamily = target === "ui" ? pack.theme.fonts.ui : pack.theme.fonts.code;
  return sameFontFamily(packFamily, font.family);
}
