import type { SectorAddress } from '../spatial/Sector';

export interface SectorExposureInterval
{
  pieceId: string;
  sector: SectorAddress;

  // Beginning of exposure, inclusive.
  startTime: number;

  // End of exposure, exclusive.
  endTime: number;
}