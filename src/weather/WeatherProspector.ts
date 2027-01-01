import type { SectorExposureInterval } from '../simulation/SectorExposureInterval';

import type {
  WeatherManager,
  SectorWeatherResult,
} from './WeatherManager';

export function* prospectSectorWeather(
  weatherManager: WeatherManager,
  interval: SectorExposureInterval
): Generator<SectorWeatherResult, void, unknown>
{
  const {
    sector,
    startTime,
    endTime,
  } = interval;

  if (
    !Number.isFinite(startTime) ||
    !Number.isFinite(endTime) ||
    endTime <= startTime
  )
  {
    return;
  }

  let time = startTime;

  while (time < endTime)
  {
    yield weatherManager.getSectorWeather(
      sector,
      time
    );

const nextTime =
  weatherManager.getNextSectorAtmosphericUpdateTime(
    sector,
    time
  );

    if (
      !Number.isFinite(nextTime) ||
      nextTime <= time
    )
    {
      throw new Error(
        'Invalid weather prospecting update time.'
      );
    }

    time = nextTime;
  }
}