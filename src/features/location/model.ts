/** Sharing the position at the end of a job: pure rules, no React, no browser API. */
import type { VisitLocation } from '@glasfaser/contracts';
import type { z } from 'zod';

export type Position = z.infer<typeof VisitLocation>;
/** What the form keeps: a shared position, or the reason why there is none. */
export type LocationAnswer = { position: Position | null; reason: string };

export const emptyLocation = (): LocationAnswer => ({ position: null, reason: '' });
export const isAnswered = (a: LocationAnswer) => a.position !== null || a.reason.trim().length >= 3;

/** The two request fields. A shared position wins over a reason typed before. */
export const toLocationFields = (a: LocationAnswer) => ({
  location: a.position,
  noLocationReason: a.position ? null : a.reason.trim() || null,
});
