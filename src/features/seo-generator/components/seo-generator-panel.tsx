'use client';

import { useActionState } from 'react';
import { Link2, LoaderCircle, Sparkles, TriangleAlert } from 'lucide-react';

import { SubmitButton } from '@/components/shared/submit-button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CAMPAIGN_URL_MAX } from '@/domain/campaign';

import { analyzeUrl } from '../actions';
import { initialAnalyzeUrlState } from '../state';
import { CampaignDraftEditor } from './campaign-draft-editor';

export function SeoGeneratorPanel() {
  const [state, formAction, isPending] = useActionState(analyzeUrl, initialAnalyzeUrlState);

  const error = state.ok ? null : state.error;
  const draft = state.ok ? state.data : null;
  const showDraft = Boolean(draft) && !isPending;
  const showEmptyState = !draft && !error && !isPending;

  return (
    <section className="grid gap-6">
      <form action={formAction} className="grid gap-2">
        <Label htmlFor="url">Page URL</Label>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            id="url"
            name="url"
            type="url"
            inputMode="url"
            placeholder="https://example.com/product"
            maxLength={CAMPAIGN_URL_MAX}
            autoComplete="url"
            required
            aria-describedby="url-hint"
            aria-invalid={error ? true : undefined}
            className="sm:flex-1"
          />
          <SubmitButton pendingLabel="Analysing…" className="sm:w-auto">
            <Sparkles aria-hidden="true" />
            Analyze
          </SubmitButton>
        </div>

        <p id="url-hint" className="text-xs text-muted-foreground">
          A public page we can read. Everything comes back in the language of that page.
        </p>
      </form>

      {/*
        Status only. The editor lives outside this region: its character meters change
        on every keystroke and would otherwise be announced continuously.
      */}
      <div role="status" aria-live="polite" className="empty:hidden">
        {isPending ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            Reading the page and drafting your copy… this takes a few seconds.
          </p>
        ) : null}

        {!isPending && error ? (
          <p className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {error}
          </p>
        ) : null}

        {showDraft ? (
          <p className="text-sm text-valid">Analysis ready — review and edit it below.</p>
        ) : null}
      </div>

      {showDraft && draft ? <CampaignDraftEditor key={draft.generatedAt} draft={draft} /> : null}

      {showEmptyState ? (
        <div className="grid justify-items-center gap-2 rounded-lg border border-dashed p-10 text-center">
          <Link2 className="size-5 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm font-medium">No analysis yet</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Paste the address of the page you want to promote. You will get a description,
            the audience it speaks to, and SEO copy you can edit before saving.
          </p>
        </div>
      ) : null}
    </section>
  );
}
