'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { formatThb } from '@/lib/estimate';
import type { Project } from '@/lib/projects';
import {
  fetchProjectTender,
  revertProjectTender,
  updateTenderDeadline,
  type Tender,
} from '@/lib/tendering';
import { ClientClarificationQuestionsPanel } from '@/components/ClientClarificationQuestionsPanel';
import { useTranslation } from '@/components/LocaleProvider';
import { useConfirmDialog } from '@/hooks/useConfirmDialog';
import { useAppFormatters } from '@/hooks/useAppFormatters';
import { ContractorCoverageNotice } from '@/components/ContractorCoverageNotice';
import { HelpTip } from '@/components/help/HelpTip';
import { PublishTenderPackageModal } from '@/components/PublishTenderPackageModal';
import { canPublishTenderNow } from '@/components/PublishTenderButton';
import { InviteFromDirectoryModal } from '@/components/InviteFromDirectoryModal';
import {
  applicationsDeadlineFromTender,
  applicationsDeadlineToPayload,
  defaultApplicationsCloseDateString,
  TenderApplicationsDeadlineFields,
  type ApplicationsDeadlineValue,
} from '@/components/TenderApplicationsDeadlineFields';
import { HELP_TIP_IDS } from '@/lib/help-tips';
import { isContractProjectStatus } from '@/lib/project-workspace';
import { tenderHasStaleEmptyResponses } from '@/lib/directory-invite-suggest';
import type { ContractorCoveragePreview } from '@/lib/tendering';

interface TenderSummaryCardProps {
  projectId: string;
  project: Project;
  onUpdated: (project: Project) => void;
}

function canPublishProject(project: Project): boolean {
  return ['estimated', 'clarification', 'in_tender'].includes(project.status);
}

