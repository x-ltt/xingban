import type { TownState } from '../../data/town';

export function mountBag(
  root: HTMLElement,
  saved: unknown,
  callbacks: {
    onChange(state: unknown): boolean;
    onFinish(draft: NonNullable<TownState['bagDraft']>): void;
  },
): () => void;
