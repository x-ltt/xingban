import { strict as assert } from 'node:assert';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { buildSync } from 'esbuild';

const folder = 'docs/quicknote-blind/runs/A/';
const json = (name) => JSON.parse(readFileSync(folder + name + '.json', 'utf8'));
// Archived A still has its own bootstrap. Compare live sources only with the release.
const release = 'docs/quicknote-blind/runs/release-GHI/';
for (const run of [folder, 'docs/quicknote-blind/runs/release-DEF/', release]) {
  const read = (name) => JSON.parse(readFileSync(run + name + '.json', 'utf8'));
  const freeze = read('freeze');
  for (const [path, digest] of Object.entries({
    ...(run === release ? freeze.sources : {}),
    ...freeze.artifacts,
    ...read('checksums'),
  })) {
    assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex').toUpperCase(), digest, path);
  }
  if (run === release) {
    const results = read('results');
    assert.deepEqual(Object.keys(results), [...'ABCDEFGHI']);
    for (const { candidate } of Object.values(results)) assert(candidate.passed);
  }
}
const bundle = buildSync({
  entryPoints: ['src/family/quickNote.ts'],
  format: 'esm',
  bundle: true,
  write: false,
  platform: 'node',
});
assert.equal(
  bundle.outputFiles[0].text,
  readFileSync(release + 'candidate.mjs', 'utf8'),
  'Source no longer matches frozen release',
);
const candidate = json('candidate');
assert(candidate.passed);
assert(
  candidate.summary.precision >= 0.95 && candidate.summary.recall >= 0.8 && candidate.summary.critical === 0,
);
assert(candidate.summary.invalidEvidence === 0 && candidate.summary.invented === 0);
const rows = candidate.rows,
  old = json('baseline').rows,
  ablation = json('withoutClassifier').rows;
function bootstrap(rows, old, ablation) {
  const n = rows.length,
    count = 10000;
  const seed = 20261212;
  let state = seed;
  const draw = () => Math.floor(n * ((state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 2 ** 32));
  // Resample whole notes together across all variants; fields from one note are dependent.
  const series = { precision: [], recall: [], gainOverPrevious: [], gainOverAblation: [] };
  for (let k = 0; k < count; k++) {
    let tp = 0,
      actual = 0,
      expected = 0,
      prior = 0,
      off = 0;
    for (let j = 0; j < n; j++) {
      const i = draw();
      tp += rows[i].hits.length;
      actual += rows[i].actual.length;
      expected += rows[i].expected.length;
      prior += old[i].hits.length;
      off += ablation[i].hits.length;
    }
    series.precision.push(tp / actual);
    series.recall.push(tp / expected);
    series.gainOverPrevious.push((tp - prior) / expected);
    series.gainOverAblation.push((tp - off) / expected);
  }
  const bounds = Object.fromEntries(
    Object.entries(series).map(([key, values]) => {
      values.sort((a, b) => a - b);
      return [key, [values[Math.floor(count * 0.025)], values[Math.ceil(count * 0.975) - 1]]];
    }),
  );
  const data = {
    seed,
    count,
    unit: 'whole note',
    interval: 'paired percentile 95%',
    bounds,
    exactNotes: rows.filter((q) => !q.extra.length && !q.missing.length).length,
    failedNotes: rows.filter((q) => q.extra.length || q.missing.length).map((q) => q.id),
  };
  return data;
}
const data = bootstrap(rows, old, ablation);
console.log('Historical A, paired bootstrap', data.bounds);
if (process.argv.includes('--save'))
  writeFileSync(folder + 'uncertainty.json', JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
else assert.deepEqual(json('uncertainty'), data);

// Keep notes paired across all three variants. Reuse the frozen scorer's unmatched facts.
const report = JSON.parse(readFileSync(release + 'results.json', 'utf8'));
const predictions = JSON.parse(readFileSync(release + 'predictions.json', 'utf8'));
function pairedRows(variant) {
  return ['G', 'H', 'I'].flatMap((batch) => {
    const { summary, failures } = report[batch][variant];
    const notes = JSON.parse(readFileSync('docs/quicknote-blind/sealed/' + batch + '/notes.json', 'utf8'));
    const items = notes.map(({ id, expected }, i) => {
      const actual = predictions[batch][variant][i];
      const { extra = [], missing = [] } = failures.find((f) => f.id === id) ?? {};
      const hits = expected.length - missing.length;
      assert.equal(hits, actual.length - extra.length);
      return { id, expected, actual, hits: { length: hits }, extra, missing };
    });
    assert.equal(
      items.reduce((n, x) => n + x.hits.length, 0),
      summary.tp,
    );
    return items;
  });
}
const current = bootstrap(...['candidate', 'previous', 'withoutClassifier'].map(pairedRows));
console.log('GHI, paired bootstrap', current.bounds, 'exact notes', current.exactNotes);
