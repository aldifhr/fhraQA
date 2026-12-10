import { describe, expect, it } from "vitest";

import {
  enforceQaRuntimeMode,
  normalizeRuntimeModeForProvider,
  providerSupportsAutoRuntimeMode,
  runtimeModeEscalatesPrivilege,
} from "./runtimeMode";

describe("runtime mode compatibility", () => {
  it("limits Auto to providers with a native reviewer", () => {
    expect(providerSupportsAutoRuntimeMode("codex")).toBe(true);
    expect(providerSupportsAutoRuntimeMode("claudeAgent")).toBe(true);
    expect(providerSupportsAutoRuntimeMode("opencode")).toBe(false);
    expect(providerSupportsAutoRuntimeMode("cursor")).toBe(false);
  });

  it("normalizes only unsupported Auto selections", () => {
    expect(normalizeRuntimeModeForProvider("auto", "opencode")).toBe("approval-required");
    expect(normalizeRuntimeModeForProvider("approval-required", "opencode")).toBe(
      "approval-required",
    );
    expect(normalizeRuntimeModeForProvider("full-access", "opencode")).toBe("full-access");
  });

  it("treats Auto as more privileged than Supervised but less privileged than Full access", () => {
    expect(runtimeModeEscalatesPrivilege("approval-required", "auto")).toBe(true);
    expect(runtimeModeEscalatesPrivilege("auto", "full-access")).toBe(true);
    expect(runtimeModeEscalatesPrivilege("auto", "approval-required")).toBe(false);
  });

  it("downgrades full access to approval-required for QA sessions", () => {
    expect(enforceQaRuntimeMode("full-access", "opencode")).toBe("approval-required");
    expect(enforceQaRuntimeMode("full-access", "codex")).toBe("approval-required");
    expect(enforceQaRuntimeMode("approval-required", "opencode")).toBe("approval-required");
    expect(enforceQaRuntimeMode("auto", "codex")).toBe("auto");
    // Antigravity's only supported mode is full access.
    expect(enforceQaRuntimeMode("full-access", "antigravity")).toBe("full-access");
  });
});
