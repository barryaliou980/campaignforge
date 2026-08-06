'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { db } from '@/lib/db';
import {
  deleteCampaignSchema,
  saveCampaignSchema,
  updateCampaignSchema,
} from '@/schemas/campaign';

import type {
  DeleteCampaignResult,
  DeleteCampaignState,
  SaveCampaignResult,
  SaveCampaignState,
  UpdateCampaignResult,
  UpdateCampaignState,
} from './state';

export async function saveCampaign(
  _previousState: SaveCampaignState,
  formData: FormData,
): Promise<SaveCampaignResult> {
  const parsed = saveCampaignSchema.safeParse({
    url: formData.get('url'),
    description: formData.get('description'),
    targetAudience: formData.get('targetAudience'),
    seoTitle: formData.get('seoTitle'),
    seoDescription: formData.get('seoDescription'),
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  try {
    const campaign = await db.campaign.create({
      data: parsed.data,
      select: { id: true, url: true },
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

export async function updateCampaign(
  _previousState: UpdateCampaignState,
  formData: FormData,
): Promise<UpdateCampaignResult> {
  const parsed = updateCampaignSchema.safeParse({
    id: formData.get('id'),
    description: formData.get('description'),
    targetAudience: formData.get('targetAudience'),
    seoTitle: formData.get('seoTitle'),
    seoDescription: formData.get('seoDescription'),
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  const { id, ...fields } = parsed.data;

  try {
    await db.campaign.update({ where: { id }, data: fields, select: { id: true } });

    revalidatePath(`/campaigns/${id}`);
    revalidatePath('/campaigns');

    return { ok: true, data: { id } };
  } catch (error) {
    console.error('updateCampaign failed', error);
    return { ok: false, error: 'Could not save your changes. Try again in a moment.' };
  }
}

export async function deleteCampaign(
  _previousState: DeleteCampaignState,
  formData: FormData,
): Promise<DeleteCampaignResult> {
  const parsed = deleteCampaignSchema.safeParse({ id: formData.get('id') });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  const { id } = parsed.data;

  try {
    // The Prisma cascade takes the utmLinks and adVariants with it, so this one
    // delete is the whole write. A missing id throws P2025 and lands in the
    // catch, which is right: the row is gone either way, and the message stays
    // generic rather than confirming whether an id exists.
    await db.campaign.delete({ where: { id } });
  } catch (error) {
    console.error('deleteCampaign failed', error);
    return { ok: false, error: 'Could not delete that campaign. Try again in a moment.' };
  }

  revalidatePath(`/campaigns/${id}`);
  revalidatePath('/campaigns');

  /*
    Outside the try/catch on purpose. `redirect` works by throwing a NEXT_REDIRECT
    error; inside the block above, the catch would swallow it and show "Could not
    delete" after a delete that in fact succeeded.
  */
  redirect('/campaigns');
}
