import type {
  WeatherConditionId,
  WeatherConditionRequirement,
  WeatherSpecialDefinition,
  WeatherConditionEffect,
} from '../WeatherEnvironment';

export type WeatherConditionValue =
  string | number | boolean;

export type WeatherConditionContext = Partial<
  Record<WeatherConditionId, WeatherConditionValue>
>;

export interface WeatherSpecialResult {
  activeIds: string[];
  context: WeatherConditionContext;
}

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

function applyWeatherConditionEffect(
  effect: WeatherConditionEffect,
  context: WeatherConditionContext
): void {
  const current = context[effect.conditionId];

  switch (effect.operation) {
    case 'add':
      if (
        typeof current === 'number' &&
        Number.isFinite(effect.value) &&
        Number.isFinite(current + effect.value)
      ) {
        context[effect.conditionId] =
          current + effect.value;
      }
      break;

    case 'set':
      if (
        typeof effect.value === 'number' &&
        !Number.isFinite(effect.value)
      ) {
        return;
      }

      context[effect.conditionId] = effect.value;
      break;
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

export function resolveCascadingSpecialWeather(
  definitions: WeatherSpecialDefinition[],
  baseContext: WeatherConditionContext,
  synchronizeConditions?: (
    context: WeatherConditionContext
  ) => void
): WeatherSpecialResult {
  const context = { ...baseContext };
  const activeIds = new Set<string>();

  while (true) {
    const qualifying = definitions.filter(
      definition =>
        !activeIds.has(definition.id) &&
        definition.requirements.every(
          requirement =>
            evaluateWeatherRequirement(
              requirement,
              context
            )
        )
    );

    if (qualifying.length === 0) {
      break;
    }

    for (const definition of qualifying) {
      if (activeIds.has(definition.id)) {
        continue;
      }

      activeIds.add(definition.id);

      for (const effect of definition.effects ?? []) {
        applyWeatherConditionEffect(
          effect,
          context
        );
      }
    }
    synchronizeConditions?.(context);
  }

  return {
    activeIds: [...activeIds],
    context,
  };
}