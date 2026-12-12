// One frozen extractor per round. Score every batch, even if the first one fails.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { buildSync } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const [mode, round = 'DEF'] = process.argv.slice(2);
assert(['freeze', 'score', 'check'].includes(mode));
assert(/^[D-Z]{3}$/.test(round) && new Set(round).size === 3);
const root = 'docs/quicknote-blind',
  run = root + '/runs/release-' + round;
const json = (p) => JSON.parse(readFileSync(p, 'utf8'));
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex').toUpperCase();
const hashes = (files) => Object.fromEntries(files.map((p) => [p, sha(p)]));
const check = (record) => assert.deepEqual(hashes(Object.keys(record)), record);
const write = (name, data) =>
  writeFileSync(run + '/' + name, typeof data === 'string' ? data : JSON.stringify(data, null, 2) + '\n', {
    flag: 'wx',
  });
const thresholds = { precision: 0.95, recall: 0.8, critical: 0 };
const paths = [
  'src/family/quickNote.ts',
  'src/family/noteSteps.ts',
  'src/family/noteLanguage.ts',
  'src/family/actionWeights.ts',
  'src/family/QuickNoteForm.vue',
  'evaluation/train-note.mjs',
  'evaluation/note-release.mjs',
  'evaluation/note-blind.mjs',
  'tests/quicknote.test.ts',
  'tests/note-context.test.ts',
];
const bundle = () =>
  buildSync({
    entryPoints: ['src/family/quickNote.ts'],
    bundle: true,
    format: 'esm',
    platform: 'node',
    write: false,
  }).outputFiles[0].text;
const sealed = (b) => root + '/sealed/' + b + '/notes.json';
const old = root + '/runs/A/';
const fixed = json(old + 'freeze.json');
const protocol = json(root + '/protocol-' + round + '.json');
const all = [...protocol.regressions, ...round];
assert.deepEqual(protocol.batches, [...round]);
assert.deepEqual(protocol.thresholds, thresholds);
assert.deepEqual(protocol.regressions, [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.slice(0, round.charCodeAt(0) - 65)]);
const runner = String.raw`import {readFileSync} from 'node:fs';
import * as current from './candidate.mjs';
import * as previous from '../A/candidate.mjs';
const inputs=JSON.parse(readFileSync(0,'utf8'));
const infer=fn=>inputs.map(({text,steps})=>fn(text,steps));
process.stdout.write(JSON.stringify({candidate:infer(current.draftNote),previous:infer(previous.draftNote),withoutClassifier:infer((t,s)=>current.analyzeNote(t,s,false))}));`;
if (mode === 'freeze') {
  check(fixed.artifacts);
  execFileSync(process.execPath, ['evaluation/train-note.mjs', '--check']);
  mkdirSync(run);
  write('candidate.mjs', bundle());
  write('runner.mjs', runner);
  write('freeze.json', {
    stamp: new Date(),
    node: process.version,
    protocol,
    sources: hashes(paths),
    artifacts: hashes([
      run + '/candidate.mjs',
      run + '/runner.mjs',
      old + 'candidate.mjs',
      root + '/protocol-' + round + '.json',
    ]),
  });
  console.log('Frozen', round, sha(run + '/freeze.json'));
  process.exit();
}
const frozen = json(run + '/freeze.json');
assert.deepEqual(frozen.protocol, protocol);
check(frozen.sources);
check(frozen.artifacts);
assert.equal(readFileSync(run + '/candidate.mjs', 'utf8'), bundle());
if (mode === 'check') check(json(run + '/checksums.json'));
const normalized = (s) => s.normalize('NFKC').replace(/[\p{P}\s]/gu, '');
const seen = new Set(
  [
    'docs/acceptance/fixtures/quick-dev.v1.json',
    'docs/acceptance/fixtures/quick-holdout.v1.json',
    ...['independent', 'holdout', 'final-blind'].map((n) => 'docs/upgrade/' + n + '/notes.json'),
  ].flatMap((f) => json(f).map((q) => normalized(q.text))),
);
for (const [, s] of json('docs/benchmark-20261212/cases.json').notes) seen.add(normalized(s));
const sets = {};
for (const b of all) {
  const file = sealed(b),
    hash = sha(file);
  assert.equal(hash, protocol.hashes[b]);
  assert(
    readFileSync(root + '/sealed/' + b + '/FREEZE.md', 'utf8')
      .toUpperCase()
      .includes(hash),
  );
  const data = json(file);
  assert.equal(data.length, 60);
  assert.equal(new Set(data.map((q) => q.id)).size, 60);
  for (const q of data) {
    assert(!seen.has(normalized(q.text)), 'Duplicate ' + q.id);
    seen.add(normalized(q.text));
    assert(q.unknown.every((u) => !q.expected.some((f) => u.subject === f.subject && u.field === f.field)));
  }
  sets[b] = data;
}
const persist = (name, obj) =>
  mode === 'score' ? write(name, obj) : assert.deepEqual(json(run + '/' + name), obj);
const answers = {};
for (const b of all) {
  const inputs = sets[b].map(({ text, steps }) => ({ text, steps }));
  answers[b] = JSON.parse(
    execFileSync(process.execPath, [resolve(run, 'runner.mjs')], { input: JSON.stringify(inputs), maxBuffer: 8e6 }),
  );
}
persist('predictions.json', answers);
// Matching and pass criteria are kept identical to the original blind scorer.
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

const results = {};
let passed = true;
for (const b of all) {
  results[b] = {};
  for (const [name, items] of Object.entries(answers[b])) {
    const { summary, byField, rows, passed: ok } = evaluate(sets[b], items);
    if ('ABC'.includes(b) && name === 'previous')
      assert.deepEqual(summary, json(root + '/runs/' + b + '/candidate.json').summary);
    results[b][name] = {
      summary,
      byField,
      passed: ok,
      exact: rows.filter((q) => !q.extra.length && !q.missing.length).length,
      failures: rows
        .filter((q) => q.extra.length || q.missing.length)
        .map((q) => ({ id: q.id, missing: q.missing, extra: q.extra, critical: q.critical })),
    };
    if (name === 'candidate') {
      passed &&= ok;
      console.log(
        b,
        round.includes(b) ? 'blind' : 'regression',
        summary.tp,
        summary.fp,
        summary.fn,
        summary.precision,
        summary.recall,
        summary.critical,
        ok ? 'PASS' : 'FAIL',
      );
    }
  }
}
persist('results.json', results);
if (mode === 'score')
  write(
    'checksums.json',
    hashes([run + '/freeze.json', run + '/predictions.json', run + '/results.json', ...all.map(sealed)]),
  );
if (!passed) process.exitCode = 1;
