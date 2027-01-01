import {
  OccurrenceReactions,
  type Occurrence,
} from '@settingforge/module-sdk';

import type {
  WeatherChange,
  WeatherChangeCategory,
} from '../weather/WeatherChangeResolver';

import type {
  SectorAddress,
} from '../spatial/Sector';

import {
  formatRegionsOccurrenceMessage,
} from './RegionsOccurrenceMessages';

export interface WeatherOccurrenceContext
{
  pieceId: string;
  pieceName: string;
  sector: SectorAddress;
  simulationTime: number;
}

const WEATHER_CATEGORY_LABELS: Record<
  WeatherChangeCategory,
  string
> = {
  visibility: 'visibility',
  cloudCover: 'cloud cover',
  precipitation: 'precipitation strength',
  precipitationType: 'precipitation type',
  windStrength: 'wind strength',
  windDirection: 'wind direction',
  specialWeather: 'special weather',
};

function getWeatherChangeDescription(
  change: WeatherChange,
  context: WeatherOccurrenceContext
): string | null
{
  if (change.previous && change.current)
  {
    return formatRegionsOccurrenceMessage(
      'weatherChange',
      {
        piece: context.pieceName,
        category:
          WEATHER_CATEGORY_LABELS[change.category],
        previous: change.previous.name,
        current: change.current.name,
      }
    );
  }

  if (change.current)
  {
    return formatRegionsOccurrenceMessage(
      'weatherBegin',
      {
        piece: context.pieceName,
        weather: change.current.name,
      }
    );
  }

  if (change.previous)
  {
    return formatRegionsOccurrenceMessage(
      'weatherEnd',
      {
        piece: context.pieceName,
        weather: change.previous.name,
      }
    );
  }

  return null;
}

export function generateWeatherOccurrences(
  changes: readonly WeatherChange[],
  context: WeatherOccurrenceContext
): Occurrence[]
{
  const occurrences: Occurrence[] = [];

  for (const change of changes)
  {
    const description =
      getWeatherChangeDescription(
        change,
        context
      );

    if (!description)
    {
      continue;
    }

    occurrences.push({
      id: crypto.randomUUID(),
      sourceModuleId: 'regions',
      simulationTime: context.simulationTime,
      pieceId: context.pieceId,
      entityId: null,
      sectorId: null,
      type: 'weather',
      description,
      reaction: OccurrenceReactions.Notify,
      payload: {
        sector: context.sector,
        weatherChange: change,
      },
    });
  }

  return occurrences;
}