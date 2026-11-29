import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DEFAULT_LOCALE,
  isSupportedLocale,
  type SupportedLocale,
} from '../users/locale.types';
import { localeLanguageName } from '../localization/locale.utils';
import {
  BallparkEstimateResult,
  ClientEstimateScopePreferences,
  EstimateLine,
  EstimateTotals,
} from './estimates.types';
import {
  TH_REGIONAL_CATALOG,
  catalogSummaryForPrompt,
} from './regional-catalog';
import { ProjectBriefV1 } from '../projects/project-brief';
import {
  buildEstimateScopeRules,
  buildEstimateUserContext,
  collectEstimateNarrative,
  describeScopeVolume,
  filterEstimateLines,
  filterImprovementQuestionsAgainstAnswers,
  finalizeEstimateLines,
  isServiceOrRepairScope,
  mergePreviousEstimateLines,
  repairBandForTrade,
  resolveEstimateAreaSqm,
} from './estimate-scope.utils';
import {
  capDominantEstimateLines,
  detectEstimateLineShareAnomalies,
  dominantLineShareAnomalies,
  formatEstimateLineShareAnomaliesForPrompt,
  type EstimateLineShareAnomaly,
} from './estimate-line-anomalies';
import {
  isLandscapingOrCivilAmenityNarrative,
  WET_POINTS_QUESTION_PATTERN,
  wetPointsInScope,
} from '../ai/intake-scope-heuristics';

const DISCLAIMER =
  'Ballpark estimate only — not a binding quote. Final pricing requires site visit and detailed scope review.';

const BUILDING_SHELL_IMPROVEMENT_QUESTION_PATTERN =
  /\b(storey|storeys|floors?|этаж|ชั้น|sanitary|wet\s*points?|сантех|foundation|фундамент|elevator|lift|лифт|basement|подвал)\b/i;

type BallparkGenerateInput = {
  title: string;
  description: string | null;
  projectType: string;
  propertyType: string | null;
  district: string | null;
  regionCode: string;
  tagSlugs: string[];
  brief: ProjectBriefV1;
  locale?: SupportedLocale;
  previousLines?: EstimateLine[];
  clarificationQa?: Array<{ question: string; answer: string }>;
  clarificationSummary?: string | null;
  scopeSummary?: string | null;
  estimateRefinementQa?: Array<{ question: string; answer: string }>;
  /**
   * Values the client already gave in the intake wizard. They are known facts, so a
   * follow-up question about the same topic ("which tile brand?") is a repeat.
   */
  intakeAnswers?: string[];
  /** Ids of the intake questions the client already answered (semantic topics). */
  intakeQuestionIds?: string[];
  allowTinyLineShare?: boolean;
  clientScopePreferences?: ClientEstimateScopePreferences;
  anomalyFeedback?: EstimateLineShareAnomaly[];
  anomalyRetryDone?: boolean;
};

@Injectable()
export class BallparkEstimateService {
  private readonly logger = new Logger(BallparkEstimateService.name);
  private readonly apiKey: string;
  private readonly model: string;

  constructor(private readonly config: ConfigService) {
    this.apiKey = this.config.get<string>('OPENAI_API_KEY', '').trim();
    this.model =
      this.config.get<string>('OPENAI_MODEL', 'gpt-4o-mini').trim();
  }

  async generate(input: BallparkGenerateInput): Promise<BallparkEstimateResult> {
    let result: BallparkEstimateResult;
    if (this.apiKey.length > 0) {
      const ai = await this.generateWithOpenAi(input);
      result = ai ?? this.generateFallback(input);
    } else {
      result = this.generateFallback(input);
    }
    return this.postProcessEstimateResult(result);
  }

