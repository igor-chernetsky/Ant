'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useTranslation } from '@/components/LocaleProvider';
import { EstimateRecalcReview } from '@/components/EstimateRecalcReview';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import {
  effectiveEstimateConfidence,
  isLowEstimateConfidence,
  refineProjectEstimate,
  type BallparkEstimate,
} from '@/lib/estimate';
import {
  computeEstimateRecalcDiff,
  type EstimateRecalcDiff,
} from '@/lib/estimate-recalc-diff';
import type { Project } from '@/lib/projects';

const REFINE_STATUSES = new Set(['ready_for_estimate', 'estimated']);

export const ESTIMATE_REFINE_SECTION_ID = 'estimate-refine-section';

interface EstimateRefinementPanelProps {
  project: Project;
  estimate: BallparkEstimate;
  onEstimateUpdated: (estimate: BallparkEstimate) => void;
}

export function EstimateRefinementPanel({
  project,
  estimate,
  onEstimateUpdated,
}: EstimateRefinementPanelProps) {
  const { t } = useTranslation();
  const questions = estimate.improvementQuestions ?? [];
  const history = estimate.refinementAnswers ?? [];

  const canRefine = REFINE_STATUSES.has(project.status) && questions.length > 0;
  const highlightLowConfidence =
    canRefine &&
    isLowEstimateConfidence(
      effectiveEstimateConfidence(estimate.confidence, estimate.totals),
    );

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recalcDiff, setRecalcDiff] = useState<EstimateRecalcDiff | null>(null);
  const [recalcBaseline, setRecalcBaseline] =
    useState<BallparkEstimate | null>(null);
  /** Nothing to recalculate until at least one answer is typed. */
  const hasAnyAnswer = Object.values(answers).some(
    (value) => value.trim().length > 0,
  );

  useEffect(() => {
    setAnswers({});
    setError(null);
    setRecalcDiff(null);
    setRecalcBaseline(null);
  }, [estimate.id]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canRefine || submitting) return;

    const payload = questions
      .map((question, questionIndex) => ({
        question,
        questionIndex,
        answer: (answers[question] ?? '').trim(),
      }))
      .filter((row) => row.answer.length > 0);

    if (payload.length === 0) {
      setError(t('estimateSection.refineNeedAnswer'));
      return;
    }

    setSubmitting(true);
    setError(null);
    const previousSnapshot = estimate;
    try {
      const updated = await refineProjectEstimate(project.id, payload);
      setRecalcBaseline(previousSnapshot);
      setRecalcDiff(computeEstimateRecalcDiff(previousSnapshot, updated));
      onEstimateUpdated(updated);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : t('estimateSection.refineFailed'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!canRefine && history.length === 0 && !recalcDiff) {
    return null;
  }

  return (
    <div
      id={ESTIMATE_REFINE_SECTION_ID}
      className={`estimate-refinement${
        highlightLowConfidence ? ' estimate-refinement--low-confidence' : ''
      }`}
    >
      {recalcDiff && recalcBaseline && (
        <EstimateRecalcReview
          projectId={project.id}
          estimate={estimate}
          diff={recalcDiff}
          onEstimateUpdated={(updated) => {
            onEstimateUpdated(updated);
            setRecalcDiff(
              computeEstimateRecalcDiff(recalcBaseline, updated),
            );
          }}
          onDismiss={() => {
            setRecalcDiff(null);
            setRecalcBaseline(null);
          }}
        />
      )}

      {canRefine && (
        <details className="estimate-refine-details">
          <summary>
            {t('estimateSection.refineTitle')} ({questions.length})
          </summary>
          {highlightLowConfidence && (
            <p className="estimate-refine-boost-hint" role="status">
              {t('estimateSection.refineBoostHint')}
            </p>
          )}
          <p className="muted estimate-refine-hint">
            {t('estimateSection.refineHint')}
          </p>
          <form className="estimate-refine-form" onSubmit={handleSubmit}>
            {questions.map((question, index) => (
              <div
                key={`${estimate.id}-${index}-${question}`}
                className="estimate-refine-field"
              >
                <span>{question}</span>
                {/**
                 * E3: the model sends 2–4 concrete answers, so the client taps a card
                 * instead of writing into an empty textarea. The field stays for the
                 * cases where none of the options fit.
                 */}
                {(estimate.improvementQuestionOptions?.[index]?.length ?? 0) >
                  0 && (
                  <div
                    className="estimate-refine-options"
                    role="radiogroup"
                    aria-label={question}
                  >
                    {estimate.improvementQuestionOptions?.[index]?.map(
                      (option) => {
                        const active = answers[question] === option;
                        return (
                          <button
                            key={option}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            tabIndex={active ? 0 : -1}
                            className={`estimate-refine-option${
                              active ? ' estimate-refine-option--active' : ''
                            }`}
                            disabled={submitting}
                            onClick={() =>
                              setAnswers((prev) => ({
                                ...prev,
                                [question]: option,
                              }))
                            }
                          >
                            {option}
                          </button>
                        );
                      },
                    )}
                  </div>
                )}
                <textarea
                  rows={2}
                  value={answers[question] ?? ''}
                  disabled={submitting}
                  onChange={(event) =>
                    setAnswers((prev) => ({
                      ...prev,
                      [question]: event.target.value,
                    }))
                  }
                  placeholder={
                    (estimate.improvementQuestionOptions?.[index]?.length ?? 0) > 0
                      ? t('estimateSection.otherAnswerPlaceholder')
                      : t('estimateSection.answerPlaceholder')
                  }
                />
              </div>
            ))}
            {error && <p className="form-error">{error}</p>}
            <button
              type="submit"
              className="secondary estimate-refine-submit"
              disabled={submitting || !hasAnyAnswer}
            >
              {submitting
                ? t('estimateSection.refining')
                : t('estimateSection.recalculate')}
            </button>
          </form>
        </details>
      )}

      {history.length > 0 && (
        <details className="estimate-refine-history">
          <summary>{t('estimateSection.answeredTitle')}</summary>
          <ul className="estimate-refine-history-list">
            {history.map((row, index) => (
              <li key={`${row.question}-${index}`}>
                <strong>{row.question}</strong>
                <span className="muted">{row.answer}</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      {/* Recalculating calls the model, so the wait is long enough to deserve a
          blocking overlay instead of a button label alone. */}
      <LoadingOverlay
        isOpen={submitting}
        label={t('estimateSection.recalculatingOverlay')}
      />
    </div>
  );
}
