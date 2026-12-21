import { Body, Controller, Get, Header, HttpCode, Param, Patch, Post, Put, Query, Req, Res, UseGuards } from '@nestjs/common';
import { Request, Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { JwtPayload } from '../auth/jwt-payload';
import { hasRole } from '../auth/roles.decorator';
import { resolveLocaleFromRequest } from '../localization/request-locale';
import { UsersService } from '../users/users.service';
import { TenderInvitesService } from '../supply-directory/tender-invites.service';
import {
  InviteDirectoryRecipientsDto,
  InviteManualRecipientDto,
} from '../supply-directory/supply-directory.types';
import { BidMessagesService } from './bid-messages.service';
import { BidAnalysisService } from './bid-analysis.service';
import { BidOffersService } from './bid-offers.service';
import { SendBidMessageDto, SubmitCounterOfferDto, UpdateBidContractTermsDto, AnswerClarificationQuestionDto, PublishTenderDto, UpdateTenderDeadlineDto } from './tendering.types';
import { PresignClarificationAttachmentDto } from './clarification-attachments.types';
import { TenderClarificationsService } from './tender-clarifications.service';
import { TendersService } from './tenders.service';
import { CommercialProposalService } from './commercial-proposal.service';
import { ContractorProfilesService } from './contractor-profiles.service';
import { ProjectReviewsService } from '../projects/project-reviews.service';
import { parseCommercialProposalLocales } from './commercial-proposal.i18n';

@Controller('v1/projects/:projectId/tender')
@UseGuards(JwtAuthGuard)
export class ProjectTenderController {
  constructor(
    private readonly tendersService: TendersService,
    private readonly bidAnalysis: BidAnalysisService,
    private readonly bidOffers: BidOffersService,
    private readonly bidMessages: BidMessagesService,
    private readonly usersService: UsersService,
    private readonly commercialProposal: CommercialProposalService,
    private readonly clarifications: TenderClarificationsService,
    private readonly tenderInvites: TenderInvitesService,
    private readonly contractorProfiles: ContractorProfilesService,
    private readonly projectReviews: ProjectReviewsService,
  ) {}

  private async resolveUser(req: Request & { user: JwtPayload }) {
    return this.usersService.findOrCreateFromJwt(req.user);
  }

  @Get()
  async getTender(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
  ) {
    const user = await this.resolveUser(req);
    const locale = resolveLocaleFromRequest(req, user.preferredLocale);
    const isAdmin = hasRole(req.user, 'admin');
    const tender = await this.tendersService.getForProject(
      user.id,
      projectId,
      locale,
      { isAdmin },
    );
    return tender ?? { tender: null };
  }

  @Get('publish-preview')
  async getPublishPreview(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
  ) {
    const user = await this.resolveUser(req);
    return this.tendersService.getPublishPreview(user.id, projectId);
  }

  @Get('contractor-coverage')
  async getContractorCoverage(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
  ) {
    const user = await this.resolveUser(req);
    return this.tendersService.getContractorCoverage(user.id, projectId);
  }

  @Post()
  async createTender(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
    @Body() body: PublishTenderDto,
  ) {
    const user = await this.resolveUser(req);
    return this.tendersService.createTender(user.id, projectId, body);
  }

  @Post('start')
  async startTender(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
    @Body() body: PublishTenderDto,
  ) {
    const user = await this.resolveUser(req);
    return this.tendersService.startTender(user.id, projectId, body);
  }

  @Post('revert')
  @HttpCode(204)
  async revertTender(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
  ) {
    const user = await this.resolveUser(req);
    await this.tendersService.revertTenderToEstimated(user.id, projectId);
  }

  @Post('release-award')
  async releaseAward(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
  ) {
    const user = await this.resolveUser(req);
    return this.tendersService.releaseAwardedContractor(user.id, projectId);
  }

  @Patch('deadline')
  async updateTenderDeadline(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
    @Body() body: UpdateTenderDeadlineDto,
  ) {
    const user = await this.resolveUser(req);
    return this.tendersService.updateTenderDeadline(user.id, projectId, body);
  }

  @Post('invites')
  async inviteFromDirectory(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
    @Body() body: InviteDirectoryRecipientsDto,
  ) {
    const user = await this.resolveUser(req);
    return this.tenderInvites.inviteFromDirectory(user.id, projectId, body, {
      isAdmin: hasRole(req.user, 'admin'),
    });
  }

  @Post('invites/manual')
  async inviteManual(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
    @Body() body: InviteManualRecipientDto,
  ) {
    const user = await this.resolveUser(req);
    return this.tenderInvites.inviteManual(user.id, projectId, body, {
      isAdmin: hasRole(req.user, 'admin'),
    });
  }

  @Get('clarification-questions')
  async listClarificationQuestions(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
  ) {
    const user = await this.resolveUser(req);
    const locale = resolveLocaleFromRequest(req, user.preferredLocale);
    return this.clarifications.listForClient(user.id, projectId, locale);
  }

  @Patch('clarification-questions/:questionId')
  async answerClarificationQuestion(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
    @Param('questionId') questionId: string,
    @Body() body: AnswerClarificationQuestionDto,
  ) {
    const user = await this.resolveUser(req);
    const locale = resolveLocaleFromRequest(req, user.preferredLocale);
    return this.clarifications.answerQuestion(
      user.id,
      projectId,
      questionId,
      body,
      locale,
    );
  }

  @Post('clarification-questions/:questionId/attachments/presign')
  async presignClarificationAttachment(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
    @Param('questionId') questionId: string,
    @Body() body: PresignClarificationAttachmentDto,
  ) {
    const user = await this.resolveUser(req);
    return this.clarifications.presignAttachment(
      user.id,
      projectId,
      questionId,
      body,
    );
  }

  @Post(
    'clarification-questions/:questionId/attachments/:attachmentId/complete',
  )
  async completeClarificationAttachment(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
    @Param('questionId') questionId: string,
    @Param('attachmentId') attachmentId: string,
  ) {
    const user = await this.resolveUser(req);
    return this.clarifications.completeAttachment(
      user.id,
      projectId,
      questionId,
      attachmentId,
    );
  }

  @Get(
    'clarification-questions/:questionId/attachments/:attachmentId/download-url',
  )
  async getClarificationAttachmentDownloadUrl(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
    @Param('questionId') questionId: string,
    @Param('attachmentId') attachmentId: string,
  ) {
    const user = await this.resolveUser(req);
    return this.clarifications.getAttachmentDownloadUrl(
      user.id,
      projectId,
      questionId,
      attachmentId,
    );
  }

  @Post(
    'clarification-questions/:questionId/attachments/:attachmentId/delete',
  )
  @HttpCode(204)
  async deleteClarificationAttachment(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
    @Param('questionId') questionId: string,
    @Param('attachmentId') attachmentId: string,
  ) {
    const user = await this.resolveUser(req);
    await this.clarifications.deleteAttachment(
      user.id,
      projectId,
      questionId,
      attachmentId,
    );
  }

  @Get('bids/analysis')
  async getBidAnalysis(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
  ) {
    const user = await this.resolveUser(req);
    return this.bidAnalysis.getAnalysis(user.id, projectId);
  }

  @Get('bids/:bidId/contractor-profile')
  async getBidContractorProfile(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
    @Param('bidId') bidId: string,
  ) {
    const user = await this.resolveUser(req);
    return this.contractorProfiles.getProfileForBidClient(
      user.id,
      projectId,
      bidId,
      { isAdmin: hasRole(req.user, 'admin') },
    );
  }

  @Get('bids/:bidId/contractor-documents/:documentId/download-url')
  async getBidContractorDocumentDownload(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
    @Param('bidId') bidId: string,
    @Param('documentId') documentId: string,
  ) {
    const user = await this.resolveUser(req);
    return this.contractorProfiles.getDocumentDownloadForBidClient(
      user.id,
      projectId,
      bidId,
      documentId,
      { isAdmin: hasRole(req.user, 'admin') },
    );
  }

  @Get('bids/:bidId/contractor-reviews')
  async getBidContractorReviews(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
    @Param('bidId') bidId: string,
  ) {
    const user = await this.resolveUser(req);
    return this.projectReviews.listForBidClient(user.id, projectId, bidId, {
      isAdmin: hasRole(req.user, 'admin'),
    });
  }

  @Get(
    'bids/:bidId/contractor-reviews/:reviewId/attachments/:attachmentId/download-url',
  )
  async getBidContractorReviewAttachmentDownload(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
    @Param('bidId') bidId: string,
    @Param('reviewId') reviewId: string,
    @Param('attachmentId') attachmentId: string,
  ) {
    const user = await this.resolveUser(req);
    return this.projectReviews.getReviewAttachmentDownloadForBidClient(
      user.id,
      projectId,
      bidId,
      reviewId,
      attachmentId,
      { isAdmin: hasRole(req.user, 'admin') },
    );
  }

  @Post('bids/analysis')
  async analyzeBids(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
  ) {
    const user = await this.resolveUser(req);
    return this.bidAnalysis.analyzeBids(user.id, projectId);
  }

  @Post('bids/:bidId/select')
  async selectBid(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
    @Param('bidId') bidId: string,
  ) {
    const user = await this.resolveUser(req);
    const locale = resolveLocaleFromRequest(req, user.preferredLocale);
    return this.tendersService.selectBid(user.id, projectId, bidId, locale);
  }

  @Get('counter-offer-targets')
  async listCounterOfferTargets(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
  ) {
    const user = await this.resolveUser(req);
    return this.bidOffers.listPendingCounterOfferTargets(user.id, projectId);
  }

  @Get('bids/:bidId/counter-offers')
  async listCounterOffers(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
    @Param('bidId') bidId: string,
  ) {
    const user = await this.resolveUser(req);
    const locale = resolveLocaleFromRequest(req, user.preferredLocale);
    return this.bidOffers.listForBid(user.id, bidId, projectId, locale);
  }

  @Post('bids/:bidId/counter-offers')
  async createCounterOffer(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
    @Param('bidId') bidId: string,
    @Body() body: SubmitCounterOfferDto,
  ) {
    const user = await this.resolveUser(req);
    return this.bidOffers.createClientCounterOffer(
      user.id,
      projectId,
      bidId,
      body,
    );
  }

  @Get('bids/:bidId/messages')
  async listBidMessages(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
    @Param('bidId') bidId: string,
  ) {
    const user = await this.resolveUser(req);
    return this.bidMessages.listMessages(user.id, bidId, projectId);
  }

  @Post('bids/:bidId/messages')
  async sendBidMessage(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
    @Param('bidId') bidId: string,
    @Body() body: SendBidMessageDto,
  ) {
    const user = await this.resolveUser(req);
    return this.bidMessages.sendMessage(user.id, bidId, body, projectId);
  }

  @Put('bids/:bidId/presence')
  @HttpCode(204)
  async touchBidChatPresence(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
    @Param('bidId') bidId: string,
  ) {
    const user = await this.resolveUser(req);
    await this.bidMessages.touchPresence(user.id, bidId, projectId);
  }

  @Patch('bids/:bidId/contract-terms')
  async updateBidContractTerms(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
    @Param('bidId') bidId: string,
    @Body() body: UpdateBidContractTermsDto,
  ) {
    const user = await this.resolveUser(req);
    const locale = resolveLocaleFromRequest(req, user.preferredLocale);
    return this.tendersService.updateBidContractTermsForClient(
      user.id,
      projectId,
      bidId,
      body,
      locale,
    );
  }

  @Get('bids/:bidId/commercial-proposal/attachments-count')
  async countCommercialProposalAttachments(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
    @Param('bidId') bidId: string,
  ) {
    const user = await this.resolveUser(req);
    const count = await this.commercialProposal.countAttachments(
      user.id,
      bidId,
      projectId,
    );
    return { count };
  }

  @Get('bids/:bidId/commercial-proposal')
  async downloadCommercialProposal(
    @Req() req: Request & { user: JwtPayload },
    @Param('projectId') projectId: string,
    @Param('bidId') bidId: string,
    @Query('withAttachments') withAttachments: string | undefined,
    @Query('locales') localesRaw: string | undefined,
    @Res() res: Response,
  ) {
    const user = await this.resolveUser(req);
    const fallbackLocale = resolveLocaleFromRequest(req, user.preferredLocale);
    const locales = parseCommercialProposalLocales(localesRaw);
    const includeAttachments =
      withAttachments === '1' || withAttachments === 'true';

    const { buffer, fileName, contentType } =
      await this.commercialProposal.renderDownload(user.id, bidId, projectId, {
        locales: locales.length > 0 ? locales : [fallbackLocale],
        withAttachments: includeAttachments,
      });
    res.setHeader('Content-Type', contentType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${fileName}"`,
    );
    res.send(buffer);
  }
}
