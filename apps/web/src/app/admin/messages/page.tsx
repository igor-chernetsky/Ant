'use client';

import { useCallback, useEffect, useState } from 'react';
import { LoginModal } from '@/components/LoginModal';
import { PageShell } from '@/components/PageShell';
import { SiteHeader } from '@/components/SiteHeader';
import { useSession } from '@/components/SessionProvider';
import { useTranslation } from '@/components/LocaleProvider';
import {
  fetchAdminConversation,
  fetchAdminConversations,
  type AdminConversationItem,
  type AdminConversationThread,
} from '@/lib/admin-messages';
import { formatDateTime } from '@/lib/projects';
import { isAdmin } from '@/lib/verification';

function partyLabel(
  name: string | null | undefined,
  email: string | null | undefined,
  fallback: string,
): string {
  return name?.trim() || email?.trim() || fallback;
}

export default function AdminMessagesPage() {
  const { t } = useTranslation();
  const { me, ready: sessionReady, refreshSession, signOut } = useSession();
  const [conversations, setConversations] = useState<AdminConversationItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [thread, setThread] = useState<AdminConversationThread | null>(null);
  const [loading, setLoading] = useState(true);
  const [threadLoading, setThreadLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await fetchAdminConversations();
      setConversations(items);
      return items;
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : t('admin.messagesLoadFailed'),
      );
      return [];
    } finally {
      setLoading(false);
    }
  }, [t]);

  const openThread = useCallback(
    async (bidId: string) => {
      setSelectedId(bidId);
      setThreadLoading(true);
      setError(null);
      try {
        const data = await fetchAdminConversation(bidId);
        setThread(data);
      } catch (err: unknown) {
        setThread(null);
        setError(
          err instanceof Error
            ? err.message
            : t('admin.messagesThreadLoadFailed'),
        );
      } finally {
        setThreadLoading(false);
      }
    },
    [t],
  );

  useEffect(() => {
    if (!sessionReady) return;
    if (!(me && isAdmin(me.roles))) {
      setLoading(false);
      return;
    }
    void loadList().then((items) => {
      if (items[0]) {
        void openThread(items[0].bidId);
      }
    });
    // Initial admin load only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionReady, me]);

  const allowed = Boolean(me && isAdmin(me.roles));

  return (
    <PageShell>
      <SiteHeader
        me={me}
        onSignIn={() => setLoginOpen(true)}
        onSignOut={() => void signOut()}
      />

      <main className="admin-messages-page">
        <section className="admin-messages-hero">
          <div>
            <h1 className="page-title">{t('admin.messagesTitle')}</h1>
            <p className="muted">{t('admin.messagesLead')}</p>
          </div>
        </section>

        {!allowed && !loading ? (
          <section className="card">
            <p className="muted">{t('admin.messagesAccessDenied')}</p>
          </section>
        ) : (
          <div className="admin-messages-layout">
            <section className="card admin-messages-list-card">
              <h2 className="section-title">{t('admin.messagesConversations')}</h2>
              {loading ? (
                <p className="muted">{t('common.loading')}</p>
              ) : conversations.length === 0 ? (
                <p className="muted">{t('admin.messagesEmpty')}</p>
              ) : (
                <ul className="admin-messages-list">
                  {conversations.map((item) => (
                    <li key={item.bidId}>
                      <button
                        type="button"
                        className={`admin-messages-item${
                          selectedId === item.bidId
                            ? ' admin-messages-item--active'
                            : ''
                        }`}
                        onClick={() => void openThread(item.bidId)}
                      >
                        <span className="admin-messages-item-title">
                          {item.projectTitle}
                        </span>
                        <span className="admin-messages-item-meta">
                          {partyLabel(
                            item.contractorName,
                            null,
                            t('admin.messagesContractor'),
                          )}
                          {' · '}
                          {item.messageCount} {t('admin.messagesCount')}
                          {item.lastMessageAt
                            ? ` · ${formatDateTime(item.lastMessageAt)}`
                            : ''}
                        </span>
                        {item.lastMessagePreview ? (
                          <span className="admin-messages-preview">
                            {item.lastMessagePreview}
                          </span>
                        ) : null}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="card admin-messages-thread-card">
              {!selectedId ? (
                <p className="muted">{t('admin.messagesPickConversation')}</p>
              ) : threadLoading ? (
                <p className="muted">{t('common.loading')}</p>
              ) : thread ? (
                <>
                  <header className="admin-messages-thread-head">
                    <h2 className="section-title">{thread.projectTitle}</h2>
                    <p className="admin-messages-thread-meta">
                      {partyLabel(
                        thread.contractorName,
                        null,
                        t('admin.messagesContractor'),
                      )}
                      {' · '}
                      {partyLabel(
                        thread.clientName,
                        thread.clientEmail,
                        t('admin.messagesClient'),
                      )}
                    </p>
                  </header>
                  {thread.messages.length === 0 ? (
                    <p className="muted">{t('admin.messagesNoMessages')}</p>
                  ) : (
                    <ol className="admin-messages-thread">
                      {thread.messages.map((message) => (
                        <li
                          key={message.id}
                          className={`admin-message admin-message--${message.authorRole}`}
                        >
                          <div className="admin-message-head">
                            <span>
                              {partyLabel(
                                message.authorName,
                                null,
                                message.authorRole === 'contractor'
                                  ? t('admin.messagesContractor')
                                  : t('admin.messagesClient'),
                              )}
                            </span>
                            <span>{formatDateTime(message.createdAt)}</span>
                          </div>
                          <p className="admin-message-body">{message.body}</p>
                        </li>
                      ))}
                    </ol>
                  )}
                </>
              ) : null}
            </section>
          </div>
        )}

        {error && <p className="form-error">{error}</p>}
      </main>

      <LoginModal
        isOpen={loginOpen}
        onClose={() => setLoginOpen(false)}
        onSuccess={() => {
          void (async () => {
            await refreshSession();
          })();
        }}
      />
    </PageShell>
  );
}
