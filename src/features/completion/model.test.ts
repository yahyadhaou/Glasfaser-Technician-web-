import { CompletionRequest } from '@glasfaser/contracts';
import { describe, expect, it } from 'vitest';
import { bookedPositions, buildSteps, emptyDraft, parseDecimal, questionsFor, toCompletionRequest, validateStep, type Catalog, type Draft, type Questions, type ResultOption } from './model';

const q: Questions = { gfta: 'required', splice: 'optional', material: 'required', signature: 'required', ont: 'off' };
const photo = (group: Draft['evidence'][number]['group'], id: number) => ({ localId: `l${id}`, group, name: `${group}.jpg`, evidenceId: id, status: 'done' as const });
const catalog: Catalog = [
  { ref: '10060231', name: { de: 'Kleiner Decken-/Wanddurchbruch', en: 'Small breakthrough' }, unit: 'pcs', kind: 'service' },
  { ref: '10075542', name: { de: 'Gf-Kabel einziehen/einblasen u. verlegen', en: 'Lay fibre cable' }, unit: 'm', kind: 'service' },
];

const results: ResultOption[] = [
  { ref: '10060202', kind: 'result_done', name: { de: 'Gf-TA Connect Only', en: 'GF-TA connect only' }, unit: 'pcs', questions: { gfta: 'required', signature: 'required' } },
  { ref: '10060210', kind: 'result_failed', name: { de: 'nicht erledigt – Connect Auftrag', en: 'Not done' }, unit: 'pcs', questions: { gfta: 'required' } },
];

describe('buildSteps', () => {
  it('starts with the result, keeps template order, drops questions that are off, ends with the summary', () => {
    expect(buildSteps(q)).toEqual(['result', 'gfta', 'splice', 'material', 'signature', 'summary']);
  });
});

describe('result step', () => {
  it('blocks until a result is chosen, then shows only its questions', () => {
    const d = emptyDraft(1, 'A');
    expect(validateStep('result', d, {})).toEqual({ result: 'chooseResult' });
    expect(buildSteps(questionsFor(results, d.resultRef))).toEqual(['result', 'summary']);
    d.resultRef = '10060202';
    expect(validateStep('result', d, {})).toEqual({});
    expect(buildSteps(questionsFor(results, d.resultRef))).toEqual(['result', 'gfta', 'signature', 'summary']);
  });

  it('never uses a "nicht erledigt" position for the completion report', () => {
    expect(questionsFor(results, '10060210')).toEqual({});
  });

  it('sends the chosen result with the report', () => {
    const d = emptyDraft(1, 'A');
    d.resultRef = '10060202';
    expect(toCompletionRequest(d, {}, 3).resultRef).toBe('10060202');
  });
});

describe('parseDecimal', () => {
  it.each([['−24,9', -24.9], ['-24.9', -24.9], [' 12 ', 12], ['abc', null], ['', null], ['1,2,3', null]])('%s → %s', (raw, out) => {
    expect(parseDecimal(raw)).toBe(out);
  });
});

