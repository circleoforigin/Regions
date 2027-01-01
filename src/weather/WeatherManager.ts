import type { WeatherConfiguration } from './models/WeatherConfiguration';
import type {
  WeatherPressureField,
  WeatherPressure,
} from './generation/WeatherPressureFieldGenerator';
import {
  getAtmosphericWindDirection,
  resolveWeatherWindSpeed,
  type WeatherWindField,
  type WeatherResolvedWind,
} from './generation/WeatherWindGenerator';
import type { WeatherMovementCycle } from './WeatherMovementCycle';
import type { WeatherEnvironmentSnapshot } from './WeatherEnvironment';
import {
  TemperatureManager,
  type SeasonalTemperatureProfile,
  type CurrentTemperature,
  calculateCurrentTemperature,
} from './TemperatureManager';
import type { SectorAddress } from '../spatial/Sector';
import {
  blendWeatherValues,
  type WeatherValues,
  type WeightedWeatherNode,
} from './generation/WeatherNodeInfluenceResolver';
import { getPressureTemperatureModifier } from './TemperatureManager';
import {
  getWeatherNodePressure,
  getPressureConditionModifier,
} from './generation/WeatherPressureFieldGenerator';
import {
  resolveSectorNodeInfluences,
  getWeatherPlaneSector,
} from './generation/WeatherNodeInfluenceResolver';
import {
  getWeatherTransitionPosition,
  type WeatherTransitionCycle,
} from './WeatherTransitionCycle';
import {
  createSeededRandom,
  deriveSeed,
} from '@settingforge/module-sdk';
import { deriveWeatherSeeds } from './WeatherSeedConfiguration';
import {
  createWeatherProbabilityCharts,
  generateWeatherNodeMidpointTarget,
  finalizeWeatherConditionRolls,
  resolveWeatherConditions,
  getWeatherConditionTemperatureModifier,
  type WeatherConditionRolls,
  type WeatherNodeMidpointTarget,
  type WeatherProbabilityCharts,
  type WeatherResolvedConditions,
} from './generation/WeatherConditionGenerator';
import {
  resolveCascadingSpecialWeather,
  type WeatherConditionContext,
} from './generation/WeatherSpecialGenerator';
import { resolvePrecipitationType } from './generation/WeatherPrecipitationResolver';
import type { SeasonalTemperatureCalendar } from './TemperatureManager';
import { getWeatherMovementStep } from './WeatherMovementCycle';

export interface WeatherTimeDefinition {
  secondsPerMinute: number;
  minutesPerHour: number;
  hoursPerDay: number;
}

/**
 * Returns the duration of one Weather
 * UpdateInterval in simulation seconds.
 */
export function getWeatherUpdateIntervalSeconds(
  timeDefinition: WeatherTimeDefinition,
  updatesPerHour: number
): number {
  const {
    secondsPerMinute,
    minutesPerHour,
  } = timeDefinition;

  if (
    !Number.isSafeInteger(updatesPerHour) ||
    updatesPerHour <= 0 ||
    !Number.isFinite(secondsPerMinute) ||
    secondsPerMinute <= 0 ||
    !Number.isFinite(minutesPerHour) ||
    minutesPerHour <= 0
  ) {
    throw new Error(
      'Invalid Weather UpdateInterval configuration.'
    );
  }

  return (
    secondsPerMinute * minutesPerHour
  ) / updatesPerHour;
}

/**
 * Returns the absolute UpdateInterval
 * containing the supplied simulation time.
 */
export function getWeatherUpdateIntervalIndex(
  time: number,
  intervalSeconds: number
): number {
  if (
    !Number.isFinite(time) ||
    !Number.isFinite(intervalSeconds) ||
    intervalSeconds <= 0
  ) {
    throw new Error(
      'Invalid Weather UpdateInterval time.'
    );
  }

  return Math.floor(
    time / intervalSeconds
  );
}

/**
 * Returns the next Weather UpdateInterval
 * boundary strictly after the supplied time.
 */
