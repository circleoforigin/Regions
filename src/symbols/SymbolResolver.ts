import {
  BUILTIN_SYMBOLS,
  type SymbolDefinition,
} from './SymbolLibrary';

export function resolveSymbol(
  reference: string,
  customSymbols: Record<string, SymbolDefinition> = {},
): SymbolDefinition | undefined {
  const separator = reference.indexOf(':');

  if (separator === -1) {
    return undefined;
  }

  const source = reference.slice(0, separator);
  const id = reference.slice(separator + 1);

  switch (source) {
    case 'builtin':
      return BUILTIN_SYMBOLS[id];

    case 'custom':
      return customSymbols[id];

    default:
      return undefined;
  }
}