import { describe, expect, it } from "vitest";
import { redoes } from "@/lib/save-queue";

const FULL = ["name", "defaultRestSeconds", "exercises", "updatedAt"];

describe("redoes", () => {
  it("a full update redoes an earlier failed full update", () => {
    expect(redoes(FULL, FULL)).toBe(true);
  });

  it("a partial save doesn't redo a failed full update", () => {
    expect(redoes(["lastUsedAt"], FULL)).toBe(false);
  });

  it("a full update doesn't redo a failed save of another field", () => {
    expect(redoes(FULL, ["lastUsedAt"])).toBe(false);
  });

  it("a save of more fields redoes one of fewer", () => {
    expect(redoes(["name", "deleted"], ["name"])).toBe(true);
    expect(redoes(["name"], ["deleted"])).toBe(false);
  });

  it("any later success redoes a failed insert (the row exists)", () => {
    expect(redoes(["lastUsedAt"], "insert")).toBe(true);
    expect(redoes("all", "insert")).toBe(true);
  });

  it("a whole-item save redoes anything", () => {
    expect(redoes("all", FULL)).toBe(true);
    expect(redoes("all", "all")).toBe(true);
  });

  it("a partial save doesn't redo a failed delete", () => {
    expect(redoes(["name"], "all")).toBe(false);
  });
});
