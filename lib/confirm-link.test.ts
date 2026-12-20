import { describe, expect, it } from "vitest";

import { emailOtpType, isResetLink, safeNext } from "./confirm-link";

describe("emailOtpType", () => {
  it("accepts the types Supabase sends", () => {
    expect(emailOtpType("email")).toBe("email");
    expect(emailOtpType("signup")).toBe("signup");
    expect(emailOtpType("recovery")).toBe("recovery");
  });

  it("rejects anything else", () => {
    expect(emailOtpType(null)).toBeNull();
    expect(emailOtpType("")).toBeNull();
    expect(emailOtpType("Recovery")).toBeNull();
    expect(emailOtpType("sms")).toBeNull();
  });
});

describe("isResetLink", () => {
  it("spots both reset link styles", () => {
    expect(isResetLink("recovery", null)).toBe(true);
    expect(isResetLink(null, "/auth/update-password")).toBe(true);
  });

  it("treats other links as sign-up", () => {
    expect(isResetLink("email", null)).toBe(false);
    expect(isResetLink(null, "/")).toBe(false);
    expect(isResetLink(null, null)).toBe(false);
  });
});

describe("safeNext", () => {
  it("keeps same-site paths", () => {
    expect(safeNext("/")).toBe("/");
    expect(safeNext("/auth/update-password")).toBe("/auth/update-password");
    expect(safeNext("/history?x=1#y")).toBe("/history?x=1#y");
  });

  it("falls back to / for missing or other-site targets", () => {
    expect(safeNext(null)).toBe("/");
    expect(safeNext("")).toBe("/");
    expect(safeNext("https://evil.com")).toBe("/");
    expect(safeNext("//evil.com")).toBe("/");
    expect(safeNext("/\\evil.com")).toBe("/");
    expect(safeNext("/\t/evil.com")).toBe("/");
    expect(safeNext("/.//evil.com")).toBe("/");
  });
});
