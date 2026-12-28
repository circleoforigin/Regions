import type {
  WeatherOverlayMode,
  WeatherSpecialDefinition,
} from '../WeatherEnvironment';
import type { SymbolDefinition } from '../../symbols/SymbolLibrary';
import { resolveSymbol } from '../../symbols/SymbolResolver';
import { renderSymbol } from '../../symbols/SymbolRenderer';

export function getSpecialWeatherAppearance(
  activeIds: string[],
  definitions: WeatherSpecialDefinition[],
  overlayMode: WeatherOverlayMode
) {
  return definitions
    .filter(definition =>
      definition.overlayMode === overlayMode &&
      activeIds.includes(definition.id)
    )
    .sort(
      (a, b) =>
        b.appearance.priority -
        a.appearance.priority
    );
}

export function renderSpecialWeatherFill(
  context: CanvasRenderingContext2D,
  definition: WeatherSpecialDefinition,
  x: number,
  y: number,
  size: number
): void {
  const { appearance } = definition;

  if (appearance.symbol !== 'fill') {
    return;
  }

  context.save();

  context.globalAlpha = appearance.opacity;
  context.fillStyle = appearance.color;

  context.fillRect(x, y, size, size);

  context.restore();
}

export function renderSpecialWeatherSymbol(
  context: CanvasRenderingContext2D,
  definition: WeatherSpecialDefinition,
  x: number,
  y: number,
  size: number,
  customSymbols: Record<string, SymbolDefinition> = {},
): boolean {
  const { appearance } = definition;

  if (appearance.symbol === 'fill') {
    return false;
  }

  const symbol = resolveSymbol(
    appearance.symbol,
    customSymbols
  );

  if (!symbol) {
    return false;
  }

  renderSymbol(context, symbol, {
    x,
    y,
    size,
    color: appearance.color,
    opacity: appearance.opacity,
  });

  return true;
}