export function getNextWeatherUpdateTime(
  time: number,
  intervalSeconds: number
): number {
  const currentInterval =
    getWeatherUpdateIntervalIndex(
      time,
      intervalSeconds
    );

  return (
    currentInterval + 1
  ) * intervalSeconds;
}

export interface WeatherManagerState {
  worldSeed: number;
  transitionCycle: WeatherTransitionCycle;
  timeDefinition: WeatherTimeDefinition;
  configuration: WeatherConfiguration;
  movementCycle: WeatherMovementCycle;
  pressureField: WeatherPressureField;
  windField: WeatherWindField;
  environment: WeatherEnvironmentSnapshot | null;
  temperatureManager: TemperatureManager;
  seasonalTemperatureProfile: SeasonalTemperatureProfile;
  seasonCalendar: SeasonalTemperatureCalendar;
  time: number;
  secondsPerDay: number;
}

export type WeatherPrecipitationType = string;

export interface SectorWeatherResult {
  sector: SectorAddress;
  time: number;
  pressure: WeatherPressure;

  /**
   * Raw values after Weather Node blending.
   */
  blended: WeatherValues;

  /**
   * Finalized numeric weather values after
   * applicable modifiers and roll clamping.
   */
  values: WeatherValues;

  /**
   * Resolved atmospheric conditions.
   *
   * Null when Ruleset weather definitions
   * are unavailable.
   */
  conditions: WeatherResolvedConditions | null;

  /**
   * Current wind direction and
   * descriptive numerical speed.
   */
  wind: WeatherResolvedWind;
  precipitationType: WeatherPrecipitationType | null;
  specialWeather: string[];
}

export const WEATHER_INTERPOLATION_STEP_MINUTES = 5;

/**
 * Top-level controller for SettingForge weather.
 *
 * Owns the calculation interface used by Regions,
 * tracked pieces, overlays, and simulation systems.
 *
 * React hooks are responsible for acquiring state.
 * WeatherManager is responsible for calculations.
 */
export class WeatherManager {
  private state: WeatherManagerState;
  private nodeTransitionOffsets = new Map<string, number>();
  private sectorWeatherCache = new Map<string, SectorWeatherResult>();

  private sectorWeatherCacheLimit = 100_000;

  constructor(state: WeatherManagerState) {
    this.state = state;
  }

  private getNodeTransitionOffset(
  nodeX: number,
  nodeY: number
): number {
  const key = `${nodeX}:${nodeY}`;

  const cached =
    this.nodeTransitionOffsets.get(key);

  if (cached !== undefined) {
    return cached;
  }

  const seed = deriveSeed(
    this.state.worldSeed,
    `weather.node.transition.offset.${nodeX}.${nodeY}`
  );

  const random = createSeededRandom(seed);

  const offset = Math.floor(
    random() *
    this.state.transitionCycle.durationIntervals
  );

  this.nodeTransitionOffsets.set(
    key,
    offset
  );

  return offset;
}

private getNodeTransitionPosition(
  nodeX: number,
  nodeY: number,
  time: number = this.state.time
) {
  const elapsedHours =
    this.getUpdateIntervalIndex(time);

  const offset =
    this.getNodeTransitionOffset(
      nodeX,
      nodeY
    );

  return getWeatherTransitionPosition(
    this.state.transitionCycle,
    elapsedHours + offset
  );
}

public getSeasonAtTime(
  time: number = this.state.time
): string | undefined
{
  const { seasonCalendar } = this.state;

  const years = [
    seasonCalendar.next,
    seasonCalendar.current,
    seasonCalendar.previous,
  ];

  for (const year of years)
  {
    for (
      let index = year.starts.length - 1;
      index >= 0;
      index--
    )
    {
      const start = year.starts[index];

      if (start.time <= time)
      {
        return start.seasonId;
      }
    }
  }

  return undefined;
}

