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

/** The type name shown for a tagged value. A plain object is 'object'; a typed array gives its own kind. */
export function typeOf(v: Tagged): string {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  if (typeof v !== 'object') return typeof v;
  const t = v as { $type?: string; kind?: string };
  if (t.$type === undefined || t.$type === 'Object') return 'object';
  return t.$type === 'TypedArray' ? t.kind ?? t.$type : t.$type;
}

export const pretty = (v: Tagged) => JSON.stringify(v, null, 2);
export const idOf = (key: Tagged) => JSON.stringify(key);
