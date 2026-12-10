// FILE: appLibrary.logic.test.ts
// Purpose: Verifies catalog integrity, install rules, filtering, theme availability,
//          and font matching against the active theme pack.
// Layer: Domain logic test

import { describe, expect, it } from "vitest";

import {
  APP_CATALOG,
  APP_THEMES,
  FONT_CATALOG,
  appById,
  appRouteForPathname,
  availableThemes,
  canUninstallApp,
  filterApps,
  filterFonts,
  fontMatchesPack,
  installedAppCount,
  installedRailAppForPathname,
  installedRailApps,
  isAppInstalled,
  sameFontFamily,
  themeById,
  themeMatchesPack,
  toggleInstalledApp,
  type CatalogApp,
} from "./appLibrary.logic";
import { DEFAULT_CHROME_THEME_BY_VARIANT, type ThemePack } from "./theme/theme.logic";

const builtIn = APP_CATALOG.find((app) => app.builtIn)!;
// Every catalog app is built-in today; a synthetic entry keeps the install rules covered.
const extra: CatalogApp = { ...builtIn, id: "preview-app", name: "Preview App", builtIn: false };

describe("app catalog", () => {
  it("keeps ids unique, every theme pointing at a known app, and app theme ids consistent", () => {
    expect(new Set(APP_CATALOG.map((app) => app.id)).size).toBe(APP_CATALOG.length);
    expect(new Set(APP_THEMES.map((theme) => theme.id)).size).toBe(APP_THEMES.length);
    for (const theme of APP_THEMES) {
      expect(appById(theme.appId)).not.toBeNull();
    }
    for (const app of APP_CATALOG) {
      for (const themeId of app.themeIds) {
        expect(themeById(themeId)?.appId).toBe(app.id);
      }
    }
  });

  it("treats built-in apps as installed and never toggles them", () => {
    expect(isAppInstalled(builtIn, [])).toBe(true);
    expect(canUninstallApp(builtIn)).toBe(false);
    expect(toggleInstalledApp([], builtIn)).toEqual([]);
    expect(isAppInstalled(extra, [])).toBe(false);
    expect(canUninstallApp(extra)).toBe(true);
    expect(isAppInstalled(extra, toggleInstalledApp([], extra))).toBe(true);
    expect(toggleInstalledApp([extra.id], extra)).toEqual([]);
  });

  it("counts built-ins and installed extras", () => {
    const builtIns = APP_CATALOG.filter((app) => app.builtIn).length;
    expect(installedAppCount(APP_CATALOG, [])).toBe(builtIns);
    expect(installedAppCount([...APP_CATALOG, extra], [extra.id])).toBe(builtIns + 1);
  });

  it("offers only installed extras with a route to the rail", () => {
    expect(installedRailApps([])).toEqual([]);
    const extraIds = APP_CATALOG.filter((app) => !app.builtIn).map((app) => app.id);
    const railApps = installedRailApps(extraIds);
    expect(railApps.length).toBeGreaterThan(0);
    expect(railApps.every((app) => !app.builtIn && app.route !== undefined)).toBe(true);
    // Built-in apps already own their fixed rail items and never add a dynamic one.
    expect(
      installedRailApps(APP_CATALOG.filter((app) => app.builtIn).map((app) => app.id)),
    ).toEqual([]);
  });

  it("finds the catalog app route that owns a pathname regardless of install state", () => {
    expect(appRouteForPathname("/excalidraw/detail")).toBe("/excalidraw");
    expect(appRouteForPathname("/apps")).toBeNull();
    expect(appRouteForPathname("/emails")).toBeNull();
  });

  it("matches a pathname to the installed rail app that owns it", () => {
    const installed = ["excalidraw", "infinite-canvas"];
    expect(installedRailAppForPathname("/excalidraw", installed)?.id).toBe("excalidraw");
    expect(installedRailAppForPathname("/infinite-canvas/node-1", installed)?.id).toBe(
      "infinite-canvas",
    );
    expect(installedRailAppForPathname("/excalidraw", [])).toBeNull();
    expect(installedRailAppForPathname("/apps", installed)).toBeNull();
    expect(installedRailAppForPathname("/excalidrawish", installed)).toBeNull();
  });

  it("filters by category and by name, tagline, or publisher", () => {
    const design = filterApps(APP_CATALOG, { query: "", category: "design" });
    expect(design.length).toBeGreaterThan(0);
    expect(design.every((app) => app.category === "design")).toBe(true);
    expect(filterApps(APP_CATALOG, { query: "", category: null })).toHaveLength(APP_CATALOG.length);
    const canvasMatches = filterApps(APP_CATALOG, { query: "CANVAS", category: null });
    // Built-in Canvas sorts first; Infinite Canvas is an uninstalled extra.
    expect(canvasMatches[0]).toEqual(expect.objectContaining({ id: "canvas" }));
    expect(canvasMatches.map((app) => app.id)).toContain("infinite-canvas");
    expect(filterApps(APP_CATALOG, { query: "Fhra", category: null }).length).toBeGreaterThan(0);
    expect(filterApps(APP_CATALOG, { query: "nothing-matches", category: null })).toEqual([]);
  });

  it("filters to installed apps and lists saved extras above uninstalled ones", () => {
    const uninstalled: CatalogApp = { ...extra, id: "uninstalled-app", name: "Uninstalled App" };
    const apps = [...APP_CATALOG, extra, uninstalled];
    const installed = [extra.id];
    const installedOnly = filterApps(apps, {
      query: "",
      category: null,
      installedOnly: true,
      installedAppIds: installed,
    });
    expect(installedOnly).toHaveLength(installedAppCount(apps, installed));
    expect(installedOnly.every((app) => isAppInstalled(app, installed))).toBe(true);

    const all = filterApps(apps, { query: "", category: null, installedAppIds: installed });
    const savedIndex = all.findIndex((app) => app.id === extra.id);
    const firstUninstalled = all.findIndex((app) => !isAppInstalled(app, installed));
    expect(firstUninstalled).toBeGreaterThan(-1);
    expect(savedIndex).toBeLessThan(firstUninstalled);
  });

  it("only offers themes from installed apps when the filter is on", () => {
    expect(availableThemes([])).toHaveLength(APP_THEMES.length);
    expect(availableThemes([], { installedOnly: true })).toHaveLength(APP_THEMES.length);
    expect(availableThemes([extra.id], { installedOnly: true })).toHaveLength(APP_THEMES.length);
  });

  it("matches an app theme against a theme pack regardless of hex case", () => {
    const theme = APP_THEMES[0]!;
    const pack: ThemePack = {
      codeThemeId: "fhra",
      theme: {
        ...DEFAULT_CHROME_THEME_BY_VARIANT.light,
        accent: theme.light.accent.toUpperCase(),
        surface: theme.light.surface,
        ink: theme.light.ink,
      },
    };
    expect(themeMatchesPack(theme, pack, "light")).toBe(true);
    expect(themeMatchesPack(theme, pack, "dark")).toBe(false);
  });
});

