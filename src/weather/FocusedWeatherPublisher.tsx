import { useEffect } from 'react';
import { useWeather } from './WeatherContext';
import type { SectorAddress } from '../spatial/Sector';
import { moduleEventBus } from '../host/ModuleBus';

export interface FocusedWeatherLocation
{
  projectId: string;
  pieceId: string;
  pieceName: string;
  mapName: string;
  areaName?: string;
  sector: SectorAddress;
}

interface FocusedWeatherPublisherProps
{
  location: FocusedWeatherLocation | null;
}

export function FocusedWeatherPublisher({
  location,
}: FocusedWeatherPublisherProps)
{
  const { weatherManager } = useWeather();

  useEffect(() =>
  {
    if (!weatherManager || !location)
    {
      return;
    }

    const weather = weatherManager.getSectorWeather(
      location.sector
    );

moduleEventBus.emit('Regions.WeatherChanged', {
  projectId: location.projectId,
  pieceId: location.pieceId,
  pieceName: location.pieceName,
  mapName: location.mapName,
  areaName: location.areaName,
  sector: location.sector,
  time: weather.time,

  weather: {
    temperature: Math.round(weather.values.temperature),
    specialWeatherTypeIds: weather.specialWeather,
...(weather.conditions
  ? {
      visibility: {
        typeId: weather.conditions.visibility.id,
      },

      cloudCoverTypeId:
        weather.conditions.cloudCover.id,

precipitation: {
  typeId: weather.conditions.precipitation.id,

  precipitationTypeId:
    weather.precipitationType ?? undefined,
},
    }
  : {}),

    wind: {
      direction:
        (weather.wind.direction * 45 + 90) % 360,

      ...(weather.wind.speed !== null
        ? { speed: weather.wind.speed }
        : {}),
    },
  },
});

  }, [weatherManager, location]);

  return null;
}