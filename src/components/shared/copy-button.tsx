'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy, TriangleAlert } from 'lucide-react';

import { Button } from '@/components/ui/button';

type CopyStatus = 'idle' | 'copied' | 'error';

const RESET_DELAY_MS = 2000;

const STATUS_LABEL: Record<CopyStatus, string> = {
  idle: 'Copy',
  copied: 'Copied',
  error: 'Copy failed',
};

interface CopyButtonProps {
  value: string;
  /**
   * What is being copied, appended to the accessible name. A list of links must
   * not present a screen reader with a row of identical "Copy" buttons.
   */
  label: string;
  disabled?: boolean;
}

export function CopyButton({ value, label, disabled }: CopyButtonProps) {
  const [status, setStatus] = useState<CopyStatus>('idle');
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timeout.current), []);

  async function handleCopy(): Promise<void> {
    clearTimeout(timeout.current);

    try {
      // Absent outside a secure context; the throw is caught here rather than
      // pretending the copy worked.
      await navigator.clipboard.writeText(value);
      setStatus('copied');
    } catch {
      setStatus('error');
    }

    timeout.current = setTimeout(() => setStatus('idle'), RESET_DELAY_MS);
  }

  const Icon = status === 'copied' ? Check : status === 'error' ? TriangleAlert : Copy;

  return (
    <span className="inline-flex items-center">
      <Button type="button" variant="outline" size="sm" onClick={handleCopy} disabled={disabled}>
        <Icon aria-hidden="true" />
        {STATUS_LABEL[status]}
        <span className="sr-only"> {label}</span>
      </Button>

      <span role="status" aria-live="polite" className="sr-only">
        {status === 'copied' ? 'Copied to clipboard' : null}
        {status === 'error' ? 'Could not copy. Select the text and copy it manually.' : null}
      </span>
    </span>
  );
}
