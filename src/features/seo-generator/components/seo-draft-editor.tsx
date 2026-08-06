'use client';

import { useState } from 'react';

import { CharacterMeter } from '@/components/shared/character-meter';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { SEO_DESCRIPTION_RANGE, SEO_TITLE_RANGE } from '@/domain/seo';

import type { SeoDraft } from '../actions';

interface SeoDraftEditorProps {
  draft: SeoDraft;
}

/**
 * Editable view of a generated draft. Mount it with `key={draft.generatedAt}` so a
 * fresh generation replaces the local edits instead of merging into them.
 */
export function SeoDraftEditor({ draft }: SeoDraftEditorProps) {
  const [seoTitle, setSeoTitle] = useState(draft.seoTitle);
  const [seoDescription, setSeoDescription] = useState(draft.seoDescription);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Draft for “{draft.keyword}”</CardTitle>
        <CardDescription>
          Edit anything that does not fit your voice. The meters follow what search
          engines actually display.
        </CardDescription>
      </CardHeader>

      <CardContent className="grid gap-6">
        <div className="grid gap-2">
          <Label htmlFor="seo-title">SEO title</Label>
          <Input
            id="seo-title"
            name="seoTitle"
            value={seoTitle}
            onChange={(event) => setSeoTitle(event.target.value)}
            aria-describedby="seo-title-meter"
          />
          <CharacterMeter id="seo-title-meter" value={seoTitle} range={SEO_TITLE_RANGE} />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="seo-description">Meta description</Label>
          <Textarea
            id="seo-description"
            name="seoDescription"
            rows={4}
            value={seoDescription}
            onChange={(event) => setSeoDescription(event.target.value)}
            aria-describedby="seo-description-meter"
          />
          <CharacterMeter
            id="seo-description-meter"
            value={seoDescription}
            range={SEO_DESCRIPTION_RANGE}
          />
        </div>
      </CardContent>
    </Card>
  );
}
