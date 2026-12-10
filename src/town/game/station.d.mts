export function mountStation(
  root: HTMLElement,
  saved: unknown,
  callbacks: { onChange(state: unknown): boolean },
): () => void;
