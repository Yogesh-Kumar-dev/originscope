import { useCallback, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';

const GAP_MS = 500; // edits closer together than this undo as one step

/**
 * A text value with its own undo/redo. The browser's native undo is unreliable
 * here (DevTools can swallow Ctrl+Z, and controlled inputs split typing into
 * single characters), so fields handle Ctrl/Cmd+Z, Shift+Ctrl/Cmd+Z and Ctrl+Y.
 */
export function useUndoable(initial: string) {
  const [value, setValueState] = useState(initial);
  const undo = useRef<string[]>([]);
  const redo = useRef<string[]>([]);
  const last = useRef(0);
  const current = useRef(initial);

  const setValue = useCallback((next: string) => {
    if (next === current.current) return;
    const now = Date.now();
    if (now - last.current > GAP_MS || undo.current.length === 0) undo.current.push(current.current);
    last.current = now;
    redo.current = [];
    current.current = next;
    setValueState(next);
  }, []);

  const apply = (v: string) => {
    current.current = v;
    last.current = 0; // the next edit starts a new step
    setValueState(v);
  };

  const onKeyDown = useCallback((e: KeyboardEvent) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) {
      const prev = undo.current.pop();
      e.preventDefault();
      if (prev === undefined) return;
      redo.current.push(current.current);
      apply(prev);
    } else if ((k === 'z' && e.shiftKey) || k === 'y') {
      const next = redo.current.pop();
      e.preventDefault();
      if (next === undefined) return;
      undo.current.push(current.current);
      apply(next);
    }
  }, []);

  return { value, setValue, onKeyDown };
}
