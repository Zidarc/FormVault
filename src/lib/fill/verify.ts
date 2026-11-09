// After filling, read the page back: some sites (heavy React apps, Workday-style forms) quietly undo
// values set from outside. Better to say so than to let the user submit an empty field.

import { normalize } from '../text';

type Val = string | string[] | undefined | null;

export const isEmptyVal = (v: Val) => (Array.isArray(v) ? v.length === 0 : !String(v ?? '').trim());

/** true = the value is there, false = it was lost or changed, null = can't tell (the field can't be read). */
export function didStick(intended: string | string[], actual: Val): boolean | null {
  if (actual == null) return null;
  if (Array.isArray(intended)) {
    const got = new Set((Array.isArray(actual) ? actual : String(actual).split(/\s*,\s*/)).map(normalize));
    return intended.every((x) => got.has(normalize(x)));
  }
  const a = normalize(Array.isArray(actual) ? actual.join(', ') : actual);
  const want = normalize(intended);
  if (!want) return true;
  if (!a) return false;
  // Dates and masked inputs reformat values (2025-03 → 2025-03-01, 0300 1234567 → 03001234567).
  if (a === want || a.startsWith(want) || want.startsWith(a)) return true;
  const digits = (s: string) => s.replace(/\D/g, '');
  if (digits(want).length >= 6 && digits(a) === digits(want)) return true;
  // Long answers: sites may trim or collapse whitespace; the opening is enough.
  return want.length > 60 && a.includes(want.slice(0, 40));
}
