'use client';

import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { ChangeEvent, useCallback, useEffect, useRef, useState } from 'react';
import { LoginModal } from '@/components/LoginModal';
import { PageShell } from '@/components/PageShell';
import { DocumentTile, OrphanScopePackages } from '@/components/DocumentTile';
import { ClientAmendments } from '@/components/ClientAmendments';
import {
  EstimateRefinementPanel,
  ESTIMATE_REFINE_SECTION_ID,
} from '@/components/EstimateRefinementPanel';
import { EstimateLinesEditor } from '@/components/EstimateLinesEditor';
import { EstimateConfidenceRing } from '@/components/EstimateConfidenceRing';
import { EstimateQuestionsPreview } from '@/components/EstimateQuestionsPreview';
import { GuestDraftLeaveDialog } from '@/components/GuestDraftLeaveDialog';
import { resolveGuardedNavigation } from '@/lib/guest-leave-guard';
import { AnalyticsEvents, trackLandingEvent } from '@/lib/analytics';
import { isAmendableProjectStatus } from '@/lib/amendments';
import { ContractorProjectPanel } from '@/components/ContractorProjectPanel';
import { IntakeWizard } from '@/components/IntakeWizard';
import { IntakeAnswersPanel } from '@/components/IntakeAnswersPanel';
import { ProjectHero, ProjectHeroSidebar } from '@/components/ProjectHero';
import { ProjectNextStepBanner } from '@/components/ProjectNextStepBanner';
import { ProjectBriefCard } from '@/components/ProjectBriefCard';
import { SiteHeader } from '@/components/SiteHeader';
import { TenderSummaryCard } from '@/components/TenderSummaryCard';
import {
  PublishTenderButton,
  canPublishTenderNow,
} from '@/components/PublishTenderButton';
import { InviteFromDirectoryModal } from '@/components/InviteFromDirectoryModal';
import { ClientContractPanel } from '@/components/ClientContractPanel';
import { resolveProjectNextStep } from '@/lib/project-next-step';
import { ProgressClaimsPanel } from '@/components/ProgressClaimsPanel';
import { DefectsPanel } from '@/components/DefectsPanel';
import {
  isClaimsProjectStatus,
  isContractProjectStatus,
} from '@/lib/project-workspace';
import { useTranslation } from '@/components/LocaleProvider';
import { useConfirmDialog } from '@/hooks/useConfirmDialog';
import { useAppFormatters } from '@/hooks/useAppFormatters';
import { isTenderEligibleProjectStatus } from '@/lib/tendering';
import {
  DOCUMENT_CATEGORY_OPTIONS,
  deleteProjectDocument,
  updateProjectDocumentCategory,
  fetchProjectDocuments,
  fetchPublicProjectDocuments,
  getDocumentDownloadUrl,
  getPublicDocumentDownloadUrl,
  MAX_UPLOAD_BYTES,
  uploadProjectDocument,
  type DocumentCategory,
  type ProjectDocument,
} from '@/lib/documents';
import {
  effectiveEstimateConfidence,
  estimateConfidenceLevel,
  estimateSpreadPercent,
  formatThb,
  isLowEstimateConfidence,
} from '@/lib/estimate';
import type { BallparkEstimate } from '@/lib/estimate';
import { isIntakeActive } from '@/lib/intake';
import { isSessionExpiredError } from '@/lib/auth-client';
import {
  adminDeleteProject,
  fetchProject,
  formatDateTime,
  deleteProject,
  canDeleteProject,
  canDeleteDocument,
  canManageProjectLifecycle,
  type Project,
  hideProject,
  unhideProject,
} from '@/lib/projects';
import { ProjectLifecyclePanel } from '@/components/ProjectLifecyclePanel';
import { ProjectCompletionBanner } from '@/components/ProjectCompletionBanner';
import { CompleteProjectReviewModal } from '@/components/CompleteProjectReviewModal';
import {
  adminCompleteProject,
  fetchProjectCompletionContext,
  type ProjectCompletionContext,
} from '@/lib/project-reviews';
import { claimGuestProject } from '@/lib/projects';
import { useSession } from '@/components/SessionProvider';
import { isContractorUser, isDesignerUser, isAdminUser } from '@/lib/session';
import { resolveProjectOwnership } from '@/lib/project-ownership';
import {
  fetchPublicProject,
  fetchContractorParticipantProject,
  isLockedPublicProject,
} from '@/lib/public-projects';

type AuthState = 'loading' | 'guest' | 'authenticated';

function guessContentType(file: File): string | null {
  if (file.type) return file.type;
  const ext = file.name.split('.').pop()?.toLowerCase();
  const map: Record<string, string> = {
    pdf: 'application/pdf',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    txt: 'text/plain',
    zip: 'application/zip',
  };
  return ext ? (map[ext] ?? null) : null;
}

