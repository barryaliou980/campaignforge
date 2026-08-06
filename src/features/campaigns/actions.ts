'use server';

import { revalidatePath } from 'next/cache';

import { db } from '@/lib/db';
import { saveCampaignSchema } from '@/schemas/campaign';

export interface SavedCampaign {
  id: string;
  keyword: string;
}

export type SaveCampaignResult =
  | { ok: true; data: SavedCampaign }
  | { ok: false; error: string };

/** Pristine form: not a success, not an error yet. */
export type SaveCampaignState = SaveCampaignResult | { ok: false; error: null };

export const initialSaveCampaignState: SaveCampaignState = { ok: false, error: null };

export async function saveCampaign(
  _previousState: SaveCampaignState,
  formData: FormData,
): Promise<SaveCampaignResult> {
  const parsed = saveCampaignSchema.safeParse({
    keyword: formData.get('keyword'),
    seoTitle: formData.get('seoTitle'),
    seoDescription: formData.get('seoDescription'),
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  try {
    const campaign = await db.campaign.create({
      data: parsed.data,
      select: { id: true, keyword: true },
    });

    revalidatePath('/campaigns');

    return { ok: true, data: campaign };
  } catch (error) {
    // Connection drop, constraint violation, anything else: log it server-side,
    // hand the user a plain message, never a stack trace.
    console.error('saveCampaign failed', error);
    return { ok: false, error: 'Could not save the campaign. Try again in a moment.' };
  }
}
