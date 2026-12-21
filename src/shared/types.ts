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
