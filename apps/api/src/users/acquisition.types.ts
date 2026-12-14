export const ACQUISITION_SOURCES = [
  'facebook',
  'instagram',
  'google',
  'referral',
  'outreach',
  'other',
] as const;

export type AcquisitionSource = (typeof ACQUISITION_SOURCES)[number];

export function isAcquisitionSource(value: unknown): value is AcquisitionSource {
  return (
    typeof value === 'string' &&
    (ACQUISITION_SOURCES as readonly string[]).includes(value)
  );
}

export class SetAcquisitionSourceDto {
  source!: AcquisitionSource;
  /** Free text, used when source is "other". */
  detail?: string;
}