export function ProjectDetailPageClient({
  initialProject = null,
}: {
  /**
   * Public project fetched during server rendering. Seeding state with it means
   * the first HTML paint already contains the project (title, location, budget,
   * scope, documents) instead of a loading placeholder — good for SEO and LCP.
   */
  initialProject?: Project | null;
} = {}) {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { t } = useTranslation();
  const { formatDocumentCategory, formatProjectStatus } =
    useAppFormatters();
  const { me, ready: sessionReady, refreshSession, signOut } = useSession();
  const projectId = params.id;
  const inviteToken = searchParams.get('invite');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const firstLoadRef = useRef(true);

  const [authState, setAuthState] = useState<AuthState>('loading');
  const [project, setProject] = useState<Project | null>(initialProject);
  const [documents, setDocuments] = useState<ProjectDocument[]>([]);
  /** Id of the document whose category is being saved. */
  const [categorySavingId, setCategorySavingId] = useState<string | null>(null);
  /**
   * D1: no category before upload. Files go in as "other" and the tile lets the client
   * re-file them — one decision, made when the file is already visible.
   */
  const [docCategory] = useState<DocumentCategory>('other');
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [deletingDocId, setDeletingDocId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const [loginMode, setLoginMode] = useState<'signin' | 'signup'>('signin');
  const [loginNotice, setLoginNotice] = useState<string | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  /**
   * This browser holds the guest token for the project: the visitor is its
   * anonymous owner until they register and claim it.
   */
  const [isGuestOwner, setIsGuestOwner] = useState(false);
  /**
   * Platform admin watching somebody else's project: full read access to the
   * workspace (answers, estimate), but not the client's own actions.
   */
  const [isAdminViewer, setIsAdminViewer] = useState(false);
  const [adminInviteOpen, setAdminInviteOpen] = useState(false);
  const [pageReady, setPageReady] = useState(Boolean(initialProject));
  const [completion, setCompletion] =
    useState<ProjectCompletionContext | null>(null);
  const [completionLoading, setCompletionLoading] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);
  const [completeMode, setCompleteMode] = useState<'request' | 'confirm'>(
    'request',
  );
  /** Path the guest clicked while holding an unclaimed project. */
  const [leavePrompt, setLeavePrompt] = useState<string | null>(null);
  const { confirm, dialog: confirmDialog } = useConfirmDialog();

  const loadDocuments = useCallback(
    async (authenticated: boolean) => {
      if (!projectId) return;
      // Invite guests (even if signed in) need the public+invite ACL.
      const useAuthenticatedList =
        authenticated && !inviteToken?.trim();
      try {
        const list = useAuthenticatedList
          ? await fetchProjectDocuments(projectId)
          : await fetchPublicProjectDocuments(projectId, {
              inviteToken,
            });
        setDocuments(list.filter((d) => d.status === 'uploaded'));
      } catch {
        // Owner list denied (an admin watching the project, an expired token):
        // fall back to the public documents instead of failing the whole page.
        try {
          const list = await fetchPublicProjectDocuments(projectId, {
            inviteToken,
          });
          setDocuments(list.filter((d) => d.status === 'uploaded'));
        } catch {
          setDocuments([]);
        }
      }
    },
    [projectId, inviteToken],
  );

  /**
   * The API answers with a locked teaser when it declines full access. Rather
   * than seeding that partial object into `project`, re-render the route so the
   * server component shows `<LockedProjectView />`.
   */
  const handleLockedPayload = useCallback(() => {
    setProject(null);
    setDocuments([]);
    setError(null);
    setPageReady(false);
    router.refresh();
  }, [router]);

  const loadProjectView = useCallback(async () => {
    if (!projectId || !sessionReady) return;

    setError(null);
    // Keep the server-rendered project visible on the first pass; only blank the
    // view on later reloads (session refresh, bfcache restore).
    if (firstLoadRef.current) {
      firstLoadRef.current = false;
    } else {
      setProject(null);
      setDocuments([]);
      setIsOwner(false);
      setIsGuestOwner(false);
      setIsAdminViewer(false);
      setPageReady(false);
    }

    const profile = me;
    setAuthState(profile ? 'authenticated' : 'guest');

    const loadParticipantView = async (): Promise<boolean> => {
      if (
        !profile ||
        (!isContractorUser(profile) && !isDesignerUser(profile))
      ) {
        return false;
      }
      try {
        const participantProject =
          await fetchContractorParticipantProject(projectId);
        setProject(participantProject);
        setIsOwner(false);
        await loadDocuments(true);
        setPageReady(true);
        return true;
      } catch (err: unknown) {
        if (err instanceof Error && err.message === 'NOT_FOUND') {
          return false;
        }
        throw err;
      }
    };

    /**
     * The anonymous owner: the BFF turns our guest cookie into API access, so
     * `fetchProject` works without a session. Without the cookie this fails and
     * the visitor falls through to the public view.
     */
    const loadGuestOwnerView = async (): Promise<boolean> => {
      if (profile) {
        return false;
      }
      try {
        const data = await fetchProject(projectId);
        setProject(data);
        setIsOwner(false);
        setIsGuestOwner(true);
        setIsAdminViewer(false);
        await loadDocuments(true);
        setPageReady(true);
        return true;
      } catch {
        return false;
      }
    };

    try {
      if (profile) {
        try {
          const data = await fetchProject(projectId);
          setProject(data);
          // The API answers the owner's payload to admins as well, so ownership
          // comes from the payload (`clientId`), never from "the call succeeded".
          const ownership = resolveProjectOwnership({
            projectClientId: data.clientId,
            viewerId: profile.id,
            viewerIsAdmin: isAdminUser(profile),
          });
          setIsOwner(ownership.isOwner);
          setIsAdminViewer(ownership.isAdminViewer);
          setIsGuestOwner(false);
          await loadDocuments(true);
          setPageReady(true);
          return;
        } catch (err: unknown) {
          if (
            err instanceof Error &&
            err.message !== 'FORBIDDEN' &&
            err.message !== 'NOT_FOUND'
          ) {
            throw err;
          }
        }
      }

      if (await loadGuestOwnerView()) {
        return;
      }

      // Fallback for an admin the owner path did not serve (e.g. a project the
      // ACL exposes publicly): read it through the public endpoint.
      if (profile && isAdminUser(profile)) {
        try {
          const data = await fetchPublicProject(projectId, { inviteToken });
          if (isLockedPublicProject(data)) {
            handleLockedPayload();
            return;
          }
          setProject(data);
          setIsOwner(false);
          setIsAdminViewer(true);
          setIsGuestOwner(false);
          await loadDocuments(true);
          setPageReady(true);
          return;
        } catch (adminErr: unknown) {
          if (
            !(adminErr instanceof Error && adminErr.message === 'NOT_FOUND')
          ) {
            throw adminErr;
          }
        }
      }

      if (await loadParticipantView()) {
        return;
      }

      try {
        const data = await fetchPublicProject(projectId, { inviteToken });
        if (isLockedPublicProject(data)) {
          handleLockedPayload();
          return;
        }
        setProject(data);
        setIsOwner(false);
        setIsGuestOwner(false);
        await loadDocuments(Boolean(profile));
        setPageReady(true);
      } catch (publicErr: unknown) {
        if (await loadParticipantView()) {
          return;
        }
        throw publicErr;
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.message === 'NOT_FOUND') {
        // No public/ACL access — send users home instead of an access-denied card.
        // Keep invite failures on-page so the token issue is visible.
        if (!profile && inviteToken) {
          setError(t('projectDetail.inviteAccessDenied'));
        } else {
          router.replace('/');
          return;
        }
      } else {
        setError(
          err instanceof Error ? err.message : t('projectDetail.loadFailed'),
        );
      }
      setPageReady(true);
    }
  }, [projectId, loadDocuments, me, sessionReady, t, inviteToken, router, handleLockedPayload]);

  useEffect(() => {
    if (!sessionReady) return;
    loadProjectView().catch((err: unknown) => {
      setError(err instanceof Error ? err.message : t('projectDetail.loadFailed'));
      setAuthState('guest');
      setPageReady(true);
    });

    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      void loadProjectView().catch(() => {
        // Keep existing error/UI state if a bfcache restore refresh fails.
      });
    };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, [sessionReady, loadProjectView, t]);

  const projectStatus = project?.status ?? null;

  const loadCompletion = useCallback(async () => {
    if (!projectId) return;
    setCompletionLoading(true);
    try {
      setCompletion(await fetchProjectCompletionContext(projectId));
    } catch {
      setCompletion(null);
    } finally {
      setCompletionLoading(false);
    }
  }, [projectId]);

  /**
   * The hero button, the top banner and the sidebar lifecycle card all read the
   * same completion context. Fetching it here rather than inside the panel keeps
   * them in sync after a confirmation, a hide/unhide or a session refresh.
   */
  useEffect(() => {
    const completable =
      projectStatus === 'active' || projectStatus === 'completed';
    if (!isOwner || !completable) {
      setCompletion(null);
      return;
    }
    void loadCompletion();
  }, [isOwner, projectStatus, loadCompletion]);

  const openCompletionModal = (mode: 'request' | 'confirm') => {
    setCompleteMode(mode);
    setCompleteOpen(true);
  };

  const canConfirmCompletion =
    isOwner &&
    projectStatus !== 'completed' &&
    completion?.canConfirmCompletion === true;

  /**
   * The visitor registered (or signed in) while holding a guest project: attach
   * it to the account. That is what makes publishing possible, so reload the
   * view afterwards to reveal the tender controls.
   */
  useEffect(() => {
    if (!sessionReady || !me || !isGuestOwner || !projectId) return;
    let cancelled = false;
    void (async () => {
      try {
        await claimGuestProject(projectId);
        if (cancelled) return;
        setIsGuestOwner(false);
        setIsOwner(true);
        await loadProjectView();
      } catch {
        // Nothing to claim — the draft expired, or it was claimed elsewhere.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sessionReady, me, isGuestOwner, projectId, loadProjectView]);

  const handleLogout = async () => {
    await signOut();
    setProject(null);
    setDocuments([]);
    setAuthState('guest');
  };

  /** Plain sign-in: the account may already own this project. */
  const openSignIn = () => {
    setLoginMode('signin');
    setLoginNotice(null);
    setLoginOpen(true);
  };

  /**
   * The guest reached the publish step. Registering claims the draft in place,
   * so the same page continues with the tender controls afterwards.
   */
  const openSignUpToPublish = () => {
    setLoginMode('signup');
    setLoginNotice(t('guestProject.publishNotice'));
    setLoginOpen(true);
  };

  /**
   * Leaving the page abandons an unclaimed guest project: it exists only behind
   * the guest cookie, and the 24-hour cleanup deletes it. Catch in-app link clicks
   * so the visitor can register instead, and delete the draft only when nothing
   * has been calculated yet and they explicitly confirm.
   */
  useEffect(() => {
    if (!isGuestOwner || !project || !projectId) return;

    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const anchor = (event.target as Element | null)?.closest?.('a[href]');
      if (!anchor || !(anchor instanceof HTMLAnchorElement)) return;

      const next = resolveGuardedNavigation(
        {
          href: anchor.getAttribute('href'),
          target: anchor.getAttribute('target'),
          download: anchor.hasAttribute('download'),
        },
        window.location.href,
      );
      if (!next) return;

      event.preventDefault();
      event.stopPropagation();
      setLeavePrompt(next);
    };

    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('click', onClick, true);
      setLeavePrompt(null);
    };
  }, [isGuestOwner, project, projectId]);

  /**
   * Leaving keeps the draft on purpose.
   *
   * A guest project already lives for 24 hours (`guestExpiresAt`), and that window
   * is what lets the team see what a potential client was describing in
   * Admin → Projects (guest filter) and lets the visitor come back in the same
   * browser. The old code deleted the draft when no estimate existed yet, which made
   * every abandoned attempt invisible — exactly what we want to review.
   */
  const handleGuestLeave = () => {
    const target = leavePrompt;
    if (!target) return;

    setLeavePrompt(null);
    router.push(target);
  };

  const handleGuestLeaveRegister = () => {
    setLeavePrompt(null);
    openSignUpToPublish();
  };

  const uploadDocumentFile = async (file: File) => {
    if (!projectId) return;

    const contentType = guessContentType(file);
    if (!contentType) {
      setError(t('projectDetail.unsupportedFileType'));
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      setError(
        t('projectDetail.fileTooLarge', {
          maxMb: MAX_UPLOAD_BYTES / (1024 * 1024),
        }),
      );
      return;
    }

    setError(null);
    setUploading(true);
    try {
      const patched = new File([file], file.name, { type: contentType });
      await uploadProjectDocument(projectId, patched, docCategory);
      await loadDocuments(true);
      const data = await fetchProject(projectId);
      setProject(data);
      window.setTimeout(() => {
        void fetchProject(projectId).then(setProject);
      }, 4000);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('common.uploadFailed'));
    } finally {
      setUploading(false);
    }
  };

  /** D1: re-file a document after upload instead of asking before it. */
  /** S4: hide and delete are the two danger actions, so they sit together. */
  const handleToggleHidden = async () => {
    if (!project) return;
    try {
      if (project.isHidden) {
        const updated = await unhideProject(projectId);
        setProject(updated);
        return;
      }
      const confirmed = await confirm({
        title: t('confirm.hideProjectTitle'),
        message: t('confirm.hideProjectMessage'),
        confirmLabel: t('projectDetail.hideProject'),
        cancelLabel: t('common.cancel'),
        tone: 'danger',
      });
      if (!confirmed) return;
      const updated = await hideProject(projectId);
      setProject(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('common.somethingWentWrong'));
    }
  };

  const handleCategoryChange = async (
    documentId: string,
    category: DocumentCategory,
  ) => {
    setCategorySavingId(documentId);
    try {
      const updated = await updateProjectDocumentCategory(
        projectId,
        documentId,
        category,
      );
      setDocuments((current) =>
        current.map((doc) => (doc.id === documentId ? updated : doc)),
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : t('documents.updateFailed'),
      );
    } finally {
      setCategorySavingId(null);
    }
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    await uploadDocumentFile(file);
  };

  /**
   * Dropping a file on the documents card uploads it the same way the picker does;
   * a plan is usually already on the desktop when the client fills the project in.
   */
  const handleDocumentDrop = async (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
    const file = event.dataTransfer?.files?.[0];
    if (!file) return;
    await uploadDocumentFile(file);
  };

  const handleDownload = async (doc: ProjectDocument) => {
    if (!projectId) return;
    setError(null);
    try {
      const useAuthenticatedDownload =
        (canManageWorkspace || authState === 'authenticated') &&
        !inviteToken?.trim();
      const { downloadUrl } = useAuthenticatedDownload
        ? await getDocumentDownloadUrl(projectId, doc.id)
        : await getPublicDocumentDownloadUrl(projectId, doc.id, {
            inviteToken,
          });
      window.open(downloadUrl, '_blank', 'noopener,noreferrer');
    } catch (err: unknown) {
      if (
        isSessionExpiredError(err) ||
        (err instanceof Error && err.message === 'AUTH_REQUIRED')
      ) {
        setLoginOpen(true);
        return;
      }
      setError(err instanceof Error ? err.message : t('common.downloadFailed'));
    }
  };

  const handleDeleteDocument = async (doc: ProjectDocument) => {
    if (!projectId || !project) return;
    const confirmed = await confirm({
      title: t('confirm.removeDocumentTitle'),
      message: t('confirm.removeDocumentMessage', { name: doc.originalName }),
      confirmLabel: t('common.remove'),
      tone: 'danger',
    });
    if (!confirmed) return;

    setError(null);
    setDeletingDocId(doc.id);
    try {
      await deleteProjectDocument(projectId, doc.id);
      await loadDocuments(true);
      const data = await fetchProject(projectId);
      setProject(data);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : t('projectDetail.deleteDocumentFailed'),
      );
    } finally {
      setDeletingDocId(null);
    }
  };

  const packages = project?.brief?.packages ?? [];
  const documentInsights = project?.brief?.ai?.documentInsights ?? [];
  const insightByDocumentId = new Map(
    documentInsights.map((insight) => [insight.documentId, insight]),
  );
  const packagesByDocumentId = new Map<string, typeof packages>();
  const orphanPackages: typeof packages = [];
  for (const pkg of packages) {
    if (pkg.sourceDocumentId) {
      const list = packagesByDocumentId.get(pkg.sourceDocumentId) ?? [];
      list.push(pkg);
      packagesByDocumentId.set(pkg.sourceDocumentId, list);
    } else {
      orphanPackages.push(pkg);
    }
  }
  const estimate = project?.estimate ?? null;

  /**
   * D: one confidence number for the client. The model self-reports a confidence,
   * but the width of the money range caps it — a ±48% band cannot be "70% confident".
   * The ring, the level and the explanation all use this capped value, so they
   * agree with the price range.
   */
  const displayedConfidence =
    estimate == null
      ? 0
      : effectiveEstimateConfidence(estimate.confidence, estimate.totals);
  const confidenceLevel =
    estimate == null ? 'medium' : estimateConfidenceLevel(displayedConfidence);
  const confidenceLevelKey =
    confidenceLevel === 'high'
      ? 'estimateSection.confidenceHigh'
      : confidenceLevel === 'low'
        ? 'estimateSection.confidenceLow'
        : 'estimateSection.confidenceMedium';
  const spreadPercent =
    estimate == null ? 0 : Math.round(estimateSpreadPercent(estimate.totals));
  const confidenceExplanation = estimate
    ? t('estimateSection.confidenceExplanation', {
        percent: String(Math.round(displayedConfidence * 100)),
        level: t(confidenceLevelKey),
        answers: String(project?.brief?.ai?.intake?.answers?.length ?? 0),
      })
    : '';
  /** D4: tell the client when a recalculation moved the confidence level. */
  const previousConfidenceRef = useRef<{ id: string; level: string } | null>(
    null,
  );
  const [confidenceToast, setConfidenceToast] = useState<{
    from: string;
    to: string;
  } | null>(null);
  useEffect(() => {
    if (!estimate?.id) return;
    const previous = previousConfidenceRef.current;
    if (
      previous &&
      previous.id === estimate.id &&
      previous.level !== confidenceLevel
    ) {
      setConfidenceToast({ from: previous.level, to: confidenceLevel });
      const timer = window.setTimeout(() => setConfidenceToast(null), 6000);
      previousConfidenceRef.current = {
        id: estimate.id,
        level: confidenceLevel,
      };
      return () => window.clearTimeout(timer);
    }
    previousConfidenceRef.current = { id: estimate.id, level: confidenceLevel };
    return undefined;
  }, [estimate?.id, confidenceLevel]);

  /**
   * The funnel's end: the visitor actually sees a priced estimate. Fired once per
   * estimate id with the campaign that brought the session in — this is the number
   * the ad spend must be judged by, not the home-page CTA clicks.
   */
  const estimateTrackedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!estimate?.id || estimateTrackedRef.current === estimate.id) {
      return;
    }
    estimateTrackedRef.current = estimate.id;
    trackLandingEvent(AnalyticsEvents.estimateShown, {
      project_id: projectId ?? undefined,
      is_guest: isGuestOwner,
      is_owner: isOwner,
      line_count: estimate.lines?.length ?? 0,
      confidence: estimate.confidence,
    });
  }, [estimate?.id, estimate?.lines?.length, estimate?.confidence, isGuestOwner, isOwner, projectId]);
  /**
   * Workspace visibility: the owner, the guest who created the draft, and an
   * admin watching the project (read access to answers and the estimate).
   */
  const canManageWorkspace = isOwner || isGuestOwner || isAdminViewer;
  /**
   * Actions that only the client may perform: an admin viewer sees the same
   * information but not buttons whose server endpoint would refuse them.
   */
  const canActAsOwner = isOwner || isGuestOwner;
  const intakeActive =
    canActAsOwner && project ? isIntakeActive(project) : false;
  const showDelete =
    canActAsOwner && project ? canDeleteProject(project) : false;
  const showLifecycle =
    isOwner && project ? canManageProjectLifecycle(project) : false;
  const showDocDelete =
    canActAsOwner && project ? canDeleteDocument(project) : false;
  const brief = project?.brief ?? null;
  const showTender =
    isOwner && project
      ? isTenderEligibleProjectStatus(project.status)
      : false;
  /**
   * Publishing for bids needs a real owner, so a guest who reached a publishable
   * status is asked to register instead — the project is claimed in place.
   */
  const showGuestPublishWall =
    isGuestOwner && project
      ? isTenderEligibleProjectStatus(project.status)
      : false;
  const showEstimateTenderDuo = Boolean(
    (canManageWorkspace && estimate) || showTender,
  );
  const showAdminInvite =
    Boolean(me && isAdminUser(me) && project) &&
    (project?.status === 'in_tender' || project?.status === 'clarification');
  const showAdminDelete = Boolean(me && isAdminUser(me) && project);
  /**
   * One "what now" answer for the owner, so the page order matters less: answer the
   * questions, get the estimate, publish, then follow the contract.
   */
  const nextStep =
    project && canManageWorkspace
      ? resolveProjectNextStep({
          status: project.status,
          intakeCompleted: project.brief?.ai?.intake?.status === 'completed',
          hasEstimate: Boolean(estimate),
          isOwner: canManageWorkspace,
          isGuestOwner,
        })
      : null;
  const documentsReady = documents.length > 0;

  const handleDelete = async () => {
    if (!projectId || !project) return;
    const confirmed = await confirm({
      title: t('confirm.deleteProjectTitle'),
      message: t('confirm.deleteProjectMessage', { title: project.title }),
      confirmLabel: t('confirm.deleteProjectLabel'),
      tone: 'danger',
    });
    if (!confirmed) return;

    setError(null);
    setDeleting(true);
    try {
      await deleteProject(projectId);
      router.push('/');
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : t('projectDetail.deleteProjectFailed'),
      );
      setDeleting(false);
    }
  };

  const handleAdminDelete = async () => {
    if (!projectId || !project) return;
    const confirmed = await confirm({
      title: t('confirm.deleteProjectTitle'),
      message: t('confirm.deleteProjectMessage', { title: project.title }),
      confirmLabel: t('admin.removeProjectButton'),
      tone: 'danger',
    });
    if (!confirmed) return;

    setError(null);
    setDeleting(true);
    try {
      await adminDeleteProject(projectId);
      router.push('/');
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : t('admin.removeProjectFailed'),
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleAdminComplete = async () => {
    if (!projectId || !project) return;
    const confirmed = await confirm({
      title: t('admin.completeProjectTitle'),
      message: t('admin.completeProjectLead'),
      confirmLabel: t('admin.completeProjectButton'),
    });
    if (!confirmed) return;

    setError(null);
    setCompleting(true);
    try {
      await adminCompleteProject(projectId);
      const updated = await fetchProject(projectId);
      setProject(updated);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : t('admin.completeProjectFailed'),
      );
    } finally {
      setCompleting(false);
    }
  };

  return (
    <PageShell className="page-shell--project">
      <SiteHeader
        me={me}
        onSignIn={openSignIn}
        onSignOut={handleLogout}
      />

      <main className="project-detail-main main-content">
        {!pageReady ? (
          <section className="card">
            <p className="muted">{t('common.loading')}</p>
          </section>
        ) : null}

        {pageReady && project && (
          <div className="project-detail-layout">
            <div className="project-detail-primary">
              {canConfirmCompletion && (
                <ProjectCompletionBanner
                  contractorName={completion?.contractorName ?? null}
                  onConfirm={() => openCompletionModal('confirm')}
                />
              )}

              {canPublishTenderNow(project) && (
                <p className="project-mobile-cta">
                  <PublishTenderButton
                    projectId={projectId}
                    project={project}
                    className="primary project-mobile-cta-button"
                    onPublished={() => void loadProjectView()}
                  />
                </p>
              )}

              <p className="project-mobile-status">
                <span className="project-mobile-status-item">
                  <span
                    className="project-mobile-status-dot"
                    aria-hidden
                  />
                  {formatProjectStatus(project.status)}
                </span>
                {estimate ? (
                  <span className="project-mobile-status-item">
                    ~{formatThb(estimate.totals.midAmount)}
                  </span>
                ) : null}
                <span className="project-mobile-status-item">
                  {t('projectHero.readyPercent', {
                    n: project.readinessScore,
                  })}
                </span>
              </p>

              <ProjectHero
                project={project}
                estimateMidAmountThb={
                  isOwner ? (estimate?.totals.midAmount ?? null) : null
                }
                tags={project.tags}
                showTags={!intakeActive && project.tags.length > 0}
                tagsHint={
                  isOwner &&
                  isAmendableProjectStatus(project.status) &&
                  project.tags.length > 0
                    ? t('projectDetail.tagsRefreshHint')
                    : null
                }
                canEditCard={canActAsOwner}
                onCardUpdated={setProject}
                includeSidebar={false}
                stageStatus={canManageWorkspace ? project.status : null}
                completionAction={
                  canConfirmCompletion ? (
                    <button
                      type="button"
                      className="primary project-hero-completion-trigger"
                      onClick={() => openCompletionModal('confirm')}
                    >
                      {t('lifecycle.confirmCompletion')}
                    </button>
                  ) : null
                }
              />

              {/* One "what now" banner, and only where the page itself has no CTA:
                  the wizard owns "answer questions", the estimate card owns "get the
                  estimate", the tender card owns "publish". */}
              {nextStep &&
                (nextStep.key === 'signup' ||
                  nextStep.key === 'waiting' ||
                  nextStep.key === 'contract') && (
                  <ProjectNextStepBanner
                    step={nextStep}
                    onSignUp={openSignUpToPublish}
                    onOpenProposals={() =>
                      router.push(`/projects/${projectId}/bids`)
                    }
                  />
                )}

              {project.guestInviteAccess && (
                <section className="card guest-invite-notice">
                  <p>{t('projectDetail.guestInviteNotice')}</p>
                  {authState === 'guest' && (
                    <button
                      type="button"
                      className="primary"
                      onClick={openSignIn}
                    >
                      {t('header.signIn')}
                    </button>
                  )}
                </section>
              )}

              {intakeActive && (
                <div id="project-intake">
                  <IntakeWizard
                    project={project}
                    hasDocuments={documentsReady}
                    onUpdated={(updated) => setProject(updated)}
                  />
                </div>
              )}

              {isAdminViewer && (
                <IntakeAnswersPanel
                  answers={brief?.ai?.intake?.answers ?? []}
                />
              )}

              {showAdminInvite && (
                <section className="card admin-invite-card">
                  <h2 className="section-title">
                    {t('directory.adminInviteCardTitle')}
                  </h2>
                  <p className="muted">
                    {t('directory.adminInviteCardLead')}
                  </p>
                  <button
                    type="button"
                    className="primary"
                    onClick={() => setAdminInviteOpen(true)}
                  >
                    {t('directory.adminInviteButton')}
                  </button>
                </section>
              )}

              {showAdminDelete && (
                <section className="card admin-invite-card">
                  <h2 className="section-title">
                    {t('admin.removeProjectTitle')}
                  </h2>
                  <p className="muted">
                    {t('admin.removeProjectLead')}
                  </p>
                  <button
                    type="button"
                    className="danger"
                    disabled={deleting || completing}
                    onClick={() => void handleAdminDelete()}
                  >
                    {deleting ? t('common.loading') : t('admin.removeProjectButton')}
                  </button>
                </section>
              )}

              {showAdminDelete && project.status === 'active' && (
                <section className="card admin-invite-card">
                  <h2 className="section-title">
                    {t('admin.completeProjectTitle')}
                  </h2>
                  <p className="muted">{t('admin.completeProjectLead')}</p>
                  <button
                    type="button"
                    className="primary"
                    disabled={deleting || completing}
                    onClick={() => void handleAdminComplete()}
                  >
                    {completing
                      ? t('common.loading')
                      : t('admin.completeProjectButton')}
                  </button>
                </section>
              )}

              {showEstimateTenderDuo && (
                <div className="project-detail-duo project-detail-duo--stacked">
                  {canManageWorkspace && estimate && (
                    <>
                    {confidenceToast && (
                      <p className="estimate-confidence-toast" role="status">
                        {t('estimateSection.confidenceChanged', {
                          from: t(
                            `estimateSection.confidenceLevel_${confidenceToast.from}`,
                          ),
                          to: t(
                            `estimateSection.confidenceLevel_${confidenceToast.to}`,
                          ),
                        })}
                      </p>
                    )}

                    <section className="card estimate-card" id="project-estimate">
                      <div className="estimate-header">
                        <div className="estimate-header-main">
                          <h2 className="section-title">
                            {project.projectType === 'design'
                              ? t('estimateSection.designTitle')
                              : t('estimateSection.title')}
                          </h2>
                          {/* E6: the number the client came for is the headline,
                              not a muted "midpoint" badge under the range. */}
                          <p className="estimate-total">
                            {formatThb(estimate.totals.midAmount)}
                          </p>
                          <p className="muted estimate-range-line">
                            {t('estimateSection.rangeLabel', {
                              min: formatThb(estimate.totals.minAmount),
                              max: formatThb(estimate.totals.maxAmount),
                            })}
                          </p>
                          {/* D5: the spread in money terms, without the word
                              "confidence" — the ring alone carries confidence. */}
                          <p className="muted estimate-range-caption">
                            {t('estimateSection.rangeSpread', {
                              spread: String(spreadPercent),
                            })}
                          </p>
                          <p className="muted estimate-meta estimate-excludes-note">
                            {t('projectHero.ballparkExcludesAdjustments')}
                          </p>
                        </div>
                        {/* Circular confidence gauge: the percentage is visible,
                            colour carries the level, and the ring is the shortcut
                            to the questions that raise it. */}
                        <button
                          type="button"
                          className="estimate-confidence-ring-button"
                          title={confidenceExplanation}
                          aria-label={confidenceExplanation}
                          aria-describedby="estimate-confidence-help"
                          onClick={() => {
                            const section = document.getElementById(
                              ESTIMATE_REFINE_SECTION_ID,
                            );
                            if (!section) return;
                            section.scrollIntoView({
                              behavior: 'smooth',
                              block: 'start',
                            });
                            const details = section.querySelector('details');
                            if (details) details.open = true;
                          }}
                        >
                          <EstimateConfidenceRing
                            confidence={displayedConfidence}
                            tone={confidenceLevel}
                          />
                        </button>
                        <span id="estimate-confidence-help" className="sr-only">
                          {confidenceExplanation}
                        </span>
                      </div>
                      {isLowEstimateConfidence(displayedConfidence) && (
                        <aside
                          className="estimate-low-confidence-notice"
                          role="status"
                        >
                          <p className="estimate-low-confidence-notice-title">
                            {t('estimateSection.lowConfidenceTitle')}
                          </p>
                          <p className="estimate-low-confidence-notice-text">
                            {t('estimateSection.lowConfidenceHint')}
                          </p>
                          {(estimate.improvementQuestions?.length ?? 0) > 0 &&
                            isOwner &&
                            (project.status === 'ready_for_estimate' ||
                              project.status === 'estimated') && (
                              <button
                                type="button"
                                className="secondary estimate-low-confidence-scroll"
                                onClick={() => {
                                  const el = document.getElementById(
                                    ESTIMATE_REFINE_SECTION_ID,
                                  );
                                  if (!el) return;
                                  el.scrollIntoView({
                                    behavior: 'smooth',
                                    block: 'start',
                                  });
                                  const details = el.querySelector('details');
                                  if (details) details.open = true;
                                }}
                              >
                                {t('estimateSection.scrollToRefineQuestions')}
                              </button>
                            )}
                        </aside>
                      )}
                      {/* Refining the estimate spends AI budget, so a guest sees
                          the ballpark and its breakdown but refines and edits it
                          after registering. */}
                      {isOwner && (
                        <EstimateRefinementPanel
                          project={project}
                          estimate={estimate}
                          onEstimateUpdated={(updated: BallparkEstimate) =>
                            setProject((prev) =>
                              prev ? { ...prev, estimate: updated } : prev,
                            )
                          }
                        />
                      )}
                      <EstimateLinesEditor
                        projectId={projectId}
                        estimate={estimate}
                        readOnly={!isOwner}
                        onEstimateUpdated={(updated: BallparkEstimate) =>
                          setProject((prev) =>
                            prev ? { ...prev, estimate: updated } : prev,
                          )
                        }
                      />
                      {!isOwner && (
                        <EstimateQuestionsPreview
                          questions={estimate.improvementQuestions ?? []}
                        />
                      )}
                      <p className="muted estimate-disclaimer">
                        <span aria-hidden>ⓘ</span> {estimate.disclaimer}
                      </p>
                      {/* E2: the action the whole page is about, next to the number. */}
                      {canManageWorkspace && (
                        <div className="estimate-publish-cta">
                          <PublishTenderButton
                            projectId={projectId}
                            project={project}
                            onPublished={() => void loadProjectView()}
                          />
                        </div>
                      )}
                    </section>
                    </>
                  )}

                  {showTender && (
                    <div id="project-tender">
                      <TenderSummaryCard
                        projectId={projectId}
                        project={project}
                        onUpdated={setProject}
                      />
                    </div>
                  )}

                  {showGuestPublishWall && (
                    <section className="card guest-publish-wall">
                      <h2 className="section-title">
                        {t('guestProject.publishTitle')}
                      </h2>
                      <p className="muted">{t('guestProject.publishLead')}</p>
                      <button
                        type="button"
                        className="primary"
                        onClick={openSignUpToPublish}
                      >
                        {t('guestProject.publishCta')}
                      </button>
                    </section>
                  )}
                </div>
              )}

              <section className="card" id="project-documents">
                <div className="doc-section-header">
                  <div className="doc-section-intro">
                    <h2 className="section-title">{t('documents.title')}</h2>
                    <p className="muted doc-hint">
                      {canActAsOwner
                        ? t('documents.ownerHint', {
                            maxMb: MAX_UPLOAD_BYTES / (1024 * 1024),
                          })
                        : t('documents.publicHint')}
                    </p>
                  </div>
                  {canActAsOwner && (
                    <input
                      ref={fileInputRef}
                      type="file"
                      className="sr-only"
                      accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,.txt,.zip"
                      onChange={handleFileChange}
                      disabled={uploading}
                    />
                  )}
                </div>

                {documents.length === 0 ? (
                  canActAsOwner ? (
                    <div
                      className={`doc-dropzone${dragActive ? ' doc-dropzone--active' : ''}`}
                      onDragOver={(event) => {
                        event.preventDefault();
                        setDragActive(true);
                      }}
                      onDragLeave={() => setDragActive(false)}
                      onDrop={(event) => void handleDocumentDrop(event)}
                    >
                      <p className="doc-dropzone-title">
                        {t('documents.dropHint')}
                      </p>
                      <p className="muted doc-dropzone-types">
                        {t('documents.uploadTypes')} {'\u00b7'}{' '}
                        {t('projectDetail.maxFileSize', {
                          maxMb: MAX_UPLOAD_BYTES / (1024 * 1024),
                        })}
                      </p>
                      <button
                        type="button"
                        className="secondary"
                        disabled={uploading}
                        onClick={() => fileInputRef.current?.click()}
                      >
                        {uploading
                          ? t('common.uploading')
                          : t('documents.uploadFile')}
                      </button>
                    </div>
                  ) : (
                    <p className="muted">{t('documents.empty')}</p>
                  )
                ) : (
                  <>
                    {canActAsOwner && (
                      <div className="doc-upload-row doc-upload-row--compact">
                        <button
                          type="button"
                          className="secondary"
                          disabled={uploading}
                          onClick={() => fileInputRef.current?.click()}
                        >
                          {uploading
                            ? t('common.uploading')
                            : t('documents.uploadFile')}
                        </button>
                      </div>
                    )}
                    <div className="doc-tiles-grid">
                      {documents.map((doc) => (
                        <DocumentTile
                          key={doc.id}
                          projectId={projectId}
                          document={doc}
                          publicView={
                            (authState !== 'authenticated' && !isGuestOwner) ||
                            isAdminViewer
                          }
                          scopePackages={packagesByDocumentId.get(doc.id) ?? []}
                          insight={insightByDocumentId.get(doc.id)}
                          showDelete={showDocDelete}
                          deleting={deletingDocId === doc.id}
                          onCategoryChange={
                            showDocDelete
                              ? (next) => void handleCategoryChange(doc.id, next)
                              : undefined
                          }
                          categorySaving={categorySavingId === doc.id}
                          formatDateTime={formatDateTime}
                          onDownload={() => void handleDownload(doc)}
                          onDelete={() => void handleDeleteDocument(doc)}
                        />
                      ))}
                    </div>
                    <OrphanScopePackages packages={orphanPackages} />
                  </>
                )}
              </section>

              {isOwner && isContractProjectStatus(project.status) && (
                <div id="project-contract">
                  <ClientContractPanel
                  projectId={projectId}
                  project={project}
                    onProjectUpdated={setProject}
                  />
                </div>
              )}

              {isClaimsProjectStatus(project.status) &&
                (isOwner ||
                  (project.projectType === 'design'
                    ? isDesignerUser(me)
                    : isContractorUser(me))) && (
                  <div className="project-detail-duo">
                    <ProgressClaimsPanel
                      projectId={projectId}
                      projectStatus={project.status}
                    />
                    <DefectsPanel
                      projectId={projectId}
                      projectStatus={project.status}
                    />
                  </div>
                )}

              {!isOwner &&
                ((project.projectType === 'design' && isDesignerUser(me)) ||
                  (project.projectType !== 'design' && isContractorUser(me))) && (
                  <ContractorProjectPanel
                    projectId={projectId}
                    projectTitle={project.title}
                    projectDistrict={project.district}
                    projectDescription={project.description}
                    projectBrief={project.brief ?? null}
                    clarificationSummary={project.clarificationSummary}
                    projectType={project.projectType}
                  />
                )}

              <details className="card project-more">
                <summary className="project-more-summary">
                  {t('projectDetail.moreActions')}
                </summary>
                {isOwner && (
                  <ClientAmendments
                    project={project}
                    onUpdated={(updated) => setProject(updated)}
                  />
                )}
                {(showDelete || canManageWorkspace) && (
                  <div className="project-more-danger">
                    <h3 className="section-title">
                      {t('projectDetail.dangerZoneTitle')}
                    </h3>
                    {/* S4: hide and delete together, both as outline buttons. */}
                    {canManageWorkspace && (
                      <>
                        <p className="muted">{t('projectDetail.hideProjectHint')}</p>
                        <button
                          type="button"
                          className="secondary"
                          onClick={() => void handleToggleHidden()}
                        >
                          {project.isHidden
                            ? t('lifecycle.showAgain')
                            : t('projectDetail.hideProject')}
                        </button>
                      </>
                    )}
                    {showDelete && (
                      <>
                        <p className="muted">
                          {t('projectDetail.deleteProjectHint')}
                        </p>
                        <button
                          type="button"
                          className="danger-outline"
                          disabled={deleting}
                          onClick={() => void handleDelete()}
                        >
                          {deleting
                            ? t('common.pleaseWait')
                            : t('projectDetail.deleteProject')}
                        </button>
                      </>
                    )}
                  </div>
                )}
              </details>

            </div>

            <aside className="project-detail-sidebar">
              <div className="project-detail-sidebar-stack">
                <ProjectHeroSidebar
                  project={project}
                  estimateMidAmountThb={
                    isOwner ? (estimate?.totals.midAmount ?? null) : null
                  }
                  tags={project.tags}
                  showTags={!intakeActive && project.tags.length > 0}
                  tagsHint={
                    isOwner &&
                    isAmendableProjectStatus(project.status) &&
                    project.tags.length > 0
                      ? t('projectDetail.tagsRefreshHint')
                      : null
                  }
                />
                {canPublishTenderNow(project) && (
                  <div className="project-sidebar-publish">
                    <PublishTenderButton
                      projectId={projectId}
                      project={project}
                      className="primary project-sidebar-publish-cta"
                      onPublished={() => void loadProjectView()}
                    />
                  </div>
                )}
                {brief && <ProjectBriefCard brief={brief} compact />}
                {showLifecycle && (
                  <ProjectLifecyclePanel
                    project={project}
                    onUpdated={setProject}
                    completion={completion}
                    completionLoading={completionLoading}
                    onRequestCompletion={() => openCompletionModal('request')}
                    onConfirmCompletion={() => openCompletionModal('confirm')}
                  />
                )}
              </div>
            </aside>
          </div>
        )}

        {pageReady && !project && error && (
          <section className="card error">
            <p>{error}</p>
            {authState === 'guest' && (
              <button
                type="button"
                className="primary"
                onClick={openSignIn}
              >
                {t('header.signIn')}
              </button>
            )}
            <Link href="/" className="text-link">
              {t('bidsPage.backToProjects')}
            </Link>
          </section>
        )}

        {error && project && (
          <section className="card error">
            <pre>{error}</pre>
          </section>
        )}
      </main>

      <LoginModal
        isOpen={loginOpen}
        onClose={() => setLoginOpen(false)}
        initialMode={loginMode}
        notice={loginNotice}
        onSuccess={() => {
          void (async () => {
            await refreshSession();
            // A guest project is claimed by the effect above once the session
            // exists; this reload covers the plain sign-in case.
            await loadProjectView();
          })();
        }}
      />
      {adminInviteOpen && project && (
        <InviteFromDirectoryModal
          projectId={project.id}
          projectType={project.projectType}
          locationRegionSlug={project.locationRegionSlug}
          locationAreaSlug={project.locationAreaSlug}
          tagSlugs={project.tags.map((tag) => tag.slug)}
          variant="admin"
          onClose={() => setAdminInviteOpen(false)}
        />
      )}
      {project && (
        <CompleteProjectReviewModal
          projectId={project.id}
          mode={completeMode}
          isOpen={completeOpen}
          onClose={() => setCompleteOpen(false)}
          onCompleted={(updated) => {
            setProject(updated);
            // A request keeps the status at `active`, so the status-keyed effect
            // would not re-run: refresh the context explicitly.
            void loadCompletion();
          }}
        />
      )}
      <GuestDraftLeaveDialog
        isOpen={leavePrompt != null}
        hasEstimate={estimate != null}
        onRegister={handleGuestLeaveRegister}
        onLeave={handleGuestLeave}
        onStay={() => setLeavePrompt(null)}
      />
      {confirmDialog}
    </PageShell>
  );
}
