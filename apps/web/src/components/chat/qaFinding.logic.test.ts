import { describe, expect, it } from "vitest";

import { extractQaFinding, extractQaFindings } from "./qaFinding.logic";

describe("extractQaFindings", () => {
  it("reads a bug report heading with the defect fields", () => {
    const finding = extractQaFinding([
      [
        "## BUG-login-1 Signup accepts a duplicate email",
        "",
        "Severity: High",
        "Environment: Chromium, https://example.test",
        "Description: Mixed-case email bypasses duplicate check.",
        "Steps to reproduce: Sign up with ADMIN@POS.COM after admin@pos.com.",
        "Expected: Duplicate email rejected.",
        "Actual: Second account created.",
        "Evidence: ![Proof](/tmp/proof.png)",
      ].join("\n"),
    ]);

    expect(finding?.title).toBe("BUG-login-1 Signup accepts a duplicate email");
    expect(finding?.description).toContain("Mixed-case email bypasses duplicate check.");
    expect(finding?.steps).toContain("ADMIN@POS.COM");
    expect(finding?.expected).toContain("Duplicate email rejected.");
    expect(finding?.actual).toContain("Second account created.");
    expect(finding?.severity).toContain("High");
    expect(finding?.environment).toContain("Chromium");
    expect(finding?.evidence).toContain("proof.png");
  });

  it("lists several defects and de-duplicates repeats", () => {
    const findings = extractQaFindings([
      [
        "BUG-login-1 Signup accepts a duplicate email",
        "Severity: High",
        "Steps to reproduce: Use a mixed-case email.",
      ].join("\n"),
      [
        "BUG-checkout-2 Total keeps stale tax after coupon",
        "Severity: Medium",
        "Steps to reproduce: Apply SAVE10 at checkout.",
      ].join("\n"),
      "BUG-login-1 Signup accepts a duplicate email",
    ]);

    expect(findings.map((finding) => finding.title)).toEqual([
      "BUG-login-1 Signup accepts a duplicate email",
      "BUG-checkout-2 Total keeps stale tax after coupon",
    ]);
    expect(findings[1]?.severity).toBe("Medium");
  });

  it("reads a plain BUG id line and ignores an explicit no-findings reply", () => {
    expect(extractQaFinding(["BUG-checkout-2 Total keeps stale tax after coupon"])).toMatchObject({
      title: "BUG-checkout-2 Total keeps stale tax after coupon",
    });
    expect(extractQaFinding(["No findings. Checked signup, checkout, and sign out."])).toBeNull();
  });
});
