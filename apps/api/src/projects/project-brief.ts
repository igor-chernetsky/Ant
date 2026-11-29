import {
  ProjectType,
  PropertyType,
  TagSource,
} from '@prisma/client';
import { suggestTagSlugsFromText as suggestTagSlugsFromTextImpl } from './project-tag-reconciliation';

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
  materials?: {
    suppliedBy?: 'client' | 'contractor' | 'mixed';
    tier?: 'economy' | 'standard' | 'premium';
  };
  timeline?: {
    desiredStart?: string;
    flexibility?: 'flexible' | 'fixed';
  };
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
      status:
        | 'awaiting_answers'
        | 'ready_to_submit'
        | 'processing'
        | 'completed';
      improvedDescription?: string;
      answers: Array<{
        questionId: string;
        value: string | string[];
        skipped?: boolean;
        customText?: string;
        answeredAt: string;
      }>;
      currentQuestion: {
        id: string;
        type: 'single' | 'multi' | 'text' | 'info';
        prompt: string;
        options?: Array<{ id: string; label: string }>;
        required: boolean;
        allowSkip?: boolean;
        allowCustom?: boolean;
        placeholder?: string;
      } | null;
      askedQuestionIds: string[];
      provider: 'openai' | 'fallback';
    };
  };
}

export function slugifyTagLabel(label: string): string {
  return label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
}

export function buildInitialBrief(input: {
  description?: string | null;
  propertyType?: PropertyType | null;
  originalNarrative?: string;
}): ProjectBriefV1 {
  const missingFields: string[] = [];
  if (!input.description?.trim()) {
    missingFields.push('summary');
  }
  if (!input.propertyType) {
    missingFields.push('property.type');
  }

  return {
    schemaVersion: 1,
    summary: input.description?.trim() ?? '',
    packages: [],
    property: input.propertyType ? { type: input.propertyType } : {},
    materials: {},
    timeline: {},
    design: { hasPlans: false, needsDesignTender: false },
    ai: {
      missingFields,
      confidence: 0.2,
      originalNarrative: input.originalNarrative ?? input.description ?? '',
    },
  };
}

interface ReadinessInput {
  title: string;
  description?: string | null;
  projectType: ProjectType;
  propertyType?: PropertyType | null;
  district?: string | null;
  tagCount: number;
  brief: ProjectBriefV1;
}

/** Checklist keys the sidebar shows as "what is missing". */
export type ReadinessGap =
  | 'description'
  | 'district'
  | 'tags'
  | 'scope'
  | 'intake';

export type ReadinessGapContext = {
  /** An estimate already priced the scope, so "scope details" is no longer a gap. */
  hasEstimate?: boolean;
};

/**
 * One checklist feeds both the percentage and the "Missing: …" line.
 *
 * S1-logic: the score used to be a fixed sum of weighted checks while the gaps were
 * derived separately, so a project could sit at 90% and still say "missing scope
 * details", or stay at 63% after every intake answer. Each item below has a weight
 * and is named by the same predicate, so the remainder always has an explanation.
 */
const READINESS_WEIGHTS: Record<ReadinessGap, number> = {
  description: 20,
  district: 10,
  tags: 20,
  scope: 20,
  intake: 20,
};

function intakeProgress(brief: ProjectBriefV1): number {
  const intake = brief.ai?.intake;
  if (!intake || !isIntakeInProgress(brief)) return 1;
  const answered = intake.answers.filter(
    (answer) => !answer.skipped && String(answer.value ?? '').trim() !== '',
  ).length;
  const asked = Math.max(intake.askedQuestionIds?.length ?? answered, answered, 1);
  return Math.min(1, answered / asked);
}

function readinessState(
  input: ReadinessInput,
  context: ReadinessGapContext,
): { score: number; gaps: ReadinessGap[] } {
  const satisfied: Record<ReadinessGap, boolean> = {
    description: Boolean(input.description && input.description.trim().length >= 20),
    district: Boolean(input.district?.trim()),
    tags: input.tagCount > 0,
    scope:
      context.hasEstimate === true || (input.brief.packages?.length ?? 0) > 0,
    intake: intakeProgress(input.brief) >= 1,
  };

  /**
   * The answers item only applies when the project actually has an intake. A legacy
   * project without questions must not collect 20% for a step it never had, and it
   * must not sit permanently below 100% for a step it cannot complete.
   */
  const intakeApplicable = input.brief.ai?.intake != null;

  const gaps = (Object.keys(satisfied) as ReadinessGap[]).filter(
    (gap) => !satisfied[gap] && (gap !== 'intake' || intakeApplicable),
  );
  const earned = (Object.keys(satisfied) as ReadinessGap[]).reduce(
    (sum, gap) => {
      if (gap === 'intake') {
        if (!intakeApplicable) return sum;
        // Partial credit while the wizard is running: the bar moves per answer.
        return sum + READINESS_WEIGHTS.intake * intakeProgress(input.brief);
      }
      return sum + (satisfied[gap] ? READINESS_WEIGHTS[gap] : 0);
    },
    0,
  );
  const applicable = (Object.keys(satisfied) as ReadinessGap[]).reduce(
    (sum, gap) =>
      gap === 'intake' && !intakeApplicable ? sum : sum + READINESS_WEIGHTS[gap],
    0,
  );

  const score = applicable > 0 ? (earned / applicable) * 100 : 0;
  return { score: Math.round(score), gaps };
}

export function describeReadinessGaps(
  input: ReadinessInput,
  context: ReadinessGapContext = {},
): ReadinessGap[] {
  return readinessState(input, context).gaps;
}

function isIntakeInProgress(brief: ProjectBriefV1): boolean {
  const status = brief.ai?.intake?.status;
  return status === 'awaiting_answers' || status === 'ready_to_submit';
}

export function computeReadinessScore(
  input: ReadinessInput,
  context: ReadinessGapContext = {},
): number {
  return Math.max(0, Math.min(100, readinessState(input, context).score));
}

export function suggestTagSlugsFromText(text: string): string[] {
  return suggestTagSlugsFromTextImpl(text);
}

export { ProjectType, PropertyType, TagSource };
