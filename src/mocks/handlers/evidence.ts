import { EvidenceUploadRequest } from '@glasfaser/contracts';
import { HttpResponse, http } from 'msw';
import { db, save } from '../db';
import { fail, findJob, idempotent, latency, requireTechnician } from '../server';

const base = '/api/v1';
/** Stands in for the S3-compatible bucket. In production uploadUrl is a pre-signed absolute URL. */
const STORAGE = '/mock-storage/evidence';

export const evidenceHandlers = [
  http.post(`${base}/work-orders/:id/evidence/upload-url`, async ({ request, params }) => {
    await latency();
    const me = requireTechnician(request);
    if (me instanceof Response) return me;
    return idempotent(request, async () => {
      const r = findJob(me, Number(params.id));
      if (!r) return fail(404, 'not_found', 'Order not found.');
      const body = EvidenceUploadRequest.safeParse(await request.json().catch(() => null));
      if (!body.success) return fail(400, 'validation_failed', 'File not accepted.', body.error.flatten());
      const id = db.nextEvidenceId++;
      db.evidence.push({ id, jobId: r.job.id, group: body.data.group, fileName: body.data.fileName, status: 'pending', size: body.data.size });
      save();
      return HttpResponse.json({ evidenceId: id, uploadUrl: `${STORAGE}/${id}?signature=mock`, expiresAt: new Date(Date.now() + 15 * 60_000).toISOString() });
    });
  }),

  // The object storage itself: accepts the bytes, then the "server" marks the evidence as uploaded.
  http.put(`${STORAGE}/:id`, async ({ request, params }) => {
    await latency();
    const e = db.evidence.find((x) => x.id === Number(params.id));
    if (!e) return new HttpResponse(null, { status: 404 });
    const bytes = await request.arrayBuffer();
    if (bytes.byteLength === 0) return new HttpResponse(null, { status: 400 });
    e.status = 'uploaded';
    e.size = bytes.byteLength;
    save();
    return new HttpResponse(null, { status: 200 });
  }),
];