describe('validateStep', () => {
  it('a required question must be answered', () => {
    expect(validateStep('gfta', emptyDraft(1, 'A'), q)).toEqual({ answer: 'required' });
  });

  it('an optional question may be skipped', () => {
    expect(validateStep('splice', emptyDraft(1, 'A'), q)).toEqual({});
  });

  it('needs a location per installed GF-TA, but photos never block', () => {
    const d = emptyDraft(2, 'A');
    d.gfta = { done: true, count: '2', locations: ['Wohnzimmer', ''] };
    expect(validateStep('gfta', d, q)).toEqual({ locations: 'locations' });
    d.gfta.locations[1] = 'Flur';
    expect(validateStep('gfta', d, q)).toEqual({});
  });

  it('splicing without a photo is fine', () => {
    const d = emptyDraft(1, 'A');
    d.splice = { done: true, count: '4', minutes: '30' };
    expect(validateStep('splice', d, q)).toEqual({});
  });

  it('price list quantities: pieces are whole numbers, metres may have decimals', () => {
    const d = emptyDraft(1, 'A');
    d.material.positions = { '10060231': '1,5', '10075542': '12,5' };
    expect(validateStep('material', d, q, catalog)).toEqual({ 'pos.10060231': 'wholeNumber' });
    d.material.positions['10060231'] = '2';
    expect(validateStep('material', d, q, catalog)).toEqual({});
    d.material.positions['10075542'] = 'zwölf';
    expect(validateStep('material', d, q, catalog)).toEqual({ 'pos.10075542': 'number' });
  });

  it('required material needs at least one entry', () => {
    expect(validateStep('material', emptyDraft(1, 'A'), q, catalog)).toEqual({ answer: 'required' });
  });

  it('the summary waits for running uploads', () => {
    const d = emptyDraft(1, 'A');
    d.location = { position: null, reason: 'Kein GPS' };
    d.evidence = [{ ...photo('site', 4), status: 'uploading', evidenceId: null }];
    expect(validateStep('summary', d, q)).toEqual({ evidence: 'uploading' });
  });
});

describe('bookedPositions', () => {
  it('keeps catalogue order and drops empty or zero quantities', () => {
    const d = emptyDraft(1, 'A');
    d.material.positions = { '10075542': '38', '10060231': '0' };
    expect(bookedPositions(d, catalog).map((p) => [p.item.ref, p.quantity])).toEqual([['10075542', 38]]);
  });
});

describe('toCompletionRequest', () => {
  it('builds a body the contract accepts; off and skipped questions are null', () => {
    const d = emptyDraft(1, 'Sabine Krüger');
    d.resultRef = '10060220';
    d.location = { position: null, reason: 'Kein GPS im Keller' };
    d.gfta = { done: true, count: '1', locations: [' Wohnzimmer '] };
    d.material = { positions: { '10060231': '2', '10075542': '38,5' }, other: [{ name: 'Kabelbinder', quantity: '10 Stk' }, { name: '', quantity: '' }] };
    d.evidence = [photo('signature', 3)];
    d.signature = { name: 'Sabine Krüger', evidenceLocalId: 'l3' };

    const body = toCompletionRequest(d, q, 4, catalog);
    expect(CompletionRequest.safeParse(body).success).toBe(true);
    expect(body.answers.gfta).toEqual({ done: true, count: 1, locations: ['Wohnzimmer'] });
    expect(body.answers.splice).toBeNull();
    expect(body.answers.ont).toBeNull();
    expect(body.answers.material).toEqual({
      positions: [{ ref: '10060231', quantity: 2 }, { ref: '10075542', quantity: 38.5 }],
      other: [{ name: 'Kabelbinder', quantity: '10 Stk' }],
    });
    expect(body.answers.signature).toEqual({ name: 'Sabine Krüger', evidenceId: 3 });
    expect(body.evidenceIds).toEqual([3]);
  });
});

describe('location on the last screen', () => {
  const position = { latitude: 51.5, longitude: 7.46, accuracyM: 8, capturedAt: '2026-12-28T10:00:00.000Z' };

  it('blocks sending until a position or a reason is given', () => {
    const d = emptyDraft(1, 'A');
    expect(validateStep('summary', d, q)).toEqual({ location: 'location' });
    d.location = { position: null, reason: 'Kein GPS' };
    expect(validateStep('summary', d, q)).toEqual({});
    d.location = { position, reason: '' };
    expect(validateStep('summary', d, q)).toEqual({});
  });

  it('sends the position and drops an earlier reason', () => {
    const d = emptyDraft(1, 'A');
    d.location = { position, reason: 'Kein GPS' };
    expect(toCompletionRequest(d, q, 1)).toMatchObject({ location: position, noLocationReason: null });
  });
});
