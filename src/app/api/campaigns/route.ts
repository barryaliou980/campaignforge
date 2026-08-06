import { toPublicCampaign } from '@/domain/campaign';
import { db } from '@/lib/db';

/**
 * The endpoint is public and unpaginated, so the payload needs a ceiling.
 * Generous for this dataset, and bounded is the point.
 */
export const MAX_CAMPAIGNS = 100;

/**
 * Public, read-only list of campaigns. Never mutates. The `select` below is an
 * allowlist: a column added to the model stays invisible here until someone
 * adds it deliberately.
 */
export async function GET(): Promise<Response> {
  try {
    const rows = await db.campaign.findMany({
      select: {
        id: true,
        url: true,
        description: true,
        targetAudience: true,
        seoTitle: true,
        seoDescription: true,
        createdAt: true,
        _count: { select: { utmLinks: true, adVariants: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: MAX_CAMPAIGNS,
    });

    return Response.json({ campaigns: rows.map(toPublicCampaign) });
  } catch (error) {
    // Log the cause server-side; the client gets a sentence, never a stack trace
    // or a Prisma message that would describe the schema.
    console.error('GET /api/campaigns failed', error);
    return Response.json({ error: 'Could not load campaigns.' }, { status: 500 });
  }
}
