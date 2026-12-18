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
