import { describe, expect, it } from 'vitest';
import { panelPath, plural, readTarget, SECTIONS } from '../src/panel/lib/launch';

const search = (path: string) => path.slice(path.indexOf('?'));

describe('full view address', () => {
  it.each(SECTIONS)('reads back what the popup wrote for %s', (section) =>
    expect(readTarget(search(panelPath(123, section)))).toEqual({ tabId: 123, section }));
  it.each(['', '?tabId=', '?tabId=abc', '?tabId=-1', '?tabId=1.5'])('%j has no usable tab', (s) =>
    expect(readTarget(s).tabId).toBeNaN());
  it('ignores an unknown section', () => expect(readTarget('?tabId=1&view=nope').section).toBeNull());
});

describe('plural', () => {
  it.each([[0, '0 keys'], [1, '1 key'], [2, '2 keys']])('%d', (n, out) => expect(plural(n, 'key')).toBe(out));
});
