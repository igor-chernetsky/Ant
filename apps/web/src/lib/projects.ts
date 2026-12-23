import { fetchWithAuth } from './auth-client';
import {
  PROPERTY_TYPES,
  type PropertyType,
  propertyTypeI18nKey,
} from './property-types';

export type { PropertyType };
export { PROPERTY_TYPES, propertyTypeI18nKey };

export type ProjectType =
  | 'renovation'
  | 'new_build'
  | 'extension'
  | 'commercial_fitout'
  | 'repair'
  | 'modernization_reconstruction'
  | 'design'
  | 'other';

export type TagSource = 'client' | 'ai';

export type IntakeQuestionType = 'single' | 'multi' | 'text' | 'info';

export type IntakeStatus =
  | 'awaiting_answers'
  | 'ready_to_submit'
  | 'processing'
  | 'completed';

export interface IntakeQuestion {
  id: string;
  type: IntakeQuestionType;
  prompt: string;
  options?: Array<{ id: string; label: string }>;
  required: boolean;
  allowSkip?: boolean;
  allowCustom?: boolean;
  placeholder?: string;
}

export interface ProjectTag {
  slug: string;
  label: string;
  source: TagSource;
  groupSlug: string | null;
}

export interface ProjectBriefV1 {
  schemaVersion: 1;
  summary?: string;
  packages?: Array<{
    trade: string;
    description: string;
    quantity?: number;
    unit?: string;
    areaSqm?: number;
    sourceDocumentId?: string;
  }>;
  property?: {
    type?: PropertyType;
    areaSqm?: number;
    floors?: number;
    rooms?: number;
  };
  materials?: Record<string, unknown>;
  timeline?: Record<string, unknown>;
  design?: {
    hasPlans?: boolean;
    needsDesignTender?: boolean;
  };
  constraints?: string;
  ai?: {
    missingFields?: string[];
    confidence?: number;
    originalNarrative?: string;
    improvedDescription?: string;
    documentInsights?: Array<{
      documentId: string;
      fileName: string;
      analyzedAt: string;
      summary: string;
      confidence: number;
      provider: 'openai' | 'fallback';
      omittedNote?: string;
      keyFacts?: string[];
    }>;
    intake?: {
      status: IntakeStatus;
      improvedDescription?: string;
      answers: Array<{
        questionId: string;
        value: string | string[];
        skipped?: boolean;
        customText?: string;
        answeredAt: string;
        question?: IntakeQuestion;
      }>;
      currentQuestion: IntakeQuestion | null;
      askedQuestionIds: string[];
      provider: 'openai' | 'fallback';
    };
  };
}

import type { BallparkEstimate } from '@/lib/estimate';

export type ClarificationMode = 'open_chat' | 'structured_qa';

export interface Project {
  id: string;
  /**
   * Owner id from the API; null for an unclaimed guest draft. This is how the
   * page decides "my project" (owner workspace) versus "a project I may read"
   * (admin viewer).
   */
  clientId?: string | null;
  title: string;
  description: string | null;
  projectType: ProjectType;
  propertyType: PropertyType | null;
  district: string | null;
  locationRegionSlug: string;
  locationAreaSlug: string | null;
  locationNote: string | null;
  regionCode: string;
  status: string;
  isHidden: boolean;
  readinessScore: number;
  /** What still keeps the project from 100% (from the API). */
  readinessGaps?: string[];
  linkedProjectId?: string | null;
  linkKind?: 'none' | 'design_active' | 'construction_pending';
  designFeePercent?: number | null;
  canConvertToDesign?: boolean;
  brief: ProjectBriefV1 | null;
  clarificationMode: ClarificationMode;
  clarificationSummary: string | null;
  scopeSummary: string | null;
  tags: ProjectTag[];
  estimate: BallparkEstimate | null;
  /**
   * Owner row from the API (present on the owner's and the admin's payload, so
   * the page can tell "my project" from "a project I am allowed to read").
   */
  client?: {
    id: string;
    displayName: string | null;
    email: string | null;
  } | null;
  createdAt: string;
  updatedAt: string;
  guestInviteAccess?: {
    canView: true;
    canSubmitProposal: false;
  };
}

