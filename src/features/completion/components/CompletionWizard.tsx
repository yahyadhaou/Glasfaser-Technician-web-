'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useEvidence } from '@/features/evidence/useEvidence';
import { PhotoDrop } from '@/features/evidence/PhotoDrop';
import type { TechJob } from '@/features/jobs/api';
import { LocationShare } from '@/features/location/LocationShare';
import { addressLine, mapsUrl } from '@/shared/lib/format';
import { newRequestId } from '@/shared/lib/request-id';
import { Field, useErrorText } from '@/shared/ui';
import { missingFrom, useSubmitCompletion } from '../api';
import { buildSteps, emptyDraft, questionsFor, toCompletionRequest, validateStep, type ResultOption, type Step, type StepErrors } from '../model';
import { useDraft } from '../useDraft';
import { ReportSummary } from './ReportSummary';
import { ResultPicker } from './ResultPicker';
import { StepFields } from './StepFields';

/**
 * TW2 "Focus" layout: one question per screen, progress on top, the site beside it.
 * Orchestration only: rules in model.ts, inputs in StepFields, uploads in features/evidence.
 */
export function CompletionWizard({ job }: { job: TechJob }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'en' ? 'en' : 'de';
  const router = useRouter();
  const errorText = useErrorText();
  const results = job.results as ResultOption[];
  const catalog = job.catalog;
  const customerName = `${job.customer.firstName} ${job.customer.lastName}`;
  const { draft, update, clear } = useDraft(job.id, job.version, () => emptyDraft(job.building.plannedGfta, customerName));
  // The chosen result decides the questions; steps follow it live.
  const questions = useMemo(() => questionsFor(results, draft.resultRef), [results, draft.resultRef]);
  const steps = useMemo(() => buildSteps(questions), [questions]);
  const result = results.find((r) => r.ref === draft.resultRef) ?? null;
  const ev = useEvidence(job.id, draft.evidence, (items) => update('evidence', items));
  const [index, setIndex] = useState(0);
  // Errors show only after the user tried to go on, then follow the draft live (fixed = gone).
  const [attempted, setAttempted] = useState(false);
  const [serverMissing, setServerMissing] = useState<string[] | null>(null);
  const submit = useSubmitCompletion();
  // One request id per "Complete" press, kept across automatic retries and offline resume.
  const requestId = useRef<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const step = steps[index]!;
  const isLast = step === 'summary';
  const errors: StepErrors = attempted ? validateStep(step, draft, questions, catalog) : {};
  const goTo = (i: number) => {
    setAttempted(false);
    setIndex(i);
  };

  // Move focus to the new step's title so screen readers announce it.
  useEffect(() => heading.current?.focus(), [index]);

  const next = () => {
    if (Object.keys(validateStep(step, draft, questions, catalog)).length) {
      setAttempted(true);
      return;
    }
    if (!isLast) {
      goTo(index + 1);
      return;
    }
    // Validate everything once more before sending: the draft may come from an earlier visit.
    const firstBad = steps.findIndex((s) => Object.keys(validateStep(s, draft, questions, catalog)).length > 0);
    if (firstBad !== -1 && firstBad !== index) {
      setIndex(firstBad);
      setAttempted(true);
      return;
    }
    requestId.current ??= newRequestId();
    setServerMissing(null);
    submit.mutate(
      { jobId: job.id, body: toCompletionRequest(draft, questions, job.version, catalog), requestId: requestId.current },
      {
        onSuccess: () => {
          clear();
          router.replace(`/heute?job=${job.id}&done=1`);
        },
        onError: (err) => {
          requestId.current = null;
          const missing = missingFrom(err);
          if (missing) setServerMissing(missing.map((m) => t(`questions.${m}`)));
        },
      },
    );
  };

  const stepName = (s: Step) => (s === 'summary' ? t('tw.wizard.summary') : s === 'result' ? t('tw.result.title') : t(`questions.${s}`));
  const title = stepName(step);
  const hint = isLast ? t('tw.wizard.summaryHint') : step === 'result' ? t('tw.result.hint') : t(`tw.wizard.hint.${step}`);
  const mode = isLast || step === 'result' ? 'required' : (questions[step] ?? 'off');

  return (
    <div className="focus">
      <main className="focus-main card">
        <div className="row muted">
          <span>{job.number} · {result && step !== 'result' ? result.name[lang] : t('tw.wizard.title')}</span>
          <span className="spacer" />
          <span style={{ fontWeight: 600 }}>{t('tw.wizard.stepOf', { n: index + 1, total: steps.length })}</span>
        </div>
        <ol className="bars" aria-label={t('tw.wizard.progress')}>
          {steps.map((s, i) => (
            <li key={s} data-state={i < index ? 'done' : i === index ? 'now' : 'todo'}>
              <button type="button" disabled={i > index} onClick={() => goTo(i)} aria-current={i === index ? 'step' : undefined}>
                <span className="sr-only">{stepName(s)}</span>
              </button>
            </li>
          ))}
        </ol>
        <h1 ref={heading} tabIndex={-1} className="focus-title">
          {title}
          {mode === 'optional' && <span className="pill pill-grey" style={{ marginLeft: 10, verticalAlign: 'middle' }}>{t('tw.wizard.optional')}</span>}
        </h1>
        <p className="focus-hint">{hint}</p>

        <div className="stack">
          {isLast ? (
            <>
              <ReportSummary
                draft={draft}
                questions={questions}
                catalog={catalog}
                result={result}
                version={job.version}
                steps={steps.filter((s) => s !== 'summary')}
                onEdit={(q) => goTo(steps.indexOf(q))}
              />
              <PhotoDrop ev={ev} group="site" label={t('tw.wizard.sitePhotos')} optional />
              <Field label={t('tw.wizard.remarks')} hint={t('tw.wizard.remarksHint')}>
                {(p) => <textarea {...p} className="input" rows={3} value={draft.remarks} onChange={(e) => update('remarks', e.target.value)} />}
              </Field>
              <LocationShare value={draft.location} onChange={(v) => update('location', v)} error={errors.location ? t('tw.location.required') : undefined} />
              {errors.evidence && <div className="alert alert-warn" role="alert">{t('tw.wizard.err.uploading')}</div>}
            </>
          ) : step === 'result' ? (
            <ResultPicker jobId={job.id} results={results} value={draft.resultRef} onChange={(ref) => update('resultRef', ref)} error={errors.result ? t(`tw.wizard.err.${errors.result}`) : undefined} />
          ) : (
            <StepFields step={step} draft={draft} update={update} errors={errors} ev={ev} plannedGfta={job.building.plannedGfta} catalog={catalog} />
          )}
        </div>

        {serverMissing && <div className="alert alert-bad" role="alert">{t('tw.wizard.serverMissing', { list: serverMissing.join(', ') })}</div>}
        {submit.isError && !serverMissing && <div className="alert alert-bad" role="alert">{errorText(submit.error)}</div>}
        {submit.isPaused && <div className="alert alert-warn" role="status">{t('tw.wizard.waitingOnline')}</div>}

        <div className="spacer-v" />
        <div className="row">
          <button type="button" className="btn btn-lg" onClick={() => (index === 0 ? router.push(`/heute?job=${job.id}`) : goTo(index - 1))}>
            {index === 0 ? t('tw.wizard.toJob') : t('tw.wizard.back')}
          </button>
          <span className="spacer" />
          <button type="button" className="btn btn-primary btn-lg" onClick={next} disabled={submit.isPending}>
            {isLast
              ? submit.isPending
                ? t('tw.wizard.sending')
                : t('tw.wizard.complete')
              : t('tw.wizard.next', { step: steps[index + 1] ? stepName(steps[index + 1]!) : t('tw.wizard.summary') })}
          </button>
        </div>
      </main>

      <aside className="focus-aside">
        <section className="card pad stack" style={{ gap: 6 }}>
          <h2 className="h3">{t('tw.job.site')}</h2>
          <strong>{addressLine(job.address)}</strong>
          {job.address.unit && <span>{job.address.unit}</span>}
          {job.accessNote && <span className="muted">{job.accessNote}</span>}
          <a className="link-strong" href={mapsUrl(job.address)} target="_blank" rel="noreferrer">{t('tw.job.openMaps')}</a>
        </section>
        {job.noteFromOffice && (
          <section className="card pad stack" style={{ gap: 6 }}>
            <h2 className="h3">{t('tw.job.officeNote')}</h2>
            <span>{job.noteFromOffice}</span>
          </section>
        )}
        <Link className="card pad danger-link" href={`/auftrag/${job.id}/nicht-moeglich`}>{t('tw.job.notDoable')}</Link>
      </aside>
    </div>
  );
}
