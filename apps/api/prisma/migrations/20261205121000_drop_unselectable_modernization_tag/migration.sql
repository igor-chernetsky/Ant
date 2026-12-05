-- The `modernization` tag was seeded into the `service` group, which the contractor
-- and designer specialty pickers deliberately hide (`groupSlug !== 'service'`).
-- Projects still received it from AI scope tagging, so matching reported "nobody
-- covers these trades" for a tag that no contractor could select. Its meaning is
-- already carried by the `modernization_reconstruction` project type.
DELETE FROM "project_tags"
 WHERE "tag_id" IN (SELECT "id" FROM "tags" WHERE "slug" = 'modernization');

DELETE FROM "tags" WHERE "slug" = 'modernization';