export interface CreateProjectInput {
  title: string;
  description?: string;
  regionCode?: string;
  projectType?: ProjectType;
  propertyType?: PropertyType;
  district?: string;
  locationRegionSlug?: string;
  locationAreaSlug?: string;
  locationNote?: string;
  clarificationMode?: ClarificationMode;
}

export const CLARIFICATION_MODE_OPTIONS: Array<{
  value: ClarificationMode;
  label: string;
  description: string;
}> = [
  {
    value: 'open_chat',
    label: 'Open chat',
    description:
      'Contractors ask questions in a live chat thread (default).',
  },
  {
    value: 'structured_qa',
    label: 'Structured questions',
    description:
      'Contractors submit a question list once; you answer a merged checklist.',
  },
];

export const CONSTRUCTION_PROJECT_TYPE_OPTIONS: Array<{
  value: ProjectType;
  label: string;
}> = [
  { value: 'new_build', label: 'New Build' },
  {
    value: 'modernization_reconstruction',
    label: 'Modernization & reconstruction',
  },
  { value: 'renovation', label: 'Renovation' },
  { value: 'repair', label: 'Repair' },
  { value: 'other', label: 'Other' },
];

export const PROJECT_TYPE_OPTIONS: Array<{ value: ProjectType; label: string }> =
  [
    ...CONSTRUCTION_PROJECT_TYPE_OPTIONS,
    { value: 'design', label: 'Design' },
  ];

export const PROPERTY_TYPE_OPTIONS: Array<{
  value: PropertyType;
  label: string;
}> = PROPERTY_TYPES.map((value) => ({
  value,
  label: value,
}));

export async function fetchProjects(): Promise<Project[]> {
  const response = await fetchWithAuth('/api/projects');
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      message?: string;
    } | null;
    throw new Error(body?.message ?? 'Failed to load projects');
  }
  return response.json() as Promise<Project[]>;
}

export async function createProject(
  input: CreateProjectInput,
): Promise<Project> {
  const response = await fetchWithAuth('/api/projects', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      message?: string;
    } | null;
    throw new Error(body?.message ?? 'Failed to create project');
  }
  return response.json() as Promise<Project>;
}

/**
 * Start a project without an account. The BFF keeps the guest token in an
 * httpOnly cookie, so the same page can keep working anonymously until the
 * visitor registers and claims it.
 */
export async function createGuestProject(
  input: CreateProjectInput,
): Promise<Project> {
  const response = await fetch('/api/guest/projects', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(input),
  });

  const body = (await response.json().catch(() => null)) as {
    project?: Project;
    message?: string;
  } | null;

  if (!response.ok || !body?.project) {
    throw new Error(body?.message ?? 'Failed to create project');
  }
  return body.project;
}

/**
 * Attach the guest project this browser was filling in to the signed-in
 * account. Must be called right after registration, before publishing.
 */
export async function claimGuestProject(projectId: string): Promise<Project> {
  const response = await fetchWithAuth(
    `/api/projects/${encodeURIComponent(projectId)}/claim`,
    { method: 'POST', credentials: 'include' },
  );

  const body = (await response.json().catch(() => null)) as {
    message?: string;
  } | null;

  if (!response.ok) {
    throw new Error(body?.message ?? 'Failed to attach the project');
  }
  return body as unknown as Project;
}

export interface UpdateProjectCardInput {
  title?: string;
  description?: string | null;
  propertyType?: PropertyType | null;
  projectType?: ProjectType;
}

const PROJECT_TYPE_EDITABLE_STATUSES = new Set([
  'draft',
  'intake',
  'ready_for_estimate',
  'estimated',
]);

/** Owner may change construction Project/Work type before the tender starts. */
export function canEditConstructionProjectType(
  project: Pick<Project, 'projectType' | 'status'>,
): boolean {
  return (
    project.projectType !== 'design' &&
    PROJECT_TYPE_EDITABLE_STATUSES.has(project.status)
  );
}

