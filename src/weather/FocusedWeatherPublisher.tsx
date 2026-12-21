import { useEffect } from 'react';
import { useWeather } from './WeatherContext';
import type { SectorAddress } from '../spatial/Sector';

export interface FocusedWeatherLocation
{
  projectId: string;
  pieceId: string;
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

    console.debug('Focused Piece Weather', {
      ...location,
      weather,
    });

  }, [weatherManager, location]);

  return null;
}