  private async generateWithOpenAi(
    input: BallparkGenerateInput,
  ): Promise<BallparkEstimateResult | null> {
    const lang =
      input.locale && isSupportedLocale(input.locale)
        ? localeLanguageName(input.locale)
        : localeLanguageName(DEFAULT_LOCALE);
    const previousLines = input.previousLines ?? [];
    const landscapingOrCivilAmenityOnly = isLandscapingOrCivilAmenityNarrative(
      [input.title, input.description ?? ''].join(' '),
    );
    // The same scope facts the post-processing enforces, so the model is told
    // about the size of the job instead of only being corrected afterwards.
    const estimateNarrative = collectEstimateNarrative({
      title: input.title,
      description: input.description,
      tagSlugs: input.tagSlugs,
      brief: input.brief,
      clarificationQa: input.clarificationQa,
      clarificationSummary: input.clarificationSummary,
      scopeSummary: input.scopeSummary,
      estimateRefinementQa: input.estimateRefinementQa,
    });
    const scopeRules = buildEstimateScopeRules(
      input.projectType,
      input.propertyType,
      previousLines.length > 0,
      {
        landscapingOrCivilAmenityOnly,
        serviceRepair: isServiceOrRepairScope(
          estimateNarrative,
          input.projectType,
        ),
        minorScope: describeScopeVolume(estimateNarrative, input.projectType)
          .minor,
      },
    );
    const anomalyDirectives = formatEstimateLineShareAnomaliesForPrompt(
      input.anomalyFeedback ?? [],
    );
    const system = `You produce ballpark construction cost estimates for Thailand (THB).
Return JSON: { lines, totals, confidence, disclaimer, improvementQuestions }.
Each line: { trade, description, quantity, unit, unitPriceMin, unitPriceMax, lineMin, lineMax }.
totals: { minAmount, maxAmount, midAmount, currency: "THB" }.
confidence: number 0–1 reflecting how complete and certain the priced scope is.
improvementQuestions: 0–5 items (in ${lang}) that would most improve confidence if answered, each { prompt, options } — prompt is one short question, options are 2–4 short concrete answers the client can pick (empty array when the question is truly open). Empty array when confidence is already high or nothing material is missing.
CRITICAL: Intake answers (the client already stated these) and estimateRefinementQa are confirmed facts — do not ask about them again, not even as "exact requirements".
CRITICAL: Do not repeat or rephrase questions already answered in estimateRefinementQa. If a topic+space was already covered (e.g. office finishing, warehouse lighting, plumbing), do not ask again with wording like "exact requirements" or "additional requirements". Prefer a genuinely new gap only; otherwise return [].
Do NOT invent priced scope for unanswered gaps — put that uncertainty into improvementQuestions and keep confidence lower.
Do not add speculative or optional works the client did not ask for (e.g. "structural repairs as needed", "if required"). Price only the described scope; if a risk is real, mention it in improvementQuestions instead of pricing it.
When regenerating with previousEstimate and/or estimateRefinementQa, retain still-confirmed trades/lines unless answers change them; never drop confirmed scope.
When clientScopePreferences is present, treat excludedLines as client-confirmed OUT OF SCOPE (omit unless new answers explicitly require them) and addedLines as client-confirmed REQUIRED scope (include and recalculate).
Use regional reference prices as guidance; prefer mid-to-high of catalog bands for MEP networks, lighting fixtures, utility connections, and premium treatment systems.
Include 5-16 lines covering the FULL confirmed scope (base construction + detailed MEP + finishing + newly added items). Split MEP into multiple lines when intake/premium signals justify it.
When the client requests fire protection / sprinklers or other named specialty systems, include a dedicated line (trade fire-suppression or other) — never description-only.
Supply/exhaust or warehouse/production ventilation: price HVAC per sqm (~1,200–3,200 THB/sqm), not as one residential AC unit.
Prefer one consolidated electrical line for base wiring/board/lighting — do not stack duplicate electrical rows.
One priced line per catalog trade only (e.g. one windows-doors line for replace+install, one painting line, one demolition line). If scope needs nuance, merge it into that trade's description — never emit two lines with the same trade.
For sqm trades (structural, roofing, flooring, warehouse HVAC): quantity MUST be building GFA (resolvedAreaSqm), never 1 and never building height in metres. Height/storeys may raise unit rates, not replace area as quantity.
lineMin/lineMax must equal quantity * unitPriceMin/Max (rounded).
Obey pricingDirectives and premiumScopeSignals in the user payload — they must change amounts, not only wording.
When clarificationQa or clarificationSummary is present, treat that as new pricing-relevant scope and revise MEP/network lines upward when they add utilities, lighting, treatment, or connection works.
Distribution sanity: with 3+ lines no single line should exceed ~70% of the total mid amount; with 5+ lines ~50%; with 10+ lines ~30%. Drop or merge lines under ~1% of the total (except optional extras). Avoid near-zero placeholder lines.
When distributionAnomalies / REBALANCE directives are present, RECALCULATE amounts so the distribution is realistic — do not only reword descriptions.
Write description, disclaimer, and improvementQuestions fields in ${lang}.
Scope rules:
${scopeRules}`;

    const userContext = buildEstimateUserContext({
      ...input,
      previousLines,
    });
    if (anomalyDirectives.length > 0) {
      userContext.pricingDirectives = [
        ...(userContext.pricingDirectives ?? []),
        'REBALANCE: previous estimate had anomalous line shares — recalculate unit rates and quantities.',
        ...anomalyDirectives,
      ];
      (userContext as Record<string, unknown>).distributionAnomalies =
        input.anomalyFeedback?.map((anomaly) => ({
          trade: anomaly.trade,
          kind: anomaly.kind,
          sharePercent: Math.round(anomaly.share * 1000) / 10,
          thresholdPercent: Math.round(anomaly.threshold * 1000) / 10,
          lineCount: anomaly.lineCount,
        }));
    }

    const user = JSON.stringify({
      ...userContext,
      regionalCatalog: catalogSummaryForPrompt(),
    });

    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        signal: AbortSignal.timeout(30_000),
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: this.model,
          temperature: input.anomalyRetryDone ? 0.2 : 0.15,
          response_format: { type: 'json_object' },
          max_tokens: 1500,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ],
        }),
      });

      if (!response.ok) {
        const text = await response.text();
        this.logger.warn(`Estimate HTTP ${response.status}: ${text.slice(0, 200)}`);
        return null;
      }

      const payload = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = payload.choices?.[0]?.message?.content;
      if (!content) return null;

      const result = this.normalizeResult(
        JSON.parse(content) as Record<string, unknown>,
        input,
      );

      const dominantAnomalies = dominantLineShareAnomalies(result.lines, {
        allowTinyShare: input.allowTinyLineShare,
      });

      if (dominantAnomalies.length > 0 && !input.anomalyRetryDone) {
        this.logger.warn(
          `Estimate line-share anomalies (${dominantAnomalies.length}); recalculating once: ${dominantAnomalies
            .map(
              (a) =>
                `${a.kind}:${a.trade}@${Math.round(a.share * 100)}%`,
            )
            .join(', ')}`,
        );
        const retried = await this.generateWithOpenAi({
          ...input,
          anomalyFeedback: dominantAnomalies,
          anomalyRetryDone: true,
          previousLines: result.lines,
        });
        if (retried) {
          const stillBad = dominantLineShareAnomalies(retried.lines, {
            allowTinyShare: input.allowTinyLineShare,
          });
          if (stillBad.length > 0) {
            this.logger.warn(
              `Estimate still anomalous after recalculation (${stillBad.length} flags); keeping retry result with lower confidence`,
            );
            return {
              ...retried,
              confidence: Math.min(retried.confidence, 0.45),
            };
          }
          return retried;
        }
        return {
          ...result,
          confidence: Math.min(result.confidence, 0.45),
        };
      }

      if (dominantAnomalies.length > 0) {
        return {
          ...result,
          confidence: Math.min(result.confidence, 0.45),
        };
      }

      return result;
    } catch (err) {
      this.logger.warn(
        `Estimate failed: ${err instanceof Error ? err.message : String(err)}`,
      );
      return null;
    }
  }

  private generateFallback(input: BallparkGenerateInput): BallparkEstimateResult {
    const narrative = collectEstimateNarrative({
      title: input.title,
      description: input.description,
      tagSlugs: input.tagSlugs,
      brief: input.brief,
      clarificationQa: input.clarificationQa,
      clarificationSummary: input.clarificationSummary,
      scopeSummary: input.scopeSummary,
    });
    const areaSqm = resolveEstimateAreaSqm(input.brief, narrative);

    const trades = new Set<string>();
    for (const slug of input.tagSlugs) {
      trades.add(slug);
    }
    for (const pkg of input.brief.packages ?? []) {
      trades.add(pkg.trade);
    }
    for (const line of input.previousLines ?? []) {
      trades.add(line.trade);
    }
    for (const ref of input.clientScopePreferences?.addedLines ?? []) {
      trades.add(ref.trade);
    }
    if (trades.size === 0) {
      trades.add('finishing');
    }

    const lines: EstimateLine[] = [];
    const serviceRepair = isServiceOrRepairScope(narrative, input.projectType);
    for (const trade of trades) {
      const catalog = TH_REGIONAL_CATALOG.find((c) => c.trade === trade);
      if (!catalog) continue;

      const previous = input.previousLines?.find((line) => line.trade === trade);
      const pkg = input.brief.packages?.find((p) => p.trade === trade);
      // A repair is not new work: keep its own scale and price it from the
      // repair band instead of the installation band.
      const repairBand = serviceRepair ? repairBandForTrade(trade) : null;
      const quantity =
        pkg?.quantity ??
        previous?.quantity ??
        (!serviceRepair && catalog.unit === 'sqm' ? areaSqm : 1);
      const unit = pkg?.unit ?? previous?.unit ?? catalog.unit;
      const unitPriceMin = repairBand
        ? Math.min(
            repairBand.priceMaxThb,
            Math.max(repairBand.priceMinThb, previous?.unitPriceMin ?? 0),
          )
        : Math.max(catalog.priceMinThb, previous?.unitPriceMin ?? 0);
      const unitPriceMax = repairBand
        ? Math.max(
            unitPriceMin,
            Math.min(
              repairBand.priceMaxThb,
              Math.max(previous?.unitPriceMax ?? 0, unitPriceMin),
            ),
          )
        : Math.max(
            catalog.priceMaxThb,
            previous?.unitPriceMax ?? 0,
            unitPriceMin,
          );
      const lineMin = Math.round(unitPriceMin * quantity);
      const lineMax = Math.round(unitPriceMax * quantity);

      lines.push({
        trade,
        description: pkg?.description ?? previous?.description ?? catalog.label,
        quantity,
        unit,
        unitPriceMin,
        unitPriceMax,
        lineMin,
        lineMax,
      });
    }

    if (lines.length === 0) {
      const catalog = TH_REGIONAL_CATALOG.find((c) => c.trade === 'finishing')!;
      lines.push({
        trade: 'finishing',
        description: `General scope for "${input.title}"`,
        quantity: areaSqm,
        unit: 'sqm',
        unitPriceMin: catalog.priceMinThb,
        unitPriceMax: catalog.priceMaxThb,
        lineMin: Math.round(catalog.priceMinThb * areaSqm),
        lineMax: Math.round(catalog.priceMaxThb * areaSqm),
      });
    }

    const filteredLines = filterEstimateLines({
      lines,
      projectType: input.projectType,
      propertyType: input.propertyType,
      description: input.description,
      brief: input.brief,
    });
    const mergedLines = mergePreviousEstimateLines({
      nextLines: filteredLines.length > 0 ? filteredLines : lines,
      previousLines: input.previousLines ?? [],
      description: input.description,
      brief: input.brief,
      tagSlugs: input.tagSlugs,
      excludedLines: input.clientScopePreferences?.excludedLines,
    });
    const adjustedLines = finalizeEstimateLines({
      lines: mergedLines,
      narrative,
      tagSlugs: input.tagSlugs,
      brief: input.brief,
      projectType: input.projectType,
      propertyType: input.propertyType,
      allowTinyShare: input.allowTinyLineShare,
    }).map(normalizeLineAmounts);

    const totals = computeTotals(adjustedLines);
    const textLen = (input.description ?? '').length;
    const anomalies = detectEstimateLineShareAnomalies(adjustedLines, {
      allowTinyShare: input.allowTinyLineShare,
    });
    if (anomalies.length > 0) {
      this.logger.warn(
        `Fallback estimate has ${anomalies.length} line-share anomalies`,
      );
    }

    const confidence = Math.min(
      0.65,
      0.25 +
        (input.brief.packages?.length ?? 0) * 0.05 +
        (textLen > 50 ? 0.1 : 0),
    );

    return {
      lines: adjustedLines,
      totals,
      confidence,
      disclaimer: DISCLAIMER,
      provider: 'fallback',
      improvementQuestions: [],
    };
  }

  private normalizeResult(
    raw: Record<string, unknown>,
    input: BallparkGenerateInput,
  ): BallparkEstimateResult {
    const rawLines = Array.isArray(raw.lines)
      ? raw.lines
          .filter((l): l is Record<string, unknown> => !!l && typeof l === 'object')
          .map((l) => ({
            trade: String(l.trade ?? 'other').slice(0, 64),
            description: String(l.description ?? '').slice(0, 500),
            quantity: typeof l.quantity === 'number' ? l.quantity : 1,
            unit: String(l.unit ?? 'lump').slice(0, 32),
            unitPriceMin: Math.round(Number(l.unitPriceMin) || 0),
            unitPriceMax: Math.round(Number(l.unitPriceMax) || 0),
            lineMin: Math.round(Number(l.lineMin) || 0),
            lineMax: Math.round(Number(l.lineMax) || 0),
          }))
          .filter((l) => l.description.length > 0)
      : [];

    const filtered = filterEstimateLines({
      lines: rawLines,
      projectType: input.projectType,
      propertyType: input.propertyType,
      description: input.description,
      brief: input.brief,
    });

    const merged = mergePreviousEstimateLines({
      nextLines: filtered,
      previousLines: input.previousLines ?? [],
      description: input.description,
      brief: input.brief,
      tagSlugs: input.tagSlugs,
      excludedLines: input.clientScopePreferences?.excludedLines,
    });

    const narrative = collectEstimateNarrative({
      title: input.title,
      description: input.description,
      tagSlugs: input.tagSlugs,
      brief: input.brief,
      clarificationQa: input.clarificationQa,
      clarificationSummary: input.clarificationSummary,
      scopeSummary: input.scopeSummary,
    });
    const lines = finalizeEstimateLines({
      lines: merged,
      narrative,
      tagSlugs: input.tagSlugs,
      brief: input.brief,
      projectType: input.projectType,
      propertyType: input.propertyType,
      allowTinyShare: input.allowTinyLineShare,
    }).map(normalizeLineAmounts);

    const totals = computeTotals(lines);
    /**
     * E3: filter against the intake answers as well as the refinement QA. Before this
     * the model happily asked for the tile brand again after the client had already
     * answered "concrete tiles, match existing colour".
     */
    const answeredQuestions = (input.estimateRefinementQa ?? []).map(
      (row) => row.question,
    );
    const answeredValues = input.intakeAnswers ?? [];
    const landscapingOrCivilAmenityOnly = isLandscapingOrCivilAmenityNarrative(
      [input.title, input.description ?? ''].join(' '),
    );
    /**
     * Improvement questions are free text from the model and never went through
     * the intake queue, so they were the other place a wet-point count could be
     * asked on a project that has nothing to do with wet areas. Same rule here,
     * against the full narrative (which includes intake answers).
     */
    const wetPointsRelevant = wetPointsInScope(narrative, input.projectType);
    /**
     * E3: the model may answer with plain strings (older prompt) or with
     * { prompt, options } objects; both are accepted, and the options travel with the
     * question so the UI can render cards instead of an empty textarea.
     */
    const parsedQuestions: Array<{ prompt: string; options: string[] }> = Array.isArray(
      raw.improvementQuestions,
    )
      ? raw.improvementQuestions
          .map((entry) => {
            if (typeof entry === 'string') {
              return { prompt: entry, options: [] as string[] };
            }
            if (entry && typeof entry === 'object') {
              const prompt =
                typeof (entry as { prompt?: unknown }).prompt === 'string'
                  ? (entry as { prompt: string }).prompt
                  : '';
              const rawOptions = (entry as { options?: unknown }).options;
              const options = Array.isArray(rawOptions)
                ? rawOptions
                    .filter((option): option is string => typeof option === 'string')
                    .map((option) => option.trim().slice(0, 120))
                    .filter((option) => option.length > 0)
                    .slice(0, 5)
                : [];
              return { prompt, options };
            }
            return { prompt: '', options: [] as string[] };
          })
          .filter((entry) => entry.prompt.trim().length > 0)
      : [];

    const rawImprovementQuestions = parsedQuestions
      .map((entry) => entry.prompt.trim().slice(0, 280))
      .filter((q) => q.length > 0)
      .filter(
        (q) =>
          !landscapingOrCivilAmenityOnly ||
          !BUILDING_SHELL_IMPROVEMENT_QUESTION_PATTERN.test(q),
      )
      .filter(
        (q) => wetPointsRelevant || !WET_POINTS_QUESTION_PATTERN.test(q),
      );
    const keptImprovementQuestions = filterImprovementQuestionsAgainstAnswers(
      rawImprovementQuestions,
      answeredQuestions,
      answeredValues,
    ).slice(0, 5);
    const improvementQuestions = keptImprovementQuestions;
    // Options follow their question through the filter (it drops repeats).
    const improvementQuestionOptions = keptImprovementQuestions.map((prompt) => {
      const match = parsedQuestions.find((entry) => entry.prompt === prompt);
      return match?.options ?? [];
    });

    const rawConfidence =
      typeof raw.confidence === 'number'
        ? Math.min(1, Math.max(0, raw.confidence))
        : 0.5;

    return {
      lines,
      totals,
      confidence: rawConfidence,
      disclaimer: String(raw.disclaimer ?? DISCLAIMER).slice(0, 2000),
      provider: 'openai',
      improvementQuestions,
      improvementQuestionOptions,
    };
  }

  private postProcessEstimateResult(
    result: BallparkEstimateResult,
  ): BallparkEstimateResult {
    const lines = capDominantEstimateLines(result.lines);
    return {
      ...result,
      lines,
      totals: computeTotals(lines),
    };
  }
}

function normalizeLineAmounts(line: EstimateLine): EstimateLine {
  const quantity = Number.isFinite(line.quantity) && line.quantity > 0
    ? line.quantity
    : 1;
  const unitPriceMin = Math.max(0, line.unitPriceMin);
  const unitPriceMax = Math.max(unitPriceMin, line.unitPriceMax);
  const lineMin =
    line.lineMin > 0 ? line.lineMin : Math.round(unitPriceMin * quantity);
  const lineMax =
    line.lineMax > 0 ? line.lineMax : Math.round(unitPriceMax * quantity);

  return {
    ...line,
    quantity,
    unitPriceMin,
    unitPriceMax,
    lineMin: Math.min(lineMin, lineMax),
    lineMax: Math.max(lineMin, lineMax),
  };
}

export function computeTotals(lines: EstimateLine[]): EstimateTotals {
  const minAmount = lines.reduce((sum, l) => sum + l.lineMin, 0);
  const maxAmount = lines.reduce((sum, l) => sum + l.lineMax, 0);
  return {
    minAmount,
    maxAmount,
    midAmount: Math.round((minAmount + maxAmount) / 2),
    currency: 'THB',
  };
}
