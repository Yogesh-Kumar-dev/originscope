// Types shared by the panel and the code injected into the inspected page.

export type Area = 'local' | 'session';

export type FrameStorage = {
  frameId: number;
  origin: string;
  href: string;
  local: [string, string | null][];
  session: [string, string | null][];
  error?: string;
};
