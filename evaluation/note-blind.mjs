import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { buildSync, transformSync } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
const [mode, batch] = process.argv.slice(2);
const root = 'docs/quicknote-blind';
const runs = root + '/runs/' + batch;
const sealed = (b) => root + '/sealed/' + b;
const pinned = {
  A: '947433D31B61F25B85D1BBAB40C0FD2859C3C7F9F2632C489CD6945645696FD5',
  B: '3136E7DEFF2CD2311A87964AAD6F38179A447FFC3E4DF2C3856F0AA24F3D2E0A',
  C: '1328A6C7487689C5C30391B5B0E4D2AF815AB5E8FA0B9B844D4E6AA40C0FBDE7',
};
const thresholds = { precision: 0.95, recall: 0.8, critical: 0 };
const read = (f) => readFileSync(f, 'utf8');
const json = (f) => JSON.parse(read(f));
const dev = [
  'docs/acceptance/fixtures/quick-dev.v1.json',
  'docs/acceptance/fixtures/quick-holdout.v1.json',
  ...['independent', 'holdout', 'final-blind'].map((n) => 'docs/upgrade/' + n + '/notes.json'),
];
const sha = (f) => createHash('sha256').update(readFileSync(f)).digest('hex').toUpperCase();
const write = (file, data) =>
  writeFileSync(runs + '/' + file, typeof data === 'string' ? data : JSON.stringify(data, null, 2) + '\n', {
    flag: 'wx',
  });
const metrics = (tp, fp, fn) => ({
  tp,
  fp,
  fn,
  precision: tp + fp ? tp / (tp + fp) : null,
  recall: tp + fn ? tp / (tp + fn) : null,
});
function evaluate(data, answers) {
  const pair = (a, b) => a.subject === b.subject && a.field === b.field;
  const rows = data.map((q, i) => {
    const actual = answers[i];
    const unknown = q.unknown ?? q.mustStayUnknown;
    const extra = [...actual],
      hits = [];
    const missing = q.expected.filter((f) => {
      const ix = extra.findIndex((a) => pair(a, f) && a.source === f.source && a.value === f.value);
      if (ix < 0) return true;
      hits.push(extra.splice(ix, 1)[0]);
      return false;
    });
    const invented = actual.filter((a) => unknown.some((f) => pair(a, f)));
    const critical = extra.filter(
      (f) => invented.includes(f) || f.value === 'completed' || f.value === 'none' || f.source === '孩子原话',
    );
    const invalidEvidence = actual.filter((f) => !f.evidence || !q.text.includes(f.evidence));
    return { ...q, unknown, actual, hits, missing, extra, invented, critical, invalidEvidence };
  });
  const sum = (k) => rows.flatMap((q) => q[k]).length;
  const fields = [...new Set(rows.flatMap((q) => [...q.expected, ...q.actual].map((f) => f.field)))].sort();
  const byField = Object.fromEntries(
    fields.map((field) => {
      const count = (k) => rows.flatMap((q) => q[k]).filter((f) => f.field === field).length;
      const failed = rows.filter((q) => [...q.missing, ...q.extra].some((f) => f.field === field)).map((q) => q.id);
      const samples = rows.filter((q) => [...q.expected, ...q.actual].some((f) => f.field === field)).length;
      return [field, { ...metrics(count('hits'), count('extra'), count('missing')), samples, failed }];
    }),
  );
  const summary = {
    size: rows.length,
    expected: sum('expected'),
    ...metrics(sum('hits'), sum('extra'), sum('missing')),
    critical: sum('critical'),
    unknown: sum('unknown'),
    invented: sum('invented'),
    invalidEvidence: sum('invalidEvidence'),
  };
  const passed =
    summary.precision >= thresholds.precision &&
    summary.recall >= thresholds.recall &&
    !summary.critical &&
    !summary.invented &&
    !summary.invalidEvidence;
  return { summary, passed, byField, rows };
}
const bundle = () =>
  buildSync({
    entryPoints: ['src/family/quickNote.ts'],
    format: 'esm',
    bundle: true,
    write: false,
    platform: 'node',
  }).outputFiles[0].text;
