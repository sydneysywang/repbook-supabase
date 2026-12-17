// Rules checked before anything is saved. Each check returns a message that
// says exactly what to fix, or null when it's fine.

/** Longest name allowed (the database checks the same). */
export const MAX_NAME_LENGTH = 60;

/** Trims whitespace at the ends and collapses runs inside: the stored form. */
export function cleanName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

/**
 * One of the two keys namesMatch compares (namesMatch is the full name rule):
 * the name's words sorted and joined, ignoring case, accents, punctuation,
 * word order and a plural "s". "bench press barbell", "Barbell bench-press"
 * and "Bench Press (Barbell)" get the same key; so do "Pull-up", "pullups"
 * and "Pull Up". A space that splits a word changes it ("Lat Pull Down" vs
 * "Lat Pulldown"), so use namesMatch to compare names. An empty key means the
 * name has no letter or number.
 */
export function nameKey(name: string): string {
  return nameWords(name).sort().join("");
}

/** The name's words in order: no accents, lower case, singular. */
function nameWords(name: string): string[] {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map(singular);
}

/**
 * True when two names count as the same: their nameKeys match (any word
 * order), or their words joined in order match (any spacing, so
 * "Lat Pull Down" = "Lat Pulldown").
 */
export function namesMatch(a: string, b: string): boolean {
  if (nameKey(a) === nameKey(b)) return true;
  return nameWords(a).join("") === nameWords(b).join("");
}

/** "raises" → "raise", "ups" → "up"; leaves "press" and short words alone. */
function singular(word: string): string {
  return word.length >= 3 && word.endsWith("s") && !word.endsWith("ss")
    ? word.slice(0, -1)
    : word;
}

