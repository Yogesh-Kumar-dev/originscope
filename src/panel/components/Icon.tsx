// Hand-drawn on a 24 x 24 grid, so no icon package is needed.
const PATHS = {
  site: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v6M12 7h.01',
  local: 'M4 6h16v12H4zM4 10h16',
  session: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4l3 2',
  cookies: 'M12 3a9 9 0 1 0 9 9c-3 1-5-1-4-3-3 1-6-2-5-6zM9 10h.01M10 15h.01M15 14h.01',
  idb: 'M5 6c0-4 14-4 14 0s-14 4-14 0v12c0 4 14 4 14 0V6M5 12c0 4 14 4 14 0',
  clipboard: 'M8 4h8v4H8zM8 6H6v15h12V6h-2',
  chevron: 'M9 6l6 6-6 6',
  window: 'M3 5h18v14H3zM3 9h18M6 7h.01M9 7h.01',
  tab: 'M3 19V8h2V5h7v3h9v11z',
  blocked: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM5.7 5.7l12.6 12.6',
};

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} />
    </svg>
  );
}
