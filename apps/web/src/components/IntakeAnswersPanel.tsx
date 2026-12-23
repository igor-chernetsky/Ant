'use client';

import { useTranslation } from '@/components/LocaleProvider';
import type { IntakeQuestion } from '@/lib/projects';

const OTHER_OPTION_ID = '__other__';

export interface IntakeAnswersPanelAnswer {
  questionId: string;
  value: string | string[];
  skipped?: boolean;
  customText?: string;
  question?: IntakeQuestion;
}

interface IntakeAnswersPanelProps {
  answers: IntakeAnswersPanelAnswer[];
}

function optionLabel(
  question: IntakeQuestion | undefined,
  id: string,
): string {
  return (
    question?.options?.find((option) => option.id === id)?.label ?? id
  );
}

function describeAnswer(
  answer: IntakeAnswersPanelAnswer,
  t: (key: string) => string,
): string {
  if (answer.skipped) {
    return t('intake.skippedAnswer');
  }
  const question = answer.question;
  const type = question?.type;

  if (type === 'text' || (!type && typeof answer.value === 'string')) {
    return String(answer.value ?? '') || t('common.dash');
  }

  if (type === 'single') {
    if (answer.value === OTHER_OPTION_ID) {
      return answer.customText || t('common.dash');
    }
    return optionLabel(question, String(answer.value));
  }

  // Multi-choice.
  const selected = Array.isArray(answer.value) ? answer.value : [];
  return selected
    .map((id) => (id === OTHER_OPTION_ID ? answer.customText || '' : optionLabel(question, id)))
    .filter(Boolean)
    .join(', ') || t('common.dash');
}

/**
 * Read-only "question → answer" list from the project intake, shown to platform
 * admins only (the client edits answers in the interactive wizard instead).
 */
export function IntakeAnswersPanel({ answers }: IntakeAnswersPanelProps) {
  const { t } = useTranslation();
  if (answers.length === 0) {
    return null;
  }

  return (
    <section className="card intake-answers-panel">
      <h2 className="section-title">{t('brief.intakeAnswers')}</h2>
      <ul className="intake-answers-panel-list">
        {answers.map((answer) => (
          <li key={answer.questionId} className="intake-answers-panel-item">
            <span className="intake-answers-panel-prompt">
              {answer.question?.prompt ?? answer.questionId}
            </span>
            <span className="intake-answers-panel-value">
              {describeAnswer(answer, t)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
