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
  color?: string;
}

export const BUILTIN_SYMBOLS: Record<string, SymbolDefinition> = {
  skull: {
    id: 'skull',
    name: 'Skull',
    viewBox: {
      width: 24,
      height: 24,
    },
    paths: [
      {
        d: 'M12 2 C6.5 2 2 6 2 11 C2 14.5 4 17 7 18 L7 22 H9 V19 H10 V22 H14 V19 H15 V22 H17 V18 C20 17 22 14.5 22 11 C22 6 17.5 2 12 2 Z M10 11 A2.5 2.5 0 1 0 5 11 A2.5 2.5 0 1 0 10 11 Z M19 11 A2.5 2.5 0 1 0 14 11 A2.5 2.5 0 1 0 19 11 Z M12 13 L10.5 16 H13.5 Z',
        fill: true,
      },
    ],
  },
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