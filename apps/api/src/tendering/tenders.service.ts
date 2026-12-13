import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Bid,
  BidStatus,
  BidWithdrawalReason,
  ClarificationMode,
  ContractStatus,
  ContractorProfile,
  ContractorVerificationStatus,
  Prisma,
  ProjectStatus,
  ProjectType,
  Tender,
  TenderStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { BidMessagesService } from './bid-messages.service';
import { ContractorProfilesService } from './contractor-profiles.service';
import { TenderAutoCloseService } from './tender-auto-close.service';
import { TenderMatchingService } from './tender-matching.service';
import { TenderClarificationsService } from './tender-clarifications.service';
import {
  DefaultCostBreakdownService,
  itemsMatch,
} from './default-cost-breakdown.service';
import { ProjectsService } from '../projects/projects.service';
import type { ProjectBriefV1 } from '../projects/project-brief';
import { inferPropertyOwnershipForm } from '../projects/discover-filters';
import {
  calendarDaysBetween,
  inferContractPeriodMonths,
  inferWorksFinishDate,
  inferWorksStartDate,
  monthsFromDurationDays,
} from './contract-terms-inference';
import {
  DEFAULT_PROPERTY_OWNERSHIP,
  DEFAULT_RETENTION_RELEASE_NOTES,
} from './contract-terms.defaults';
import { normalizeContractTerms, missingEmployerLegalFields, missingSupplyLegalFields, missingWorksScheduleFields } from './commercial-proposal.template';
import { ContractsService } from './contracts.service';
import { assertBidPricing } from './bid-breakdown.util';
import {
  buildStoredCostAdjustments,
} from './bid-cost-adjustments.util';
import {
  isApplicationsDeadlinePassed,
  resolveApplicationsCloseAt,
} from './tender-deadline';
import { ProjectLocalizationService } from '../localization/project-localization.service';
import type { SupportedLocale } from '../users/locale.types';
import {
  BID_WITHDRAWAL_REASON_CODES,
  BidResponse,
  BidTermsV1,
  BidWithdrawalReasonCode,
  DefaultCostBreakdownItem,
  MAX_BID_APPROACH_LENGTH,
  MAX_BID_LINE_ITEMS,
  MAX_BID_NOTES_LENGTH,
  MAX_BID_SCOPE_LENGTH,
  MAX_BID_SPECIAL_CONDITIONS_LENGTH,
  PublishTenderDto,
  SubmitBidDto,
  UpdateBidContractTermsDto,
  UpdateTenderDeadlineDto,
  TenderPublishPreview,
  TenderResponse,
  ContractorApplicationItem,
  BidContractTerms,
  ContractorCoveragePreview,
  WithdrawBidDto,
} from './tendering.types';

type TenderWithRelations = Tender & {
  bids: Array<
    Bid & {
      contractor: ContractorProfile;
    }
  >;
};

