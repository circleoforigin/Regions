import type { WeatherPrecipitationReplacementDefinition } from '../WeatherEnvironment';
import {
  evaluateWeatherRequirement,
  type WeatherConditionContext,
} from './WeatherSpecialGenerator';

export function resolvePrecipitationType(
  freezingThreshold: number,
  replacements: WeatherPrecipitationReplacementDefinition[],
  context: WeatherConditionContext
): string | null {
  const temperature = context.temperature;

  if (
    typeof temperature !== 'number' ||
    !Number.isFinite(temperature) ||
    !Number.isFinite(freezingThreshold)
  ) {
    return null;
  }

  const defaultType =
    temperature <= freezingThreshold
      ? 'snow'
      : 'rain';

  const evaluationContext: WeatherConditionContext = {
    ...context,
    precipitationType: defaultType,
  };

  const replacement = replacements
    .filter(definition =>
      definition.requirements.every(
        requirement =>
          evaluateWeatherRequirement(
            requirement,
            evaluationContext
          )
      )
    )
    .sort((a, b) => b.priority - a.priority)[0];

  return replacement?.id ?? defaultType;
}