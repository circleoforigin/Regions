import { useEffect, useRef } from 'react';
import type {
  Map as RegionMap,
  MapImageRegistration,
} from '../../models/Map';
import {
  getSectorSizeInMapUnits,
  OVERWORLD_SECTOR_RESOLUTION,
} from '../../spatial/Sector';
import type { WeatherSpecialDefinition } from '../WeatherEnvironment';
import type { SectorWeatherResult } from '../WeatherManager';
import {
  getSpecialWeatherAppearance,
  renderSpecialWeatherFill,
  renderSpecialWeatherSymbol,
} from './WeatherSpecialRenderer';
import { resolveSymbol } from '../../symbols/SymbolResolver';
import { layoutSymbols } from '../../symbols/SymbolLayout';

interface Point {
  x: number;
  y: number;
}

interface Size {
  width: number;
  height: number;
}

interface WeatherVisibilityOverlayProps {
  map: RegionMap;
  registration: MapImageRegistration;
  imageSize: Size;
  viewportSize: Size;
  scale: number;
  pan: Point;

specialWeatherDefinitions: WeatherSpecialDefinition[];

getSectorWeather: (
  sectorX: number,
  sectorY: number
) => SectorWeatherResult;
}

const HAZE_COLOR = 'rgba(190, 180, 155, 0.65)';

export default function WeatherVisibilityOverlay({
  map,
  registration,
  imageSize,
  viewportSize,
  scale,
  pan,
  specialWeatherDefinitions,
  getSectorWeather,
}: WeatherVisibilityOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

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

    context.save();

    context.beginPath();
    context.rect(
      left,
      top,
      right - left,
      bottom - top
    );
    context.clip();

    context.fillStyle = HAZE_COLOR;

    for (let y = startY; y <= endY; y++) {
  for (let x = startX; x <= endX; x++) {
    const weather = getSectorWeather(x, y);

    const visibility =
      weather.conditions?.visibility.index ?? 0;

    const specialWeather =
      getSpecialWeatherAppearance(
        weather.specialWeather,
        specialWeatherDefinitions,
        'visibility'
      );

    const specialFill = specialWeather.find(
      definition =>
        definition.appearance.symbol === 'fill'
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

    const sectorX = originX + x * stepPx;
    const sectorY = originY + y * stepPx;

    if (visibility > 0 && !replaceExisting) {
      context.fillStyle = HAZE_COLOR;

      context.fillRect(
        sectorX,
        sectorY,
        stepPx,
        stepPx
      );
    }

    if (specialFill) {
      renderSpecialWeatherFill(
        context,
        specialFill,
        sectorX,
        sectorY,
        stepPx
      );
    }

    const placements = layoutSymbols(
  sectorX,
  sectorY,
  stepPx,
  stepPx,
  specialSymbols.length
);

specialSymbols.forEach((definition, index) => {
  const placement = placements[index];

  renderSpecialWeatherSymbol(
    context,
    definition,
    placement.x,
    placement.y,
    placement.size * 0.9
  );
});
  }
}

    context.restore();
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
    specialWeatherDefinitions,
    getSectorWeather,
  ]);

  return (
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
  );
}