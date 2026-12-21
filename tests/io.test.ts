import { describe, expect, it } from 'vitest';
import { parseCookies, parseIdb, parseWebStorage, safeName } from '../src/panel/lib/io';

const env = (o: object) => JSON.stringify({ originscope: 1, ...o });

describe('parseWebStorage', () => {
  it('accepts a valid file', () => {
    const d = parseWebStorage(env({ type: 'web-storage', origin: 'https://a.test', area: 'session', entries: [{ key: 'k', value: 'v' }] }));
    expect(d.area).toBe('session');
    expect(d.entries).toEqual([{ key: 'k', value: 'v' }]);
  });
  it('defaults an unknown area to local', () => {
    expect(parseWebStorage(env({ type: 'web-storage', area: 'weird', entries: [] })).area).toBe('local');
  });
  it.each([
    ['not json', 'not valid JSON'],
    ['{"hello":1}', 'Not an OriginScope export'],
    [env({ type: 'cookies', cookies: [] }), 'holds cookies data'],
    [env({ type: 'web-storage', entries: 'nope' }), '"entries" must be a list'],
    [env({ type: 'web-storage', entries: [{ key: 'k' }] }), 'Entry 1'],
    [env({ type: 'web-storage', entries: [{ key: 1, value: 'v' }] }), 'Entry 1'],
  ])('rejects %j', (text, msg) => expect(() => parseWebStorage(text)).toThrow(msg));
});

describe('parseCookies', () => {
  it('fills defaults and keeps valid fields', () => {
    const d = parseCookies(env({ type: 'cookies', cookies: [{ name: 'a', domain: '.x.test', sameSite: 'strict', secure: true, expirationDate: 1893456000 }] }));
    expect(d.cookies[0]!).toMatchObject({ name: 'a', value: '', domain: '.x.test', host: 'x.test', path: '/', secure: true, httpOnly: false, sameSite: 'strict', expirationDate: 1893456000 });
  });
  it('ignores an invalid sameSite and a path without a leading slash', () => {
    const c = parseCookies(env({ type: 'cookies', cookies: [{ name: 'a', host: 'x.test', sameSite: 'bogus', path: 'no-slash' }] })).cookies[0]!;
    expect(c.sameSite).toBe('unspecified');
    expect(c.path).toBe('/');
  });
  it('requires a name and a host or domain', () => {
    expect(() => parseCookies(env({ type: 'cookies', cookies: [{ host: 'x.test' }] }))).toThrow('needs a name');
    expect(() => parseCookies(env({ type: 'cookies', cookies: [{ name: 'a' }] }))).toThrow('needs a host or domain');
  });
});

describe('parseIdb', () => {
  it('accepts records with and without keys', () => {
    const d = parseIdb(env({ type: 'indexeddb', db: 'd', store: 's', records: [{ key: 'k', value: { a: 1 } }, { value: 2 }] }));
    expect(d.records).toHaveLength(2);
    expect(d.records[1]?.key).toBeUndefined();
  });
  it('requires db, store and a value in every record', () => {
    expect(() => parseIdb(env({ type: 'indexeddb', store: 's', records: [] }))).toThrow('"db" or "store"');
    expect(() => parseIdb(env({ type: 'indexeddb', db: 'd', store: 's', records: [{ key: 'k' }] }))).toThrow('Record 1');
  });
});

describe('safeName', () => {
  it('makes a safe file name from an origin', () => {
    expect(safeName('https://app.example.com:8080/x y')).toBe('app.example.com_8080_x_y');
  });
});