 public getProbabilityCharts(
  time: number = this.state.time
): WeatherProbabilityCharts | null
{
  const environment = this.state.environment;

  if (!environment?.definitions)
  {
    return null;
  }

  return createWeatherProbabilityCharts(
    environment.definitions,
    this.getSeasonAtTime(time),
    environment.overrides?.seasonalWeightVectors
  );
}

public getUpdateIntervalSeconds(): number {
  return getWeatherUpdateIntervalSeconds(
    this.state.timeDefinition,
    this.state.configuration.transitions
      .updatesPerHour
  );
}

public getInterpolationStepSeconds(): number
{
  return (
    WEATHER_INTERPOLATION_STEP_MINUTES *
    this.state.timeDefinition.secondsPerMinute
  );
}

public getUpdateIntervalIndex(
  time: number = this.state.time
): number {
  return getWeatherUpdateIntervalIndex(
    time,
    this.getUpdateIntervalSeconds()
  );
}

public getNextUpdateTime(
  time: number = this.state.time
): number {
  return getNextWeatherUpdateTime(
    time,
    this.getUpdateIntervalSeconds()
  );
}

public getNextSectorAtmosphericUpdateTime(
  sector: SectorAddress,
  time: number = this.state.time
): number
{
  const {
    configuration,
    movementCycle,
    secondsPerDay,
    seasonCalendar,
  } = this.state;

  const { influences } =
    resolveSectorNodeInfluences(
      sector,
      time,
      secondsPerDay,
      configuration,
      movementCycle
    );

  const movementStep =
    getWeatherMovementStep(
      time / secondsPerDay,
      configuration
    );

  let nextUpdateTime =
    (movementStep + 1) *
    secondsPerDay /
    configuration.movement.stepsPerDay;

  const intervalSeconds =
    this.getUpdateIntervalSeconds();

  const stepSeconds =
    this.getInterpolationStepSeconds();

  for (const influence of influences)
  {
    const { nodeX, nodeY } = influence;

    const position =
      this.getNodeTransitionPosition(
        nodeX,
        nodeY,
        time
      );

    const offset =
      this.getNodeTransitionOffset(
        nodeX,
        nodeY
      );

    const transitionStart =
      (position.startInterval - offset) *
      intervalSeconds;

    const interpolationEnd =
      transitionStart + intervalSeconds;

    const transitionEnd =
      (position.endInterval - offset) *
      intervalSeconds;

    if (time < interpolationEnd)
    {
      const elapsedSeconds =
        time - transitionStart;

      const nextStep =
        transitionStart +
        (
          Math.floor(
            elapsedSeconds / stepSeconds
          ) + 1
        ) * stepSeconds;

      nextUpdateTime = Math.min(
        nextUpdateTime,
        nextStep,
        interpolationEnd
      );
    }
    else
    {
      nextUpdateTime = Math.min(
        nextUpdateTime,
        transitionEnd
      );
    }
  }

  const years = [
    seasonCalendar.previous,
    seasonCalendar.current,
    seasonCalendar.next,
  ];

  for (const year of years)
  {
    for (const start of year.starts)
    {
      if (start.time > time)
      {
        nextUpdateTime = Math.min(
          nextUpdateTime,
          start.time
        );
      }
    }
  }

  if (
    !Number.isFinite(nextUpdateTime) ||
    nextUpdateTime <= time
  )
  {
    throw new Error(
      'Invalid sector atmospheric update time.'
    );
  }

  return nextUpdateTime;
}

public getNodeMidpointTarget(
  nodeX: number,
  nodeY: number,
  time: number = this.state.time
): WeatherNodeMidpointTarget {
  const {
    worldSeed,
    configuration,
    timeDefinition,
    transitionCycle,
  } = this.state;

  if (
    !Number.isFinite(time) ||
    !Number.isFinite(timeDefinition.secondsPerMinute) ||
    timeDefinition.secondsPerMinute <= 0
  ) {
    throw new Error(
      'Invalid Weather simulation time.'
    );
  }

  const width = configuration.plane.width;
  const height = configuration.plane.height;

  if (
    !Number.isSafeInteger(nodeX) ||
    !Number.isSafeInteger(nodeY) ||
    !Number.isSafeInteger(width) ||
    !Number.isSafeInteger(height) ||
    width <= 0 ||
    height <= 0
  ) {
    throw new Error(
      'Invalid Weather Node coordinates.'
    );
  }

  const x = ((nodeX % width) + width) % width;
  const y = ((nodeY % height) + height) % height;

  const elapsedIntervals = this.getUpdateIntervalIndex(time);

  return getWeatherNodeMidpointTarget(
    worldSeed,
    x,
    y,
    transitionCycle,
    elapsedIntervals
  );
}

/**
 * Resolves a Weather Node's atmospheric rolls.
 *
 * Rolls interpolate during the first hour
 * of each transition and remain stable
 * until the next transition begins.
 */
public getNodeWeatherRolls(
  nodeX: number,
  nodeY: number,
  time: number = this.state.time
): WeatherConditionRolls {
  const {
    worldSeed,
    configuration,
  } = this.state;

  const width = configuration.plane.width;
  const height = configuration.plane.height;

  const x = ((nodeX % width) + width) % width;
  const y = ((nodeY % height) + height) % height;

  const position =
    this.getNodeTransitionPosition(x, y, time);

  const offset =
    this.getNodeTransitionOffset(x, y);

  const intervalSeconds =
    this.getUpdateIntervalSeconds();

  const scheduleHour =
    time / intervalSeconds + offset;

  const elapsedHours =
    scheduleHour - position.startInterval;

  const currentTarget =
    generateWeatherNodeMidpointTarget(
      worldSeed,
      x,
      y,
      position.index
    ).rolls;

  // Hold the current rolls after the first hour.
  if (elapsedHours >= 1) {
    return currentTarget;
  }

  const previousTarget =
    generateWeatherNodeMidpointTarget(
      worldSeed,
      x,
      y,
      position.index - 1
    ).rolls;

const interpolationStepSeconds =
  this.getInterpolationStepSeconds();

const elapsedSeconds =
  elapsedHours * intervalSeconds;

const completedSteps =
  Math.floor(
    elapsedSeconds /
    interpolationStepSeconds
  );

const interpolatedSeconds =
  completedSteps *
  interpolationStepSeconds;

const progress = Math.max(
  0,
  Math.min(
    1,
    interpolatedSeconds /
    intervalSeconds
  )
);

  const interpolate = (
    from: number,
    to: number
  ): number =>
    from + (to - from) * progress;

  return {
    visibility: interpolate(
      previousTarget.visibility,
      currentTarget.visibility
    ),

    cloudCover: interpolate(
      previousTarget.cloudCover,
      currentTarget.cloudCover
    ),

    precipitation: interpolate(
      previousTarget.precipitation,
      currentTarget.precipitation
    ),

    windStrength: interpolate(
      previousTarget.windStrength,
      currentTarget.windStrength
    ),
  };
}

public update(state: WeatherManagerState): void {
  this.state = state;
  this.nodeTransitionOffsets.clear();
  this.sectorWeatherCache.clear();
}

