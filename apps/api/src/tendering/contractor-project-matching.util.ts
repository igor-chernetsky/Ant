/**
 * Shared rules for matching contractors to a project (notifications, coverage UI).
 */
export function contractorProjectTypeMatches(
  contractorProjectTypes: string[],
  projectType: string,
): boolean {
  return (
    contractorProjectTypes.length === 0 ||
    contractorProjectTypes.includes(projectType)
  );
}

/**
 * Strict "covers the whole scope" rule: every project tag must be one of the
 * contractor's specialties. Used where the question is coverage — "how many
 * contractors can take all of these trades" — not for notifications.
 */
export function contractorTagsMatchProject(
  contractorTagSlugs: string[],
  projectTagSlugs: string[],
): boolean {
  if (projectTagSlugs.length === 0) {
    return true;
  }
  if (contractorTagSlugs.length === 0) {
    return false;
  }
  return projectTagSlugs.every((slug) => contractorTagSlugs.includes(slug));
}

/**
 * Notification rule: a contractor is relevant when the project shares **at least half**
 * of its specialties with their profile (rounded up).
 *
 * The strict rule above was reused for the "new project matching your specialties"
 * email, so a project auto-tagged with nine trades only reached contractors who
 * happened to have all nine ticked — one missing tag silently excluded an otherwise
 * perfect match. Half is the compromise: still targeted, no longer knife-edge.
 */
export function contractorTagsMeetMatchingThreshold(
  contractorTagSlugs: string[],
  projectTagSlugs: string[],
): boolean {
  if (projectTagSlugs.length === 0) {
    return true;
  }
  if (contractorTagSlugs.length === 0) {
    return false;
  }
  const shared = projectTagSlugs.filter((slug) =>
    contractorTagSlugs.includes(slug),
  ).length;
  return shared * 2 >= projectTagSlugs.length;
}

/**
 * Tag groups a contractor cannot pick in their profile.
 *
 * `service` tags (e.g. `modernization`, "Modernization & reconstruction") are
 * filters for the public catalogue, and the contractor/designer specialty pickers
 * deliberately hide them (`tag.groupSlug !== 'service'`). Projects, however, receive
 * these tags from AI reconciliation — so a project could be tagged with something no
 * contractor is able to select, and strict matching then reported "nobody matches"
 * for a tag that was never selectable in the first place.
 */
const NON_SELECTABLE_TAG_GROUPS = new Set(['service']);

/** Project tag slugs that a contractor profile could actually contain. */
export function contractorSelectableTagSlugs(
  tags: Array<{ slug: string; groupSlug?: string | null }>,
): string[] {
  return tags
    .filter(
      (tag) => !tag.groupSlug || !NON_SELECTABLE_TAG_GROUPS.has(tag.groupSlug),
    )
    .map((tag) => tag.slug);
}