export async function updateProjectCard(
  id: string,
  input: UpdateProjectCardInput,
): Promise<Project> {
  const response = await fetchWithAuth(
    `/api/projects/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    },
  );

  if (response.status === 403) {
    throw new Error('FORBIDDEN');
  }
  if (response.status === 404) {
    throw new Error('NOT_FOUND');
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      message?: string;
    } | null;
    throw new Error(body?.message ?? 'Failed to update project');
  }
  return response.json() as Promise<Project>;
}

export async function fetchProject(id: string): Promise<Project> {
  const response = await fetchWithAuth(
    `/api/projects/${encodeURIComponent(id)}`,
  );

  if (response.status === 403) {
    throw new Error('FORBIDDEN');
  }
  if (response.status === 404) {
    throw new Error('NOT_FOUND');
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      message?: string;
    } | null;
    throw new Error(body?.message ?? 'Failed to load project');
  }
  return response.json() as Promise<Project>;
}

export async function convertProjectToDesign(id: string): Promise<Project> {
  const response = await fetchWithAuth(
    `/api/projects/${encodeURIComponent(id)}/convert-to-design`,
    { method: 'POST' },
  );
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      message?: string;
    } | null;
    throw new Error(body?.message ?? 'Failed to convert project');
  }
  return response.json() as Promise<Project>;
}

const DELETABLE_STATUSES = new Set([
  'draft',
  'intake',
  'ready_for_estimate',
]);

const DELETABLE_DOCUMENT_STATUSES = new Set([
  'draft',
  'intake',
  'ready_for_estimate',
  'estimated',
]);

export function canDeleteProject(project: Pick<Project, 'status'>): boolean {
  return DELETABLE_STATUSES.has(project.status);
}

export function canManageProjectLifecycle(
  project: Pick<Project, 'status'>,
): boolean {
  return !DELETABLE_STATUSES.has(project.status);
}

export async function hideProject(id: string): Promise<Project> {
  const response = await fetchWithAuth(
    `/api/projects/${encodeURIComponent(id)}/hide`,
    { method: 'POST' },
  );
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      message?: string;
    } | null;
    throw new Error(body?.message ?? 'Failed to hide project');
  }
  return response.json() as Promise<Project>;
}

export async function unhideProject(id: string): Promise<Project> {
  const response = await fetchWithAuth(
    `/api/projects/${encodeURIComponent(id)}/unhide`,
    { method: 'POST' },
  );
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      message?: string;
    } | null;
    throw new Error(body?.message ?? 'Failed to unhide project');
  }
  return response.json() as Promise<Project>;
}

export async function closeProject(
  id: string,
  input: import('@/lib/project-reviews').CompleteProjectInput,
): Promise<Project> {
  await import('@/lib/project-reviews').then(({ requestProjectCompletion }) =>
    requestProjectCompletion(id, input),
  );
  const response = await fetchWithAuth(`/api/projects/${encodeURIComponent(id)}`);
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      message?: string;
    } | null;
    throw new Error(body?.message ?? 'Failed to complete project');
  }
  return response.json() as Promise<Project>;
}

export function canDeleteDocument(project: Pick<Project, 'status'>): boolean {
  return DELETABLE_DOCUMENT_STATUSES.has(project.status);
}

export async function deleteProject(id: string): Promise<void> {
  const response = await fetchWithAuth(
    `/api/projects/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  );

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      message?: string;
    } | null;
    throw new Error(body?.message ?? 'Failed to delete project');
  }
}

export async function adminDeleteProject(id: string): Promise<void> {
  const response = await fetchWithAuth(
    `/api/admin/projects/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  );

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      message?: string;
    } | null;
    throw new Error(body?.message ?? 'Failed to delete project');
  }
}

export function formatProjectStatus(status: string): string {
  if (status === 'hidden') {
    return 'Hidden projects';
  }
  const labels: Record<string, string> = {
    awarded: 'Winner selected',
    ready_for_estimate: 'Ready for estimate',
    clarification: 'Clarification',
    in_tender: 'In tender',
  };
  return labels[status] ?? status.replaceAll('_', ' ');
}

export function formatProjectType(type: ProjectType): string {
  return PROJECT_TYPE_OPTIONS.find((o) => o.value === type)?.label ?? type;
}

export function formatPropertyType(type: PropertyType | null): string {
  if (!type) return '—';
  return type.replaceAll('_', ' ');
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}