  public getState(): Readonly<WeatherManagerState> {
    return this.state;
  }

  public getCurrentTemperature(
    time: number = this.state.time
  ): CurrentTemperature {
    return calculateCurrentTemperature(
      this.state.temperatureManager,
      this.state.seasonalTemperatureProfile,
      time,
      this.state.secondsPerDay
    );
  }

public getSectorTemperature(
  sector: SectorAddress,
  time: number = this.state.time
): number {
  return this.getSectorWeather(
    sector,
    time
  ).values.temperature;
}

public getTemperatureAtSector(
  worldMapId: string,
  sectorX: number,
  sectorY: number,
  time: number = this.state.time
): number {
  return this.getSectorTemperature(
    {
      worldMapId,
      x: sectorX,
      y: sectorY,
    },
    time
  );
}

/**
 * Resolves wind direction from the
 * moving Weather Plane and numerical
 * speed from the resolved wind strength.
 */
public getSectorWind(
  sector: SectorAddress,
  windStrengthRoll: number,
  windStrength:
    WeatherResolvedConditions['windStrength'] | null,
  time: number = this.state.time
): WeatherResolvedWind {
  const {
    configuration,
    movementCycle,
    windField,
    secondsPerDay,
    environment,
  } = this.state;

  const planeSector =
    getWeatherPlaneSector(
      sector,
      time,
      secondsPerDay,
      configuration,
      movementCycle
    );

  const direction =
    getAtmosphericWindDirection(
      windField,
      planeSector.x,
      planeSector.y
    );

  const definition = windStrength
    ? environment?.definitions
        ?.windStrength.find(
          entry =>
            entry.id === windStrength.id
        )
    : undefined;

  const speed =
    windStrength && definition
      ? resolveWeatherWindSpeed(
          windStrengthRoll,
          windStrength,
          definition
        )
      : null;

  return {
    direction,
    speed,
  };
}

/**
 * Determines precipitation type using
 * the Ruleset's rain/snow threshold.
 */
public getPrecipitationType(
  temperature: number,
  context: WeatherConditionContext = {}
): WeatherPrecipitationType | null {
  const definitions =
    this.state.environment?.definitions;

  if (!definitions) {
    return null;
  }

  return resolvePrecipitationType(
    definitions.temperature.rainSnowThreshold,
    definitions.precipitationReplacements ?? [],
    {
      ...context,
      temperature,
    }
  );
}

/**
 * Calculates the current numeric weather
 * values for a world Sector.
 *
 * Weather Plane movement and atmospheric
 * UpdateIntervals are resolved independently.
 *
 * Area and Zone modifiers will be applied
 * after node blending.
 */
public getSectorWeather(
  sector: SectorAddress,
  time: number = this.state.time
): SectorWeatherResult {
  if (!Number.isFinite(time)) {
    throw new Error(
      'Invalid sector weather simulation time.'
    );
  }

  const cacheable = time === this.state.time;

const cacheKey = `${sector.worldMapId}:${sector.x}:${sector.y}`;

if (cacheable) {
  const cached = this.sectorWeatherCache.get(cacheKey);

  if (cached) {
    return cached;
  }
}

  const {
    configuration,
    movementCycle,
    pressureField,
    secondsPerDay,
  } = this.state;

  const { influences } =
    resolveSectorNodeInfluences(
      sector,
      time,
      secondsPerDay,
      configuration,
      movementCycle
    );

  const baselineTemperature = this.getCurrentTemperature(time).temperature;

  const dayFraction = ((time / secondsPerDay) % 1 + 1) % 1;

  let pressureConditionModifier = 0;
  let weightedPressure = 0;
  const weightedNodes: WeightedWeatherNode[] =
    influences.map(influence => {
      const {
        nodeX,
        nodeY,
        weight,
      } = influence;

      const rolls =
        this.getNodeWeatherRolls(
          nodeX,
          nodeY,
          time
        );

      const pressure =
        getWeatherNodePressure(
          pressureField,
          nodeX,
          nodeY
        );

      weightedPressure += pressure * weight;

      pressureConditionModifier +=
        getPressureConditionModifier(
            pressure
        ) * weight;

      const temperature =
        baselineTemperature +
        getPressureTemperatureModifier(
          pressure,
          dayFraction
        );

      return {
        node: {
          nodeX,
          nodeY,
          values: {
            temperature,
            ...rolls,
          },
        },
        weight,
      };
    });

const blended = blendWeatherValues(weightedNodes);
const sectorPressure: WeatherPressure =
  weightedPressure >= 0.35
    ? 1
    : weightedPressure <= -0.35
      ? -1
      : 0;

const modifiedRolls: WeatherConditionRolls = {
visibility:
  blended.visibility -
    pressureConditionModifier,

  cloudCover:
    blended.cloudCover +
    pressureConditionModifier,

  precipitation:
    blended.precipitation +
    pressureConditionModifier,

  windStrength:
    blended.windStrength,
};

const finalizedRolls =
  finalizeWeatherConditionRolls(
    modifiedRolls
  );

const charts = this.getProbabilityCharts(time);

const conditions = charts
  ? resolveWeatherConditions(
      finalizedRolls,
      charts
    )
  : null;

const temperatureModifier =
  conditions
    ? getWeatherConditionTemperatureModifier(
        conditions
      )
    : 0;

const values: WeatherValues = {
  temperature:
    blended.temperature +
    temperatureModifier,

  ...finalizedRolls,
};

const wind =
  this.getSectorWind(
    sector,
    finalizedRolls.windStrength,
    conditions?.windStrength ?? null,
    time
  );

let precipitationType =
  this.getPrecipitationType(
    values.temperature
  );

const environment = this.state.environment;

const specialWeatherContext: WeatherConditionContext = {
  temperature: values.temperature,

  visibility: conditions?.visibility.id,
  cloudCover: conditions?.cloudCover.id,
  precipitation: conditions?.precipitation.id,
  windStrength: conditions?.windStrength.id,

  precipitationType:
    conditions && conditions.precipitation.index > 0
      ? precipitationType ?? undefined
      : undefined,

  windSpeed: wind.speed ?? undefined,

  pressure: sectorPressure,

  season: this.getSeasonAtTime(time),

  timeOfDay:
    dayFraction * this.state.timeDefinition.hoursPerDay,
};

precipitationType =
  this.getPrecipitationType(
    values.temperature,
    specialWeatherContext
  );

specialWeatherContext.precipitationType =
  conditions && conditions.precipitation.index > 0
    ? precipitationType ?? undefined
    : undefined;

const specialWeatherResult =
  resolveCascadingSpecialWeather(
    environment?.definitions?.specialWeather ?? [],
    specialWeatherContext,
    context => {
      if (typeof context.temperature !== 'number') {
        return;
      }

      context.precipitationType =
        conditions && conditions.precipitation.index > 0
          ? this.getPrecipitationType(
              context.temperature,
              context
            ) ?? undefined
          : undefined;
    }
  );

const specialWeather =
  specialWeatherResult.activeIds;

const modifiedTemperature =
  specialWeatherResult.context.temperature;

if (
  typeof modifiedTemperature === 'number' &&
  Number.isFinite(modifiedTemperature)
) {
  values.temperature = modifiedTemperature;
}

precipitationType =
  this.getPrecipitationType(
    values.temperature,
    specialWeatherResult.context
  );

const result: SectorWeatherResult = {
  sector: { ...sector },
  time,
  pressure: sectorPressure,
  blended,
  values,
  conditions,
  wind,
  precipitationType,
  specialWeather,
};

if (cacheable) {
  if (
    this.sectorWeatherCache.size >=
    this.sectorWeatherCacheLimit
  ) {
    const oldestKey = this.sectorWeatherCache.keys().next().value;

    if (oldestKey !== undefined) {
      this.sectorWeatherCache.delete(oldestKey);
    }
  }

  this.sectorWeatherCache.set(
    cacheKey,
    result
  );
}

return result;
}
}

