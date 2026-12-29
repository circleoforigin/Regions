export interface SymbolPlacement {
  x: number;
  y: number;
  size: number;
}

export function layoutSymbols(
  x: number,
  y: number,
  width: number,
  height: number,
  count: number
): SymbolPlacement[] {
  if (
    !Number.isSafeInteger(count) ||
    count <= 0 ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return [];
  }

  const columns = Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / columns);

  const slotSize = Math.min(
    width / columns,
    height / rows
  );

  const placements: SymbolPlacement[] = [];

  for (let index = 0; index < count; index++) {
    const row = Math.floor(index / columns);
    const column = index % columns;

    const rowCount = Math.min(
      columns,
      count - row * columns
    );

    placements.push({
      x:
        x + width / 2 +
        (column - (rowCount - 1) / 2) * slotSize,
      y:
        y + height / 2 +
        (row - (rows - 1) / 2) * slotSize,
      size: slotSize,
    });
  }

  return placements;
}