if (mode === 'dev') {
  const mod = await import('data:text/javascript;base64,' + Buffer.from(bundle()).toString('base64'));
  for (const file of dev) {
    const qs = json(file);
    const report = evaluate(
      qs,
      qs.map((q) => (file.includes('fixtures') ? mod.extractNote : mod.draftNote)(q.text, q.steps)),
    );
    console.log(file, report.summary);
    for (const r of report.rows)
      if (r.extra.length || r.missing.length)
        console.log(
          r.id,
          r.steps.join('/'),
          r.text,
          '-',
          r.missing.map((f) => f.value).join('/'),
          '+',
          r.extra.map((f) => f.subject + '=' + f.value).join('/'),
          r.critical.length ? '!!' : '',
        );
  }
  process.exit();
}
assert(Object.hasOwn(pinned, batch));
const paths = [
  'src/family/quickNote.ts',
  'src/family/noteSteps.ts',
  'src/family/noteLanguage.ts',
  'src/family/actionWeights.ts',
  'src/family/QuickNoteForm.vue',
  'evaluation/train-note.mjs',
  'evaluation/note-blind.mjs',
  'tests/quicknote.test.ts',
  root + '/baseline/quickNote.ts.txt',
];
const hashes = (files) => Object.fromEntries(files.map((file) => [file, sha(file)]));
if (mode === 'freeze') {
  for (const b of Object.keys(pinned).filter((b) => b < batch))
    assert.equal(
      json(root + '/runs/' + b + '/candidate.json').passed,
      false,
      'Do not cherry-pick another set after passing',
    );
  execFileSync(process.execPath, ['evaluation/train-note.mjs', '--check']);
  mkdirSync(root + '/runs', { recursive: true });
  mkdirSync(runs);
  write('candidate.mjs', bundle());
  write('baseline.mjs', transformSync(read(paths.at(-1)), { loader: 'ts', format: 'esm' }).code);
  write(
    'runner.mjs',
    String.raw`import {readFileSync} from 'node:fs';
import * as current from './candidate.mjs';
import * as previous from './baseline.mjs';
const inputs=JSON.parse(readFileSync(0,'utf8'));
const infer=fn=>inputs.map(({text,steps})=>fn(text,steps));
process.stdout.write(JSON.stringify({
  candidate:infer(current.draftNote),
  withoutClassifier:infer((text,steps)=>current.analyzeNote(text,steps,false)),
  baseline:infer(previous.draftNote)
}));`,
  );
  const artifacts = ['candidate.mjs', 'baseline.mjs', 'runner.mjs'].map((s) => runs + '/' + s);
  write('freeze.json', {
    batch,
    stamp: new Date(),
    node: process.version,
    thresholds,
    expectedSHA: pinned[batch],
    sources: hashes(paths),
    artifacts: hashes(artifacts),
  });
  console.log('Locked', batch, sha(runs + '/freeze.json'));
  process.exit();
}
assert(['score', 'replay'].includes(mode));
const freeze = json(runs + '/freeze.json');
const check = (record) => assert.deepEqual(hashes(Object.keys(record)), record);
check(freeze.artifacts);
if (mode === 'score') check(freeze.sources);
else check(json(runs + '/checksums.json'));
const file = sealed(batch) + '/notes.json';
assert.equal(sha(file), pinned[batch]);
assert(
  read(sealed(batch) + '/FREEZE.md')
    .toUpperCase()
    .includes(pinned[batch]),
);
const qs = json(file);
assert(qs.length >= 60);
assert.equal(new Set(qs.map((q) => q.id)).size, qs.length);
const normalized = (s) => s.normalize('NFKC').replace(/[\p{P}\s]/gu, '');
const seen = new Set(
  [
    ...dev,
    ...Object.keys(pinned)
      .filter((b) => b < batch)
      .map((b) => sealed(b) + '/notes.json'),
  ].flatMap((f) => json(f).map((q) => normalized(q.text))),
);
for (const [, s] of json('docs/benchmark-20261212/cases.json').notes) seen.add(normalized(s));
for (const q of qs) {
  assert(!seen.has(normalized(q.text)), 'Repeated input ' + q.id);
  seen.add(normalized(q.text));
  assert(q.unknown.every((u) => !q.expected.some((f) => u.subject === f.subject && u.field === f.field)));
}
const inputs = qs.map(({ text, steps }) => ({ text, steps }));
const answers = JSON.parse(
  execFileSync(process.execPath, [resolve(runs, 'runner.mjs')], { input: JSON.stringify(inputs), maxBuffer: 8e6 }),
);
const persist = (name, obj) => {
  if (mode === 'score') write(name, obj);
  else assert.deepEqual(json(runs + '/' + name), obj);
};
persist('predictions.json', answers);
for (const [name, items] of Object.entries(answers)) {
  const report = evaluate(qs, items);
  persist(name + '.json', report);
  console.log(name, report.summary, report.passed ? 'PASS' : 'FAIL');
}
if (mode === 'score')
  write(
    'checksums.json',
    hashes([
      file,
      sealed(batch) + '/FREEZE.md',
      ...['freeze', 'predictions', ...Object.keys(answers)].map((f) => runs + '/' + f + '.json'),
    ]),
  );
if (!json(runs + '/candidate.json').passed) process.exitCode = 1;
