import type { ReactNode } from 'react';

export type Tone = 'green' | 'orange' | 'purple' | 'cyan' | 'blue' | 'pink' | 'grey';

// One colour per type, the same in every view. Anything not listed (undefined, Ref, ...) is grey.
const TONES: Record<string, Tone> = {
  string: 'green',
  number: 'orange', NaN: 'orange', Infinity: 'orange', '-Infinity': 'orange', '-0': 'orange', BigInt: 'orange',
  boolean: 'purple',
  array: 'cyan', Set: 'cyan', ArrayBuffer: 'cyan',
  JSON: 'blue', object: 'blue', Map: 'blue',
  JWT: 'pink', Date: 'pink', RegExp: 'pink', Blob: 'pink', File: 'pink',
};

const toneOf = (type: string): Tone => TONES[type] ?? (type.endsWith('Array') ? 'cyan' : 'grey');

export function Tag({ tone, title, children }: { tone: Tone; title?: string; children: ReactNode }) {
  return <span className={`tag ${tone}`} title={title}>{children}</span>;
}

export const TypeTag = ({ type }: { type: string }) => <Tag tone={toneOf(type)}>{type}</Tag>;
