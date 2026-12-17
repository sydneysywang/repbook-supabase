import { describe, expect, it } from "vitest";
import {
  MAX_REST_SECONDS,
  REST_RULE_MESSAGE,
  nameKey,
  nameProblem,
  namesMatch,
  parseRest,
} from "@/lib/validation";

describe("nameKey", () => {
  it.each([
    ["case", "BENCH PRESS", "bench press"],
    ["accents", "Café Curl", "Cafe Curl"],
    ["punctuation", "Pull-up", "Pull up"],
    ["spacing", "  Bench   Press ", "Bench Press"],
    ["word order", "Barbell bench-press", "Bench Press (Barbell)"],
    ["plural s", "Lateral Raises", "Lateral Raise"],
    ["all at once", "bench press barbell", "Bench Press (Barbell)"],
    ["plural without spaces", "pullups", "Pull-up"],
  ])("ignores %s", (_, a, b) => {
    expect(nameKey(a)).toBe(nameKey(b));
  });

  it("keeps different names apart", () => {
    expect(nameKey("Bench Press")).not.toBe(nameKey("Leg Press"));
  });

  it("doesn't strip the s from a double s or a word under 3 letters", () => {
    expect(nameKey("Press")).toBe("press");
    expect(nameKey("T Bar Row Us")).toBe(nameKey("us row bar t"));
    expect(nameKey("us")).toBe("us");
  });

  it("is empty when there's no letter or number", () => {
    expect(nameKey(" - () ")).toBe("");
  });
});

describe("namesMatch", () => {
  it.each([
    ["Lat Pull Down", "Lat Pulldown"],
    ["Pull Ups", "Pullup"],
    ["Pull Up", "pullups"],
    ["bench press barbell", "Bench Press (Barbell)"],
    ["Booty Builder", "booty-builders"],
  ])("matches “%s” and “%s”", (a, b) => {
    expect(namesMatch(a, b)).toBe(true);
    expect(namesMatch(b, a)).toBe(true);
  });

  it.each([
    ["Lat Pulldown", "Seated Row"],
    ["Glute Drive", "Booty Builder"],
    ["Leg Press", "Leg Curl"],
  ])("keeps “%s” and “%s” apart", (a, b) => {
    expect(namesMatch(a, b)).toBe(false);
  });
});

describe("nameProblem", () => {
  const existing = [
    { id: "builtin:lat-pulldown", name: "Lat Pulldown" },
    { id: "builtin:bench-press-barbell", name: "Bench Press (Barbell)" },
    { id: "builtin:pull-up", name: "Pull-up" },
  ];

  it("accepts a new name", () => {
    expect(nameProblem("Glute Drive", existing, "exercise")).toBeNull();
  });

  it.each([
    ["Lat Pull Down", "Lat Pulldown"],
    ["lat pulldowns", "Lat Pulldown"],
    ["bench press barbell", "Bench Press (Barbell)"],
    ["Barbell Bench Press", "Bench Press (Barbell)"],
    ["pullups", "Pull-up"],
    ["Pull Up", "Pull-up"],
  ])("refuses “%s” as a close match of “%s”", (name, match) => {
    expect(nameProblem(name, existing, "exercise")).toBe(
      `“${match}” already exists. Pick another name.`,
    );
  });

  it("lets an item keep its own name", () => {
    expect(
      nameProblem("Lat Pull Down", existing, "exercise", "builtin:lat-pulldown"),
    ).toBeNull();
  });

  it("refuses empty, too long and symbol-only names", () => {
    expect(nameProblem("   ", existing, "variation")).toBe(
      "Give the variation a name.",
    );
    expect(nameProblem("a".repeat(61), existing, "exercise")).toBe(
      "Keep the name to 60 characters or fewer.",
    );
    expect(nameProblem("a".repeat(60), existing, "exercise")).toBeNull();
    expect(nameProblem("!!", existing, "exercise")).toBe(
      "Use at least one letter or number in the name.",
    );
  });
});

describe("parseRest", () => {
  it.each([
    ["0", 0],
    ["90", 90],
    [" 90 ", 90],
    [String(MAX_REST_SECONDS), 600],
    ["1:30", 90],
    ["0:00", 0],
    ["10:00", 600],
  ])("accepts “%s” as %i seconds", (text, seconds) => {
    expect(parseRest(text)).toEqual({ ok: true, seconds });
  });

  it("asks for a value when empty", () => {
    expect(parseRest("")).toEqual({
      ok: false,
      error: "Enter a rest time in seconds.",
    });
    expect(parseRest("   ").ok).toBe(false);
  });

  it.each(["601", "-5", "90.5", "1,5", "abc", "90s", "10:01"])(
    "refuses “%s” with the rest rule",
    (text) => {
      expect(parseRest(text)).toEqual({ ok: false, error: REST_RULE_MESSAGE });
    },
  );

  it.each(["2:5", "1:75", "1:30:00"])(
    "asks for minutes:seconds for “%s”",
    (text) => {
      expect(parseRest(text)).toEqual({
        ok: false,
        error: "Type minutes and seconds like 1:30.",
      });
    },
  );
});