@Injectable()
export class TendersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly matching: TenderMatchingService,
    private readonly contractorProfiles: ContractorProfilesService,
    private readonly autoClose: TenderAutoCloseService,
    private readonly bidMessages: BidMessagesService,
    private readonly notifications: NotificationsService,
    private readonly clarifications: TenderClarificationsService,
    private readonly costBreakdown: DefaultCostBreakdownService,
    private readonly projectsService: ProjectsService,
    private readonly contracts: ContractsService,
    private readonly projectLocalization: ProjectLocalizationService,
  ) {}

  private mapBid(
    bid: Bid & { contractor: ContractorProfile },
    contractorProposalCount = bid.status === BidStatus.submitted ? 1 : 0,
  ): BidResponse {
    return {
      id: bid.id,
      tenderId: bid.tenderId,
      contractorId: bid.contractorId,
      companyName: bid.contractor.companyName,
      status: bid.status,
      contenderNumber: bid.contenderNumber,
      enrolledAt: bid.enrolledAt?.toISOString() ?? null,
      amount: bid.amount?.toString() ?? null,
      durationDays: bid.durationDays,
      terms: (bid.termsJson as BidTermsV1 | null) ?? null,
      submittedAt: bid.submittedAt?.toISOString() ?? null,
      withdrawalReason: bid.withdrawalReason ?? null,
      withdrawalNote: bid.withdrawalNote ?? null,
      withdrawnAt: bid.withdrawnAt?.toISOString() ?? null,
      contractorProposalCount,
    };
  }

  private async attachContractorProposalCounts(
    bids: BidResponse[],
  ): Promise<BidResponse[]> {
    if (bids.length === 0) {
      return bids;
    }

    const grouped = await this.prisma.bidOffer.groupBy({
      by: ['bidId'],
      where: {
        bidId: { in: bids.map((bid) => bid.id) },
        authorRole: 'contractor',
      },
      _count: { _all: true },
    });
    const countByBidId = new Map(
      grouped.map((row) => [row.bidId, row._count._all]),
    );

    return bids.map((bid) => ({
      ...bid,
      contractorProposalCount:
        countByBidId.get(bid.id) ??
        (bid.status === BidStatus.submitted ? 1 : 0),
    }));
  }

  private async localizeBidResponse(
    projectId: string,
    bid: BidResponse,
    locale: SupportedLocale,
  ): Promise<BidResponse> {
    if (!bid.terms) {
      return bid;
    }
    return {
      ...bid,
      terms: await this.projectLocalization.localizeBidTermsForViewer(
        projectId,
        `bid.${bid.id}`,
        bid.terms,
        locale,
      ),
    };
  }

  private mapTender(
    tender: TenderWithRelations,
    projectContractTerms: BidContractTerms = {},
  ): TenderResponse {
    const bids = tender.bids
      .filter(
        (b) =>
          b.status !== BidStatus.withdrawn || b.withdrawalReason != null,
      )
      .map((b) => this.mapBid(b));

    return {
      id: tender.id,
      projectId: tender.projectId,
      status: tender.status,
      currency: tender.currency,
      minBids: tender.minBids,
      opensAt: tender.opensAt?.toISOString() ?? null,
      closesAt: tender.closesAt?.toISOString() ?? null,
      noApplicationsDeadline: tender.closesAt == null,
      applicationsDeadlinePassed: isApplicationsDeadlinePassed(tender.closesAt),
      awardedBidId: tender.awardedBidId,
      bids,
      applicationCount: bids.filter((b) => b.status !== BidStatus.withdrawn)
        .length,
      submittedBidCount: bids.filter((b) => b.status === BidStatus.submitted)
        .length,
      defaultCostBreakdown: this.costBreakdown.parseStored(
        tender.defaultCostBreakdown,
      ),
      projectContractTerms,
      createdAt: tender.createdAt.toISOString(),
      updatedAt: tender.updatedAt.toISOString(),
    };
  }

  private assertWithinApplicationsDeadline(tender: Tender): void {
    if (tender.status === TenderStatus.draft) {
      return;
    }
    if (isApplicationsDeadlinePassed(tender.closesAt)) {
      throw new BadRequestException('Application deadline has passed');
    }
  }

  async hasActiveParticipation(
    userId: string,
    projectId: string,
  ): Promise<boolean> {
    const profile = await this.contractorProfiles.getByUserId(userId);
    if (!profile) {
      return false;
    }

    const tender = await this.prisma.tender.findUnique({
      where: { projectId },
      select: {
        bids: {
          where: {
            contractorId: profile.id,
            status: { not: BidStatus.withdrawn },
          },
          select: { id: true },
          take: 1,
        },
      },
    });

    return Boolean(tender?.bids.length);
  }

  private includeTenderRelations() {
    return {
      bids: {
        include: { contractor: true },
        orderBy: { submittedAt: 'desc' as const },
      },
    };
  }

  /** Re-open tenders that were closed without any submitted proposals. */
  private async reconcileDormantTender(tenderId: string): Promise<void> {
    const tender = await this.prisma.tender.findUnique({
      where: { id: tenderId },
      include: {
        bids: {
          where: { status: BidStatus.submitted },
          select: { id: true },
        },
      },
    });
    if (!tender) {
      return;
    }

    const hasSubmittedBids = tender.bids.length > 0;

    if (tender.status === TenderStatus.closed && !hasSubmittedBids) {
      await this.prisma.tender.update({
        where: { id: tenderId },
        data: { status: TenderStatus.open },
      });
    }
  }

  private async loadTender(tenderId: string): Promise<TenderWithRelations> {
    await this.reconcileDormantTender(tenderId);
    await this.autoClose.closeTenderIfExpired(tenderId);

    const tender = await this.prisma.tender.findUnique({
      where: { id: tenderId },
      include: this.includeTenderRelations(),
    });
    if (!tender) {
      throw new NotFoundException('Tender not found');
    }
    return tender;
  }

  private async assertProjectOwner(
    projectId: string,
    clientId: string,
    isAdmin = false,
  ) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
    });
    if (!project) {
      throw new NotFoundException('Project not found');
    }
    // A platform admin may read another client's project; owner-only actions are
    // still guarded by their own endpoints.
    if (!isAdmin && project.clientId !== clientId) {
      throw new ForbiddenException('Access denied');
    }
    return project;
  }

  async getForProject(
    clientId: string,
    projectId: string,
    locale: SupportedLocale = 'en',
    options?: { isAdmin?: boolean },
  ): Promise<TenderResponse | null> {
    const isAdmin = options?.isAdmin === true;
    const project = await this.assertProjectOwner(projectId, clientId, isAdmin);

    const tender = await this.prisma.tender.findUnique({
      where: { projectId },
      select: { id: true },
    });

    if (!tender) {
      // Only the owner triggers tender creation by opening the page; an admin is a
      // read-only viewer and must not spawn a tender just by looking.
      if (!isAdmin && (
        project.status === ProjectStatus.in_tender ||
        project.status === ProjectStatus.clarification
      )) {
        return this.createTender(clientId, projectId);
      }
      return null;
    }

    const mapped = this.mapTender(
      await this.loadTender(tender.id),
      this.resolveProjectContractTerms(project),
    );

    mapped.bids = await this.attachContractorProposalCounts(mapped.bids);

    mapped.bids = await Promise.all(
      mapped.bids.map((bid) =>
        this.localizeBidResponse(projectId, bid, locale),
      ),
    );

    // Localize the shared cost-breakdown rows too, otherwise their trade names
    // stay in the project language and no longer match the localized bid rows.
    mapped.defaultCostBreakdown =
      await this.projectLocalization.localizeCostBreakdownForViewer(
        projectId,
        mapped.defaultCostBreakdown,
        locale,
        project.sourceLocale,
      );

    return mapped;
  }

  private resolveProjectContractTerms(project: {
    title: string;
    description: string | null;
    district: string | null;
    scopeSummary: string | null;
    briefJson: unknown;
    tenderContractTermsJson: unknown;
  }): BidContractTerms {
    const scopeSummary =
      project.scopeSummary?.trim() ||
      project.description?.trim() ||
      `Construction works for ${project.title}`;

    const storedTerms = this.parseProjectContractTerms(
      project.tenderContractTermsJson,
    );

    const contractTerms: BidContractTerms =
      normalizeContractTerms({
        retentionPercent: 10,
        retentionLimitPercent: 10,
        defectNotificationMonths: 24,
        advancePaymentPercent: 0,
        ...storedTerms,
        siteAddress: storedTerms.siteAddress ?? project.district ?? undefined,
        subjectOfContract:
          storedTerms.subjectOfContract ?? scopeSummary ?? undefined,
        propertyOwnership:
          storedTerms.propertyOwnership?.trim() || DEFAULT_PROPERTY_OWNERSHIP,
        retentionReleaseNotes:
          storedTerms.retentionReleaseNotes?.trim() ||
          DEFAULT_RETENTION_RELEASE_NOTES,
      }) ?? {
        retentionPercent: 10,
        retentionLimitPercent: 10,
        defectNotificationMonths: 24,
        advancePaymentPercent: 0,
        propertyOwnership: DEFAULT_PROPERTY_OWNERSHIP,
        retentionReleaseNotes: DEFAULT_RETENTION_RELEASE_NOTES,
        siteAddress: project.district ?? undefined,
        subjectOfContract: scopeSummary,
      };

    const brief = (project.briefJson ?? null) as ProjectBriefV1 | null;
    const worksStartDate =
      contractTerms.worksStartDate?.trim() || inferWorksStartDate(brief);
    const contractPeriodMonths =
      contractTerms.contractPeriodMonths ??
      inferContractPeriodMonths({ brief });
    const worksFinishDate =
      contractTerms.worksFinishDate?.trim() ||
      inferWorksFinishDate({
        worksStartDate,
        contractPeriodMonths,
      });
    const periodDays = calendarDaysBetween(worksStartDate, worksFinishDate);
    return {
      ...contractTerms,
      worksStartDate,
      worksFinishDate,
      contractPeriodMonths:
        periodDays != null
          ? monthsFromDurationDays(periodDays)
          : contractPeriodMonths,
    };
  }

  async getPublishPreview(
    clientId: string,
    projectId: string,
  ): Promise<TenderPublishPreview> {
    const project = await this.assertProjectOwner(projectId, clientId);
    const tender = await this.prisma.tender.findUnique({
      where: { projectId },
      include: {
        bids: {
          where: { status: { not: BidStatus.withdrawn } },
          select: { id: true },
        },
      },
    });

    const defaultCostBreakdown = tender
      ? await this.costBreakdown.resolveForTender(
          tender.id,
          projectId,
          tender.defaultCostBreakdown,
          { autoSync: await this.breakdownAutoSyncAllowed(tender) },
        )
      : await this.restoreOrGenerateBreakdown(projectId);

    let clarificationSummary = project.clarificationSummary;
    if (
      project.clarificationMode === ClarificationMode.structured_qa &&
      tender?.status === TenderStatus.draft
    ) {
      const preview =
        await this.clarifications.previewAnsweredSummaryForProject(projectId);
      if (preview) {
        clarificationSummary = preview;
      }
    }

    const scopeSummary =
      project.scopeSummary?.trim() ||
      project.description?.trim() ||
      `Construction works for ${project.title}`;

    return {
      scopeSummary,
      clarificationSummary,
      defaultCostBreakdown,
      contractTerms: this.resolveProjectContractTerms(project),
    };
  }

  /**
   * Template for a project that currently has no tender: restore the list kept
   * from a previous publication (revert to preparation) instead of regenerating
   * the initial structure from the estimate.
   */
  private async restoreOrGenerateBreakdown(
    projectId: string,
  ): Promise<DefaultCostBreakdownItem[]> {
    const saved = await this.readSavedBreakdown(projectId);
    if (saved.items.length > 0) {
      return saved.items;
    }
    return this.costBreakdown.generateForProject(projectId);
  }

  /** Breakdown kept on the project when the tender was reverted. */
  private async readSavedBreakdown(
    projectId: string,
  ): Promise<{
    items: DefaultCostBreakdownItem[];
    editedAt: Date | null;
  }> {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { savedCostBreakdownJson: true },
    });
    const raw = project?.savedCostBreakdownJson as {
      items?: unknown;
      editedAt?: unknown;
    } | null;
    const parsedEditedAt =
      typeof raw?.editedAt === 'string' ? Date.parse(raw.editedAt) : Number.NaN;
    return {
      items: this.costBreakdown.parseStored(raw?.items),
      editedAt: Number.isFinite(parsedEditedAt) ? new Date(parsedEditedAt) : null,
    };
  }

  async getContractorCoverage(
    clientId: string,
    projectId: string,
  ): Promise<ContractorCoveragePreview> {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      include: {
        tags: { include: { tag: { include: { group: true } } } },
      },
    });
    if (!project) {
      throw new NotFoundException('Project not found');
    }
    if (project.clientId !== clientId) {
      throw new ForbiddenException('Access denied');
    }

    const coverage = await this.matching.getContractorCoverageForProject(
      project,
      clientId,
    );
    const inviteKind =
      project.projectType === ProjectType.design ? 'designer' : 'contractor';
    const registryInviteCount = await this.prisma.tenderInvite.count({
      where: {
        projectId,
        kind: inviteKind,
        directoryEntryId: { not: null },
        sentAt: { not: null },
      },
    });

    return { ...coverage, registryInviteCount };
  }

  async createTender(
    clientId: string,
    projectId: string,
    dto?: PublishTenderDto,
  ): Promise<TenderResponse> {
    const project = await this.assertProjectOwner(projectId, clientId);
    this.matching.assertProjectEligibleForTender(project);

    const existing = await this.prisma.tender.findUnique({
      where: { projectId },
      include: {
        bids: {
          where: { status: { not: BidStatus.withdrawn } },
          select: { id: true },
        },
      },
    });
    if (existing) {
      return this.applyPackageToExistingTender(project, existing, dto);
    }

    const now = new Date();
    const structuredClarification =
      project.clarificationMode === ClarificationMode.structured_qa;
    const closesAt = resolveApplicationsCloseAt(dto);
    const savedBreakdown = dto?.defaultCostBreakdown?.length
      ? null
      : await this.readSavedBreakdown(projectId);
    const initialBreakdown = dto?.defaultCostBreakdown?.length
      ? this.normalizePublishCostBreakdown(dto.defaultCostBreakdown)
      : (savedBreakdown?.items ?? []);

    const tender = await this.prisma.$transaction(async (tx) => {
      const created = await tx.tender.create({
        data: {
          projectId,
          status: structuredClarification ? TenderStatus.draft : TenderStatus.open,
          opensAt: structuredClarification ? null : now,
          closesAt,
          ...(initialBreakdown.length > 0
            ? {
                defaultCostBreakdown:
                  initialBreakdown as unknown as Prisma.InputJsonValue,
              }
            : {}),
          ...(savedBreakdown?.editedAt
            ? { defaultCostBreakdownEditedAt: savedBreakdown.editedAt }
            : {}),
        },
        include: this.includeTenderRelations(),
      });

      const projectData: Prisma.ProjectUpdateInput = {
        status: structuredClarification
          ? ProjectStatus.clarification
          : ProjectStatus.in_tender,
        ...this.projectPublishPackageUpdate(dto),
      };
      if (savedBreakdown && savedBreakdown.items.length > 0) {
        // Consumed — the tender now owns the restored list.
        projectData.savedCostBreakdownJson = Prisma.DbNull;
      } else if (dto?.defaultCostBreakdown?.length) {
        // A fresh list supersedes anything kept from an earlier revert.
        projectData.savedCostBreakdownJson = Prisma.DbNull;
      }
      await tx.project.update({ where: { id: projectId }, data: projectData });

      return created;
    });

    if (dto?.defaultCostBreakdown?.length) {
      await this.markBreakdownEditedIfCustom(
        tender.id,
        projectId,
        dto.defaultCostBreakdown,
      );
    } else if (!savedBreakdown || savedBreakdown.items.length === 0) {
      await this.costBreakdown.generateAndStoreForTender(tender.id, projectId);
    }

    this.notifications.dispatch(
      this.notifications.notifyMatchingContractorsForProject(projectId),
    );
    if (!structuredClarification) {
      this.notifications.dispatch(
        this.notifications.notifyAdminTenderPublished({
          projectId,
          projectTitle: project.title,
          projectType: project.projectType,
          district: project.district,
          clarificationMode: 'none',
        }),
      );
    }
    this.projectLocalization.scheduleWarmProjectTranslations(projectId);

    return this.mapTender(await this.loadTender(tender.id));
  }

  /**
   * Publish was requested while a tender row already exists.
   *
   * This happens whenever the client's page still believes the tender is missing:
   * a stale/soft-navigated state, a second tab, or a tender created meanwhile by
   * the recovery paths. Silently returning the existing tender used to discard the
   * package the client had just edited — including the cost breakdown — so the
   * contractor later received the initial structure instead of the client's list.
   */
  private async applyPackageToExistingTender(
    project: { id: string },
    tender: {
      id: string;
      status: TenderStatus;
      bids: Array<{ id: string }>;
    },
    dto?: PublishTenderDto,
  ): Promise<TenderResponse> {
    if (!dto) {
      return this.mapTender(await this.loadTender(tender.id));
    }

    if (tender.bids.length > 0) {
      throw new BadRequestException(
        'Contractors have already applied, so the tender package can no longer be replaced',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      if (dto.defaultCostBreakdown?.length) {
        await tx.tender.update({
          where: { id: tender.id },
          data: {
            defaultCostBreakdown: this.normalizePublishCostBreakdown(
              dto.defaultCostBreakdown,
            ) as unknown as Prisma.InputJsonValue,
          },
        });
      }
      const projectData = this.projectPublishPackageUpdate(dto);
      if (Object.keys(projectData).length > 0) {
        await tx.project.update({ where: { id: project.id }, data: projectData });
      }
    });

    await this.markBreakdownEditedIfCustom(
      tender.id,
      project.id,
      dto.defaultCostBreakdown,
    );

    return this.mapTender(await this.loadTender(tender.id));
  }

  /**
   * True while the template may still follow the ballpark estimate: the client
   * has never submitted a list of their own and nobody has applied yet. Once the
   * client edits the rows by hand, or a contractor prices them, the list freezes.
   */
  private async breakdownAutoSyncAllowed(tender: {
    status: TenderStatus;
    defaultCostBreakdownEditedAt: Date | null;
    bids: Array<{ id: string }>;
  }): Promise<boolean> {
    if (tender.defaultCostBreakdownEditedAt != null) {
      return false;
    }
    if (tender.bids.length > 0) {
      return false;
    }
    return (
      tender.status === TenderStatus.draft ||
      tender.status === TenderStatus.open
    );
  }

  /**
   * Record that the client submitted a list that differs from the one derived
   * from the estimate, so auto-sync stops treating the estimate as the source.
   * Returns true when the submitted list was recognised as a custom one.
   */
  private async markBreakdownEditedIfCustom(
    tenderId: string,
    projectId: string,
    submitted: DefaultCostBreakdownItem[] | undefined,
  ): Promise<boolean> {
    if (!submitted?.length) {
      return false;
    }
    const estimateItems =
      await this.costBreakdown.estimateTemplateForProject(projectId);
    if (estimateItems.length > 0 && itemsMatch(estimateItems, submitted)) {
      return false;
    }
    await this.prisma.tender.update({
      where: { id: tenderId },
      data: { defaultCostBreakdownEditedAt: new Date() },
    });
    return true;
  }

  async startTender(
    clientId: string,
    projectId: string,
    dto?: PublishTenderDto,
  ): Promise<TenderResponse> {
    const project = await this.assertProjectOwner(projectId, clientId);
    const tender = await this.prisma.tender.findUnique({
      where: { projectId },
      include: this.includeTenderRelations(),
    });

    if (!tender) {
      throw new NotFoundException('Tender not found. Create a tender first.');
    }

    if (tender.status === TenderStatus.open) {
      return this.mapTender(tender);
    }

    if (tender.status !== TenderStatus.draft) {
      throw new BadRequestException(
        'Tender cannot be started in its current status',
      );
    }

    if (project.clarificationMode === ClarificationMode.structured_qa) {
      await this.clarifications.summarizeAnsweredForProject(projectId);
    }

    const now = new Date();
    const closesAt =
      dto != null
        ? resolveApplicationsCloseAt(dto)
        : tender.closesAt ?? resolveApplicationsCloseAt();

    if (isApplicationsDeadlinePassed(closesAt, now)) {
      throw new BadRequestException(
        'Application deadline is in the past. Choose a future date or extend the deadline.',
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.tender.update({
        where: { id: tender.id },
        data: {
          status: TenderStatus.open,
          opensAt: now,
          closesAt,
          deadlineNotifiedAt: null,
          ...(dto?.defaultCostBreakdown?.length
            ? {
                defaultCostBreakdown:
                  this.normalizePublishCostBreakdown(
                    dto.defaultCostBreakdown,
                  ) as unknown as Prisma.InputJsonValue,
              }
            : {}),
        },
        include: this.includeTenderRelations(),
      });

      await tx.project.update({
        where: { id: project.id },
        data: {
          status: ProjectStatus.in_tender,
          ...this.projectPublishPackageUpdate(dto),
        },
      });

      return next;
    });

    await this.enrollDiscussionParticipants(
      updated.id,
      project.clarificationMode,
    );

    // Mark a custom list BEFORE resolving, otherwise auto-sync would replace the
    // list the client just submitted with the estimate-derived one.
    const markedCustom = await this.markBreakdownEditedIfCustom(
      updated.id,
      projectId,
      dto?.defaultCostBreakdown,
    );
    const autoSyncAllowed =
      !markedCustom &&
      (await this.breakdownAutoSyncAllowed({
        status: updated.status,
        defaultCostBreakdownEditedAt: updated.defaultCostBreakdownEditedAt,
        bids: updated.bids.filter((bid) => bid.status !== BidStatus.withdrawn),
      }));
    await this.costBreakdown.resolveForTender(
      updated.id,
      projectId,
      updated.defaultCostBreakdown ?? [],
      { autoSync: autoSyncAllowed },
    );

    this.notifications.dispatch(
      this.notifications.notifyMatchingContractorsTenderOpened(projectId),
    );
    this.notifications.dispatch(
      this.notifications.notifyAdminTenderPublished({
        projectId,
        projectTitle: project.title,
        projectType: project.projectType,
        district: project.district,
        clarificationMode: 'structured_qa',
      }),
    );
    this.projectLocalization.scheduleWarmProjectTranslations(projectId);

    return this.mapTender(await this.loadTender(updated.id));
  }

  async updateTenderDeadline(
    clientId: string,
    projectId: string,
    dto: UpdateTenderDeadlineDto,
  ): Promise<TenderResponse> {
    await this.assertProjectOwner(projectId, clientId);

    const tender = await this.prisma.tender.findUnique({
      where: { projectId },
    });
    if (!tender) {
      throw new NotFoundException('Tender not found');
    }

    if (tender.status === TenderStatus.awarded || tender.status === TenderStatus.cancelled) {
      throw new BadRequestException(
        'Deadline cannot be changed after the tender is awarded or cancelled',
      );
    }

    const closesAt = resolveApplicationsCloseAt(dto);
    const now = new Date();
    if (closesAt && isApplicationsDeadlinePassed(closesAt, now)) {
      throw new BadRequestException('Application deadline must be in the future');
    }

    const reopen =
      tender.status === TenderStatus.closed &&
      (!closesAt || !isApplicationsDeadlinePassed(closesAt, now));

    const updated = await this.prisma.tender.update({
      where: { id: tender.id },
      data: {
        closesAt,
        deadlineNotifiedAt: null,
        ...(reopen ? { status: TenderStatus.open } : {}),
      },
      include: this.includeTenderRelations(),
    });

    return this.mapTender(await this.loadTender(updated.id));
  }

  private async defaultCostBreakdownForTender(
    tender:
      | {
          id: string;
          projectId: string;
          defaultCostBreakdown: unknown;
          defaultCostBreakdownEditedAt: Date | null;
          status: TenderStatus;
          bids: Array<{ id: string; status: BidStatus }>;
        }
      | null
      | undefined,
  ): Promise<DefaultCostBreakdownItem[]> {
    if (!tender) {
      return [];
    }
    return this.costBreakdown.resolveForTender(
      tender.id,
      tender.projectId,
      tender.defaultCostBreakdown,
      { autoSync: await this.breakdownAutoSyncAllowed(tender) },
    );
  }

  async revertTenderToEstimated(
    clientId: string,
    projectId: string,
  ): Promise<void> {
    const project = await this.assertProjectOwner(projectId, clientId);

    if (
      project.status !== ProjectStatus.in_tender &&
      project.status !== ProjectStatus.clarification
    ) {
      throw new BadRequestException('Project is not published for bids');
    }

    const tender = await this.prisma.tender.findUnique({
      where: { projectId },
      include: {
        bids: {
          where: { status: { not: BidStatus.withdrawn } },
          select: { id: true },
        },
      },
    });

    if (!tender) {
      await this.prisma.project.update({
        where: { id: projectId },
        data: {
          status: ProjectStatus.estimated,
          estimateAdjustmentsJson: Prisma.DbNull,
        },
      });
      return;
    }

    if (
      tender.status !== TenderStatus.open &&
      tender.status !== TenderStatus.draft
    ) {
      throw new BadRequestException(
        'Tender can only be reverted before bidding starts',
      );
    }

    if (tender.bids.length > 0) {
      throw new BadRequestException(
        'Cannot revert tender after contractors have applied',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.project.update({
        where: { id: projectId },
        data: {
          status: ProjectStatus.estimated,
          estimateAdjustmentsJson: Prisma.DbNull,
          // Keep the client's cost breakdown so the next publication restores it
          // instead of regenerating the initial structure from the estimate.
          savedCostBreakdownJson: this.savedBreakdownPayload(tender),
        },
      });
      await tx.tender.delete({ where: { id: tender.id } });
    });
  }

  /** Payload kept on the project when a published tender is reverted. */
  private savedBreakdownPayload(tender: {
    defaultCostBreakdown: unknown;
    defaultCostBreakdownEditedAt: Date | null;
  }): Prisma.InputJsonValue | typeof Prisma.DbNull {
    const items = this.costBreakdown.parseStored(tender.defaultCostBreakdown);
    if (items.length === 0) {
      return Prisma.DbNull;
    }
    return {
      items,
      editedAt: tender.defaultCostBreakdownEditedAt?.toISOString() ?? null,
      savedAt: new Date().toISOString(),
    } as unknown as Prisma.InputJsonValue;
  }

  async selectBid(
    clientId: string,
    projectId: string,
    bidId: string,
    locale: SupportedLocale = 'en',
  ): Promise<TenderResponse> {
    await this.assertProjectOwner(projectId, clientId);

    const tenderRef = await this.prisma.tender.findUnique({
      where: { projectId },
      select: { id: true },
    });

    if (!tenderRef) {
      throw new NotFoundException('Tender not found');
    }

    const tender = await this.loadTender(tenderRef.id);

    if (
      tender.status !== TenderStatus.open &&
      tender.status !== TenderStatus.closed
    ) {
      throw new BadRequestException('Cannot select a bid for this tender status');
    }

    const bid = tender.bids.find((b) => b.id === bidId);
    if (!bid || bid.status !== BidStatus.submitted) {
      throw new NotFoundException('Bid not found');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.bid.updateMany({
        where: {
          tenderId: tender.id,
          id: { not: bidId },
          status: BidStatus.submitted,
        },
        data: { status: BidStatus.rejected },
      });

      await tx.bid.update({
        where: { id: bidId },
        data: { status: BidStatus.selected },
      });

      const nextTender = await tx.tender.update({
        where: { id: tender.id },
        data: {
          status: TenderStatus.awarded,
          awardedBidId: bidId,
        },
        include: this.includeTenderRelations(),
      });

      await tx.project.update({
        where: { id: projectId },
        data: {
          status: ProjectStatus.awarded,
          platformFeePaid: false,
        },
      });

      await this.contracts.createForAwardedBid(tx, projectId, bidId);

      return nextTender;
    });

    await this.contracts.generateEnglishBodyAfterAward(projectId);

    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
    });

    if (project) {
      const freezeIds = updated.bids
        .filter(
          (b) =>
            b.status === BidStatus.selected ||
            b.status === BidStatus.rejected ||
            b.status === BidStatus.submitted,
        )
        .map((b) => b.id);
      await this.freezeProjectIdentityOnBids(freezeIds, {
        title: project.title,
        description: project.description,
      });
    }

    const selectedBid = updated.bids.find((b) => b.id === bidId);
    const rejectedBids = updated.bids.filter(
      (b) => b.id !== bidId && b.status === BidStatus.rejected,
    );

    if (project && selectedBid) {
      this.notifications.dispatch(
        this.notifications.notifyContractorBidSelected({
          contractorUserId: selectedBid.contractor.userId,
          projectId,
          projectTitle: project.title,
        }),
      );
      for (const rejected of rejectedBids) {
        this.notifications.dispatch(
          this.notifications.notifyContractorBidRejected({
            contractorUserId: rejected.contractor.userId,
            projectId,
            projectTitle: project.title,
          }),
        );
      }
    }

    const mapped = this.mapTender(
      updated,
      project ? this.resolveProjectContractTerms(project) : {},
    );
    mapped.bids = await Promise.all(
      mapped.bids.map((b) => this.localizeBidResponse(projectId, b, locale)),
    );
    mapped.defaultCostBreakdown =
      await this.projectLocalization.localizeCostBreakdownForViewer(
        projectId,
        mapped.defaultCostBreakdown,
        locale,
        project?.sourceLocale,
      );
    return mapped;
  }

  async releaseAwardedContractor(
    clientId: string,
    projectId: string,
  ): Promise<TenderResponse> {
    await this.assertProjectOwner(projectId, clientId);
    return this.revertAwardToTender(projectId, 'client');
  }

  private async revertAwardToTender(
    projectId: string,
    initiator: 'client' | 'contractor',
  ): Promise<TenderResponse> {
    const tender = await this.prisma.tender.findUnique({
      where: { projectId },
      include: {
        bids: { include: { contractor: true } },
        project: { include: { contract: true } },
      },
    });

    if (!tender) {
      throw new NotFoundException('Tender not found');
    }

    if (tender.status !== TenderStatus.awarded || !tender.awardedBidId) {
      throw new BadRequestException('Tender is not in the awarded phase');
    }

    const contract = tender.project.contract;
    if (!contract) {
      throw new BadRequestException('No contract draft exists for this project');
    }

    if (contract.status === ContractStatus.fully_signed) {
      throw new BadRequestException(
        'Cannot reopen tender after the contract is fully signed',
      );
    }

    const awardedBid = tender.bids.find((b) => b.id === tender.awardedBidId);
    if (!awardedBid) {
      throw new NotFoundException('Awarded bid not found');
    }

    const formerSelectedUserId = awardedBid.contractor.userId;
    const companyName = awardedBid.contractor.companyName ?? 'Contractor';
    const customFileStorageKey = contract.customFileStorageKey;
    const sourceDocxStorageKey = contract.sourceDocxStorageKey;

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.contract.delete({ where: { id: contract.id } });

      if (initiator === 'contractor') {
        await tx.bid.update({
          where: { id: awardedBid.id },
          data: { status: BidStatus.withdrawn },
        });
      } else {
        await tx.bid.update({
          where: { id: awardedBid.id },
          data: { status: BidStatus.rejected },
        });
      }

      await tx.bid.updateMany({
        where: {
          tenderId: tender.id,
          status: BidStatus.rejected,
          id: { not: awardedBid.id },
        },
        data: { status: BidStatus.submitted },
      });

      const nextTender = await tx.tender.update({
        where: { id: tender.id },
        data: {
          status: TenderStatus.open,
          awardedBidId: null,
        },
        include: this.includeTenderRelations(),
      });

      await tx.project.update({
        where: { id: projectId },
        data: {
          status: ProjectStatus.in_tender,
          platformFeePaid: false,
        },
      });

      return nextTender;
    });

    await this.contracts.deleteCustomFileObject(customFileStorageKey);
    await this.contracts.deleteCustomFileObject(sourceDocxStorageKey);

    const participantUserIds = updated.bids
      .filter((bid) => {
        if (bid.status === BidStatus.withdrawn) {
          return false;
        }
        return (
          bid.status === BidStatus.submitted ||
          bid.status === BidStatus.enrolled ||
          bid.status === BidStatus.clarifying
        );
      })
      .map((bid) => bid.contractor.userId);

    this.notifications.dispatch(
      this.notifications.notifyTenderResumed({
        contractorUserIds: participantUserIds,
        projectId,
        projectTitle: tender.project.title,
        district: tender.project.district,
      }),
    );

    if (initiator === 'contractor') {
      // A guest project has no client to notify.
      const clientUserId = tender.project.clientId;
      if (clientUserId) {
        this.notifications.dispatch(
          this.notifications.notifyClientContractorWithdrewAward({
            clientUserId,
            projectId,
            projectTitle: tender.project.title,
            companyName,
          }),
        );
      }
    } else {
      this.notifications.dispatch(
        this.notifications.notifyContractorAwardReleased({
          contractorUserId: formerSelectedUserId,
          projectId,
          projectTitle: tender.project.title,
        }),
      );
    }

    return this.mapTender(
      updated,
      this.resolveProjectContractTerms(tender.project),
    );
  }

  async listApplicationsForContractor(
    userId: string,
  ): Promise<ContractorApplicationItem[]> {
    const profile = await this.contractorProfiles.getByUserId(userId);
    if (!profile) {
      return [];
    }

    const bids = await this.prisma.bid.findMany({
      where: {
        contractorId: profile.id,
        status: {
          in: [
            BidStatus.clarifying,
            BidStatus.enrolled,
            BidStatus.submitted,
            BidStatus.selected,
          ],
        },
      },
      include: {
        tender: { include: { project: true } },
      },
      orderBy: [{ submittedAt: 'desc' }, { enrolledAt: 'desc' }],
    });

    const projectIds = [...new Set(bids.map((bid) => bid.tender.projectId))];
    const coverByProject =
      await this.projectsService.getCoverUrlsForProjects(projectIds);

    const items = bids.map((bid) => ({
      bidId: bid.id,
      tenderId: bid.tenderId,
      projectId: bid.tender.projectId,
      projectTitle: bid.tender.project.title,
      projectDistrict: bid.tender.project.district,
      projectStatus: bid.tender.project.status,
      projectType: bid.tender.project.projectType,
      description: bid.tender.project.description,
      coverImageUrl: coverByProject.get(bid.tender.projectId) ?? null,
      tenderStatus: bid.tender.status,
      bidStatus: bid.status,
      contenderNumber: bid.contenderNumber,
      bidAmount:
        bid.amount != null && bid.status === BidStatus.submitted
          ? bid.amount.toString()
          : bid.status === BidStatus.selected && bid.amount != null
            ? bid.amount.toString()
            : null,
      submittedAt: bid.submittedAt?.toISOString() ?? null,
      isActiveProject:
        bid.status === BidStatus.selected &&
        bid.tender.project.status !== ProjectStatus.completed,
    }));

    items.sort((a, b) => {
      const aCompleted = a.projectStatus === ProjectStatus.completed ? 1 : 0;
      const bCompleted = b.projectStatus === ProjectStatus.completed ? 1 : 0;
      if (aCompleted !== bCompleted) {
        return aCompleted - bCompleted;
      }
      const aTime = a.submittedAt ?? '';
      const bTime = b.submittedAt ?? '';
      return bTime.localeCompare(aTime);
    });

    return items;
  }

  async listInvitationsForContractor(userId: string): Promise<unknown[]> {
    return this.listApplicationsForContractor(userId);
  }

  async getParticipationForProject(
    userId: string,
    projectId: string,
    viewerLocale?: SupportedLocale,
  ) {
    const profile = await this.contractorProfiles.getByUserId(userId);
    if (!profile) {
      return null;
    }

    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
    });
    if (!project) {
      return null;
    }

    const tender = await this.prisma.tender.findUnique({
      where: { projectId },
      include: this.includeTenderRelations(),
    });

    const myBid =
      tender?.bids.find(
        (b) =>
          b.contractorId === profile.id && b.status !== BidStatus.withdrawn,
      ) ?? null;

    // Only genuine participants (any non-withdrawn bid) or supply-side users on
    // a currently open tender may see this package. It includes the client's
    // budget baseline, contract terms and site address, which must not be
    // readable for arbitrary project ids (draft/estimated/awarded/active/hidden).
    const isOpenToSupply =
      project.status === ProjectStatus.clarification ||
      project.status === ProjectStatus.in_tender;

    if (!myBid && !isOpenToSupply) {
      return {
        accessDenied: true,
        projectStatus: project.status,
        tenderId: tender?.id ?? null,
        tenderStatus: tender?.status ?? null,
      };
    }

    const tenderAwarded =
      tender?.status === TenderStatus.awarded ||
      project.status === ProjectStatus.awarded;

    const accessDenied = Boolean(
      myBid && tenderAwarded && myBid.status !== BidStatus.selected,
    );

    const clarificationMode =
      project.clarificationMode ?? ClarificationMode.open_chat;
    const deadlinePassed = isApplicationsDeadlinePassed(tender?.closesAt);
    const tenderOpen = tender?.status === TenderStatus.open && !deadlinePassed;
    const tenderCollectingClarifications = Boolean(
      tender?.status === TenderStatus.draft &&
        clarificationMode === ClarificationMode.structured_qa,
    );

    let hasSubmittedClarificationQuestions = false;
    let clarificationProgress = {
      totalQuestions: 0,
      answeredQuestions: 0,
      allAnswered: false,
    };

    if (tender && clarificationMode === ClarificationMode.structured_qa) {
      clarificationProgress = await this.clarifications.getClarificationProgress(
        tender.id,
      );
      if (myBid) {
        hasSubmittedClarificationQuestions =
          await this.clarifications.hasSubmittedQuestions(myBid.id);
      }
    }

    const structuredReadyForEnroll =
      clarificationMode !== ClarificationMode.structured_qa ||
      hasSubmittedClarificationQuestions;

    const contract = await this.prisma.contract.findUnique({
      where: { projectId },
    });
    const contractFullySigned =
      contract?.status === ContractStatus.fully_signed;

    const defaultCostBreakdown = await this.defaultCostBreakdownForTender(
      tender,
    );
    const projectContractTerms = this.parseProjectContractTerms(
      project.tenderContractTermsJson,
    );

    // Only needed when the contractor can actually open the proposal form.
    const contractorLegalDefaults = myBid
      ? await this.resolveContractorLegalDefaults(profile, projectId)
      : {};

    let projectScopeSummary = project.scopeSummary;
    let projectClarificationSummary = project.clarificationSummary;
    let localizedContractTerms = projectContractTerms;
    let localizedCostBreakdown = defaultCostBreakdown;

    if (viewerLocale) {
      const localized =
        await this.projectLocalization.localizeTenderPackageTexts(
          projectId,
          {
            scopeSummary: project.scopeSummary,
            clarificationSummary: project.clarificationSummary,
            contractTerms: projectContractTerms,
            costBreakdown: defaultCostBreakdown,
            sourceLocale: project.sourceLocale,
          },
          viewerLocale,
        );
      if (localized.cacheMiss) {
        this.projectLocalization.scheduleWarmProjectTranslations(projectId);
      }
      projectScopeSummary = localized.scopeSummary;
      projectClarificationSummary = localized.clarificationSummary;
      localizedContractTerms = localized.contractTerms;
      localizedCostBreakdown = localized.costBreakdown;
    }

    return {
      tenderId: tender?.id ?? null,
      tenderStatus: tender?.status ?? null,
      closesAt: tender?.closesAt?.toISOString() ?? null,
      applicationsDeadlinePassed: deadlinePassed,
      myBid: myBid ? this.mapBid(myBid) : null,
      verificationStatus: profile.verificationStatus,
      clarificationMode,
      hasSubmittedClarificationQuestions,
      clarificationProgress,
      tenderCollectingClarifications,
      defaultCostBreakdown: localizedCostBreakdown,
      projectScopeSummary,
      projectClarificationSummary,
      projectContractTerms: localizedContractTerms,
      contractorLegalDefaults,
      canStartClarification: Boolean(
        tenderCollectingClarifications && !myBid,
      ),
      canApply: Boolean(tenderOpen && !myBid),
      canEnroll: Boolean(
        tenderOpen &&
          myBid?.status === BidStatus.clarifying &&
          structuredReadyForEnroll,
      ),
      canSubmitProposal: Boolean(
        tenderOpen &&
          myBid &&
          (myBid.status === BidStatus.enrolled ||
            myBid.status === BidStatus.submitted),
      ),
      canEditCommercialProposal: Boolean(
        myBid?.status === BidStatus.selected && !contractFullySigned,
      ),
      canWithdrawFromAward: Boolean(
        myBid?.status === BidStatus.selected && !contractFullySigned,
      ),
      contractFullySigned,
      canWithdraw: Boolean(
        (tenderOpen || tenderCollectingClarifications) &&
          myBid &&
          (myBid.status === BidStatus.clarifying ||
            myBid.status === BidStatus.enrolled ||
            myBid.status === BidStatus.submitted),
      ),
      accessDenied,
      projectStatus: project.status,
    };
  }

  async startClarification(
    userId: string,
    tenderId: string,
  ): Promise<BidResponse> {
    const profile = await this.contractorProfiles.requireByUserId(userId);
    this.contractorProfiles.assertVerified(profile);
    const tender = await this.loadTender(tenderId);

    const project = await this.prisma.project.findUnique({
      where: { id: tender.projectId },
    });
    if (!project) {
      throw new NotFoundException('Project not found');
    }
    this.contractorProfiles.assertKindForProject(profile, project.projectType);

    const structuredClarification =
      project.clarificationMode === ClarificationMode.structured_qa;

    const clarificationAllowed =
      tender.status === TenderStatus.open ||
      (tender.status === TenderStatus.draft && structuredClarification);

    if (!clarificationAllowed) {
      throw new BadRequestException('Tender is not accepting clarification');
    }

    this.assertWithinApplicationsDeadline(tender);

    const existing = tender.bids.find(
      (b) =>
        b.contractorId === profile.id && b.status !== BidStatus.withdrawn,
    );
    if (existing) {
      const enrolled = await this.maybeAutoEnrollOpenChatParticipant(
        tender,
        existing,
      );
      return this.mapBid(enrolled);
    }

    const withdrawnBid = tender.bids.find(
      (b) =>
        b.contractorId === profile.id && b.status === BidStatus.withdrawn,
    );
    if (withdrawnBid) {
      const reopened = await this.reopenWithdrawnBid(withdrawnBid.id);
      const enrolled = await this.maybeAutoEnrollOpenChatParticipant(
        tender,
        reopened,
      );
      return this.mapBid(enrolled);
    }

    const bid = await this.prisma.bid.create({
      data: {
        tenderId,
        contractorId: profile.id,
        status: BidStatus.clarifying,
      },
      include: { contractor: true },
    });

    const enrolled = await this.maybeAutoEnrollOpenChatParticipant(
      tender,
      bid,
    );
    return this.mapBid(enrolled);
  }

  private async reopenWithdrawnBid(
    bidId: string,
  ): Promise<Bid & { contractor: ContractorProfile }> {
    return this.prisma.bid.update({
      where: { id: bidId },
      data: {
        status: BidStatus.clarifying,
        contenderNumber: null,
        enrolledAt: null,
        submittedAt: null,
        amount: null,
        durationDays: null,
        termsJson: Prisma.DbNull,
        withdrawalReason: null,
        withdrawalNote: null,
        withdrawnAt: null,
      },
      include: { contractor: true },
    });
  }

  private async maybeAutoEnrollOpenChatParticipant(
    tender: Tender & { bids: Bid[] },
    bid: Bid & { contractor: ContractorProfile },
  ): Promise<Bid & { contractor: ContractorProfile }> {
    if (
      tender.status !== TenderStatus.open ||
      bid.status !== BidStatus.clarifying ||
      bid.contractor.verificationStatus !==
        ContractorVerificationStatus.verified
    ) {
      return bid;
    }

    return this.promoteBidToEnrolled(tender.id, bid.id);
  }

  private async enrollDiscussionParticipants(
    tenderId: string,
    clarificationMode: ClarificationMode,
  ): Promise<string[]> {
    const tender = await this.prisma.tender.findUnique({
      where: { id: tenderId },
      include: {
        bids: {
          where: { status: BidStatus.clarifying },
          include: { contractor: true },
        },
      },
    });
    if (!tender) {
      return [];
    }

    const enrolledUserIds: string[] = [];

    for (const bid of tender.bids) {
      if (
        bid.contractor.verificationStatus !==
        ContractorVerificationStatus.verified
      ) {
        continue;
      }
      if (clarificationMode === ClarificationMode.structured_qa) {
        const submitted = await this.clarifications.hasSubmittedQuestions(
          bid.id,
        );
        if (!submitted) {
          continue;
        }
      }

      const updated = await this.promoteBidToEnrolled(tenderId, bid.id);
      enrolledUserIds.push(updated.contractor.userId);
    }

    return enrolledUserIds;
  }

  private async promoteBidToEnrolled(
    tenderId: string,
    bidId: string,
  ): Promise<Bid & { contractor: ContractorProfile }> {
    const current = await this.prisma.bid.findUnique({
      where: { id: bidId },
      include: { contractor: true },
    });
    if (!current) {
      throw new NotFoundException('Bid not found');
    }
    if (current.status === BidStatus.enrolled) {
      return current;
    }
    if (current.status !== BidStatus.clarifying) {
      throw new BadRequestException('Bid cannot be enrolled in its current status');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const currentTender = await tx.tender.findUnique({
        where: { id: tenderId },
      });
      if (!currentTender) {
        throw new NotFoundException('Tender not found');
      }

      const contenderNumber = currentTender.nextContenderNumber;
      await tx.tender.update({
        where: { id: tenderId },
        data: { nextContenderNumber: contenderNumber + 1 },
      });

      return tx.bid.update({
        where: { id: bidId },
        data: {
          status: BidStatus.enrolled,
          contenderNumber,
          enrolledAt: new Date(),
        },
        include: { contractor: true },
      });
    });

    return updated;
  }

  async enrollInTender(userId: string, tenderId: string): Promise<BidResponse> {
    const profile = await this.contractorProfiles.requireByUserId(userId);
    this.contractorProfiles.assertVerified(profile);
    const tender = await this.loadTender(tenderId);

    if (tender.status !== TenderStatus.open) {
      throw new BadRequestException('Tender is not open');
    }

    this.assertWithinApplicationsDeadline(tender);

    const bid = tender.bids.find(
      (b) =>
        b.contractorId === profile.id && b.status === BidStatus.clarifying,
    );
    if (!bid) {
      throw new BadRequestException(
        'Start clarification and discuss scope before enrolling',
      );
    }

    const project = await this.prisma.project.findUnique({
      where: { id: tender.projectId },
    });
    if (!project) {
      throw new NotFoundException('Project not found');
    }
    this.contractorProfiles.assertKindForProject(profile, project.projectType);
    if (project.clarificationMode === ClarificationMode.structured_qa) {
      const submitted = await this.clarifications.hasSubmittedQuestions(bid.id);
      if (!submitted) {
        throw new BadRequestException(
          'Submit your question list before enrolling',
        );
      }
    }

    const updated = await this.promoteBidToEnrolled(tenderId, bid.id);
    return this.mapBid(updated);
  }

  private buildBidTerms(dto: SubmitBidDto): BidTermsV1 {
    const notes = dto.notes?.trim();
    const approach = dto.approach?.trim();
    const scopeSummary = dto.scopeSummary?.trim();

    if (notes && notes.length > MAX_BID_NOTES_LENGTH) {
      throw new BadRequestException(
        `Comment must be at most ${MAX_BID_NOTES_LENGTH} characters`,
      );
    }
    if (approach && approach.length > MAX_BID_APPROACH_LENGTH) {
      throw new BadRequestException(
        `Implementation proposal must be at most ${MAX_BID_APPROACH_LENGTH} characters`,
      );
    }
    if (scopeSummary && scopeSummary.length > MAX_BID_SCOPE_LENGTH) {
      throw new BadRequestException(
        `Scope summary must be at most ${MAX_BID_SCOPE_LENGTH} characters`,
      );
    }

    let lineItems = dto.lineItems;
    if (lineItems?.length) {
      if (lineItems.length > MAX_BID_LINE_ITEMS) {
        throw new BadRequestException(
          `At most ${MAX_BID_LINE_ITEMS} line items allowed`,
        );
      }
      lineItems = lineItems.map((item) => {
        const trade = item.trade?.trim();
        const description = item.description?.trim();
        const amount = Number(item.amount);
        if (!trade) {
          throw new BadRequestException('Each line item needs a trade');
        }
        if (!Number.isFinite(amount) || amount < 0) {
          throw new BadRequestException(
            'Line item amounts must be zero or positive',
          );
        }
        return {
          trade,
          ...(description ? { description } : {}),
          amount,
        };
      });
    }

    return {
      notes: notes || undefined,
      approach: approach || undefined,
      scopeSummary: scopeSummary || undefined,
      lineItems: lineItems?.length ? lineItems : undefined,
      costAdjustments: dto.costAdjustments
        ? buildStoredCostAdjustments({
            ...dto.costAdjustments,
            worksSubtotal:
              lineItems?.length
                ? lineItems.reduce(
                    (sum, item) => sum + (Number(item.amount) || 0),
                    0,
                  )
                : Number(dto.costAdjustments.worksSubtotal),
          })
        : undefined,
      contractTerms: this.normalizeAndValidateContractTerms(dto.contractTerms),
    };
  }

  /** Freeze project card identity into KP terms (set once, never overwrite). */
  private withFrozenProjectIdentity(
    terms: BidTermsV1,
    project: { title: string; description: string | null },
    existing?: BidTermsV1 | null,
  ): BidTermsV1 {
    const frozenTitle =
      existing?.frozenProjectTitle?.trim() ||
      terms.frozenProjectTitle?.trim() ||
      project.title.trim();
    const hasExistingDescriptionFreeze =
      existing != null &&
      Object.prototype.hasOwnProperty.call(existing, 'frozenProjectDescription');
    const hasTermsDescriptionFreeze = Object.prototype.hasOwnProperty.call(
      terms,
      'frozenProjectDescription',
    );

    return {
      ...terms,
      frozenProjectTitle: frozenTitle,
      frozenProjectDescription: hasExistingDescriptionFreeze
        ? existing!.frozenProjectDescription ?? null
        : hasTermsDescriptionFreeze
          ? terms.frozenProjectDescription ?? null
          : project.description,
    };
  }

  private async freezeProjectIdentityOnBids(
    bidIds: string[],
    project: { title: string; description: string | null },
  ): Promise<void> {
    if (bidIds.length === 0) {
      return;
    }
    const bids = await this.prisma.bid.findMany({
      where: { id: { in: bidIds } },
      select: { id: true, termsJson: true },
    });
    for (const bid of bids) {
      const existing = (bid.termsJson as BidTermsV1 | null) ?? {};
      if (existing.frozenProjectTitle?.trim()) {
        continue;
      }
      const next = this.withFrozenProjectIdentity(existing, project, existing);
      await this.prisma.bid.update({
        where: { id: bid.id },
        data: { termsJson: next as unknown as Prisma.InputJsonValue },
      });
    }
  }

  private normalizeAndValidateContractTerms(
    raw?: SubmitBidDto['contractTerms'],
  ) {
    const contractTerms = normalizeContractTerms(raw);
    if (
      contractTerms?.specialConditions &&
      contractTerms.specialConditions.length > MAX_BID_SPECIAL_CONDITIONS_LENGTH
    ) {
      throw new BadRequestException(
        `Special conditions must be at most ${MAX_BID_SPECIAL_CONDITIONS_LENGTH} characters`,
      );
    }
    return contractTerms;
  }

  private mergeContractTerms(
    existingTerms: BidTermsV1 | null,
    incoming?: SubmitBidDto['contractTerms'],
    projectTerms?: BidContractTerms,
  ): SubmitBidDto['contractTerms'] {
    if (!incoming && !existingTerms?.contractTerms && !projectTerms) {
      return undefined;
    }

    const merged: BidContractTerms = {
      ...projectTerms,
      ...existingTerms?.contractTerms,
      ...incoming,
    };

    const clientOnlyKeys: (keyof BidContractTerms)[] = [
      'siteAddress',
      'propertyOwnership',
      'employerName',
      'employerAddress',
      'employerRegistrationNo',
    ];
    const contractorOnlyKeys: (keyof BidContractTerms)[] = [
      'subjectOfContract',
      'contractorAddress',
      'contractorRegistrationNo',
      'contractorRepresentative',
    ];

    if (incoming) {
      for (const key of clientOnlyKeys) {
        if (incoming[key] === undefined) {
          const preserved =
            existingTerms?.contractTerms?.[key] ?? projectTerms?.[key];
          if (preserved !== undefined) {
            (merged as Record<string, BidContractTerms[keyof BidContractTerms]>)[
              key
            ] = preserved;
          }
        }
      }
      for (const key of contractorOnlyKeys) {
        if (incoming[key] === undefined) {
          const preserved =
            existingTerms?.contractTerms?.[key] ?? projectTerms?.[key];
          if (preserved !== undefined) {
            (merged as Record<string, BidContractTerms[keyof BidContractTerms]>)[
              key
            ] = preserved;
          }
        }
      }
    }

    return merged;
  }

  private pickClientOnlyContractTerms(
    incoming?: BidContractTerms,
  ): BidContractTerms | undefined {
    if (!incoming) {
      return undefined;
    }
    const clientOnlyKeys: (keyof BidContractTerms)[] = [
      'siteAddress',
      'propertyOwnership',
      'employerName',
      'employerAddress',
      'employerRegistrationNo',
    ];
    const picked: BidContractTerms = {};
    for (const key of clientOnlyKeys) {
      if (incoming[key] !== undefined) {
        (picked as Record<string, BidContractTerms[keyof BidContractTerms]>)[
          key
        ] = incoming[key] as BidContractTerms[keyof BidContractTerms];
      }
    }
    return Object.keys(picked).length > 0 ? picked : undefined;
  }

  private mergeContractTermsForContractor(
    existingTerms: BidTermsV1 | null,
    incoming?: SubmitBidDto['contractTerms'],
    projectTerms?: BidContractTerms,
  ): SubmitBidDto['contractTerms'] {
    const merged = this.mergeContractTerms(
      existingTerms,
      incoming,
      projectTerms,
    );
    if (!merged) {
      return merged;
    }

    // Never accept client-only fields from the contractor payload.
    const clientOnlyKeys: (keyof BidContractTerms)[] = [
      'siteAddress',
      'propertyOwnership',
      'employerName',
      'employerAddress',
      'employerRegistrationNo',
    ];

    for (const key of clientOnlyKeys) {
      const preserved =
        existingTerms?.contractTerms?.[key] ?? projectTerms?.[key];
      if (preserved !== undefined) {
        (merged as Record<string, BidContractTerms[keyof BidContractTerms]>)[
          key
        ] = preserved;
      } else {
        delete (merged as Record<string, unknown>)[key];
      }
    }

    return merged;
  }

  private async assertBidContractTermsEditable(bidId: string): Promise<void> {
    const contract = await this.prisma.contract.findUnique({
      where: { bidId },
    });
    if (contract?.status === ContractStatus.fully_signed) {
      throw new BadRequestException(
        'Contract is fully signed and can no longer be edited',
      );
    }
  }

  async submitBid(
    userId: string,
    tenderId: string,
    dto: SubmitBidDto,
  ): Promise<BidResponse> {
    if (!Number.isFinite(dto.amount) || dto.amount <= 0) {
      throw new BadRequestException('Bid amount must be a positive number');
    }

    const profile = await this.contractorProfiles.requireByUserId(userId);
    this.contractorProfiles.assertVerified(profile);
    const tender = await this.loadTender(tenderId);
    const project = await this.prisma.project.findUnique({
      where: { id: tender.projectId },
    });
    if (!project) {
      throw new NotFoundException('Project not found');
    }
    this.contractorProfiles.assertKindForProject(profile, project.projectType);
    const projectTerms = this.resolveProjectContractTerms(project);

    if (tender.status !== TenderStatus.open) {
      throw new BadRequestException(
        tender.status === TenderStatus.closed
          ? 'Tender is closed for new bids'
          : 'Tender is not open for bids',
      );
    }

    this.assertWithinApplicationsDeadline(tender);

    const existing = tender.bids.find(
      (b) =>
        b.contractorId === profile.id &&
        (b.status === BidStatus.enrolled ||
          b.status === BidStatus.submitted),
    );
    if (!existing) {
      throw new BadRequestException(
        'Enroll as a contender before submitting a commercial proposal',
      );
    }

    const existingTerms = (existing.termsJson as BidTermsV1 | null) ?? null;
    const mergedContractTerms = this.mergeContractTermsForContractor(
      existingTerms,
      dto.contractTerms,
      projectTerms,
    );
    if (missingSupplyLegalFields(mergedContractTerms).length > 0) {
      throw new BadRequestException(
        'Contractor/designer address, registration number, and representative are required before submitting the commercial proposal',
      );
    }
    if (missingWorksScheduleFields(mergedContractTerms).length > 0) {
      throw new BadRequestException(
        'Works start and finish dates are required before submitting the commercial proposal',
      );
    }
    const terms = this.withFrozenProjectIdentity(
      this.buildBidTerms({
        ...dto,
        contractTerms: mergedContractTerms,
      }),
      {
        title: project.title,
        description: project.description,
      },
      existingTerms,
    );
    assertBidPricing(dto.amount, terms.lineItems, dto.costAdjustments);

    const bid = await this.prisma.$transaction(async (tx) => {
      const nextBid = await tx.bid.update({
        where: { id: existing.id },
        data: {
          amount: dto.amount,
          durationDays: dto.durationDays ?? null,
          termsJson: terms as unknown as Prisma.InputJsonValue,
          status: BidStatus.submitted,
          submittedAt: new Date(),
        },
        include: { contractor: true },
      });

      await tx.bidOffer.create({
        data: {
          bidId: existing.id,
          authorRole: 'contractor',
          authorId: userId,
          amount: dto.amount,
          durationDays: dto.durationDays ?? null,
          termsJson: terms as unknown as Prisma.InputJsonValue,
          note: dto.notes?.trim() || null,
        },
      });

      return nextBid;
    });

    const tenderRow = await this.prisma.tender.findUnique({
      where: { id: tenderId },
      include: { project: { select: { id: true, title: true, clientId: true } } },
    });
    if (tenderRow) {
      // A guest project has no client to notify.
      const clientId = tenderRow.project.clientId;
      if (clientId) {
        this.notifications.dispatch(
          this.notifications.notifyClientBidSubmitted({
            clientId,
            projectId: tenderRow.project.id,
            projectTitle: tenderRow.project.title,
            companyName: bid.contractor.companyName ?? 'Contractor',
            amount: String(dto.amount),
          }),
        );
      }
      this.projectLocalization.scheduleWarmBidTerms(
        tenderRow.project.id,
        `bid.${bid.id}`,
        terms,
      );
    }

    return this.mapBid(bid);
  }

  async updateBidContractTermsForClient(
    clientId: string,
    projectId: string,
    bidId: string,
    dto: UpdateBidContractTermsDto,
    locale: SupportedLocale = 'en',
  ): Promise<BidResponse> {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
    });
    if (!project) {
      throw new NotFoundException('Project not found');
    }
    if (project.clientId !== clientId) {
      throw new ForbiddenException('Access denied');
    }

    const bid = await this.prisma.bid.findFirst({
      where: { id: bidId, tender: { projectId } },
      include: { contractor: true },
    });
    if (!bid) {
      throw new NotFoundException('Bid not found');
    }

    const editableStatuses: BidStatus[] = [
      BidStatus.selected,
    ];
    if (!editableStatuses.includes(bid.status)) {
      throw new BadRequestException(
        'Commercial proposal terms cannot be edited directly after submission. Send a counter-offer to propose changes.',
      );
    }

    await this.assertBidContractTermsEditable(bidId);

    const existingTerms = (bid.termsJson as BidTermsV1 | null) ?? {};
    const projectTerms = this.resolveProjectContractTerms(project);
    // After award, the client may only adjust employer / site fields — not the
    // contractor's commercial terms (those go through counter-offer earlier).
    const clientOnlyIncoming = this.pickClientOnlyContractTerms(dto.contractTerms);
    const contractTerms = this.normalizeAndValidateContractTerms(
      this.mergeContractTerms(existingTerms, clientOnlyIncoming, projectTerms),
    );
    if (missingEmployerLegalFields(contractTerms).length > 0) {
      throw new BadRequestException(
        'Employer legal name and address are required',
      );
    }

    const updatedTerms: BidTermsV1 = {
      ...existingTerms,
      contractTerms,
    };

    const updated = await this.prisma.bid.update({
      where: { id: bidId },
      data: {
        termsJson: updatedTerms as unknown as Prisma.InputJsonValue,
      },
      include: { contractor: true },
    });

    this.notifications.dispatch(
      this.notifications.notifyContractTermsUpdated({
        recipientUserId: updated.contractor.userId,
        recipientRole: 'contractor',
        editorRole: 'client',
        projectId,
        projectTitle: project.title,
      }),
    );

    return this.localizeBidResponse(projectId, this.mapBid(updated), locale);
  }

  async updateBidContractTermsForContractor(
    userId: string,
    bidId: string,
    dto: UpdateBidContractTermsDto,
  ): Promise<BidResponse> {
    const profile = await this.contractorProfiles.requireByUserId(userId);

    const bid = await this.prisma.bid.findUnique({
      where: { id: bidId },
      include: {
        contractor: true,
        tender: { include: { project: true } },
      },
    });
    if (!bid || bid.contractorId !== profile.id) {
      throw new NotFoundException('Bid not found');
    }

    if (bid.status !== BidStatus.selected) {
      throw new BadRequestException(
        'Contract terms can be updated only for the selected bid',
      );
    }

    await this.assertBidContractTermsEditable(bidId);

    const existingTerms = (bid.termsJson as BidTermsV1 | null) ?? {};
    const projectTerms = this.resolveProjectContractTerms(bid.tender.project);
    const contractTerms = this.normalizeAndValidateContractTerms(
      this.mergeContractTermsForContractor(
        existingTerms,
        dto.contractTerms,
        projectTerms,
      ),
    );
    if (missingSupplyLegalFields(contractTerms).length > 0) {
      throw new BadRequestException(
        'Contractor/designer address, registration number, and representative are required',
      );
    }
    if (missingWorksScheduleFields(contractTerms).length > 0) {
      throw new BadRequestException(
        'Works start and finish dates are required',
      );
    }

    const updatedTerms: BidTermsV1 = {
      ...existingTerms,
      contractTerms,
    };

    const updated = await this.prisma.bid.update({
      where: { id: bidId },
      data: {
        termsJson: updatedTerms as unknown as Prisma.InputJsonValue,
      },
      include: { contractor: true },
    });

    this.projectLocalization.scheduleWarmBidTerms(
      bid.tender.projectId,
      `bid.${bidId}`,
      updatedTerms,
    );

    // A guest project has no client to notify.
    const clientUserId = bid.tender.project.clientId;
    if (clientUserId) {
      this.notifications.dispatch(
        this.notifications.notifyContractTermsUpdated({
          recipientUserId: clientUserId,
          recipientRole: 'client',
          editorRole: 'contractor',
          projectId: bid.tender.projectId,
          projectTitle: bid.tender.project.title,
        }),
      );
    }

    return this.mapBid(updated);
  }

  async withdrawBid(
    userId: string,
    tenderId: string,
    dto: WithdrawBidDto = {},
  ): Promise<BidResponse> {
    const profile = await this.contractorProfiles.requireByUserId(userId);
    const tender = await this.loadTender(tenderId);

    const project = await this.prisma.project.findUnique({
      where: { id: tender.projectId },
      include: { contract: true },
    });
    if (!project) {
      throw new NotFoundException('Project not found');
    }

    const selectedBid = tender.bids.find(
      (b) =>
        b.contractorId === profile.id && b.status === BidStatus.selected,
    );
    if (
      selectedBid &&
      tender.status === TenderStatus.awarded &&
      project.contract?.status !== ContractStatus.fully_signed
    ) {
      await this.revertAwardToTender(tender.projectId, 'contractor');
      const withdrawn = await this.prisma.bid.findUniqueOrThrow({
        where: { id: selectedBid.id },
        include: { contractor: true },
      });
      return this.mapBid(withdrawn);
    }

    const structuredClarification =
      project.clarificationMode === ClarificationMode.structured_qa;
    const withdrawalAllowed =
      tender.status === TenderStatus.open ||
      (tender.status === TenderStatus.draft && structuredClarification);

    if (!withdrawalAllowed) {
      throw new BadRequestException('Tender is not open');
    }

    const bid = tender.bids.find(
      (b) =>
        b.contractorId === profile.id &&
        (b.status === BidStatus.clarifying ||
          b.status === BidStatus.enrolled ||
          b.status === BidStatus.submitted),
    );
    if (!bid) {
      throw new NotFoundException('No active bid to withdraw');
    }

    const requiresDeclineReason =
      bid.status === BidStatus.enrolled || bid.status === BidStatus.submitted;
    const { reason, note } = this.resolveWithdrawalReason(
      dto,
      requiresDeclineReason,
    );

    const updated = await this.prisma.bid.update({
      where: { id: bid.id },
      data: {
        status: BidStatus.withdrawn,
        withdrawalReason: reason,
        withdrawalNote: note,
        withdrawnAt: new Date(),
      },
      include: { contractor: true },
    });

    if (requiresDeclineReason && reason) {
      const companyName =
        updated.contractor.companyName?.trim() || 'A contractor';
      // A guest project has no client to notify.
      const clientId = project.clientId;
      if (clientId) {
        this.notifications.dispatch(
          this.notifications.notifyClientContractorDeclinedProposal({
            clientId,
            projectId: project.id,
            projectTitle: project.title,
            companyName,
            reasonCode: reason,
            reasonNote: note,
          }),
        );
      }
    }

    return this.mapBid(updated);
  }

  private resolveWithdrawalReason(
    dto: WithdrawBidDto,
    required: boolean,
  ): {
    reason: BidWithdrawalReason | null;
    note: string | null;
  } {
    const code = dto.reasonCode?.trim() as BidWithdrawalReasonCode | undefined;
    const note = dto.reasonNote?.trim() || null;

    if (!code) {
      if (required) {
        throw new BadRequestException(
          'Please select a reason for declining to submit a proposal',
        );
      }
      return { reason: null, note: null };
    }

    if (!BID_WITHDRAWAL_REASON_CODES.includes(code)) {
      throw new BadRequestException('Invalid withdrawal reason');
    }

    if (code === 'other') {
      if (!note || note.length < 3) {
        throw new BadRequestException(
          'Please describe the reason for declining',
        );
      }
      if (note.length > 1000) {
        throw new BadRequestException('Reason note is too long');
      }
      return { reason: BidWithdrawalReason.other, note };
    }

    if (note && note.length > 1000) {
      throw new BadRequestException('Reason note is too long');
    }

    return {
      reason: code as BidWithdrawalReason,
      note,
    };
  }

  async getTenderForContractor(userId: string, tenderId: string) {
    const profile = await this.contractorProfiles.requireByUserId(userId);
    const tender = await this.loadTender(tenderId);

    const myBid =
      tender.bids.find(
        (b) =>
          b.contractorId === profile.id && b.status !== BidStatus.withdrawn,
      ) ?? null;

    const deadlinePassed = isApplicationsDeadlinePassed(tender.closesAt);
    const tenderOpen = tender.status === TenderStatus.open && !deadlinePassed;

    // Only participants or supply-side users on a currently open tender may
    // read the tender package (it includes the client's budget baseline and
    // award status). Everyone else gets a 404 to avoid disclosing existence.
    if (!myBid && !tenderOpen) {
      throw new NotFoundException('Tender not found');
    }

    const mapped = this.mapTender(tender);
    // Keep aggregate counts; never expose competitor bid amounts/terms.
    mapped.bids = myBid ? [this.mapBid(myBid)] : [];

    return {
      tender: mapped,
      myBid: myBid ? this.mapBid(myBid) : null,
    };
  }

  private projectPublishPackageUpdate(
    dto?: PublishTenderDto,
  ): Prisma.ProjectUpdateInput {
    if (!dto) {
      return {};
    }

    const data: Prisma.ProjectUpdateInput = {};

    if (dto.scopeSummary !== undefined) {
      const scopeSummary = dto.scopeSummary.trim();
      if (scopeSummary.length > MAX_BID_SCOPE_LENGTH) {
        throw new BadRequestException(
          `Scope must be at most ${MAX_BID_SCOPE_LENGTH} characters`,
        );
      }
      data.scopeSummary = scopeSummary || null;
    }

    if (dto.clarificationSummary !== undefined) {
      data.clarificationSummary = dto.clarificationSummary.trim() || null;
    }

    if (dto.contractTerms !== undefined) {
      const normalizedTerms = normalizeContractTerms(dto.contractTerms);
      if (missingEmployerLegalFields(normalizedTerms).length > 0) {
        throw new BadRequestException(
          'Employer legal name and address are required before publishing the commercial proposal',
        );
      }
      data.tenderContractTermsJson =
        normalizedTerms as unknown as Prisma.InputJsonValue;
      const ownershipForm = inferPropertyOwnershipForm(
        normalizedTerms?.propertyOwnership,
      );
      if (ownershipForm) {
        data.propertyOwnershipForm = ownershipForm;
      }
    }

    return data;
  }

  private normalizePublishCostBreakdown(
    items: DefaultCostBreakdownItem[],
  ): DefaultCostBreakdownItem[] {
    return this.costBreakdown.parseStored(items);
  }

  private parseProjectContractTerms(raw: unknown): BidContractTerms {
    if (!raw || typeof raw !== 'object') {
      return {};
    }
    return normalizeContractTerms(raw as BidContractTerms) ?? {};
  }

  /**
   * Reuses the contractor's own legal details from their most recent proposals.
   *
   * These three fields are required before a commercial proposal can be
   * submitted, and nothing else in the system holds them: the contractor profile
   * has no address or representative, and the tender terms are authored by the
   * client. Without this the contractor retypes the same values on every bid.
   *
   * The current project is excluded so an in-progress edit never seeds itself.
   * The registration number falls back to the profile tax ID, which for a Thai
   * juristic person is the same 13-digit number.
   */
  private async resolveContractorLegalDefaults(
    profile: { id: string; taxId: string | null },
    currentProjectId: string,
  ): Promise<{
    contractorAddress?: string;
    contractorRegistrationNo?: string;
    contractorRepresentative?: string;
  }> {
    const recentBids = await this.prisma.bid.findMany({
      where: {
        contractorId: profile.id,
        tender: { projectId: { not: currentProjectId } },
      },
      orderBy: { updatedAt: 'desc' },
      take: 20,
      select: { termsJson: true },
    });

    let contractorAddress: string | undefined;
    let contractorRegistrationNo: string | undefined;
    let contractorRepresentative: string | undefined;

    for (const bid of recentBids) {
      const terms = (bid.termsJson as BidTermsV1 | null)?.contractTerms;
      if (!terms) {
        continue;
      }
      if (!contractorAddress && terms.contractorAddress?.trim()) {
        contractorAddress = terms.contractorAddress.trim();
      }
      if (!contractorRegistrationNo && terms.contractorRegistrationNo?.trim()) {
        contractorRegistrationNo = terms.contractorRegistrationNo.trim();
      }
      if (
        !contractorRepresentative &&
        terms.contractorRepresentative?.trim()
      ) {
        contractorRepresentative = terms.contractorRepresentative.trim();
      }
      if (
        contractorAddress &&
        contractorRegistrationNo &&
        contractorRepresentative
      ) {
        break;
      }
    }

    return {
      contractorAddress,
      contractorRegistrationNo:
        contractorRegistrationNo || profile.taxId?.trim() || undefined,
      contractorRepresentative,
    };
  }
}
