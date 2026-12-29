import { useEffect, useRef } from 'react';
import type {
  Map as RegionMap,
  MapImageRegistration,
} from '../../models/Map';
import {
  getSectorSizeInMapUnits,
  OVERWORLD_SECTOR_RESOLUTION,
} from '../../spatial/Sector';
import type { WeatherManager } from '../WeatherManager';
import type {
  WeatherSpecialDefinition,
  WeatherPrecipitationReplacementDefinition,
} from '../WeatherEnvironment';
import {
  getSpecialWeatherAppearance,
  renderSpecialWeatherFill,
  renderSpecialWeatherSymbol,
} from './WeatherSpecialRenderer';
import { resolveSymbol } from '../../symbols/SymbolResolver';
import {
  SYMBOL_CYCLE_INTERVAL_MS,
  getSymbolCycleTick,
  getCycledSymbol,
} from '../../symbols/SymbolCycle';
import { renderSymbol } from '../../symbols/SymbolRenderer';

interface Point {
  x: number;
  y: number;
}

interface Size {
  width: number;
  height: number;
}

interface WeatherStormSystemsOverlayProps {
  map: RegionMap;
  registration: MapImageRegistration;
  imageSize: Size;
  viewportSize: Size;
  scale: number;
  pan: Point;
  weatherManager: WeatherManager;
  cloudCoverCount: number;
  precipitationCount: number;
  precipitationReplacements?: WeatherPrecipitationReplacementDefinition[];
  specialWeatherDefinitions: WeatherSpecialDefinition[];
}

const CLOUD_LIGHT = 175;
const CLOUD_DARK = 65;
const CLOUD_OPACITY = 0.55;

const PRECIPITATION_MIN_SIZE = 0.3;
const PRECIPITATION_MAX_SIZE = 1.0;

function getIntensity(
  index: number,
  count: number
): number {
  if (count <= 2) {
    return 1;
  }

  return Math.max(
    0,
    Math.min(1, (index - 1) / (count - 2))
  );
}

function getCloudColor(
  index: number,
  count: number
): string | null {
  if (index <= 0) return null;

  const intensity = getIntensity(index, count);

  const gray = Math.round(
    CLOUD_LIGHT +
    (CLOUD_DARK - CLOUD_LIGHT) * intensity
  );

  return `rgba(${gray}, ${gray}, ${gray}, ${CLOUD_OPACITY})`;
}

function getPrecipitationSize(
  index: number,
  count: number,
  sectorSize: number
): number {
  if (index <= 0) return 0;

  const intensity = getIntensity(index, count);

  return sectorSize * (
    PRECIPITATION_MIN_SIZE +
    (
      PRECIPITATION_MAX_SIZE -
      PRECIPITATION_MIN_SIZE
    ) * intensity
  );
}

function drawRaindrop(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number
) {
  context.save();
  context.translate(x, y);

  context.beginPath();

  context.moveTo(0, -size / 2);

  context.bezierCurveTo(
    size * 0.15, -size * 0.2,
    size * 0.35, 0,
    size * 0.35, size * 0.15
  );

  context.bezierCurveTo(
    size * 0.35, size * 0.62,
    -size * 0.35, size * 0.62,
    -size * 0.35, size * 0.15
  );

  context.bezierCurveTo(
    -size * 0.35, 0,
    -size * 0.15, -size * 0.2,
    0, -size / 2
  );

  context.closePath();

  context.fillStyle = '#55AFFF';
  context.strokeStyle = '#173B60';
  context.lineWidth = Math.max(0.5, size * 0.06);

  context.fill();
  context.stroke();

  context.restore();
}

function drawSnowflake(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number
) {
  context.save();
  context.translate(x, y);

  context.strokeStyle = '#F0F8FF';
  context.lineWidth = Math.max(0.75, size * 0.08);
  context.lineCap = 'round';

  const radius = size / 2;

  context.beginPath();

  for (let index = 0; index < 6; index++) {
    const angle = index * Math.PI / 3;

    context.moveTo(0, 0);

    context.lineTo(
      Math.cos(angle) * radius,
      Math.sin(angle) * radius
    );
  }

  context.stroke();
  context.restore();
}

