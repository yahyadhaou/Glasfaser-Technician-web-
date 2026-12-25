'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { uploadEvidence, type Group } from './api';

export const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'];
export const MAX_BYTES = 25 * 1024 * 1024;

/** What the report keeps about a file. Plain data: it survives a reload in the draft. */
export type EvidenceRef = { localId: string; group: Group; name: string; evidenceId: number | null; status: 'uploading' | 'done' | 'failed' | 'rejected' };

/**
 * Local upload queue for one job. Starts each upload at once, keeps a preview while the page is
 * open, and lets the technician retry a failed one. `initial` comes from the saved draft.
 */
export function useEvidence(jobId: number, initial: EvidenceRef[], onChange: (items: EvidenceRef[]) => void) {
  const [items, setItems] = useState<EvidenceRef[]>(() => initial.map((i) => (i.status === 'uploading' ? { ...i, status: 'failed' } : i)));
  const files = useRef(new Map<string, File>());
  const previews = useRef(new Map<string, string>());
  const changed = useRef(onChange);
  changed.current = onChange;

  useEffect(() => changed.current(items), [items]);
  useEffect(() => () => previews.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const patch = (localId: string, p: Partial<EvidenceRef>) => setItems((list) => list.map((i) => (i.localId === localId ? { ...i, ...p } : i)));

  const start = useCallback(
    (localId: string, group: Group, file: File) => {
      patch(localId, { status: 'uploading' });
      uploadEvidence(jobId, group, file).then(
        (evidenceId) => patch(localId, { status: 'done', evidenceId }),
        () => patch(localId, { status: 'failed' }),
      );
    },
    [jobId],
  );

  const add = useCallback(
    /** Queues the files and starts their uploads. Returns the new local ids, in order. */
    (group: Group, list: FileList | File[]): string[] => {
      const ids: string[] = [];
      for (const file of Array.from(list)) {
        const localId = crypto.randomUUID();
        const ok = ACCEPTED_TYPES.includes(file.type) && file.size <= MAX_BYTES;
        files.current.set(localId, file);
        if (file.type.startsWith('image/')) previews.current.set(localId, URL.createObjectURL(file));
        setItems((l) => [...l, { localId, group, name: file.name, evidenceId: null, status: ok ? 'uploading' : 'rejected' }]);
        if (ok) start(localId, group, file);
        ids.push(localId);
      }
      return ids;
    },
    [start],
  );

  const retry = (localId: string) => {
    const file = files.current.get(localId);
    const item = items.find((i) => i.localId === localId);
    if (file && item) start(localId, item.group, file);
  };

  const remove = (localId: string) => {
    const url = previews.current.get(localId);
    if (url) URL.revokeObjectURL(url);
    previews.current.delete(localId);
    files.current.delete(localId);
    setItems((l) => l.filter((i) => i.localId !== localId));
  };

  return {
    items,
    add,
    retry,
    remove,
    preview: (localId: string) => previews.current.get(localId) ?? null,
    /** A file that failed after a reload cannot be retried: its bytes are gone. */
    canRetry: (localId: string) => files.current.has(localId),
    of: (group: Group) => items.filter((i) => i.group === group && i.status !== 'rejected'),
    busy: items.some((i) => i.status === 'uploading'),
  };
}

export type EvidenceApi = ReturnType<typeof useEvidence>;
