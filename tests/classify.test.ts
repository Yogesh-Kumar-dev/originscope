import { describe, expect, it } from 'vitest';
import { byteSize, classify, decodeJwt, formatBytes, prettyValue } from '../src/panel/lib/classify';

describe('classify', () => {
  it.each([
    ['hello', 'string'],
    ['', 'string'],
    ['42', 'number'],
    ['-3.14', 'number'],
    ['true', 'boolean'],
    ['false', 'boolean'],
    ['{"a":1}', 'JSON'],
    ['[1,2,3]', 'array'],
    ['{not json', 'string'],
    ['[oops', 'string'],
    ['eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc123', 'JWT'],
    ['  7  ', 'number'],
  ])('%j is %s', (value, type) => expect(classify(value)).toBe(type));
});

describe('prettyValue', () => {
  it('indents JSON and arrays', () => {
    expect(prettyValue('{"a":[1]}', 'JSON')).toBe('{\n  "a": [\n    1\n  ]\n}');
    expect(prettyValue('[1]', 'array')).toBe('[\n  1\n]');
  });
  it('leaves everything else exactly as stored', () => {
    expect(prettyValue('  raw {x} ', 'string')).toBe('  raw {x} ');
    expect(prettyValue('42', 'number')).toBe('42');
  });
});

describe('sizes', () => {
  it('counts UTF-8 bytes, not characters', () => {
    expect(byteSize('abc')).toBe(3);
    expect(byteSize('é')).toBe(2);
    expect(byteSize('✓')).toBe(3);
    expect(byteSize('😀')).toBe(4);
  });
  it('formats bytes, KB and MB', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1023)).toBe('1023 B');
    expect(formatBytes(1024)).toBe('1.0 KB');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(3 * 1024 * 1024)).toBe('3.0 MB');
  });
});

describe('decodeJwt', () => {
  const b64 = (o: unknown) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const jwt = (payload: unknown) => `${b64({ alg: 'HS256' })}.${b64(payload)}.sig`;
  const now = Date.parse('2026-01-01T00:00:00Z');

  it('shows header, payload and expiry', () => {
    const out = decodeJwt(jwt({ name: 'Zoë ✓', exp: now / 1000 - 60 }), now)!;
    expect(out).toContain('"alg": "HS256"');
    expect(out).toContain('"name": "Zoë ✓"');
    expect(out).toContain('Expired: 2025-12-31T23:59:00.000Z');
    expect(out).toContain('not verified');
  });
  it('says when it is still valid', () => expect(decodeJwt(jwt({ exp: now / 1000 + 60 }), now)).toContain('Expires: 2026-01-01T00:01:00.000Z'));
  it('survives a missing or absurd exp', () => {
    expect(decodeJwt(jwt({}), now)).not.toContain('Expire');
    expect(decodeJwt(jwt({ exp: 1e20 }), now)).not.toContain('Expire');
  });
  it('returns null for anything else', () => {
    expect(decodeJwt('hello')).toBeNull();
    expect(decodeJwt('eyJub3Q.eyJqc29u.x')).toBeNull();
  });
  it('is what prettyValue shows for a JWT', () => expect(prettyValue(jwt({ a: 1 }), 'JWT')).toContain('"a": 1'));
});
