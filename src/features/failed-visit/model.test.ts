import { FailedVisitRequest } from '@glasfaser/contracts';
import { describe, expect, it } from 'vitest';
import { toRequest, validate, type FailedVisitForm } from './model';

const position = { latitude: 51.5, longitude: 7.46, accuracyM: 8, capturedAt: '2026-12-28T10:00:00.000Z' };
const form = (p: Partial<FailedVisitForm>): FailedVisitForm => ({ resultRef: '10060210', reason: 'ne3_fault', note: 'Kein Signal', calls: [], evidence: [], location: { position, reason: '' }, ...p });

describe('failed visit proof', () => {
  it('needs no site photo when the location is shared', () => {
    expect(validate(form({}))).toEqual({});
    expect(FailedVisitRequest.safeParse(toRequest(form({}), 1)).success).toBe(true);
  });

  it('needs a reason and a site photo without a location', () => {
    expect(validate(form({ location: { position: null, reason: '' } }))).toEqual({ location: 'location', site: 'sitePhoto' });
    expect(validate(form({ location: { position: null, reason: 'Kein GPS' } }))).toEqual({ site: 'sitePhoto' });
  });

  it('phone reasons still need calls and the call list', () => {
    expect(validate(form({ reason: 'not_reachable' }))).toEqual({ calls: 'calls', callList: 'callList' });
  });
});
