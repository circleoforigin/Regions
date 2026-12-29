export const SYMBOL_CYCLE_INTERVAL_MS = 2000;

export function getSymbolCycleTick(
  timeMs: number = Date.now()
): number {
  return Math.floor(timeMs / SYMBOL_CYCLE_INTERVAL_MS);
}

export function getCycledSymbol<T>(
  symbols: readonly T[],
  tick: number
): T | undefined {
  if (symbols.length === 0) return undefined;
  if (symbols.length === 1) return symbols[0];

  return symbols[tick % symbols.length];
}