import type { Project } from '../models/Project';
import { hostedCollectionRepository } from '../host/HostedCollectionRepository';
import { createMasterPiece } from '../models/Piece';

const PROJECTS_COLLECTION = 'projects';

export function ensureValidPieceFocus(
  pieces: Project['pieces'],
  focusedPieceId?: string
): string | undefined
{
  if (pieces.some(piece => piece.id === focusedPieceId))
  {
    return focusedPieceId;
  }

  return pieces.find(piece => piece.isMaster)?.id
    ?? pieces[0]?.id;
}

function normalizeProject(project: Project): Project {
const pieces =
  Array.isArray(project.pieces)
    ? [...project.pieces]
    : [];

const masterPiece = pieces.find(piece => piece.isMaster);

const masterMapId =
  project.rootMapId ?? project.mapIds?.[0];

if (!masterPiece && masterMapId)
{
  pieces.unshift(createMasterPiece(masterMapId));
}

if (masterPiece)
{
  masterPiece.name = 'Master';
}

const routes =
  Array.isArray(project.routes)
    ? project.routes
    : [];

const focusedPieceId = ensureValidPieceFocus(
    pieces,
    project.focusedPieceId
  );

  return {
  ...project,

  pieces,
  routes,
  focusedPieceId,

  featureTypes:
    Array.isArray(
      project.featureTypes
    )
      ? project.featureTypes
      : [],

  globalMediaSlots:
    Array.isArray(
      project.globalMediaSlots
    )
      ? project.globalMediaSlots
      : [],
};
}

export class ProjectRepository {
  async loadProjects(): Promise<Project[]> {
    const projects =
      await hostedCollectionRepository
        .loadAll<Project>(
          PROJECTS_COLLECTION
        );

    return Array.isArray(projects)
      ? projects.map(normalizeProject)
      : [];
  }

  async loadProject(projectId: string): Promise<Project | null> {
    const project = await hostedCollectionRepository.load<Project>(
        PROJECTS_COLLECTION,
        projectId
    );
    return project ? normalizeProject(project) : null;
  }

  async saveProject(
    project: Project
  ): Promise<void> {
    await hostedCollectionRepository.save(
      PROJECTS_COLLECTION,
      project.id,
      project
    );
  }

  async deleteProject(
    projectId: string
  ): Promise<boolean> {
    return hostedCollectionRepository.delete(
      PROJECTS_COLLECTION,
      projectId
    );
  }
}

export const projectRepository =
  new ProjectRepository();
