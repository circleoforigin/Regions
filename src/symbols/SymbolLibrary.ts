export interface SymbolDefinition {
  id: string;
  name: string;
  viewBox: {
    width: number;
    height: number;
  };
  paths: SymbolPath[];
}

export interface SymbolPath {
  d: string;
  fill?: boolean;
  stroke?: boolean;
  strokeWidth?: number;
}

export const BUILTIN_SYMBOLS: Record<string, SymbolDefinition> = {
  lightning: {
    id: 'lightning',
    name: 'Lightning',
    viewBox: {
      width: 24,
      height: 24,
    },
    paths: [
      {
        d: 'M13 2 L3 14 H11 L9 22 L21 10 H13 L15 2 Z',
        fill: true,
      },
    ],
  },
};