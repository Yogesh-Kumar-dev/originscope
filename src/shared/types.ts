// Types shared by the panel and the code injected into the inspected page.

export type Area = 'local' | 'session';

export type ValueType = 'string' | 'JSON' | 'array' | 'number' | 'boolean' | 'JWT';

export type FrameStorage = {
  frameId: number;
  origin: string;
  href: string;
  local: [string, string | null][];
  session: [string, string | null][];
  error?: string;
};

/** One row of the table: a storage entry plus what the UI derives from it. */
export type KvRow = {
  key: string;
  value: string;
  type: ValueType;
  size: number; // bytes, UTF-8
};

// ---- IndexedDB (values are tagged JSON, see page-idb.ts) ----

export type Tagged = unknown;

export type IdbIndex = { name: string; keyPath: string | string[]; unique: boolean; multiEntry: boolean };
export type IdbStore = {
  name: string;
  keyPath: string | string[] | null;
  autoIncrement: boolean;
  count: number;
  indexes: IdbIndex[];
};
export type IdbDatabase = { name: string; version: number; stores: IdbStore[] };
export type IdbRecord = { key: Tagged; value: Tagged; readOnly: boolean };

// ---- Site info (see siteInfo in page-fns.ts) ----

export type SiteInfo = {
  title: string;
  href: string;
  origin: string;
  protocol: string;
  isSecureContext: boolean;
  crossOriginIsolated: boolean;
  isTopFrame: boolean;
  referrer: string;
  readyState: string;
  charset: string;
  contentType: string;
  lang: string;
  manifest: string | null;
  jsVisibleCookies: number | null;
  usage: number | null; // bytes, from navigator.storage.estimate()
  quota: number | null;
  usageDetails: Record<string, number> | null; // Chrome only: indexedDB, caches, serviceWorkerRegistrations
  persisted: boolean | null;
  serviceWorkers: { scope: string; scriptURL: string; state: string; waiting: boolean }[] | null;
  caches: { name: string; entries: number }[] | null;
  errors: string[];
};