/** The form used for search: lower-cased, punctuation turned into spaces. */
export function searchKey(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * Checks a name against the rules: not empty, at most 60 characters, and
 * not already used by one of `existing` (a close match counts: see namesMatch).
 * `what` names the thing in messages ("exercise", "variation", "template").
 */
export function nameProblem(
  name: string,
  existing: readonly { id: string; name: string }[],
  what: string,
  exceptId?: string,
): string | null {
  const cleaned = cleanName(name);
  if (!cleaned) return `Give the ${what} a name.`;
  if (cleaned.length > MAX_NAME_LENGTH) {
    return `Keep the name to ${MAX_NAME_LENGTH} characters or fewer.`;
  }
  if (!nameKey(cleaned)) return `Use at least one letter or number in the name.`;
  const taken = existing.find(
    (item) => item.id !== exceptId && namesMatch(item.name, cleaned),
  );
  if (taken) return `“${taken.name}” already exists. Pick another name.`;
  return null;
}

// ─── Rest ────────────────────────────────────────────────────

/** Rest between sets for a new workout or template, in seconds. */
export const DEFAULT_REST_SECONDS = 90;
/** Longest rest allowed, in seconds (the database checks the same). */
export const MAX_REST_SECONDS = 600;

export const REST_RULE_MESSAGE = `Rest must be a whole number of seconds from 0 to ${MAX_REST_SECONDS}.`;

/** True for a whole number of seconds from 0 to 600 (0 = no timer). */
export function isValidRest(seconds: unknown): seconds is number {
  return (
    typeof seconds === "number" &&
    Number.isInteger(seconds) &&
    seconds >= 0 &&
    seconds <= MAX_REST_SECONDS
  );
}

/**
 * Typed rest → seconds, or a message saying what to fix. Accepts plain
 * seconds ("90") or minutes and seconds ("1:30").
 */
export function parseRest(
  text: string,
): { ok: true; seconds: number } | { ok: false; error: string } {
  const trimmed = text.trim();
  if (!trimmed) return { ok: false, error: "Enter a rest time in seconds." };
  let seconds = NaN;
  const minutes = /^(\d{1,2}):([0-5]\d)$/.exec(trimmed);
  if (minutes) seconds = Number(minutes[1]) * 60 + Number(minutes[2]);
  else if (trimmed.includes(":")) {
    // Meant as minutes:seconds, but not written that way ("2:5", "1:75").
    return { ok: false, error: "Type minutes and seconds like 1:30." };
  } else if (/^\d+$/.test(trimmed)) seconds = Number(trimmed);
  return isValidRest(seconds)
    ? { ok: true, seconds }
    : { ok: false, error: REST_RULE_MESSAGE };
}

// ─── Templates ───────────────────────────────────────────────

/** Most templates one user can have (the database trigger checks the same). */
export const MAX_TEMPLATES = 20;

export const TEMPLATE_LIMIT_MESSAGE = `You have ${MAX_TEMPLATES} templates, the most allowed. Delete one to add another.`;

/**
 * The form used to compare template names: case and spacing are ignored, the
 * same rule as the database's unique index.
 */
export function templateNameKey(name: string): string {
  return cleanName(name).toLowerCase();
}

/** A template rule that failed: the message, and what to outline. */
export type TemplateProblem = {
  message: string;
  /** The name field is the problem. */
  field?: "name";
  /** The set to outline. */
  setId?: string;
};

/** What a template is made of, before it's saved. */
export type TemplateInput = {
  name: string;
  defaultRestSeconds: number;
  exercises: {
    id: string;
    exerciseId: string;
    /** null = use the default rest. */
    restSeconds: number | null;
    /** NaN = typed but not a valid number. */
    sets: { id: string; weight: number | null; reps: number | null }[];
  }[];
};

/**
 * Checks a template before saving: a name that isn't empty or taken
 * (ignoring case), at least one exercise, and every set with a weight
 * (0 or more kg) and reps (a whole number, 1 or more). The first problem
 * found is returned; `exerciseName` names exercises in messages.
 */
export function templateProblem(
  input: TemplateInput,
  existing: readonly { id: string; name: string }[],
  exerciseName: (exerciseId: string) => string,
  exceptId?: string,
): TemplateProblem | null {
  const cleaned = cleanName(input.name);
  if (!cleaned) return { message: "Give the template a name.", field: "name" };
  if (cleaned.length > MAX_NAME_LENGTH) {
    return {
      message: `Keep the name to ${MAX_NAME_LENGTH} characters or fewer.`,
      field: "name",
    };
  }
  const key = templateNameKey(cleaned);
  const taken = existing.find(
    (t) => t.id !== exceptId && templateNameKey(t.name) === key,
  );
  if (taken) {
    return {
      message: `A template called “${taken.name}” already exists. Pick another name.`,
      field: "name",
    };
  }
  if (!isValidRest(input.defaultRestSeconds)) {
    return { message: `Default rest: ${REST_RULE_MESSAGE}` };
  }
  if (input.exercises.length === 0) {
    return { message: "Add at least one exercise." };
  }
  return setsProblem(input.exercises, exerciseName);
}

/**
 * Every exercise has at least one set, and every set a weight and reps. The
 * first problem found, naming the exercise and set, or null.
 */
function setsProblem(
  exercises: TemplateInput["exercises"],
  exerciseName: (exerciseId: string) => string,
): TemplateProblem | null {
  for (const exercise of exercises) {
    const name = exerciseName(exercise.exerciseId);
    if (exercise.restSeconds !== null && !isValidRest(exercise.restSeconds)) {
      return { message: `${name}: ${REST_RULE_MESSAGE}` };
    }
    if (exercise.sets.length === 0) {
      return { message: `${name}: add at least one set.` };
    }
    for (const [index, set] of exercise.sets.entries()) {
      const where = `${name}, set ${index + 1}`;
      const problem = setProblem(set);
      if (problem) return { message: `${where}: ${problem}`, setId: set.id };
    }
  }
  return null;
}

/** What's wrong with one set's numbers, or null. */
export function setProblem(set: {
  weight: number | null;
  reps: number | null;
}): string | null {
  if (set.weight === null && set.reps === null) return "add a weight and reps.";
  if (set.weight === null) return "add a weight.";
  if (!Number.isFinite(set.weight) || set.weight < 0) {
    return "the weight must be a number, 0 kg or more.";
  }
  if (set.reps === null) return "add reps.";
  if (!Number.isInteger(set.reps) || set.reps < 1) {
    return "reps must be a whole number, 1 or more.";
  }
  return null;
}

/**
 * The name for a clone: "<name> (copy)", or "(copy 2)", "(copy 3)"… when
 * taken. The original part is shortened if needed to stay within 60.
 */
export function cloneName(
  name: string,
  existing: readonly { name: string }[],
): string {
  const taken = new Set(existing.map((t) => templateNameKey(t.name)));
  const base = cleanName(name);
  for (let n = 1; ; n++) {
    const suffix = n === 1 ? " (copy)" : ` (copy ${n})`;
    const candidate =
      cutWhole(base, MAX_NAME_LENGTH - suffix.length).trimEnd() + suffix;
    if (!taken.has(templateNameKey(candidate))) return candidate;
  }
}

/**
 * The first `length` UTF-16 units of `text` (the unit the 60 limit counts),
 * without leaving half of an emoji or other two-unit character at the end.
 */
function cutWhole(text: string, length: number): string {
  const cut = text.slice(0, length);
  const last = cut.charCodeAt(cut.length - 1);
  const halfAtEnd = last >= 0xd800 && last <= 0xdbff;
  return halfAtEnd ? cut.slice(0, -1) : cut;
}

// ─── Finishing a workout ─────────────────────────────────────

export const FINISH_NEEDS_A_TICK =
  "Tick at least one set to finish: only ticked sets are saved.";

// ─── Editing a past workout ──────────────────────────────────

/**
 * Checks a past workout's edits before saving: at least one exercise, and
 * every set with a weight and reps (the same set rules as templates).
 */
export function workoutProblem(
  exercises: TemplateInput["exercises"],
  exerciseName: (exerciseId: string) => string,
): TemplateProblem | null {
  if (exercises.length === 0) {
    return {
      message: "Add at least one exercise, or delete the workout instead.",
    };
  }
  return setsProblem(exercises, exerciseName);
}
