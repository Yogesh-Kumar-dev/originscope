import type { ValueType } from '../../shared/types';

const JWT = /^eyJ[\w-]+\.[\w-]+\.[\w-]*$/;
const NUMBER = /^-?\d+(\.\d+)?$/;

export function classify(value: string): ValueType {
  const v = value.trim();
  if (JWT.test(v)) return 'JWT';
  if (v === 'true' || v === 'false') return 'boolean';
  if (NUMBER.test(v)) return 'number';
  if (v.startsWith('{') || v.startsWith('[')) {
    try {
      return Array.isArray(JSON.parse(v)) ? 'array' : 'JSON';
    } catch {
      // not valid JSON: fall through to string
    }
  }
  return 'string';
}

/** JSON values are pretty-printed; everything else is shown as stored. */
export function prettyValue(value: string, type: ValueType): string {
  if (type === 'JSON' || type === 'array') {
    try {
      return JSON.stringify(JSON.parse(value), null, 2);
    } catch {
      return value;
    }
  }
  return value;
}

export function byteSize(value: string): number {
  return new TextEncoder().encode(value).length;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}