export function TenderSummaryCard({
  projectId,
  project,
  onUpdated,
}: TenderSummaryCardProps) {
  const { t, locale } = useTranslation();
  const { formatTenderStatus } = useAppFormatters();
  const searchParams = useSearchParams();
  const [tender, setTender] = useState<Tender | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [publishDeadline, setPublishDeadline] = useState<ApplicationsDeadlineValue>(
    () => ({
      applicationsCloseAt: defaultApplicationsCloseDateString(),
      noApplicationsDeadline: false,
    }),
  );
  const [extendDeadline, setExtendDeadline] = useState<ApplicationsDeadlineValue>(
    () => ({
      applicationsCloseAt: defaultApplicationsCloseDateString(),
      noApplicationsDeadline: false,
    }),
  );
  const [publishModalMode, setPublishModalMode] = useState<
    'create' | 'start' | null
  >(null);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [coverageRefreshKey, setCoverageRefreshKey] = useState(0);
  const [coverage, setCoverage] = useState<ContractorCoveragePreview | null>(
    null,
  );
  const { confirm, dialog: confirmDialog } = useConfirmDialog();

  const isDesign = project.projectType === 'design';
  const audience = isDesign ? 'designer' : 'contractor';
  const winnerSelected =
    tender?.status === 'awarded' || Boolean(tender?.awardedBidId);

  const applicationLabel = (count: number) =>
    count === 1
      ? t('tenderCard.application_one')
      : t('tenderCard.application_other');

  const proposalLabel = (count: number) =>
    count === 1
      ? t('tenderCard.proposal_one')
      : t('tenderCard.proposal_other');

  const formatApplicationsPhrase = (count: number) =>
    `${count} ${applicationLabel(count)}`;

  const formatProposalsPhrase = (count: number) =>
    `${count} ${proposalLabel(count)}`;

  const formatDeadlineLabel = (value: Tender): string => {
    if (value.noApplicationsDeadline || !value.closesAt) {
      return t('tenderCard.noTimeLimit');
    }
    return new Date(value.closesAt).toLocaleString();
  };

  const loadTender = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchProjectTender(projectId);
      setTender(data);
      if (data) {
        setExtendDeadline(applicationsDeadlineFromTender(data));
        if (data.status === 'draft') {
          setPublishDeadline(applicationsDeadlineFromTender(data));
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('tenderCard.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [projectId, t, locale]);

  const refreshProject = useCallback(async () => {
    const { fetchProject } = await import('@/lib/projects');
    const updated = await fetchProject(projectId);
    onUpdated(updated);
  }, [projectId, onUpdated]);

  useEffect(() => {
    void loadTender();
  }, [loadTender]);

  // If the client awarded on the bids page and returns with a stale
  // project.status (bfcache / soft nav), sync so the contract panel mounts.
  useEffect(() => {
    if (!tender) return;
    if (
      tender.status === 'awarded' &&
      !isContractProjectStatus(project.status)
    ) {
      void refreshProject();
    }
  }, [tender, project.status, refreshProject]);

  const handleCreate = async () => {
    setPublishModalMode('create');
  };

  const handleOpenTender = async () => {
    setPublishModalMode('start');
  };

  const handlePublishComplete = async () => {
    await loadTender();
    await refreshProject();
  };

  const handleExtendDeadline = async () => {
    setBusy(true);
    setError(null);
    try {
      const data = await updateTenderDeadline(
        projectId,
        applicationsDeadlineToPayload(extendDeadline),
      );
      setTender(data);
      setExtendDeadline(applicationsDeadlineFromTender(data));
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : t('tenderCard.updateDeadlineFailed'),
      );
    } finally {
      setBusy(false);
    }
  };

  const structuredQa = project.clarificationMode === 'structured_qa';
  const tagKey = project.tags.map((tag) => tag.slug).join(',');
  const collectingQuestions = structuredQa && tender?.status === 'draft';
  const canPublish = canPublishProject(project);
  const canRevert =
    tender != null &&
    (tender.status === 'open' || tender.status === 'draft') &&
    (tender.applicationCount ?? tender.bids.length) === 0;
  const bidsHref = `/projects/${projectId}/bids`;
  /**
   * `?test=deadline` forces the "extend deadline" block for a visual preview, even
   * when the tender's own deadline has not passed and nothing would be submitted.
   */
  const testDeadline = searchParams?.get('test') === 'deadline';
  const deadlineExpired =
    testDeadline || Boolean(tender?.applicationsDeadlinePassed);
  const staleNoResponses = tenderHasStaleEmptyResponses(tender);
  const showStaleInviteSuggest = Boolean(tender && staleNoResponses);
  const isTenderBeginning =
    !tender ||
    collectingQuestions ||
    ((tender?.bids.length ?? 0) === 0 && !winnerSelected);
  const registryInviteCount = coverage?.registryInviteCount ?? 0;
  /**
   * Invites are only accepted by the API while the tender is open or in
   * clarification ("Invites are only available during tender publication or
   * clarification"). Before publishing there is no tender row at all, so the button
   * used to be visible and then fail — it now stays visible but disabled, with the
   * reason spelled out.
   */
  const canInviteFromDirectory =
    Boolean(tender) &&
    (tender?.status === 'open' || tender?.status === 'draft') &&
    !winnerSelected;
  // Low-match CTA is shown inside ContractorCoverageNotice; stale empty
  // tenders also get an invite block below.
  const showDirectoryInviteBlock =
    Boolean(tender) &&
    !winnerSelected &&
    !collectingQuestions &&
    (isDesign ||
      showStaleInviteSuggest ||
      (tender?.bids.length ?? 0) === 0);

  const handleRevert = async () => {
    const confirmed = await confirm({
      title: t('confirm.returnToPreparationTitle'),
      message: t('confirm.returnToPreparationMessage'),
      confirmLabel: t('confirm.returnToPreparationLabel'),
    });
    if (!confirmed) return;

    setBusy(true);
    setError(null);
    try {
      await revertProjectTender(projectId);
      setTender(null);
      await refreshProject();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : t('tenderCard.revertFailed'),
      );
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <section className="card tender-card">
        <p className="muted">{t('tenderCard.loading')}</p>
      </section>
    );
  }

  return (
    <section className="card tender-card tender-summary-card">
      <div className="tender-card-header">
        <h2 className="section-title">{t('tenderCard.title')}</h2>
        {tender && (
          <div className="tender-card-header-actions">
            {tender.bids.length > 0 && (
              <Link href={bidsHref} className="primary tender-summary-cta">
                {tender.status === 'awarded'
                  ? t('tenderCard.reviewBids')
                  : t('tenderCard.viewCompareBids')}
              </Link>
            )}
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => void loadTender()}
            >
              {t('tenderCard.refresh')}
            </button>
          </div>
        )}
      </div>

      {error && <p className="form-error tender-error">{error}</p>}

      {!tender ? (
        <>
          <p className="muted doc-hint">
            {structuredQa
              ? t(
                  isDesign
                    ? 'tenderCard.publishStructuredHintDesign'
                    : 'tenderCard.publishStructuredHint',
                )
              : t(
                  isDesign
                    ? 'tenderCard.publishOpenHintDesign'
                    : 'tenderCard.publishOpenHint',
                )}
          </p>
          <div className="tender-actions-block tender-publish-block">
            <ContractorCoverageNotice
              projectId={projectId}
              enabled={canPublish}
              tagKey={tagKey}
              refreshKey={coverageRefreshKey}
              audience={audience}
              alwaysSuggestInvite={isTenderBeginning}
              onInviteFromDirectory={
                canInviteFromDirectory ? () => setInviteModalOpen(true) : undefined
              }
              onCoverageLoaded={setCoverage}
            />
            {/**
             * V4: before publishing the CTA lives in the estimate card and in the
             * sidebar; three identical buttons on one screen read as a bug.
             */}
            {!canPublishTenderNow(project) && (
              <div className="tender-publish-row">
                <button
                  type="button"
                  className="primary"
                  disabled={busy || !canPublish}
                  onClick={() => void handleCreate()}
                >
                  {structuredQa
                    ? t('tenderCard.publishForClarification')
                    : t('tenderCard.publishForBids')}
                </button>
                {registryInviteCount > 0 ? (
                  <span className="tender-registry-invite-note">
                    {t('tenderCard.registryInviteCount', {
                      count: registryInviteCount,
                    })}
                  </span>
                ) : null}
              </div>
            )}
            {!canPublish && (
              <p className="muted tender-hint">
                {t('tenderCard.completeIntakeHint')}
              </p>
            )}
          </div>
        </>
      ) : (
        <>
          <dl className="meta-grid tender-meta tender-summary-meta">
            <div>
              <dt>{t('common.status')}</dt>
              <dd>
                {collectingQuestions
                  ? t('tenderCard.collectingQuestions')
                  : formatTenderStatus(tender.status)}
              </dd>
            </div>
            <div>
              <dt>{t('tenderCard.applications')}</dt>
              <dd>{tender.applicationCount ?? tender.bids.length}</dd>
            </div>
            {(tender.submittedBidCount ?? 0) > 0 && (
              <div>
                <dt>{t('tenderCard.proposals')}</dt>
                <dd>{tender.submittedBidCount}</dd>
              </div>
            )}
            <div>
              <dt>{t('tenderCard.applicationsClose')}</dt>
              <dd>{formatDeadlineLabel(tender)}</dd>
            </div>
          </dl>

          {deadlineExpired && tender.status !== 'awarded' && (
            <div className="tender-deadline-expired">
              <p className="tender-deadline-expired-lead">
                {t('tenderCard.deadlineExpiredLead', {
                  applications: formatApplicationsPhrase(
                    tender.applicationCount ?? tender.bids.length,
                  ),
                  proposals:
                    (tender.submittedBidCount ?? 0) > 0
                      ? t('tenderCard.andProposals', {
                          count: tender.submittedBidCount!,
                          proposals: proposalLabel(tender.submittedBidCount!),
                        })
                      : '',
                })}
              </p>
              <div className="tender-deadline-extend">
                <TenderApplicationsDeadlineFields
                  idPrefix="extend-deadline"
                  value={extendDeadline}
                  disabled={busy}
                  onChange={setExtendDeadline}
                />
                <button
                  type="button"
                  className="primary"
                  disabled={busy}
                  onClick={() => void handleExtendDeadline()}
                >
                  {busy ? t('common.saving') : t('tenderCard.extendDeadline')}
                </button>
              </div>
            </div>
          )}

          {tender.bids.length > 0 && (
            <div className="tender-summary-actions">
              <p className="muted tender-summary-lead">
                {tender.status === 'awarded' && tender.awardedBidId ? (
                  t(
                    isDesign
                      ? 'tenderCard.awardedLeadDesign'
                      : 'tenderCard.awardedLead',
                  )
                ) : tender.submittedBidCount > 0 ? (
                  <>
                    {t('tenderCard.reviewCount', {
                      applications: formatApplicationsPhrase(
                        tender.applicationCount ?? tender.bids.length,
                      ),
                      proposals: formatProposalsPhrase(tender.submittedBidCount),
                    })}
                    {(() => {
                      const amounts = tender.bids
                        .filter((b) => b.status === 'submitted' && b.amount != null)
                        .map((b) => Number(b.amount));
                      if (amounts.length === 0) return null;
                      return (
                        <>
                          {' '}
                          {t('tenderCard.lowestOffer', {
                            amount: formatThb(Math.min(...amounts)),
                          })}
                        </>
                      );
                    })()}
                  </>
                ) : (
                  t('tenderCard.waitingProposals', {
                    applications: formatApplicationsPhrase(
                      tender.applicationCount ?? tender.bids.length,
                    ),
                  })
                )}
              </p>
            </div>
          )}

          {collectingQuestions && (
            <div className="tender-actions-block tender-publish-block">
              <p className="muted tender-phase-hint">
                {t(
                  isDesign
                    ? 'tenderCard.clarificationPhaseHintDesign'
                    : 'tenderCard.clarificationPhaseHint',
                )}
              </p>
              <ContractorCoverageNotice
                projectId={projectId}
                enabled={canPublish}
                tagKey={tagKey}
                refreshKey={coverageRefreshKey}
                audience={audience}
                alwaysSuggestInvite={isTenderBeginning}
                onInviteFromDirectory={
                canInviteFromDirectory ? () => setInviteModalOpen(true) : undefined
              }
                onCoverageLoaded={setCoverage}
              />
              <div className="tender-publish-row">
                <button
                  type="button"
                  className="primary"
                  disabled={busy}
                  onClick={() => void handleOpenTender()}
                >
                  {t('tenderCard.openTenderForBids')}
                </button>
                {registryInviteCount > 0 ? (
                  <span className="tender-registry-invite-note">
                    {t('tenderCard.registryInviteCount', {
                      count: registryInviteCount,
                    })}
                  </span>
                ) : null}
                <p className="muted tender-hint tender-open-hint">
                  {t(
                    isDesign
                      ? 'tenderCard.openTenderForBidsHintDesign'
                      : 'tenderCard.openTenderForBidsHint',
                  )}
                </p>
              </div>
            </div>
          )}

          {showDirectoryInviteBlock && (
            <>
              {(tender?.bids.length ?? 0) === 0 && !collectingQuestions && (
                <HelpTip
                  tipId={HELP_TIP_IDS.emptyTender}
                  title={t('help.tipEmptyTenderTitle')}
                  body={t('help.tipEmptyTenderBody')}
                  learnMoreHref="/help#client-tender"
                />
              )}
              {(tender?.bids.length ?? 0) === 0 && !collectingQuestions && (
                <p className="muted tender-phase-hint">
                  {t(
                    isDesign
                      ? 'tenderCard.publishedWaitingDesign'
                      : 'tenderCard.publishedWaiting',
                  )}
                </p>
              )}
              {!collectingQuestions && (
                <ContractorCoverageNotice
                  projectId={projectId}
                  enabled={canPublish}
                  tagKey={tagKey}
                  refreshKey={coverageRefreshKey}
                  audience={audience}
                  alwaysSuggestInvite={isTenderBeginning}
                  onInviteFromDirectory={
                canInviteFromDirectory ? () => setInviteModalOpen(true) : undefined
              }
                  onCoverageLoaded={setCoverage}
                />
              )}
              {canRevert && (tender?.bids.length ?? 0) === 0 && !collectingQuestions && (
                <div className="tender-actions-block">
                  <button
                    type="button"
                    className="secondary"
                    disabled={busy}
                    onClick={() => void handleRevert()}
                  >
                    {busy
                      ? t('tenderCard.returning')
                      : t('tenderCard.returnToPreparation')}
                  </button>
                  <p className="muted tender-hint">
                    {t(
                      isDesign
                        ? 'tenderCard.unpublishHintDesign'
                        : 'tenderCard.unpublishHint',
                    )}
                  </p>
                </div>
              )}
            </>
          )}

          {!showDirectoryInviteBlock &&
            tender &&
            !collectingQuestions &&
            canPublish && (
              <ContractorCoverageNotice
                projectId={projectId}
                enabled
                tagKey={tagKey}
                refreshKey={coverageRefreshKey}
                audience={audience}
                alwaysSuggestInvite={isTenderBeginning}
                onInviteFromDirectory={
                canInviteFromDirectory ? () => setInviteModalOpen(true) : undefined
              }
                onCoverageLoaded={setCoverage}
              />
            )}

          {project.clarificationMode === 'structured_qa' && tender && (
            <ClientClarificationQuestionsPanel
              projectId={projectId}
              tenderStatus={tender.status}
              clarificationSummary={project.clarificationSummary}
              audience={audience}
              onUpdated={() => void refreshProject()}
            />
          )}
        </>
      )}

      {publishModalMode && (
        <PublishTenderPackageModal
          projectId={projectId}
          project={project}
          mode={publishModalMode}
          structuredQa={structuredQa}
          deadline={publishDeadline}
          isOpen
          onClose={() => setPublishModalMode(null)}
          onPublished={handlePublishComplete}
        />
      )}
      {inviteModalOpen && (
        <InviteFromDirectoryModal
          projectId={projectId}
          projectType={project.projectType}
          locationRegionSlug={project.locationRegionSlug}
          locationAreaSlug={project.locationAreaSlug}
          tagSlugs={project.tags.map((tag) => tag.slug)}
          onClose={() => {
            setInviteModalOpen(false);
            setCoverageRefreshKey((key) => key + 1);
          }}
        />
      )}
      {confirmDialog}
    </section>
  );
}
