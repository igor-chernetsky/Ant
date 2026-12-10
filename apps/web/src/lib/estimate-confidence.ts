/**
 * How "estimate confidence" is shown to the client.
 *
 * The AI returns two independent numbers — a self-reported `confidence` (0–1) and a
 * price range (`minAmount`..`maxAmount`) built by summing per-line bands. Showing both
 * unmodified put "70% confident" next to "±48% · Medium confidence", which looks
 * contradictory. These helpers collapse them into one honest value: the model's
 * confidence, capped by what the width of the money range can support.
 */

export const LOW_ESTIMATE_CONFIDENCE_THRESHOLD = 0.6;
export const HIGH_ESTIMATE_CONFIDENCE_THRESHOLD = 0.75;

/** A ±100% range around the midpoint reads as 0% confidence (linear cap). */
const ZERO_CONFIDENCE_SPREAD_PERCENT = 100;

export type EstimateTotalsLike = {
  minAmount: number;
  maxAmount: number;
  midAmount: number;
};

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** Half-width of the range around the midpoint, in percent (e.g. 48 → ±48%). */
export function estimateSpreadPercent(totals: EstimateTotalsLike): number {
  if (!totals || totals.midAmount <= 0) {
    return 0;
  }
  return ((totals.maxAmount - totals.minAmount) / (2 * totals.midAmount)) * 100;
}

/** Confidence implied by the range width alone: ±48% → ≈52%. */
export function confidenceFromSpread(spreadPercent: number): number {
  return clamp01(1 - spreadPercent / ZERO_CONFIDENCE_SPREAD_PERCENT);
}

/**
 * The single confidence the client sees: the model's self-report, capped by the
 * price band. A ±48% range cannot be "70% confident".
 */
export function effectiveEstimateConfidence(
  confidence: number,
  totals: EstimateTotalsLike,
): number {
  return Math.min(
    clamp01(confidence),
    confidenceFromSpread(estimateSpreadPercent(totals)),
  );
}

/** Level for a (already capped) confidence, using the same thresholds as before. */
export function estimateConfidenceLevel(
  confidence: number,
): 'high' | 'medium' | 'low' {
  const value = clamp01(confidence);
  if (value >= HIGH_ESTIMATE_CONFIDENCE_THRESHOLD) {
    return 'high';
  }
  if (value < LOW_ESTIMATE_CONFIDENCE_THRESHOLD) {
    return 'low';
  }
  return 'medium';
}

/** Below this threshold the ballpark is too rough — nudge the client toward a tender. */
export function isLowEstimateConfidence(confidence: number): boolean {
  return clamp01(confidence) < LOW_ESTIMATE_CONFIDENCE_THRESHOLD;
}