/**
 * Creates one repeating transition schedule
 * shared by every Weather Node.
 *
 * Time units come exclusively from SimClock.
 */

export function createGlobalWeatherTransitionCycle(
  worldSeed: number,
  transitionCount: number,
  minimumDurationHours: number,
  maximumDurationHours: number
): WeatherTransitionCycle {
  const random = createSeededRandom(
    deriveWeatherSeeds(worldSeed).transitions
  );

  const offsets: number[] = [];
  let elapsedHours = 0;

  for (
    let index = 0;
    index < transitionCount;
    index++
  ) {
    offsets.push(elapsedHours);

    const duration =
      minimumDurationHours +
      Math.floor(
        random() *
        (maximumDurationHours -
          minimumDurationHours + 1)
      );

    elapsedHours += duration;
  }

  return {
    offsets,
    durationIntervals: elapsedHours,
  };
}

/**
 * Resolves a node's deterministic midpoint
 * target using the shared transition cycle.
 */
export function getWeatherNodeMidpointTarget(
  worldSeed: number,
  nodeX: number,
  nodeY: number,
  cycle: WeatherTransitionCycle,
  elapsedIntervals: number
): WeatherNodeMidpointTarget {
  const position = getWeatherTransitionPosition(
    cycle,
    elapsedIntervals
  );

  return generateWeatherNodeMidpointTarget(
    worldSeed,
    nodeX,
    nodeY,
    position.index
  );
}