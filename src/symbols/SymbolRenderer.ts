import type { SymbolDefinition } from './SymbolLibrary';

export interface SymbolRenderOptions {
  x: number;
  y: number;
  size: number;
  color: string;
  opacity?: number;
}

export function renderSymbol(
  context: CanvasRenderingContext2D,
  symbol: SymbolDefinition,
  options: SymbolRenderOptions,
): void {
  const { x, y, size, color, opacity = 1 } = options;
  const { width, height } = symbol.viewBox;

  if (
    !Number.isFinite(size) ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    size <= 0 ||
    width <= 0 ||
    height <= 0
  ) {
    return;
  }

  const scale = size / Math.max(width, height);

  context.save();

  try {
    context.globalAlpha *= Math.max(0, Math.min(1, opacity));
    context.fillStyle = color;
    context.strokeStyle = color;
    context.lineCap = 'round';
    context.lineJoin = 'round';

    context.translate(x, y);
    context.scale(scale, scale);
    context.translate(-width / 2, -height / 2);

    for (const definition of symbol.paths) {
      context.fillStyle = definition.color ?? color;
      context.strokeStyle = definition.color ?? color;

      const path = new Path2D(definition.d);

      if (definition.fill) {
        context.fill(path);
      }

      if (definition.stroke) {
        context.lineWidth = definition.strokeWidth ?? 1;
        context.stroke(path);
      }
    }
  } finally {
    context.restore();
  }
}