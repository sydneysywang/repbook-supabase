/**
 * What one queued save writes for its item:
 * - "insert": creates the item (every field).
 * - "all": replaces or deletes the whole item.
 * - a list of fields: sets only those (e.g. ["lastUsedAt"]).
 */
export type Covers = "insert" | "all" | readonly string[];

/**
 * Whether a save that succeeded makes an earlier failed save of the same item
 * moot, so the screen and the database agree without rolling it back.
 *
 * - A failed insert: a later successful update means the row exists
 *   (updates of a missing row fail), so the insert reached the database
 *   after all; a later successful delete leaves no row either way.
 * - A whole-item save redoes everything.
 * - A partial save redoes only a failure whose fields it all sets again.
 */
export function redoes(saved: Covers, failed: Covers): boolean {
  if (failed === "insert") return true;
  if (saved === "insert" || saved === "all") return true;
  if (failed === "all") return false;
  return failed.every((field) => saved.includes(field));
}

/**
 * After a save found the item changed elsewhere: the user's edits put on top
 * of the latest saved version. Each field the user changed (`mine` differs
 * from `base`, what the edit started from) keeps the user's value; every
 * other field takes the latest saved value (`theirs`), so one tab's rename
 * doesn't bring back the old sets another tab replaced.
 */
export function mergeEdits<T extends object>(
  base: T,
  mine: T,
  theirs: T,
  fields: readonly (keyof T)[],
): T {
  const merged = { ...theirs };
  for (const field of fields) {
    if (JSON.stringify(mine[field]) !== JSON.stringify(base[field])) {
      merged[field] = mine[field];
    }
  }
  return merged;
}
