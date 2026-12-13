import { fetchWithAuth } from './auth-client';

export interface AdminConversationItem {
  bidId: string;
  projectId: string;
  projectTitle: string;
  contractorId: string;
  contractorName: string | null;
  clientId: string | null;
  clientName: string | null;
  clientEmail: string | null;
  tenderStatus: string;
  bidStatus: string;
  messageCount: number;
  lastMessageAt: string | null;
  lastMessagePreview: string | null;
}

export interface AdminConversationMessage {
  id: string;
  authorId: string;
  authorName: string | null;
  authorRole: 'client' | 'contractor' | 'other';
  body: string;
  createdAt: string;
}

export interface AdminConversationThread {
  bidId: string;
  projectId: string;
  projectTitle: string;
  contractorId: string;
  contractorName: string | null;
  clientName: string | null;
  clientEmail: string | null;
  messages: AdminConversationMessage[];
}

export async function fetchAdminConversations(): Promise<
  AdminConversationItem[]
> {
  const response = await fetchWithAuth('/api/admin/bid-messages');
  if (!response.ok) {
    throw new Error('Failed to load conversations');
  }
  return response.json() as Promise<AdminConversationItem[]>;
}

export async function fetchAdminConversation(
  bidId: string,
): Promise<AdminConversationThread> {
  const response = await fetchWithAuth(
    `/api/admin/bid-messages/${encodeURIComponent(bidId)}`,
  );
  if (!response.ok) {
    throw new Error('Failed to load conversation');
  }
  return response.json() as Promise<AdminConversationThread>;
}
