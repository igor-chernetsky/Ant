export type IntakeQuestionType = 'single' | 'multi' | 'text' | 'info';

export type IntakeStatus =
  | 'awaiting_answers'
  | 'ready_to_submit'
  | 'processing'
  | 'completed';

export interface IntakeQuestionOption {
  id: string;
  label: string;
}

export interface IntakeQuestion {
  id: string;
  type: IntakeQuestionType;
  prompt: string;
  options?: IntakeQuestionOption[];
  required: boolean;
  allowSkip?: boolean;
  allowCustom?: boolean;
  placeholder?: string;
}

export interface IntakeAnswer {
  questionId: string;
  value: string | string[];
  skipped?: boolean;
  customText?: string;
  answeredAt: string;
  /**
   * The full question definition (prompt + options) this answer belongs to.
   *
   * Persisted alongside the answer so a read-only viewer (the admin) can render
   * "question → answer" without relying on the browser's editing history; only the
   * current question used to be kept on the intake.
   */
  question?: IntakeQuestion;
}

export interface IntakeState {
  status: IntakeStatus;
  improvedDescription?: string;
  answers: IntakeAnswer[];
  currentQuestion: IntakeQuestion | null;
  askedQuestionIds: string[];
  provider: 'openai' | 'fallback';
}

export interface InitialIntakeResult {
  improvedDescription: string;
  tagSlugs: string[];
  confidence: number;
  intake: IntakeState;
}

export interface NextQuestionResult {
  nextQuestion: IntakeQuestion | null;
  improvedDescription?: string;
}

export interface FinalIntakeResult {
  finalDescription: string;
  tagSlugs: string[];
  summary: string;
  confidence: number;
}

export interface SubmitAnswerDto {
  questionId: string;
  skipped?: boolean;
  value?: string | string[];
  customText?: string;
  /**
   * Definition of an already answered question the client is editing.
   *
   * Only the current question is persisted on the intake, so when the client goes
   * back to an earlier answer the question text and options come from the browser —
   * and the server still validates the new value against them.
   */
  question?: IntakeQuestion;
}

/** Reserved option id — user supplies customText */
export const INTAKE_OTHER_OPTION_ID = '__other__';

export interface IntakeDocumentContext {
  fileName: string;
  summary: string;
  keyFacts?: string[];
  scopeLines?: Array<{ trade: string; description: string }>;
}

export interface ProjectIntakeContext {
  title: string;
  description: string | null;
  projectType: string;
  propertyType: string | null;
  district: string | null;
  improvedDescription?: string;
  answers: IntakeAnswer[];
  askedQuestionIds?: string[];
  availableTagSlugs: string[];
  /** Summaries and scope extracted from uploaded project documents. */
  documents?: IntakeDocumentContext[];
  /** Language for generated questions and descriptions. */
  locale?: string;
}
