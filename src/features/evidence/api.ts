import { EvidenceUploadResponse, type EvidenceGroup } from '@glasfaser/contracts';
import type { z } from 'zod';
import { http } from '@/shared/api/client';
import { newRequestId } from '@/shared/lib/request-id';

export type Group = z.infer<typeof EvidenceGroup>;

/** Best-effort device position for the proof photo. Never blocks the upload for long. */
export function currentPosition(timeoutMs = 4000): Promise<{ latitude: number; longitude: number } | null> {
  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) return Promise.resolve(null);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60_000 },
    );
  });
}

/**
 * Uploads one file as evidence of a job:
 *  1. POST …/evidence/upload-url → the server registers the evidence (status "pending") and signs a URL;
 *  2. PUT the bytes straight to object storage. The server verifies and marks it "uploaded".
 * Upload state lives on the server (spec §14); the browser only keeps the returned id.
 */
export async function uploadEvidence(jobId: number, group: Group, file: File, signal?: AbortSignal): Promise<number> {
  const pos = await currentPosition();
  const ticket = await http.post(
    `/work-orders/${jobId}/evidence/upload-url`,
    {
      group,
      fileName: file.name,
      mimeType: file.type,
      size: file.size,
      capturedAt: new Date(file.lastModified || Date.now()).toISOString(),
      latitude: pos?.latitude ?? null,
      longitude: pos?.longitude ?? null,
    },
    EvidenceUploadResponse,
    newRequestId(),
  );
  await http.uploadFile(ticket.uploadUrl, file, signal);
  return ticket.evidenceId;
}
