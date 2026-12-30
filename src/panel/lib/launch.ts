// The address of the full view, written by the popup and read by the panel.

export const SECTIONS = ['local', 'session', 'idb', 'cookies'] as const;
export type Section = (typeof SECTIONS)[number];

export const panelPath = (tabId: number, section: Section) => `/panel.html?tabId=${tabId}&view=${section}`;

export const isSection = (v: unknown): v is Section => SECTIONS.includes(v as Section);

/** tabId is NaN when it is missing or not a tab id. */
export function readTarget(search: string): { tabId: number; section: Section | null } {
  const p = new URLSearchParams(search);
  const id = p.get('tabId') ?? '';
  const view = p.get('view');
  return { tabId: /^\d+$/.test(id) ? Number(id) : NaN, section: isSection(view) ? view : null };
}

export const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
