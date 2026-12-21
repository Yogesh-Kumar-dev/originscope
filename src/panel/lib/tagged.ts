import type { Tagged } from '../../shared/types';

/** Short, readable text for a tagged key or value (table cells). */
export function brief(v: Tagged): string {
  if (typeof v === 'string') return v;
  if (v && typeof v === 'object' && !Array.isArray(v) && '$type' in v) {
    const t = v as { $type: string; v?: unknown };
    if (t.$type === 'Date') return String(t.v);
    if (t.$type === 'NaN' || t.$type === 'Infinity' || t.$type === '-Infinity' || t.$type === '-0' || t.$type === 'undefined') return t.$type;
  }
  return JSON.stringify(v);
}

export const pretty = (v: Tagged) => JSON.stringify(v, null, 2);
export const idOf = (key: Tagged) => JSON.stringify(key);
