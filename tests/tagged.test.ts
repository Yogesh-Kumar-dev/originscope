import { describe, expect, it } from 'vitest';
import { brief, idOf, pretty } from '../src/panel/lib/tagged';

describe('tagged helpers', () => {
  it('shows strings and numbers plainly', () => {
    expect(brief('k1')).toBe('k1');
    expect(brief(42)).toBe('42');
  });
  it('shows a tagged Date by its ISO value', () => {
    expect(brief({ $type: 'Date', v: '2020-01-02T03:04:05.000Z' })).toBe('2020-01-02T03:04:05.000Z');
  });
  it('shows special numbers by tag name', () => {
    for (const t of ['NaN', 'Infinity', '-Infinity', '-0', 'undefined']) expect(brief({ $type: t })).toBe(t);
  });
  it('falls back to JSON for arrays and objects', () => {
    expect(brief([1, 'a'])).toBe('[1,"a"]');
    expect(brief({ a: 1 })).toBe('{"a":1}');
  });
  it('gives equal keys equal ids and different keys different ids', () => {
    expect(idOf({ $type: 'Date', v: 'x' })).toBe(idOf({ $type: 'Date', v: 'x' }));
    expect(idOf(1)).not.toBe(idOf('1')); // number 1 and string "1" are different IndexedDB keys
  });
  it('pretty-prints with two spaces', () => expect(pretty({ a: 1 })).toBe('{\n  "a": 1\n}'));
});
