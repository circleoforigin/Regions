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
        d: 'M12 2 C6.5 2 2 6 2 11 C2 14.5 4 17 7 18 L7 22 H9 V19 H10 V22 H14 V19 H15 V22 H17 V18 C20 17 22 14.5 22 11 C22 6 17.5 2 12 2 Z',
        fill: true,
      },
      {
        d: 'M10 11 A2.5 2.5 0 1 0 5 11 A2.5 2.5 0 1 0 10 11 Z M19 11 A2.5 2.5 0 1 0 14 11 A2.5 2.5 0 1 0 19 11 Z M12 13 L10.5 16 H13.5 Z',
        fill: true,
        color: '#000000',
      },
    ],
  },
    blizzard: {
    id: 'blizzard',
    name: 'Blizzard',
    viewBox: {
      width: 24,
      height: 24,
    },
    paths: [
      {
        d: 'M7 4 V20 M0.1 8 L13.9 16 M0.1 16 L13.9 8 M4.5 5.5 L7 8 L9.5 5.5 M4.5 18.5 L7 16 L9.5 18.5',
        stroke: true,
        strokeWidth: 1.6,
      },
      {
        d: 'M15 5 H20 C24 5 24 10 20 10 H16 M16 14 H23 M15 18 H19 C22 18 22 22 19 22',
        stroke: true,
        strokeWidth: 1.8,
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