import { CompletionRequest, FailedVisitRequest, ReportQuestion, TechStatusRequest } from '@glasfaser/contracts';
import { HttpResponse, http } from 'msw';
import { db, save } from '../db';
import { canTransition, fail, findJob, idempotent, latency, requireTechnician, toDto, transition } from '../server';

const base = '/api/v1';

export const jobHandlers = [
  http.get(`${base}/technicians/me/today`, async ({ request }) => {
    await latency();
    const me = requireTechnician(request);
    if (me instanceof Response) return me;
    const items = db.jobs
      .filter((j) => j.technicianId === me)
      .map((r) => {
        const { id, number, status, priority, scheduledStart, scheduledEnd, slaDueAt, customerName, address, version } = r.job;
        return { id, number, status, priority, scheduledStart, scheduledEnd, slaDueAt, customerName, address, version };
      })
      .sort((a, b) => a.scheduledStart.localeCompare(b.scheduledStart));
    return HttpResponse.json({ date: db.day, syncedAt: new Date().toISOString(), items });
  }),

  http.get(`${base}/technicians/me/jobs/:id`, async ({ request, params }) => {
    await latency();
    const me = requireTechnician(request);
    if (me instanceof Response) return me;
    const r = findJob(me, Number(params.id));
    // Another technician's order answers 404, not 403: it does not reveal that the order exists.
    return r ? HttpResponse.json(toDto(r)) : fail(404, 'not_found', 'Order not found.');
  }),

  http.post(`${base}/work-orders/:id/status`, async ({ request, params }) => {
    await latency();
    const me = requireTechnician(request);
    if (me instanceof Response) return me;
    return idempotent(request, async () => {
      const r = findJob(me, Number(params.id));
      if (!r) return fail(404, 'not_found', 'Order not found.');
      const body = TechStatusRequest.safeParse(await request.json().catch(() => null));
      if (!body.success) return fail(400, 'validation_failed', 'Invalid body.', body.error.flatten());
      if (body.data.expectedVersion !== r.job.version) return fail(409, 'version_conflict', 'The order changed meanwhile.', { currentVersion: r.job.version });
      if (!canTransition(r.job.status, body.data.to)) return fail(409, 'transition_not_allowed', `Cannot go from ${r.job.status} to ${body.data.to}.`);
      transition(r, body.data.to, request.headers.get('Idempotency-Key')!);
      return HttpResponse.json({ job: toDto(r) });
    });
  }),

  http.post(`${base}/work-orders/:id/completion`, async ({ request, params }) => {
    await latency();
    const me = requireTechnician(request);
    if (me instanceof Response) return me;
    return idempotent(request, async () => {
      const r = findJob(me, Number(params.id));
      if (!r) return fail(404, 'not_found', 'Order not found.');
      const body = CompletionRequest.safeParse(await request.json().catch(() => null));
      if (!body.success) return fail(400, 'validation_failed', 'Invalid body.', body.error.flatten());
      if (body.data.expectedVersion !== r.job.version) return fail(409, 'version_conflict', 'The order changed meanwhile.', { currentVersion: r.job.version });
      if (r.job.status !== 'in_progress') return fail(409, 'transition_not_allowed', 'Start the work first.');

      // The result decides the template; its required questions must be answered (spec §12 "Complete work").
      const { answers, evidenceIds, resultRef } = body.data;
      const result = r.job.results.find((x) => x.ref === resultRef && x.kind === 'result_done');
      if (!result) return fail(422, 'validation_failed', 'Unknown result position for a completed job.', { resultRef });
      const missing = ReportQuestion.options.filter((q) => result.questions[q] === 'required' && answers[q] === null);
      if (missing.length) return fail(422, 'completion_requirements_unmet', 'Required answers are missing.', { missing });
      // Booked positions must be on this job's price list, each at most once.
      const refs = answers.material?.positions.map((p) => p.ref) ?? [];
      const unknown = refs.filter((ref) => !r.job.catalog.some((c) => c.ref === ref));
      if (unknown.length || new Set(refs).size !== refs.length) return fail(422, 'validation_failed', 'Unknown or repeated price list position.', { positions: unknown });
      const pcs = answers.material?.positions.filter((p) => !['m', 'hour'].includes(r.job.catalog.find((c) => c.ref === p.ref)!.unit) && !Number.isInteger(p.quantity)) ?? [];
      if (pcs.length) return fail(422, 'validation_failed', 'Pieces must be whole numbers.', { positions: pcs.map((p) => p.ref) });
      // Every referenced file must be this order's, and uploaded. Photos themselves are optional.
      const bad = evidenceIds.filter((id) => !db.evidence.some((e) => e.id === id && e.jobId === r.job.id && e.status === 'uploaded'));
      if (bad.length) return fail(422, 'validation_failed', 'Unknown or unfinished uploads.', { evidenceIds: bad });

      r.report = answers;
      r.resultRef = resultRef;
      r.location = body.data.location;
      r.noLocationReason = body.data.noLocationReason;
      transition(r, 'completed', request.headers.get('Idempotency-Key')!);
      return HttpResponse.json({ job: toDto(r) });
    });
  }),

  http.post(`${base}/work-orders/:id/failed-visit`, async ({ request, params }) => {
    await latency();
    const me = requireTechnician(request);
    if (me instanceof Response) return me;
    return idempotent(request, async () => {
      const r = findJob(me, Number(params.id));
      if (!r) return fail(404, 'not_found', 'Order not found.');
      const body = FailedVisitRequest.safeParse(await request.json().catch(() => null));
      if (!body.success) return fail(400, 'validation_failed', 'Invalid body.', body.error.flatten());
      if (body.data.expectedVersion !== r.job.version) return fail(409, 'version_conflict', 'The order changed meanwhile.', { currentVersion: r.job.version });
      if (!['on_route', 'arrived', 'in_progress'].includes(r.job.status)) return fail(409, 'transition_not_allowed', 'Not on a visit.');
      // Customer not met / not reachable: the calls are the proof (spec §12).
      if ((body.data.reason === 'not_met' || body.data.reason === 'not_reachable') && body.data.callAttempts.length === 0) return fail(422, 'validation_failed', 'Log at least one call.');
      if (!r.job.results.some((x) => x.ref === body.data.resultRef && x.kind === 'result_failed')) return fail(422, 'validation_failed', 'Unknown "nicht erledigt" position.', { resultRef: body.data.resultRef });
      // Without a shared location, a site photo is the proof of the visit.
      const mine = db.evidence.filter((e) => e.jobId === r.job.id && e.status === 'uploaded' && body.data.evidenceIds.includes(e.id));
      if (mine.length !== new Set(body.data.evidenceIds).size) return fail(422, 'validation_failed', 'Unknown or unfinished uploads.');
      if (!body.data.location && !mine.some((e) => e.group === 'site')) return fail(422, 'validation_failed', 'Share the location or add a site photo.');
      r.resultRef = body.data.resultRef;
      r.location = body.data.location;
      r.noLocationReason = body.data.noLocationReason;
      r.job.failedVisits += 1;
      transition(r, 'failed', request.headers.get('Idempotency-Key')!);
      save();
      return HttpResponse.json({ job: toDto(r) });
    });
  }),
];
