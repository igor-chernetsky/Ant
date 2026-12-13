import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BidStatus, ClarificationMode, TenderStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ContractorProfilesService } from './contractor-profiles.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ProjectScopeSyncService } from '../projects/project-scope-sync.service';
import { BidMessageResponse, SendBidMessageDto } from './tendering.types';

const MAX_BID_MESSAGE_LENGTH = 4000;
/** Skip chat email if recipient was active in this bid within the last N ms. */
export const BID_CHAT_PRESENCE_TTL_MS = 90_000;

@Injectable()
export class BidMessagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly contractorProfiles: ContractorProfilesService,
    private readonly notifications: NotificationsService,
    private readonly scopeSync: ProjectScopeSyncService,
  ) {}

  private mapMessage(message: {
    id: string;
    bidId: string;
    authorId: string;
    body: string;
    createdAt: Date;
  }): BidMessageResponse {
    return {
      id: message.id,
      bidId: message.bidId,
      authorId: message.authorId,
      body: message.body,
      createdAt: message.createdAt.toISOString(),
    };
  }

  private async assertBidAccess(
    userId: string,
    bidId: string,
    projectId?: string,
  ) {
    const bid = await this.prisma.bid.findUnique({
      where: { id: bidId },
      include: {
        contractor: true,
        tender: { include: { project: true } },
      },
    });

    if (!bid) {
      throw new NotFoundException('Bid not found');
    }

    if (projectId && bid.tender.projectId !== projectId) {
      throw new NotFoundException('Bid not found for this project');
    }

    const isClient = bid.tender.project.clientId === userId;
    const profile = await this.contractorProfiles.getByUserId(userId);
    const isContractor = profile?.id === bid.contractorId;

    if (!isClient && !isContractor) {
      throw new ForbiddenException('Access denied');
    }

    return { bid, isClient };
  }

  private async isUserViewingBidChat(
    userId: string,
    bidId: string,
  ): Promise<boolean> {
    const presence = await this.prisma.bidChatPresence.findUnique({
      where: { userId_bidId: { userId, bidId } },
    });
    if (!presence) return false;
    return Date.now() - presence.lastSeenAt.getTime() < BID_CHAT_PRESENCE_TTL_MS;
  }

  async touchPresence(
    userId: string,
    bidId: string,
    projectId?: string,
  ): Promise<void> {
    await this.assertBidAccess(userId, bidId, projectId);
    await this.prisma.bidChatPresence.upsert({
      where: { userId_bidId: { userId, bidId } },
      create: { userId, bidId, lastSeenAt: new Date() },
      update: { lastSeenAt: new Date() },
    });
  }

  async listMessages(
    userId: string,
    bidId: string,
    projectId?: string,
  ): Promise<BidMessageResponse[]> {
    await this.touchPresence(userId, bidId, projectId);

    const messages = await this.prisma.bidMessage.findMany({
      where: { bidId },
      orderBy: { createdAt: 'asc' },
    });

    return messages.map((message) => this.mapMessage(message));
  }

  async sendMessage(
    userId: string,
    bidId: string,
    dto: SendBidMessageDto,
    projectId?: string,
  ): Promise<BidMessageResponse> {
    const { bid, isClient } = await this.assertBidAccess(userId, bidId, projectId);

    if (!isClient) {
      const profile = await this.contractorProfiles.requireByUserId(userId);
      this.contractorProfiles.assertVerified(profile);
    }

    if (bid.tender.project.clarificationMode === ClarificationMode.structured_qa) {
      const postAwardChat =
        bid.status === BidStatus.selected &&
        bid.tender.status === TenderStatus.awarded;
      if (!postAwardChat) {
        throw new BadRequestException(
          'This project uses structured clarification questions instead of chat',
        );
      }
    }

    const body = dto.body?.trim();
    if (!body) {
      throw new BadRequestException('Message cannot be empty');
    }
    if (body.length > MAX_BID_MESSAGE_LENGTH) {
      throw new BadRequestException(
        `Message must be at most ${MAX_BID_MESSAGE_LENGTH} characters`,
      );
    }

    const message = await this.prisma.bidMessage.create({
      data: { bidId, authorId: userId, body },
    });

    await this.touchPresence(userId, bidId, projectId);

    if (isClient) {
      this.scopeSync.dispatch(
        bid.tender.projectId,
        this.scopeSync.buildClientChatUpdate(body),
      );
    }

    const recipientRole = isClient ? 'contractor' : 'client';
    const recipientUserId = isClient
      ? bid.contractor.userId
      : bid.tender.project.clientId;

    // A guest project has no client side to notify until it is claimed.
    if (recipientUserId) {
      const recipientViewing = await this.isUserViewingBidChat(
        recipientUserId,
        bidId,
      );

      if (!recipientViewing) {
        this.notifications.dispatch(
          this.notifications.notifyBidMessage({
            recipientUserId,
            recipientRole,
            projectId: bid.tender.projectId,
            projectTitle: bid.tender.project.title,
            preview: body,
            messageId: message.id,
          }),
        );
      }
    }

    return this.mapMessage(message);
  }

  /**
   * Admin read-only listing: every bid that has at least one message, most recent
   * conversation first. The admin can read the thread, not write to it.
   */
  async listConversationsForAdmin() {
    const bids = await this.prisma.bid.findMany({
      where: { messages: { some: {} } },
      include: {
        contractor: { select: { id: true, companyName: true } },
        tender: {
          include: {
            project: {
              select: {
                id: true,
                title: true,
                clientId: true,
                client: { select: { email: true, displayName: true } },
              },
            },
          },
        },
        messages: { orderBy: { createdAt: 'desc' }, take: 1 },
        _count: { select: { messages: true } },
      },
    });

    const conversations = bids.map((bid) => {
      const project = bid.tender.project;
      const last = bid.messages[0] ?? null;
      return {
        bidId: bid.id,
        projectId: project.id,
        projectTitle: project.title,
        contractorId: bid.contractor.id,
        contractorName: bid.contractor.companyName?.trim() || null,
        clientId: project.clientId,
        clientName: project.client?.displayName?.trim() || null,
        clientEmail: project.client?.email ?? null,
        tenderStatus: bid.tender.status,
        bidStatus: bid.status,
        messageCount: bid._count.messages,
        lastMessageAt: last ? last.createdAt.toISOString() : null,
        lastMessagePreview: last ? last.body.slice(0, 160) : null,
      };
    });

    return conversations.sort((a, b) =>
      (b.lastMessageAt ?? '').localeCompare(a.lastMessageAt ?? ''),
    );
  }

  /** Admin read-only thread for one bid, with author names and roles. */
  async listMessagesForAdmin(bidId: string) {
    const bid = await this.prisma.bid.findUnique({
      where: { id: bidId },
      include: {
        contractor: {
          select: { id: true, companyName: true, userId: true },
        },
        tender: {
          include: {
            project: {
              select: {
                id: true,
                title: true,
                clientId: true,
                client: { select: { email: true, displayName: true } },
              },
            },
          },
        },
      },
    });
    if (!bid) {
      throw new NotFoundException('Bid not found');
    }

    const messages = await this.prisma.bidMessage.findMany({
      where: { bidId },
      orderBy: { createdAt: 'asc' },
      include: {
        author: { select: { id: true, displayName: true, email: true } },
      },
    });

    const project = bid.tender.project;
    const contractorUserId = bid.contractor.userId;
    const clientId = project.clientId;

    return {
      bidId: bid.id,
      projectId: project.id,
      projectTitle: project.title,
      contractorId: bid.contractor.id,
      contractorName: bid.contractor.companyName?.trim() || null,
      clientName: project.client?.displayName?.trim() || null,
      clientEmail: project.client?.email ?? null,
      messages: messages.map((message) => ({
        id: message.id,
        authorId: message.authorId,
        authorName:
          message.author.displayName?.trim() || message.author.email || null,
        authorRole:
          message.authorId === clientId
            ? 'client'
            : message.authorId === contractorUserId
              ? 'contractor'
              : 'other',
        body: message.body,
        createdAt: message.createdAt.toISOString(),
      })),
    };
  }
}
