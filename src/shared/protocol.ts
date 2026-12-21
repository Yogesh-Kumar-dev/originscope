// Typed messages between the panel and the service worker.
// The spike only has two requests; the full protocol grows from here.

export type Req =
  | { t: 'spike.read'; tabId: number }
  | { t: 'spike.counter'; tabId: number };

export type Res<T> = { ok: true; data: T } | { ok: false; error: string };

export type FrameStorage = {
  frameId: number;
  origin: string;
  href: string;
  local: [string, string | null][];
  session: [string, string | null][];
  error?: string;
};
