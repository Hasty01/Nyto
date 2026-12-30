/**
 * Generates a collision-resistant unique ID that works in older Android WebViews
 * where crypto.randomUUID may not exist.
 */
export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  const rand = Math.random().toString(36).slice(2, 10);
  const rand2 = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}${rand2}`;
}

export function normalizeTagName(raw: string): string {
  return raw.trim().replace(/^#+/, '').replace(/\s+/g, ' ').slice(0, 32);
}

export function tagIdFromName(raw: string): string {
  return normalizeTagName(raw).toLowerCase();
}
