import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import {
  AppOperatingMode,
  DEFAULT_APP_OPERATING_MODE,
  DEFAULT_SERVER_SETTINGS,
  ServerSettings,
  ServerSettingsPatch,
} from "./settings";

describe("legacy operating mode setting", () => {
  it("defaults to the FhraQA product identity", () => {
    expect(DEFAULT_APP_OPERATING_MODE).toBe("fhra-qa");
    expect(DEFAULT_SERVER_SETTINGS.operatingMode).toBe("fhra-qa");
  });

  it("decodes old settings without the field as fhra", () => {
    const { operatingMode: _operatingMode, ...oldSettings } = DEFAULT_SERVER_SETTINGS;
    const decoded = Schema.decodeUnknownSync(ServerSettings)(oldSettings);
    expect(decoded.operatingMode).toBe("fhra");
  });

  it("reads legacy values and rejects unknown ones", () => {
    expect(
      Schema.decodeUnknownSync(ServerSettings)({
        ...DEFAULT_SERVER_SETTINGS,
        operatingMode: "fhra-qa",
      }).operatingMode,
    ).toBe("fhra-qa");
    expect(() =>
      Schema.decodeUnknownSync(ServerSettings)({
        ...DEFAULT_SERVER_SETTINGS,
        operatingMode: "qa",
      }),
    ).toThrow();
    expect(Schema.is(AppOperatingMode)("fhra")).toBe(true);
    expect(Schema.is(AppOperatingMode)("fhra-qa")).toBe(true);
    expect(Schema.is(AppOperatingMode)("qa")).toBe(false);
  });

  it("patches to either mode", () => {
    expect(Schema.decodeUnknownSync(ServerSettingsPatch)({ operatingMode: "fhra-qa" })).toEqual({
      operatingMode: "fhra-qa",
    });
    expect(Schema.decodeUnknownSync(ServerSettingsPatch)({ operatingMode: "fhra" })).toEqual({
      operatingMode: "fhra",
    });
  });
});