describe("font catalog", () => {
  const fontById = (id: string) => {
    const font = FONT_CATALOG.find((candidate) => candidate.id === id);
    if (font === undefined) throw new Error(`Missing font ${id}`);
    return font;
  };

  it("keeps font ids unique and offers every target only where it can render", () => {
    expect(new Set(FONT_CATALOG.map((font) => font.id)).size).toBe(FONT_CATALOG.length);
    for (const font of FONT_CATALOG) {
      expect(font.targets.length).toBeGreaterThan(0);
      for (const target of font.targets) {
        expect(target === "ui" || target === "code").toBe(true);
      }
    }
  });

  it("filters by kind and by name or family regardless of case", () => {
    expect(filterFonts(FONT_CATALOG, { query: "", kind: null })).toHaveLength(FONT_CATALOG.length);
    const mono = filterFonts(FONT_CATALOG, { query: "", kind: "code" });
    expect(mono.length).toBeGreaterThan(0);
    expect(mono.every((font) => font.kind === "code")).toBe(true);
    expect(filterFonts(FONT_CATALOG, { query: "JETBRAINS", kind: null })).toEqual([
      fontById("jetbrains-mono"),
    ]);
    expect(filterFonts(FONT_CATALOG, { query: "nothing-matches", kind: null })).toEqual([]);
  });

  it("matches a font against the active theme pack regardless of case or quotes", () => {
    const pack: ThemePack = {
      codeThemeId: "fhra",
      theme: {
        ...DEFAULT_CHROME_THEME_BY_VARIANT.light,
        fonts: { code: "Geist Mono", ui: '"DM Sans"' },
      },
    };
    expect(sameFontFamily('"DM Sans"', "dm sans")).toBe(true);
    expect(sameFontFamily(null, "")).toBe(false);
    expect(fontMatchesPack(fontById("dm-sans"), pack, "ui")).toBe(true);
    expect(fontMatchesPack(fontById("dm-sans"), pack, "code")).toBe(false);
    expect(fontMatchesPack(fontById("geist-mono"), pack, "code")).toBe(true);
  });
});
