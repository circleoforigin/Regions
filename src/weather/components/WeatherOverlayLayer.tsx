import type {
  Map as RegionMap,
  MapImageRegistration,
} from '../../models/Map';

import { useRegionsState } from '../../state/RegionsStateContext';
import { defaultLayerVisibility } from '../../state/RegionsState';
import { useWeather } from '../WeatherContext';

import WeatherTemperatureOverlay from './WeatherTemperatureOverlay';
import WeatherNodeOverlay from './WeatherNodeOverlay';
import WeatherWindOverlay from './WeatherWindOverlay';
import WeatherStormSystemsOverlay from './WeatherStormSystemsOverlay';
import WeatherVisibilityOverlay from './WeatherVisibilityOverlay';

interface Point {
  x: number;
  y: number;
}

interface Size {
  width: number;
  height: number;
}

interface WeatherOverlayLayerProps {
  map: RegionMap;
  registration: MapImageRegistration;
  imageSize: Size;
  viewportSize: Size;
  scale: number;
  pan: Point;
}

export default function WeatherOverlayLayer({
  map,
  registration,
  imageSize,
  viewportSize,
  scale,
  pan,
}: WeatherOverlayLayerProps) {
  const { state } = useRegionsState();

  const {
    configuration,
    movementCycle,
    movementStep,
    pressureField,
    windField,
    weatherManager,
    environment,
  } = useWeather();

  const visibility =
    state.layerVisibility ??
    defaultLayerVisibility;

  const showNodes = visibility.weatherNodes;
  const showWind = visibility.weatherWind;
  const showTemperature = visibility.weatherTemperature;
  const showStormSystems = visibility.weatherStormSystems;
  const showVisibility = visibility.weatherVisibility;

  const definitions = environment?.definitions;

  return (
    <>
      {showVisibility &&
        weatherManager &&
        definitions &&
        map.simulationScale === 'overworld' && (
          <WeatherVisibilityOverlay
            map={map}
            registration={registration}
            imageSize={imageSize}
            viewportSize={viewportSize}
            scale={scale}
            pan={pan}
            specialWeatherDefinitions={definitions.specialWeather}
            getSectorWeather={(x, y) =>
              weatherManager.getSectorWeather({
                worldMapId: map.id,
                x,
                y,
              })
            }
          />
        )}

      {showStormSystems &&
        weatherManager &&
        definitions &&
        map.simulationScale === 'overworld' && (
          <WeatherStormSystemsOverlay
            map={map}
            registration={registration}
            imageSize={imageSize}
            viewportSize={viewportSize}
            scale={scale}
            pan={pan}
            weatherManager={weatherManager}
            cloudCoverCount={definitions.cloudCover.length}
            precipitationCount={definitions.precipitation.length}
            precipitationReplacements={
              definitions.precipitationReplacements
            }
            specialWeatherDefinitions={definitions.specialWeather}
          />
        )}

      {showWind &&
        configuration &&
        movementCycle &&
        windField &&
        movementStep !== null && (
          <WeatherWindOverlay
            map={map}
            registration={registration}
            imageSize={imageSize}
            viewportSize={viewportSize}
            scale={scale}
            pan={pan}
            windField={windField}
            movementCycle={movementCycle}
            configuration={configuration}
            movementStep={movementStep}
          />
        )}

{showTemperature &&
  weatherManager &&
  definitions &&
  map.simulationScale === 'overworld' && (
    <WeatherTemperatureOverlay
      map={map}
      registration={registration}
      imageSize={imageSize}
      viewportSize={viewportSize}
      scale={scale}
      pan={pan}
      specialWeatherDefinitions={definitions.specialWeather}
      getSectorWeather={(x, y) =>
        weatherManager.getSectorWeather({
          worldMapId: map.id,
          x,
          y,
        })
      }
    />
  )}

      {showNodes &&
        configuration &&
        movementCycle &&
        movementStep !== null &&
        pressureField && (
          <WeatherNodeOverlay
            map={map}
            registration={registration}
            imageSize={imageSize}
            viewportSize={viewportSize}
            scale={scale}
            pan={pan}
            pressureField={pressureField}
            movementCycle={movementCycle}
            configuration={configuration}
            movementStep={movementStep}
          />
        )}
    </>
  );
}