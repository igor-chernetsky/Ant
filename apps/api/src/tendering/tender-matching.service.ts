import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Project,
  ProjectStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { LocationsService } from '../locations/locations.service';
import { ContractorProfilesService } from './contractor-profiles.service';
import {
  contractorSelectableTagSlugs,
  contractorTagsMatchProject,
} from './contractor-project-matching.util';
import type { ContractorCoveragePreview } from './tendering.types';

const MAX_TENDER_INVITATIONS = 8;

@Injectable()
export class TenderMatchingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly contractorProfiles: ContractorProfilesService,
    private readonly locations: LocationsService,
  ) {}

  async findInvitees(project: Project, excludeUserId: string): Promise<string[]> {
    const contractors = await this.prisma.contractorProfile.findMany({
      where: {
        regionCode: project.regionCode,
        userId: { not: excludeUserId },
        kind: project.projectType === 'design' ? 'designer' : 'contractor',
        OR: [
          { projectTypes: { isEmpty: true } },
          { projectTypes: { has: project.projectType } },
        ],
      },
      orderBy: { createdAt: 'asc' },
      select: { id: true, serviceLocationsJson: true },
    });

    const projectLocation = {
      regionSlug: project.locationRegionSlug,
      areaSlug: project.locationAreaSlug,
    };

    return contractors
      .filter((contractor) => {
        const serviceLocations = this.contractorProfiles.parseServiceLocations(
          contractor.serviceLocationsJson,
        );
        return this.locations.contractorMatchesProject(
          serviceLocations,
          projectLocation,
        );
      })
      .slice(0, MAX_TENDER_INVITATIONS)
      .map((c) => c.id);
  }

  assertProjectEligibleForTender(project: Project): void {
    const allowed: ProjectStatus[] = [
      ProjectStatus.estimated,
      ProjectStatus.clarification,
      ProjectStatus.in_tender,
    ];
    if (!allowed.includes(project.status)) {
      throw new BadRequestException(
        'Project must be estimated before starting a tender',
      );
    }
  }

  async getContractorCoverageForProject(
    project: Project & {
      tags: Array<{
        tag: { slug: string; label: string; group: { slug: string } | null };
      }>;
    },
    excludeUserId: string,
  ): Promise<ContractorCoveragePreview> {
    const projectTags = project.tags.map((row) => ({
      slug: row.tag.slug,
      label: row.tag.label,
    }));
    /**
     * Count only tags a contractor could select: a `service`-group tag is not in the
     * specialty picker, so counting it reported "0 contractors cover your trades"
     * even when the crafts themselves were fully covered.
     */
    const projectTagSlugs = contractorSelectableTagSlugs(
      project.tags.map((row) => ({
        slug: row.tag.slug,
        groupSlug: row.tag.group?.slug ?? null,
      })),
    );
    const projectLocation = {
      regionSlug: project.locationRegionSlug,
      areaSlug: project.locationAreaSlug,
    };
    const locationLabel =
      this.locations.formatProjectDistrict({
        regionSlug: project.locationRegionSlug,
        areaSlug: project.locationAreaSlug,
        note: project.locationNote,
      }) ||
      this.locations.formatLocationLabel(
        project.locationRegionSlug,
        project.locationAreaSlug,
      );

    const contractors = await this.prisma.contractorProfile.findMany({
      where: {
        regionCode: project.regionCode,
        userId: { not: excludeUserId },
        kind: project.projectType === 'design' ? 'designer' : 'contractor',
        OR: [
          { projectTypes: { isEmpty: true } },
          { projectTypes: { has: project.projectType } },
        ],
      },
      select: {
        tagSlugs: true,
        projectTypes: true,
        serviceLocationsJson: true,
      },
    });

    const locationMatched = contractors.filter((contractor) => {
      const serviceLocations = this.contractorProfiles.parseServiceLocations(
        contractor.serviceLocationsJson,
      );
      return this.locations.contractorMatchesProject(
        serviceLocations,
        projectLocation,
      );
    });

    const contractorCount = locationMatched.filter((contractor) =>
      contractorTagsMatchProject(contractor.tagSlugs ?? [], projectTagSlugs),
    ).length;

    const multipleTrades = projectTagSlugs.length > 1;

    return {
      locationLabel,
      projectTags,
      contractorCount,
      multipleTrades,
      suggestSplitProject: multipleTrades && contractorCount === 0,
      suggestInviteFromDirectory: contractorCount <= 11,
      registryInviteCount: 0,
    };
  }
}