export default function WeatherStormSystemsOverlay({
  map,
  registration,
  imageSize,
  viewportSize,
  scale,
  pan,
  weatherManager,
  cloudCoverCount,
  precipitationCount,
  precipitationReplacements,
  specialWeatherDefinitions,
}: WeatherStormSystemsOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const symbolCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const context = canvas.getContext('2d');
    if (!context) return;

    const width = viewportSize.width;
    const height = viewportSize.height;

    const dpr = window.devicePixelRatio || 1;

    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.clearRect(0, 0, width, height);

        const symbolCanvas = symbolCanvasRef.current;
    if (!symbolCanvas) return;

    const symbolContext = symbolCanvas.getContext('2d');
    if (!symbolContext) return;

    symbolCanvas.width = canvas.width;
    symbolCanvas.height = canvas.height;

    symbolContext.setTransform(dpr, 0, 0, dpr, 0, 0);
    symbolContext.clearRect(0, 0, width, height);

    if (
      map.simulationScale !== 'overworld' ||
      !registration.distanceScale ||
      !Number.isFinite(scale) ||
      scale <= 0
    ) {
      return;
    }

    const sectorSize = getSectorSizeInMapUnits(
      registration.distanceScale,
      OVERWORLD_SECTOR_RESOLUTION
    );

    if (
      sectorSize === null ||
      !Number.isFinite(sectorSize) ||
      sectorSize <= 0
    ) {
      return;
    }

    const stepPx = sectorSize * scale;

    const originX = width / 2 + pan.x;
    const originY = height / 2 + pan.y;

    const imageWidth =
      imageSize.width * registration.scale * scale;

    const imageHeight =
      imageSize.height * registration.scale * scale;

    const imageLeft =
      originX +
      registration.offsetX * scale -
      imageWidth / 2;

    const imageTop =
      originY +
      registration.offsetY * scale -
      imageHeight / 2;

    const left = Math.max(0, imageLeft);
    const top = Math.max(0, imageTop);

    const right = Math.min(
      width,
      imageLeft + imageWidth
    );

    const bottom = Math.min(
      height,
      imageTop + imageHeight
    );

    if (right <= left || bottom <= top) {
      return;
    }

    const startX = Math.floor(
      (left - originX) / stepPx
    );

    const endX = Math.ceil(
      (right - originX) / stepPx
    ) - 1;

    const startY = Math.floor(
      (top - originY) / stepPx
    );

    const endY = Math.ceil(
      (bottom - originY) / stepPx
    ) - 1;

type SectorSymbol =
  | {
      kind: 'precipitation';
      size: number;
      type: string | null;
    }
  | {
      kind: 'special';
      size: number;
      definition: WeatherSpecialDefinition;
    };

const sectorSymbols: {
  x: number;
  y: number;
  symbols: SectorSymbol[];
}[] = [];

    context.save();

    context.beginPath();
    context.rect(
      left,
      top,
      right - left,
      bottom - top
    );
    context.clip();

    // Pass 1: Cloud cover.

    for (let y = startY; y <= endY; y++) {
      for (let x = startX; x <= endX; x++) {
        const weather = weatherManager.getSectorWeather({
          worldMapId: map.id,
          x,
          y,
        });

const sectorLeft = originX + x * stepPx;
const sectorTop = originY + y * stepPx;

const specialWeather = getSpecialWeatherAppearance(
  weather.specialWeather,
  specialWeatherDefinitions,
  'stormSystems'
);

const specialFill = specialWeather.find(
  definition => definition.appearance.symbol === 'fill'
);

const specialSymbols = specialWeather.filter(
  definition =>
    definition.appearance.symbol !== 'fill' &&
    resolveSymbol(definition.appearance.symbol) !== undefined
);

const replaceExisting =
  (specialFill?.appearance.replaceExisting ?? false) ||
  specialSymbols.some(
    definition => definition.appearance.replaceExisting
  );

const cloudColor = getCloudColor(
  weather.conditions?.cloudCover.index ?? 0,
  cloudCoverCount
);

if (cloudColor && !replaceExisting) {
  context.fillStyle = cloudColor;

  context.fillRect(
    sectorLeft,
    sectorTop,
    stepPx,
    stepPx
  );
}

if (specialFill) {
  renderSpecialWeatherFill(
    context,
    specialFill,
    sectorLeft,
    sectorTop,
    stepPx
  );
}

const precipitationSize = replaceExisting
  ? 0
  : getPrecipitationSize(
      weather.conditions?.precipitation.index ?? 0,
      precipitationCount,
      stepPx
    );

const symbols: SectorSymbol[] = [];

if (precipitationSize > 0) {
  symbols.push({
    kind: 'precipitation',
    size: precipitationSize,
    type: weather.precipitationType,
  });
}

for (const definition of specialSymbols) {
  symbols.push({
    kind: 'special',
    size: stepPx * 0.9,
    definition,
  });
}

if (symbols.length > 0) {
  sectorSymbols.push({
    x: sectorLeft + stepPx / 2,
    y: sectorTop + stepPx / 2,
    symbols,
  });
}
      }
    }

        context.restore();

    function drawSymbols() {
      symbolContext!.clearRect(0, 0, width, height);

      symbolContext!.save();

      symbolContext!.beginPath();
      symbolContext!.rect(
        left,
        top,
        right - left,
        bottom - top
      );
      symbolContext!.clip();

      const tick = getSymbolCycleTick();

      for (const sector of sectorSymbols) {
        const symbol = getCycledSymbol(
          sector.symbols,
          tick
        );

        if (!symbol) continue;

        if (symbol.kind === 'special') {
          renderSpecialWeatherSymbol(
            symbolContext!,
            symbol.definition,
            sector.x,
            sector.y,
            symbol.size
          );

          continue;
        }

        if (symbol.type === 'snow') {
          drawSnowflake(
            symbolContext!,
            sector.x,
            sector.y,
            symbol.size
          );

          continue;
        }

        if (symbol.type === 'rain') {
          drawRaindrop(
            symbolContext!,
            sector.x,
            sector.y,
            symbol.size
          );

          continue;
        }

        const replacement =
          precipitationReplacements?.find(
            definition => definition.id === symbol.type
          );

        const resolved = replacement
          ? resolveSymbol(replacement.symbol)
          : undefined;

        if (resolved) {
          renderSymbol(symbolContext!, resolved, {
            x: sector.x,
            y: sector.y,
            size: symbol.size,
            color: '#F0F8FF',
            opacity: 1,
          });
        } else {
          drawRaindrop(
            symbolContext!,
            sector.x,
            sector.y,
            symbol.size
          );
        }
      }

      symbolContext!.restore();
    }

    drawSymbols();

    if (!sectorSymbols.some(
      sector => sector.symbols.length > 1
    )) {
      return;
    }

    let timer: number;

    function scheduleNextCycle() {
      const delay =
        SYMBOL_CYCLE_INTERVAL_MS -
        (Date.now() % SYMBOL_CYCLE_INTERVAL_MS);

      timer = window.setTimeout(() => {
        drawSymbols();
        scheduleNextCycle();
      }, delay);
    }

    scheduleNextCycle();

    return () => {
      window.clearTimeout(timer);
    };
    context.restore();
    symbolContext.restore();

  }, [
    map.id,
    map.simulationScale,
    registration,
    imageSize.width,
    imageSize.height,
    viewportSize.width,
    viewportSize.height,
    scale,
    pan.x,
    pan.y,
    weatherManager,
    cloudCoverCount,
    precipitationCount,
    precipitationReplacements,
    specialWeatherDefinitions,
  ]);

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: viewportSize.width,
          height: viewportSize.height,
          pointerEvents: 'none',
        }}
      />

      <canvas
        ref={symbolCanvasRef}
        aria-hidden="true"
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: viewportSize.width,
          height: viewportSize.height,
          pointerEvents: 'none',
        }}
      />
    </>
  );
}