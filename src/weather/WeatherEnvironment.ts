export interface WeatherNamedDefinition {
  id: string;
  name: string;
}

export interface WeatherWeightedDefinition
  extends WeatherNamedDefinition {
  generationWeight: number;
}

export interface WeatherSeasonDefinition
  extends WeatherNamedDefinition {
  lowTemperature: number;
  highTemperature: number;
  generationWeight?: number;
}

export interface WeatherWindStrengthDefinition
  extends WeatherWeightedDefinition {
  minimumSpeed: number;
  maximumSpeed: number;
}

export interface WeatherWindDirectionDefinition
  extends WeatherNamedDefinition {
  degrees: number;
}

export type WeatherOverlayMode =
  | 'none'
  | 'visibility'
  | 'stormSystems'
  | 'wind'
  | 'temperature';

export type WeatherConditionId =
  | 'temperature'
  | 'visibility'
  | 'cloudCover'
  | 'precipitation'
  | 'precipitationType'
  | 'windStrength'
  | 'windSpeed'
  | 'pressure'
  | 'season'
  | 'timeOfDay';

export type WeatherConditionRequirement =
  | {
      type: 'condition';
      conditionId: WeatherConditionId;
      operator:
        | 'equals'
        | 'notEquals'
        | 'greaterThan'
        | 'lessThan'
        | 'greaterThanOrEqual'
        | 'lessThanOrEqual';
      value: string | number | boolean;
    }
  | {
      type: 'all' | 'any';
      requirements: WeatherConditionRequirement[];
    }
  | {
      type: 'not';
      requirement: WeatherConditionRequirement;
    };

export type WeatherConditionEffect =
  | {
      conditionId: WeatherConditionId;
      operation: 'add';
      value: number;
    }
  | {
      conditionId: WeatherConditionId;
      operation: 'set';
      value: string | number | boolean;
    };

export interface WeatherSpecialDefinition
  extends WeatherNamedDefinition {
  description?: string;
  overlayMode: WeatherOverlayMode;
  appearance: {
    symbol: string;
    color: string;
    opacity: number;
    replaceExisting: boolean;
    priority: number;
  };
  requirements: WeatherConditionRequirement[];
  effects: WeatherConditionEffect[];
}

export interface WeatherWeightVector {
  targetId: string;
  delta: number;
}

export interface WeatherSeasonWeights {
  seasonId: string;
  visibility: WeatherWeightVector[];
  cloudCover: WeatherWeightVector[];
  precipitation: WeatherWeightVector[];
  windStrength: WeatherWeightVector[];
}

export interface WeatherPrecipitationReplacementDefinition
  extends WeatherNamedDefinition {
  symbol: string;
  priority: number;
  requirements: WeatherConditionRequirement[];
}

export interface WeatherEnvironmentDefinitions {
  seasons: WeatherSeasonDefinition[];

  temperature: {
    unit: 'fahrenheit' | 'celsius';
    rainSnowThreshold: number;
  };

  visibility: WeatherWeightedDefinition[];
  cloudCover: WeatherWeightedDefinition[];
  precipitation: WeatherWeightedDefinition[];
  precipitationReplacements?: WeatherPrecipitationReplacementDefinition[];
  windStrength: WeatherWindStrengthDefinition[];
  windDirections: WeatherWindDirectionDefinition[];
  specialWeather: WeatherSpecialDefinition[];

  generation?: {
    enabled: boolean;
    minimumUpdateMinutes: number;
    maximumUpdateMinutes: number;
    seasonalWeightVectors?: WeatherSeasonWeights[];
  };
}

export interface WeatherEnvironmentSnapshot {
  definitions: WeatherEnvironmentDefinitions | undefined;
  overrides: {
    seasonalWeightVectors?: WeatherSeasonWeights[];
  };
  seasonId?: string;
}