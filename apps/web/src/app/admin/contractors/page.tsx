'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { LoginModal } from '@/components/LoginModal';
import { useTranslation } from '@/components/LocaleProvider';
import { PageShell } from '@/components/PageShell';
import { SiteHeader } from '@/components/SiteHeader';
import { useSession } from '@/components/SessionProvider';
import { useAppFormatters } from '@/hooks/useAppFormatters';
import { useConfirmDialog } from '@/hooks/useConfirmDialog';
import {
  approveAdminContractor,
  deleteAdminContractor,
  fetchAdminContractor,
  fetchAdminContractors,
  getAdminContractorDocumentUrl,
  isAdmin,
  rejectAdminContractor,
  syncAdminSupplyRoles,
  type AdminContractorDetail,
  type AdminContractorListItem,
  type AdminContractorTrade,
  type ContractorVerificationStatus,
  type SupplyProfileKind,
} from '@/lib/verification';
import { startImpersonation } from '@/lib/impersonation';

type FilterKey = ContractorVerificationStatus | '' | 'new_contractor';

export default function AdminContractorsPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { formatVerificationStatus, formatDocumentCategory } = useAppFormatters();
  const { me, ready: sessionReady, refreshSession, signOut } = useSession();
  const [ready, setReady] = useState(false);
  const [filter, setFilter] = useState<FilterKey>('awaiting_review');
  const [list, setList] = useState<AdminContractorListItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminContractorDetail | null>(null);
  const [rejectComment, setRejectComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const { confirm, dialog: confirmDialog } = useConfirmDialog();
  const [imagePreviews, setImagePreviews] = useState<Record<string, string>>(
    {},
  );

  const statusFilters: Array<{
    value: FilterKey;
    labelKey: string;
  }> = [
    { value: 'awaiting_review', labelKey: 'admin.filterAwaitingReview' },
    { value: 'new_contractor', labelKey: 'admin.filterNewContractor' },
    { value: 'verified', labelKey: 'admin.filterVerified' },
    { value: 'rejected', labelKey: 'admin.filterRejected' },
    { value: '', labelKey: 'admin.filterAll' },
  ];

  const statusQuery = filter === 'new_contractor' ? 'pending' : filter || undefined;

  const loadList = useCallback(async () => {
    const items = await fetchAdminContractors(statusQuery, {
      includeNoProfile: filter === 'new_contractor',
    });
    setList(items);
  }, [statusQuery, filter]);

  useEffect(() => {
    if (!sessionReady) return;
    setReady(true);
    if (me && isAdmin(me.roles)) {
      void loadList().catch((err: unknown) => {
        setError(err instanceof Error ? err.message : t('common.loadFailed'));
      });
    }
  }, [sessionReady, me, loadList, t]);

  useEffect(() => {
    if (!ready || !me || !isAdmin(me.roles)) return;
    void loadList().catch((err: unknown) => {
      setError(err instanceof Error ? err.message : t('admin.loadListFailed'));
    });
  }, [ready, me, loadList, t]);

  const filteredList = useMemo(() => {
    if (filter !== 'new_contractor') return list;
    return list.filter(
      (item) =>
        item.verificationStatus === 'pending' ||
        item.verificationStatus === 'no_profile',
    );
  }, [filter, list]);

  const hasDesigners = filteredList.some((item) => item.kind === 'designer');

  /** Regions/areas the company covers, in the order it selected them. */
  const locationLabels = useMemo(
    () =>
      (detail?.serviceLocations ?? [])
        .map((location) => location.label)
        .filter(Boolean),
    [detail],
  );

  /** Trades the company selected, grouped by trade group for readability. */
  const tradeGroups = useMemo(() => {
    const groups = new Map<string, AdminContractorTrade[]>();
    for (const trade of detail?.trades ?? []) {
      const key = trade.groupLabel ?? '';
      const existing = groups.get(key);
      if (existing) {
        existing.push(trade);
      } else {
        groups.set(key, [trade]);
      }
    }
    return [...groups.entries()].map(([groupLabel, items]) => ({
      groupLabel,
      items,
    }));
  }, [detail]);

  const formatRoleLabel = (kind: SupplyProfileKind) =>
    kind === 'designer'
      ? t('admin.directoryKindDesigner')
      : t('admin.directoryKindContractor');

  const isImageDocument = (contentType: string) =>
    contentType.toLowerCase().startsWith('image/');

  const openDetail = async (contractorId: string) => {
    setBusy(true);
    setError(null);
    setRejectComment('');
    setImagePreviews({});
    try {
      const data = await fetchAdminContractor(contractorId);
      setDetail(data);
      setSelectedId(contractorId);

      const imageDocs = data.documents.filter(
        (doc) =>
          doc.status === 'uploaded' && isImageDocument(doc.contentType),
      );
      if (imageDocs.length > 0) {
        const entries = await Promise.all(
          imageDocs.map(async (doc) => {
            try {
              const { downloadUrl } = await getAdminContractorDocumentUrl(
                contractorId,
                doc.id,
              );
              return [doc.id, downloadUrl] as const;
            } catch {
              return null;
            }
          }),
        );
        const next: Record<string, string> = {};
        for (const entry of entries) {
          if (entry) next[entry[0]] = entry[1];
        }
        setImagePreviews(next);
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : t('admin.loadDetailsFailed'),
      );
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (selectedId && !filteredList.some((item) => item.id === selectedId)) {
      setSelectedId(null);
      setDetail(null);
      setImagePreviews({});
      return;
    }
    if (!selectedId && filteredList.length > 0) {
      void openDetail(filteredList[0].id);
    }
  }, [filteredList, selectedId]);

  const handleApprove = async () => {
    if (!selectedId) return;
    setBusy(true);
    setError(null);
    try {
      await approveAdminContractor(selectedId);
      await loadList();
      await openDetail(selectedId);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('admin.approveFailed'));
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    if (!selectedId) return;
    setBusy(true);
    setError(null);
    try {
      await rejectAdminContractor(selectedId, rejectComment);
      await loadList();
      await openDetail(selectedId);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t('admin.rejectFailed'));
    } finally {
      setBusy(false);
    }
  };

  /** Soft-delete the account: the profile is kept, the identity is removed. */
  const handleDelete = async () => {
    if (!detail) return;
    const label =
      detail.companyName ?? detail.displayName ?? detail.email ?? detail.id;
    const confirmed = await confirm({
      title: t('admin.deleteUserConfirmTitle'),
      message: t('admin.deleteUserConfirmBody', { name: label }),
      confirmLabel: t('admin.deleteUserConfirmAction'),
      tone: 'danger',
    });
    if (!confirmed) return;

    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await deleteAdminContractor(detail.id);
      setNotice(
        result.keycloakRemoved
          ? t('admin.deleteUserDone')
          : t('admin.deleteUserKeycloakPending'),
      );
      setDetail(null);
      setSelectedId(null);
      setImagePreviews({});
      await loadList();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : t('admin.deleteUserFailed'),
      );
    } finally {
      setBusy(false);
    }
  };

  /** Open the contractor's workspace read-only, as them. */
  const handleViewAs = async () => {
    if (!detail) return;
    setBusy(true);
    setError(null);
    try {
      await startImpersonation(detail.userId);
      router.push('/projects');
      router.refresh();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : t('admin.viewAsUserFailed'),
      );
      setBusy(false);
    }
  };

  /** Grant the realm role to supply profiles created before it was required. */
  const handleSyncRoles = async () => {
    const confirmed = await confirm({
      title: t('admin.syncRolesConfirmTitle'),
      message: t('admin.syncRolesConfirmBody'),
      confirmLabel: t('admin.syncRolesConfirmAction'),
    });
    if (!confirmed) return;

    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await syncAdminSupplyRoles();
      setNotice(
        t('admin.syncRolesDone', {
          granted: String(result.granted.length),
          skipped: String(result.skipped.length),
          failed: String(result.failed.length),
        }),
      );
      await loadList();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : t('admin.syncRolesFailed'),
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDocOpen = async (documentId: string) => {    if (!selectedId) return;
    try {
      const { downloadUrl } = await getAdminContractorDocumentUrl(
        selectedId,
        documentId,
      );
      window.open(downloadUrl, '_blank', 'noopener,noreferrer');
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : t('admin.openDocumentFailed'),
      );
    }
  };

  const handleLogout = async () => {
    await signOut();
    setList([]);
    setDetail(null);
    setImagePreviews({});
  };

  return (
    <PageShell>
      <SiteHeader
        me={me}
        onSignIn={() => setLoginOpen(true)}
        onSignOut={handleLogout}
      />

      <main className="admin-verification-page">
        <section className="admin-verification-hero">
          <div>
            <h1 className="page-title">{t('admin.verificationTitle')}</h1>
            <p className="muted">{t('admin.verificationLead')}</p>
          </div>
          {ready && me && isAdmin(me.roles) ? (
            <p className="admin-verification-count">
              {t('admin.projectsTableLoaded', {
                count: String(filteredList.length),
                total: String(filteredList.length),
              })}
            </p>
          ) : null}
        </section>

        {!ready && (
          <section className="card">
            <p className="muted">{t('common.loading')}</p>
          </section>
        )}

        {ready && !me && (
          <section className="card cta">
            <p>{t('admin.signInPrompt')}</p>
            <button type="button" className="primary" onClick={() => setLoginOpen(true)}>
              {t('header.signIn')}
            </button>
          </section>
        )}

        {ready && me && !isAdmin(me.roles) && (
          <section className="card error">
            <p>{t('admin.roleRequired')}</p>
            <Link href="/" className="text-link">
              {t('common.backToHome')}
            </Link>
          </section>
        )}

        {ready && me && isAdmin(me.roles) && (
          <section className="admin-verification-layout">
            <section className="card admin-verification-sidebar">
              <div className="admin-sidebar-tools">
                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={() => void handleSyncRoles()}
                >
                  {t('admin.syncRolesAction')}
                </button>
              </div>
              {notice ? <p className="admin-role-notice">{notice}</p> : null}
              <div
                className="admin-filter-bar"
                role="group"
                aria-label={t('admin.filterAll')}
              >
                {statusFilters.map((item) => (
                  <button
                    key={item.labelKey}
                    type="button"
                    className={
                      filter === item.value
                        ? 'admin-filter-chip admin-filter-chip-active'
                        : 'admin-filter-chip'
                    }
                    aria-pressed={filter === item.value}
                    onClick={() => setFilter(item.value)}
                  >
                    {t(item.labelKey)}
                  </button>
                ))}
              </div>

              {filteredList.length === 0 ? (
                <p className="muted">{t('admin.noContractors')}</p>
              ) : (
                <ul className="admin-contractor-list">
                  {filteredList.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        className={`admin-contractor-row${
                          selectedId === item.id ? ' admin-contractor-row--active' : ''
                        }`}
                        onClick={() => void openDetail(item.id)}
                      >
                        <div className="admin-contractor-row-main">
                          <div className="admin-contractor-row-top">
                            <strong>
                              {item.companyName ?? item.displayName ?? item.email}
                            </strong>
                            <span className="status-pill">
                              {formatVerificationStatus(item.verificationStatus)}
                            </span>
                          </div>
                          <p className="muted doc-meta">
                            {item.email ?? t('common.dash')} ·{' '}
                            {item.regionCode ?? t('common.dash')} · {item.documentCount}{' '}
                            {t('common.docs')}
                          </p>
                          {hasDesigners ? (
                            <div className="admin-contractor-role-row">
                              <span
                                className={`admin-role-pill admin-role-pill--${item.kind}`}
                              >
                                {formatRoleLabel(item.kind)}
                              </span>
                            </div>
                          ) : null}
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card admin-verification-detail">
              {error && <p className="form-error">{error}</p>}
              {!detail ? (
                <div className="admin-verification-empty">
                  <p className="muted">{t('admin.selectContractorPrompt')}</p>
                </div>
              ) : (
                <>
                  <div className="admin-verification-detail-header">
                    <div>
                      <h2 className="section-title">{t('admin.contractorDetails')}</h2>
                      <div className="admin-verification-name-row">
                        <strong className="admin-verification-name">
                          {detail.companyName ?? detail.displayName ?? detail.email}
                        </strong>
                        <span
                          className={`admin-role-pill admin-role-pill--${detail.kind}`}
                        >
                          {formatRoleLabel(detail.kind)}
                        </span>
                      </div>
                    </div>
                    <span className="status-pill">
                      {formatVerificationStatus(detail.verificationStatus)}
                    </span>
                  </div>

                  <dl className="meta-grid admin-verification-meta-grid">
                    <div>
                      <dt>{t('common.name')}</dt>
                      <dd>{detail.displayName ?? t('common.dash')}</dd>
                    </div>
                    <div>
                      <dt>{t('common.email')}</dt>
                      <dd>{detail.email ?? t('common.dash')}</dd>
                    </div>
                    <div>
                      <dt>{t('common.company')}</dt>
                      <dd>{detail.companyName ?? t('common.dash')}</dd>
                    </div>
                    <div>
                      <dt>{t('common.phone')}</dt>
                      <dd>{detail.phone?.trim() ? detail.phone : t('common.dash')}</dd>
                    </div>
                    <div>
                      <dt>{t('contractor.taxIdLabel')}</dt>
                      <dd>
                        {detail.taxId?.trim() ? detail.taxId : t('common.dash')}
                      </dd>
                    </div>
                    <div>
                      <dt>{t('location.serviceAreas')}</dt>
                      <dd>
                        {locationLabels.length > 0
                          ? locationLabels.join(' · ')
                          : t('common.dash')}
                      </dd>
                    </div>
                    <div>
                      <dt>{t('contractor.preferredContactLabel')}</dt>
                      <dd>
                        {detail.preferredContactMethods?.length
                          ? detail.preferredContactMethods
                              .map((method) =>
                                t(`contractor.contactMethod_${method}`),
                              )
                              .join(', ')
                          : t('common.dash')}
                      </dd>
                    </div>
                    <div>
                      <dt>{t('contractor.bankNameLabel')}</dt>
                      <dd>
                        {detail.bankName?.trim() ? detail.bankName : t('common.dash')}
                      </dd>
                    </div>
                    <div>
                      <dt>{t('contractor.bankAccountLabel')}</dt>
                      <dd>
                        {detail.bankAccount?.trim()
                          ? detail.bankAccount
                          : t('common.dash')}
                      </dd>
                    </div>
                    <div>
                      <dt>{t('common.requested')}</dt>
                      <dd>
                        {detail.verificationRequestedAt
                          ? new Date(detail.verificationRequestedAt).toLocaleString()
                          : t('common.dash')}
                      </dd>
                    </div>
                  </dl>

                  <h3 className="tag-section-label">
                    {t('admin.tradesRequested')}
                  </h3>
                  {tradeGroups.length === 0 ? (
                    <p className="muted">{t('admin.noTrades')}</p>
                  ) : (
                    <div className="admin-trade-groups">
                      {tradeGroups.map((group) => (
                        <div
                          key={group.groupLabel || 'ungrouped'}
                          className="admin-trade-group"
                        >
                          <p className="muted admin-trade-group-label">
                            {group.groupLabel || t('admin.tradesOtherGroup')}
                          </p>
                          <ul className="admin-trade-chip-list">
                            {group.items.map((trade) => (
                              <li
                                key={trade.slug}
                                className="admin-trade-chip"
                                title={trade.slug}
                              >
                                {trade.label}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  )}

                  {!detail.hasProfile ? (
                    <p className="admin-no-profile-hint muted">{t('admin.noProfileHint')}</p>
                  ) : null}

                  <h3 className="tag-section-label">{t('admin.documents')}</h3>
                  {detail.documents.length === 0 ? (
                    <p className="muted">{t('admin.noDocuments')}</p>
                  ) : (
                    <ul className="admin-verification-doc-list">
                      {detail.documents.map((doc) => {
                        const previewUrl = imagePreviews[doc.id];
                        const showPreview =
                          isImageDocument(doc.contentType) && Boolean(previewUrl);
                        return (
                          <li key={doc.id} className="admin-verification-doc-item">
                            {showPreview ? (
                              <button
                                type="button"
                                className="admin-verification-doc-preview"
                                onClick={() => void handleDocOpen(doc.id)}
                                aria-label={doc.originalName}
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={previewUrl}
                                  alt={doc.originalName}
                                  loading="lazy"
                                />
                              </button>
                            ) : null}
                            <div className="admin-verification-doc-meta">
                              <button
                                type="button"
                                className="doc-link"
                                onClick={() => void handleDocOpen(doc.id)}
                              >
                                {doc.originalName}
                              </button>
                              <p className="muted doc-meta">
                                {formatDocumentCategory(doc.category)}
                              </p>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {detail.hasProfile && detail.verificationStatus === 'awaiting_review' && (
                    <div className="admin-review-actions">
                      <button
                        type="button"
                        className="primary"
                        disabled={busy}
                        onClick={() => void handleApprove()}
                      >
                        {t('admin.approve')}
                      </button>
                      <label className="admin-reject-field">
                        {t('admin.rejectionComment')}
                        <textarea
                          rows={4}
                          value={rejectComment}
                          onChange={(e) => setRejectComment(e.target.value)}
                          placeholder={t('admin.rejectionPlaceholder')}
                        />
                      </label>
                      <button
                        type="button"
                        className="danger"
                        disabled={busy || rejectComment.trim().length < 3}
                        onClick={() => void handleReject()}
                      >
                        {t('admin.reject')}
                      </button>
                    </div>
                  )}

                  <div className="admin-review-actions admin-account-actions">
                    <p className="muted doc-hint">
                      {t('admin.deleteUserHint')}
                    </p>
                    <button
                      type="button"
                      className="secondary"
                      disabled={busy}
                      onClick={() => void handleViewAs()}
                    >
                      {t('admin.viewAsUser')}
                    </button>
                    <button
                      type="button"
                      className="danger"
                      disabled={busy}
                      onClick={() => void handleDelete()}
                    >
                      {t('admin.deleteUserAction')}
                    </button>
                  </div>
                </>
              )}
            </section>
          </section>
        )}
      </main>

      <LoginModal
        isOpen={loginOpen}
        onClose={() => setLoginOpen(false)}
        onSuccess={() => {
          void (async () => {
            const session = await refreshSession();
            if (session && isAdmin(session.roles)) {
              await loadList();
            }
          })();
        }}
      />

      {confirmDialog}
    </PageShell>
  );
}
