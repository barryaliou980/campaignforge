'use client';

import { useActionState } from 'react';
import { LoaderCircle, Search, Sparkles, TriangleAlert } from 'lucide-react';

import { SubmitButton } from '@/components/shared/submit-button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { KEYWORD_RANGE } from '@/domain/seo';

import { generateSeo } from '../actions';
import { initialGenerateSeoState } from '../state';
import { SeoDraftEditor } from './seo-draft-editor';

export function SeoGeneratorPanel() {
  const [state, formAction, isPending] = useActionState(generateSeo, initialGenerateSeoState);

  const error = state.ok ? null : state.error;
  const draft = state.ok ? state.data : null;
  const showDraft = Boolean(draft) && !isPending;
  const showEmptyState = !draft && !error && !isPending;

  return (
    <section className="grid gap-6">
      <form action={formAction} className="grid gap-2">
        <Label htmlFor="keyword">Target keyword</Label>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            id="keyword"
            name="keyword"
            placeholder="running shoes for flat feet"
            maxLength={KEYWORD_RANGE.max}
            autoComplete="off"
            required
            aria-describedby="keyword-hint"
            aria-invalid={error ? true : undefined}
            className="sm:flex-1"
          />
          <SubmitButton pendingLabel="Generating…" className="sm:w-auto">
            <Sparkles aria-hidden="true" />
            Generate
          </SubmitButton>
        </div>

        <p id="keyword-hint" className="text-xs text-muted-foreground">
          One keyword or phrase, {KEYWORD_RANGE.min}–{KEYWORD_RANGE.max} characters. The
          draft comes back in the same language as your keyword.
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
            Writing your title and meta description… this takes a few seconds.
          </p>
        ) : null}

        {!isPending && error ? (
          <p className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {error}
          </p>
        ) : null}

        {showDraft ? (
          <p className="text-sm text-valid">Draft ready — review and edit it below.</p>
        ) : null}
      </div>

      {showDraft && draft ? <SeoDraftEditor key={draft.generatedAt} draft={draft} /> : null}

      {showEmptyState ? (
        <div className="grid justify-items-center gap-2 rounded-lg border border-dashed p-10 text-center">
          <Search className="size-5 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm font-medium">No draft yet</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Enter the keyword you want the page to rank for. You will get an SEO title and
            a meta description you can edit before saving.
          </p>
        </div>
      ) : null}
    </section>
  );
}
