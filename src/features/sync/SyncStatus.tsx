'use client';

import { onlineManager, useIsFetching, useMutationState } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { useToday } from '@/features/jobs/queries';
import { useFormat } from '@/shared/lib/format';

/** Online state as TanStack Query sees it: the same signal that pauses and resumes mutations. */
export const useOnline = () => useSyncExternalStore(onlineManager.subscribe.bind(onlineManager), () => onlineManager.isOnline(), () => true);

/**
 * Explicit Offline / Syncing / Synced state (spec §15). While offline, mutations wait in
 * TanStack Query's queue with their request ids and are sent again on reconnect.
 */
export function SyncStatus({ variant = 'light' }: { variant?: 'light' | 'dark' }) {
  const { t } = useTranslation();
  const f = useFormat();
  const online = useOnline();
  const fetching = useIsFetching();
  const waiting = useMutationState({ filters: { status: 'pending' } }).length;
  const today = useToday();

  const state = !online ? 'offline' : fetching > 0 || waiting > 0 ? 'syncing' : 'synced';
  const label =
    state === 'offline'
      ? waiting > 0
        ? t('tw.sync.offlineWaiting', { count: waiting })
        : t('tw.sync.offline')
      : state === 'syncing'
        ? t('tw.sync.syncing')
        : today.data
          ? t('tw.sync.synced', { time: f.time(today.data.syncedAt) })
          : t('tw.sync.online');

  return (
    <span className={`sync sync-${variant}`} data-state={state} role="status" aria-live="polite">
      <span className="sync-dot" aria-hidden="true" />
      {label}
    </span>
  );
}
