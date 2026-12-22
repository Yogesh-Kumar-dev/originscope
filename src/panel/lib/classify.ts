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

/** Header and payload of a JWT as readable text, or null. The signature is not checked. */
export function decodeJwt(value: string, now = Date.now()): string | null {
  const v = value.trim();
  if (!JWT.test(v)) return null;
  try {
    const [header, payload] = v.split('.').slice(0, 2).map((part) => {
      const bin = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
      return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
    });
    const lines = ['Header', JSON.stringify(header, null, 2), '', 'Payload', JSON.stringify(payload, null, 2), ''];
    const exp = new Date(typeof payload?.exp === 'number' ? payload.exp * 1000 : NaN);
    if (!Number.isNaN(exp.getTime())) lines.push(`${exp.getTime() <= now ? 'Expired' : 'Expires'}: ${exp.toISOString()}`);
    lines.push('Signature not verified.');
    return lines.join('\n');
  } catch {
    return null;
  }
}

/** JSON and JWT values are made readable; everything else is shown as stored. */
export function prettyValue(value: string, type: ValueType): string {
  if (type === 'JWT') return decodeJwt(value) ?? value;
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
