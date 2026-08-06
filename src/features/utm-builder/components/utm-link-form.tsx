'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { Check, TriangleAlert } from 'lucide-react';

import { CopyButton } from '@/components/shared/copy-button';
import { SubmitButton } from '@/components/shared/submit-button';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { type BaseUrlError, buildUtmUrl, normalizeBaseUrl, slugifyUtmValue } from '@/domain/utm';

import { createUtmLink } from '../actions';
import { type UtmField, initialCreateUtmLinkState } from '../state';

/** Shown in place of the preview while the base URL is not usable yet. */
const BASE_URL_HINT: Record<BaseUrlError, string> = {
  empty: 'Enter a destination URL to see the tracking link.',
  invalid: 'That does not look like a valid URL yet.',
  'unsupported-scheme': 'Only http and https links can be tracked.',
};

interface UtmFormFieldProps {
  id: string;
  name: UtmField;
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  placeholder: string;
  error?: string;
  /** Shows the stored value when slugification changed what was typed. */
  normalized?: string;
}

function UtmFormField({
  id,
  name,
  label,
  value,
  onValueChange,
  placeholder,
  error,
  normalized,
}: UtmFormFieldProps) {
  const errorId = `${id}-error`;
  const noteId = `${id}-note`;
  const showNote = Boolean(normalized) && normalized !== value;
  const describedBy =
    [error ? errorId : null, showNote ? noteId : null].filter(Boolean).join(' ') || undefined;

  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name={name}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        placeholder={placeholder}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
      />
      {showNote ? (
        <p id={noteId} className="text-muted-foreground font-mono text-xs">
          stored as {normalized}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-destructive text-xs">
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface UtmLinkFormProps {
  campaignId: string;
  /** The campaign's own page, so the common case needs no typing. */
  defaultBaseUrl: string;
  /** Slug of the campaign URL, used to seed utm_campaign. */
  defaultUtmCampaign: string;
}

/**
 * Guided builder for a tracking link. The preview runs the same pure functions the
 * Server Action uses, so what the user sees is exactly what gets stored.
 */
export function UtmLinkForm({
  campaignId,
  defaultBaseUrl,
  defaultUtmCampaign,
}: UtmLinkFormProps) {
  const [baseUrl, setBaseUrl] = useState(defaultBaseUrl);
  const [utmSource, setUtmSource] = useState('');
  const [utmMedium, setUtmMedium] = useState('');
  const [utmCampaign, setUtmCampaign] = useState(defaultUtmCampaign);
  const [state, formAction] = useActionState(createUtmLink, initialCreateUtmLinkState);

  const lastCreatedId = useRef<string | null>(null);

  useEffect(() => {
    if (!state.ok || state.data.id === lastCreatedId.current) {
      return;
    }

    lastCreatedId.current = state.data.id;
    setBaseUrl(defaultBaseUrl);
    setUtmSource('');
    setUtmMedium('');
    setUtmCampaign(defaultUtmCampaign);
  }, [state, defaultBaseUrl, defaultUtmCampaign]);

  const error = state.ok ? null : state.error;
  const fieldErrors = state.ok ? undefined : state.fieldErrors;
  const created = state.ok ? state.data : null;

  const base = normalizeBaseUrl(baseUrl);
  const sourceSlug = slugifyUtmValue(utmSource);
  const mediumSlug = slugifyUtmValue(utmMedium);
  const campaignSlug = slugifyUtmValue(utmCampaign);

  // Both branches read `base` while it is still narrowed; deriving the hint later
  // from `preview` would lose that.
  const preview = base.ok
    ? buildUtmUrl(base.url, {
        utmSource: sourceSlug,
        utmMedium: mediumSlug,
        utmCampaign: campaignSlug,
      })
    : null;

  const previewHint = base.ok ? null : BASE_URL_HINT[base.reason];

  // Splitting on the first `?` lets the tags stand out from the page they tag.
  const queryStart = preview === null ? -1 : preview.indexOf('?');
  const previewBase = preview === null ? null : queryStart === -1 ? preview : preview.slice(0, queryStart);
  const previewQuery = preview === null || queryStart === -1 ? null : preview.slice(queryStart + 1);

  return (
    <Card>
      <CardHeader className="gap-2">
        <h3>Build a tracking link</h3>
        <p className="text-muted-foreground text-sm">
          Values are lowercased and hyphenated so your analytics tool groups them as one
          source instead of several.
        </p>
      </CardHeader>

      <form action={formAction}>
        <input type="hidden" name="campaignId" value={campaignId} />

        <CardContent className="grid gap-6">
          <UtmFormField
            id="utm-base-url"
            name="baseUrl"
            label="Destination URL"
            value={baseUrl}
            onValueChange={setBaseUrl}
            placeholder="shop.example.com/promo"
            error={fieldErrors?.baseUrl}
          />

          <div className="grid gap-6 sm:grid-cols-2">
            <UtmFormField
              id="utm-source"
              name="utmSource"
              label="Source"
              value={utmSource}
              onValueChange={setUtmSource}
              placeholder="newsletter"
              error={fieldErrors?.utmSource}
              normalized={sourceSlug}
            />

            <UtmFormField
              id="utm-medium"
              name="utmMedium"
              label="Medium"
              value={utmMedium}
              onValueChange={setUtmMedium}
              placeholder="email"
              error={fieldErrors?.utmMedium}
              normalized={mediumSlug}
            />
          </div>

          <UtmFormField
            id="utm-campaign"
            name="utmCampaign"
            label="Campaign"
            value={utmCampaign}
            onValueChange={setUtmCampaign}
            placeholder="spring-sale"
            error={fieldErrors?.utmCampaign}
            normalized={campaignSlug}
          />

          <div className="border-border bg-secondary grid justify-items-start gap-3 border p-4">
            <p className="eyebrow">The link you will share</p>

            {previewBase ? (
              <>
                <p className="font-mono text-xs leading-relaxed break-all">
                  <span className="text-muted-foreground">{previewBase}</span>
                  {previewQuery ? (
                    <span className="text-foreground font-medium">?{previewQuery}</span>
                  ) : null}
                </p>
                <CopyButton value={preview ?? ''} label="the previewed tracking link" />
              </>
            ) : (
              <p className="text-muted-foreground text-xs">{previewHint}</p>
            )}
          </div>
        </CardContent>

        <CardFooter className="mt-6 flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
          <SubmitButton pendingLabel="Adding…">Add tracking link</SubmitButton>

          <div role="status" aria-live="polite" className="empty:hidden">
            {error ? (
              <p className="text-destructive flex items-start gap-2 text-sm">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {error}
              </p>
            ) : null}

            {created ? (
              <p className="text-valid flex items-center gap-2 text-sm">
                <Check className="size-4 shrink-0" aria-hidden="true" />
                Tracking link added.
              </p>
            ) : null}
          </div>
        </CardFooter>
      </form>
    </Card>
  );
}
