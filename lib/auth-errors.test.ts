import { AuthRetryableFetchError, AuthApiError } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

import { isNetworkError, isOfflineError, offlineError } from "./auth-errors";

describe("isNetworkError", () => {
  it("is true for a failed fetch", () => {
    expect(isNetworkError(new AuthRetryableFetchError("fetch failed", 0))).toBe(
      true,
    );
    expect(isNetworkError(new TypeError("fetch failed"))).toBe(true);
  });

  it("is false for a real auth error", () => {
    expect(
      isNetworkError(
        new AuthApiError(
          "Invalid Refresh Token",
          400,
          "refresh_token_not_found",
        ),
      ),
    ).toBe(false);
  });
});

describe("offlineError", () => {
  it("is recognised, also as a plain object after crossing to the client", () => {
    const error = offlineError(new TypeError("fetch failed"));
    expect(isOfflineError(error)).toBe(true);
    expect(
      isOfflineError({ message: "hidden", digest: "repbook-offline" }),
    ).toBe(true);
  });

  it("isn't confused with other errors", () => {
    expect(isOfflineError(new Error("boom"))).toBe(false);
    expect(isOfflineError(Object.assign(new Error(), { digest: "123" }))).toBe(
      false,
    );
    expect(isOfflineError(null)).toBe(false);
    expect(isOfflineError("offline")).toBe(false);
  });
});
