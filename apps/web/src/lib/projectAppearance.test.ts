import { describe, expect, it } from "vitest";

import {
  PROJECT_LOGO_MAX_PERSISTED_LENGTH,
  normalizeProjectAppearance,
  parseProjectAppearance,
  projectAppearanceInitial,
  projectAppearanceKey,
} from "./projectAppearance";

const SMALL_PNG = "data:image/png;base64,iVBORw0KGgo=";

describe("project appearance", () => {
  it("round-trips gradient logos", () => {
    expect(parseProjectAppearance({ kind: "gradient", gradient: "rose" })).toEqual({
      kind: "gradient",
      gradient: "rose",
    });
    expect(parseProjectAppearance({ kind: "gradient", gradient: "chartreuse" })).toBeNull();
  });

  it("keeps only bounded image data URLs", () => {
    expect(parseProjectAppearance({ kind: "image", dataUrl: SMALL_PNG })).toEqual({
      kind: "image",
      dataUrl: SMALL_PNG,
    });
    expect(parseProjectAppearance({ kind: "image", dataUrl: "https://example.com/logo.png" })).toBe(
      null,
    );
    expect(
      parseProjectAppearance({
        kind: "image",
        dataUrl: `data:image/png;base64,${"A".repeat(PROJECT_LOGO_MAX_PERSISTED_LENGTH)}`,
      }),
    ).toBeNull();
  });

  it("gives every kind a distinct identity", () => {
    const keys = [
      projectAppearanceKey(null),
      projectAppearanceKey({ kind: "emoji", emoji: "🚀" }),
      projectAppearanceKey({ kind: "gradient", gradient: "rose" }),
      projectAppearanceKey({ kind: "image", dataUrl: SMALL_PNG }),
      projectAppearanceKey({ kind: "icon", icon: "folder-2", color: null }),
    ];
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("keeps the default folder in the default tone as nothing", () => {
    expect(normalizeProjectAppearance({ kind: "icon", icon: "folder-2", color: null })).toBeNull();
    expect(normalizeProjectAppearance({ kind: "gradient", gradient: "mint" })).toEqual({
      kind: "gradient",
      gradient: "mint",
    });
  });

  it("derives an uppercase initial from the project label", () => {
    expect(projectAppearanceInitial("your workspace")).toBe("Y");
    expect(projectAppearanceInitial("  ")).toBe("?");
  });
});
