'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { buildUtmUrl } from '@/domain/utm';
import { db } from '@/lib/db';
import { createUtmLinkSchema, deleteUtmLinkSchema } from '@/schemas/utm';

import type {
  CreateUtmLinkResult,
  CreateUtmLinkState,
  DeleteUtmLinkResult,
  DeleteUtmLinkState,
  UtmField,
} from './state';

const UTM_FIELDS: ReadonlySet<string> = new Set<UtmField>([
  'baseUrl',
  'utmSource',
  'utmMedium',
  'utmCampaign',
]);

function isUtmField(value: unknown): value is UtmField {
  return typeof value === 'string' && UTM_FIELDS.has(value);
}

/** The detail page owns the links; the list page shows a per-campaign count. */
function revalidateCampaign(campaignId: string): void {
  revalidatePath(`/campaigns/${campaignId}`);
  revalidatePath('/campaigns');
}

/**
 * Maps Zod issues onto the inputs that caused them. Read straight from `issues`
 * rather than through `z.flattenError`, which loses the key types once the schema
 * carries a `transform`.
 */
function toFieldErrors(error: z.ZodError): {
  error: string;
  fieldErrors: Partial<Record<UtmField, string>>;
} {
  const fieldErrors: Partial<Record<UtmField, string>> = {};

  for (const issue of error.issues) {
    const field = issue.path[0];

    // First issue wins: one message per input, not a stack of them.
    if (isUtmField(field) && !fieldErrors[field]) {
      fieldErrors[field] = issue.message;
    }
  }

  // The summary keeps the aria-live region useful even when the blamed field is
  // one the form does not render, such as a forged campaignId.
  const summary =
    Object.values(fieldErrors)[0] ??
    error.issues[0]?.message ??
    'Check the form and try again.';

  return { error: summary, fieldErrors };
}

export async function createUtmLink(
  _previousState: CreateUtmLinkState,
  formData: FormData,
): Promise<CreateUtmLinkResult> {
  const parsed = createUtmLinkSchema.safeParse({
    campaignId: formData.get('campaignId'),
    baseUrl: formData.get('baseUrl'),
    utmSource: formData.get('utmSource'),
    utmMedium: formData.get('utmMedium'),
    utmCampaign: formData.get('utmCampaign'),
  });

  if (!parsed.success) {
    const { error, fieldErrors } = toFieldErrors(parsed.error);
    return { ok: false, error, fieldErrors };
  }

  const { campaignId, baseUrl, utmSource, utmMedium, utmCampaign } = parsed.data;
  const finalUrl = buildUtmUrl(baseUrl, { utmSource, utmMedium, utmCampaign });

  try {
    const duplicate = await db.utmLink.findFirst({
      where: { campaignId, finalUrl },
      select: { id: true },
    });

    if (duplicate) {
      return {
        ok: false,
        error: 'This tracking link already exists for this campaign.',
      };
    }

    const link = await db.utmLink.create({
      data: { campaignId, baseUrl, utmSource, utmMedium, utmCampaign, finalUrl },
      select: { id: true, finalUrl: true },
    });

    revalidateCampaign(campaignId);

    return { ok: true, data: link };
  } catch (error) {
    // Foreign-key violation on a forged campaignId, connection drop, anything
    // else: log it server-side, hand the user a plain message, never a stack trace.
    console.error('createUtmLink failed', error);
    return { ok: false, error: 'Could not save the tracking link. Try again in a moment.' };
  }
}

export async function deleteUtmLink(
  _previousState: DeleteUtmLinkState,
  formData: FormData,
): Promise<DeleteUtmLinkResult> {
  const parsed = deleteUtmLinkSchema.safeParse({
    id: formData.get('id'),
    campaignId: formData.get('campaignId'),
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  const { id, campaignId } = parsed.data;

  try {
    await db.utmLink.delete({ where: { id } });

    revalidateCampaign(campaignId);

    return { ok: true };
  } catch (error) {
    console.error('deleteUtmLink failed', error);
    return { ok: false, error: 'Could not delete that link. Try again in a moment.' };
  }
}
