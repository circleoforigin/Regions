import type { SectorWeatherResult } from './WeatherManager';

import type {
  WeatherEnvironmentDefinitions,
  WeatherNamedDefinition,
} from './WeatherEnvironment';

export type WeatherChangeCategory =
  | 'visibility'
  | 'cloudCover'
  | 'precipitation'
  | 'precipitationType'
  | 'windStrength'
  | 'windDirection'
  | 'specialWeather';

export interface WeatherChange
{
  category: WeatherChangeCategory;
  previous: WeatherNamedDefinition | null;
  current: WeatherNamedDefinition | null;
}

export function resolveWeatherChanges(
  previous: SectorWeatherResult,
  current: SectorWeatherResult,
  definitions: WeatherEnvironmentDefinitions,
): WeatherChange[]
{
  const changes: WeatherChange[] = [];

  function addChange(
    category: WeatherChangeCategory,
    previousValue: WeatherNamedDefinition | null,
    currentValue: WeatherNamedDefinition | null,
  ): void
  {
    if (previousValue?.id === currentValue?.id)
    {
      return;
    }

    changes.push({
      category,
      previous: previousValue,
      current: currentValue,
    });
  }

  if (!previous.conditions || !current.conditions)
  {
    return changes;
  }

  // Visibility

  addChange(
    'visibility',
    previous.conditions.visibility,
    current.conditions.visibility,
  );

  // Cloud Cover

  addChange(
    'cloudCover',
    previous.conditions.cloudCover,
    current.conditions.cloudCover,
  );

  // Precipitation Strength

  addChange(
    'precipitation',
    previous.conditions.precipitation,
    current.conditions.precipitation,
  );

  // Wind Strength

  addChange(
    'windStrength',
    previous.conditions.windStrength,
    current.conditions.windStrength,
  );

  // Precipitation Type

  function getPrecipitationType(
    id: string | null,
  ): WeatherNamedDefinition | null
  {
    if (!id)
    {
      return null;
    }

    const replacement =
      definitions.precipitationReplacements?.find(
        entry => entry.id === id,
      );

    return replacement ?? {
      id,
      name: id.charAt(0).toUpperCase() + id.slice(1),
    };
  }

  if (
    previous.conditions.precipitation.index > 0 &&
    current.conditions.precipitation.index > 0
  )
  {
    addChange(
      'precipitationType',
      getPrecipitationType(previous.precipitationType),
      getPrecipitationType(current.precipitationType),
    );
  }

  // Wind Direction

  if (
    (previous.wind.speed ?? 0) > 0 &&
    (current.wind.speed ?? 0) > 0
  )
  {
    const previousDegrees =
      (previous.wind.direction * 45 + 90) % 360;

    const currentDegrees =
      (current.wind.direction * 45 + 90) % 360;

    addChange(
      'windDirection',
      definitions.windDirections.find(
        entry => entry.degrees === previousDegrees,
      ) ?? null,
      definitions.windDirections.find(
        entry => entry.degrees === currentDegrees,
      ) ?? null,
    );
  }

  // Special Weather

  function getSpecialWeather(
    ids: string[],
  ): Map<string, WeatherNamedDefinition>
  {
    const result =
      new Map<string, WeatherNamedDefinition>();

    for (const id of ids)
    {
      const definition =
        definitions.specialWeather.find(
          entry => entry.id === id,
        );

      const entry = definition ?? {
        id,
        name: id,
      };

      result.set(entry.name, entry);
    }

    return result;
  }

  const previousSpecialWeather =
    getSpecialWeather(previous.specialWeather);

  const currentSpecialWeather =
    getSpecialWeather(current.specialWeather);

  // Special Weather ending

  for (const [name, definition] of previousSpecialWeather)
  {
    if (!currentSpecialWeather.has(name))
    {
      addChange(
        'specialWeather',
        definition,
        null,
      );
    }
  }

  // Special Weather beginning

  for (const [name, definition] of currentSpecialWeather)
  {
    if (!previousSpecialWeather.has(name))
    {
      addChange(
        'specialWeather',
        null,
        definition,
      );
    }
  }

  return changes;
}