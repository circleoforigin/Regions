import type {
  WeatherConditionId,
  WeatherConditionRequirement,
  WeatherSpecialDefinition,
} from '../WeatherEnvironment';

export type WeatherConditionValue =
  string | number | boolean;

export type WeatherConditionContext = Partial<
  Record<WeatherConditionId, WeatherConditionValue>
>;

export function evaluateWeatherRequirement(
  requirement: WeatherConditionRequirement,
  context: WeatherConditionContext
): boolean {
  switch (requirement.type) {
    case 'all':
      return requirement.requirements.every(
        child => evaluateWeatherRequirement(child, context)
      );

    case 'any':
      return requirement.requirements.some(
        child => evaluateWeatherRequirement(child, context)
      );

    case 'not':
      return !evaluateWeatherRequirement(
        requirement.requirement,
        context
      );

    case 'condition': {
      const actual = context[requirement.conditionId];
      const expected = requirement.value;

      if (actual === undefined) {
        return false;
      }

      switch (requirement.operator) {
        case 'equals':
          return actual === expected;

        case 'notEquals':
          return actual !== expected;

        case 'greaterThan':
          return typeof actual === 'number' &&
            typeof expected === 'number' &&
            actual > expected;

        case 'lessThan':
          return typeof actual === 'number' &&
            typeof expected === 'number' &&
            actual < expected;

        case 'greaterThanOrEqual':
          return typeof actual === 'number' &&
            typeof expected === 'number' &&
            actual >= expected;

        case 'lessThanOrEqual':
          return typeof actual === 'number' &&
            typeof expected === 'number' &&
            actual <= expected;

        default:
          return false;
      }
    }

    default:
      return false;
  }
}

export function resolveSpecialWeather(
  definitions: WeatherSpecialDefinition[],
  context: WeatherConditionContext
): string[] {
  return definitions
    .filter(definition =>
      definition.requirements.every(
        requirement =>
          evaluateWeatherRequirement(requirement, context)
      )
    )
    .map(definition => definition.id);
}