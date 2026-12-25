'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Draft } from './model';

/**
 * Working copy of the report while the technician fills it in. Kept in sessionStorage (this tab
 * only, gone when the tab closes) so a reload or a lost connection does not wipe the answers.
 * It is a cache, not a source of truth: nothing is complete until the server acknowledges it.
 * The key includes the order version, so a re-planned order never reuses an old draft.
 */
/** Bump when the Draft shape changes, so a draft saved by an older build is never loaded. */
const DRAFT_SHAPE = 4;
const key = (jobId: number, version: number) => `glasfaser.draft.s${DRAFT_SHAPE}.${jobId}.v${version}`;

export function useDraft(jobId: number, version: number, create: () => Draft) {
  const [draft, setDraft] = useState<Draft>(() => {
    try {
      const raw = window.sessionStorage.getItem(key(jobId, version));
      return raw ? { ...create(), ...(JSON.parse(raw) as Partial<Draft>) } : create();
    } catch {
      return create();
    }
  });

  useEffect(() => {
    try {
      window.sessionStorage.setItem(key(jobId, version), JSON.stringify(draft));
    } catch {
      // Storage full or blocked: the form still works, it just won't survive a reload.
    }
  }, [draft, jobId, version]);

  const update = useCallback(<K extends keyof Draft>(k: K, v: Draft[K] | ((old: Draft[K]) => Draft[K])) => {
    setDraft((d) => ({ ...d, [k]: typeof v === 'function' ? (v as (old: Draft[K]) => Draft[K])(d[k]) : v }));
  }, []);

  const clear = useCallback(() => window.sessionStorage.removeItem(key(jobId, version)), [jobId, version]);

  return { draft, update, clear };
}
