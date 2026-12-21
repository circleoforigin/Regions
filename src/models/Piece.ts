import type {
  SpatialAnchor,
  SpatialPoint,
} from '../spatial/SpatialAnchor';
import type {
  RulesetExtensionData,
} from './RulesetExtensionData';

export type PieceKind = 'piece' | 'group';
export type PieceShape =
  | 'circle'
  | 'square'
  | 'diamond'
  | 'triangle'
  | 'hexagon';

export interface PieceAppearance {
  shape: PieceShape;
  fillColor: string;
  borderColor: string;
}

export interface PiecePathDock
{
  segmentId: string;
  legIndex: number;
  fraction: number;
}

export type PieceDock =
  | {
      kind: 'feature';
      featureId: string;
    }
  | {
      kind: 'terminal';
      terminalId: string;
    }
  | ({
      kind: 'path';
    } & PiecePathDock);

export interface Piece extends SpatialAnchor
{
  id: string;
  kind: PieceKind;
  name: string;
  entityIds: string[];
  mapId: string;
  position: SpatialPoint;
  /*
   * The spatial object to which
   * this Piece is currently docked.
   */
  dock?: PieceDock;

  /*
   * Legacy Path docking.
   * Retained for existing saved Pieces
   * until all consumers are migrated.
   */
  pathDock?: PiecePathDock;

  appearance: PieceAppearance;
  tracked?: boolean;
  isMaster?: boolean;
  memberPieceIds?: string[];
  /*
  * Optional data defined by the active
  * Ruleset. Regions persists this data
  * but does not interpret its meaning.
  */
  rulesetData?: RulesetExtensionData;
}

export function createMasterPiece(mapId: string): Piece
{
  return {
    id: crypto.randomUUID(),
    kind: 'piece',
    name: 'Master',
    entityIds: [],
    mapId,
    tracked: true,
    isMaster: true,

    position: {
      x: 0,
      y: 0,
    },

    appearance: {
      shape: 'circle',
      fillColor: '#e4e4e4',
      borderColor: '#222222',
    },
  };
}

export function isPieceTracked(piece: Piece): boolean {
  return piece.tracked !== false;
}

export function getPartyMembers(party: Piece, pieces: Piece[]): Piece[] {
  if (party.kind !== 'group') return [];
  const memberIds = new Set(party.memberPieceIds ?? []);
  return pieces.filter((piece) => piece.kind !== 'group' && memberIds.has(piece.id));
}

export function findContainingParty(pieceId: string, pieces: Piece[]): Piece | undefined {
  return pieces.find((piece) =>
    piece.kind === 'group' && piece.memberPieceIds?.includes(pieceId)
  );
}

export function isPieceGrouped(pieceId: string, pieces: Piece[]): boolean {
  return Boolean(findContainingParty(pieceId, pieces));
}

export function resolveSpatialPiece(pieceId: string, pieces: Piece[]): Piece | undefined {
  const piece = pieces.find((candidate) => candidate.id === pieceId);
  if (!piece) return undefined;
  return piece.kind !== 'group' ? findContainingParty(piece.id, pieces) ?? piece : piece;
}

export function getPartyMemberIds(piece: Piece): string[] {
  return piece.kind === 'group' ? [...new Set(piece.memberPieceIds ?? [])] : [piece.id];
}

export function movePartyAndMembers(
  pieces: Piece[],
  spatialPieceId: string,
  mapId: string,
  position: Piece['position'],
  pathDock?: PiecePathDock,
  dock?: PieceDock
): Piece[]
{
  const spatialPiece = pieces.find((piece) => piece.id === spatialPieceId);
  const memberIds = new Set(spatialPiece ? getPartyMemberIds(spatialPiece) : []);
  return pieces.map((piece) => {
    if (piece.id === spatialPieceId)
    {
      const resolvedDock: PieceDock | undefined =
        dock ??
        (
          pathDock
            ? {
                kind: 'path',
                ...pathDock,
              }
            : undefined
        );

      return {
        ...piece,
        mapId,
        position,
        pathDock:
          resolvedDock?.kind === 'path'
            ? {
                segmentId:
                  resolvedDock.segmentId,
                legIndex:
                  resolvedDock.legIndex,
                fraction:
                  resolvedDock.fraction,
              }
            : undefined,
        dock: resolvedDock,
      };
    }
    return memberIds.has(piece.id) ? { ...piece, mapId } : piece;
  });
}
