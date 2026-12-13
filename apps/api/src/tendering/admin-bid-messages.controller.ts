import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { BidMessagesService } from './bid-messages.service';

/**
 * Read-only admin view of client–contractor bid chats (support / moderation).
 * The public bid-message endpoints stay owner+contractor only; this is the only
 * admin path into the correspondence.
 */
@Controller('v1/admin/bid-messages')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class AdminBidMessagesController {
  constructor(private readonly bidMessages: BidMessagesService) {}

  @Get()
  listConversations() {
    return this.bidMessages.listConversationsForAdmin();
  }

  @Get(':bidId')
  conversation(@Param('bidId') bidId: string) {
    return this.bidMessages.listMessagesForAdmin(bidId);
  }
}
