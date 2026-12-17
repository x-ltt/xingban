// Extra guard for a release review. Never infer a blind score from regression data.
import assert from 'node:assert/strict';
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const folder = 'docs/acceptance/evidence/';
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const proof = (file) => json(folder + file + '.json');
const { version } = json('dist/version.json');
const report = proof('e2e/results');
const unit = proof('unit-results');
const checks = json('docs/acceptance/evidence-map.json');
const log = readFileSync(folder + 'final-verify.log', 'utf8');
const started = Date.parse(report.stats.startTime);
const digest = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');
assert.equal(unit.numPassedTests, unit.numTotalTests);
assert.equal(unit.success, true);
assert.ok(unit.numPassedTests >= 266);
assert.ok(report.stats.expected >= 50);
for (const k of ['unexpected', 'flaky', 'skipped']) assert.equal(report.stats[k], 0, k);
assert.ok(
  log.includes(report.stats.expected + ' passed (') && log.includes(unit.numPassedTests + ' passed ('),
);
assert.ok(log.includes('10 passed (10)') && log.includes('vue-tsc --noEmit'));
const engines = {};
for (const name of ['chromium', 'webkit']) {
  const list = report.suites
    .flatMap((s) => s.specs)
    .flatMap((s) => s.tests)
    .filter((t) => t.projectName === name);
  assert.ok(
    list.length >= 25 &&
      list.every(
        (t) => t.status === 'expected' && t.results.length === 1 && t.results[0].status === 'passed',
      ),
  );
  engines[name] = list.length;
  const data = (file) => proof('e2e/' + name + '/' + file);
  assert.equal(data('T35-update-fixture').shipped, version);
  assert.equal(data('T34-navigation-cache-variant').name, 'tongyu-shell-' + version);
  const snapshots = data('U08-public-assets');
  assert.ok(snapshots.evicted && snapshots.assets.length > 100);
  for (const { path, sha256 } of snapshots.assets) {
    assert.ok(path.startsWith('/') && !path.includes('..'));
    assert.equal(digest('dist' + path), sha256, path);
  }
}
for (const file of ['desktop', 'browser-details', 'T34-webkit-cold-starts', 'fusion-transfer']) {
  assert.equal(proof('launch/' + file).version.version ?? proof('launch/' + file).version, version, file);
}
assert.equal(proof('launch/dev-origin').controller, null);
assert.equal(proof('launch/side-tab-layout').build, version);
const cold = proof('launch/T34-webkit-cold-starts');
assert.equal(cold.runs.length, 10);
assert.ok(cold.runs.every((r) => r.result === 'passed'));
const pdf = proof('print-rendered/content-check');
assert.equal(pdf.build, version);
assert.equal(pdf.pdfCount, 8);
assert.equal(proof('manual-review').build, version);
assert.equal(Object.keys(checks).length, 48);
const paths = [...new Set(Object.values(checks).flatMap((p) => p.evidence))];
const evidence = {};
for (const file of paths) {
  const path = folder + file;
  assert.ok(statSync(path).size > 0, file);
  if (file.startsWith('e2e/')) assert.ok(statSync(path).mtimeMs >= started - 1000, '过期证据 ' + file);
  evidence[file] = digest(path);
}
const first = json('docs/upgrade/first-final-blind.result.json').summary;
const regression = json('docs/upgrade/final-blind.result.json').summary;
const previousBlindGoalMet = first.critical === 0 && first.precision >= 0.95 && first.recall >= 0.8;
import { blindDir, batches, rows } from './note-browser-fixtures.mjs';
const results = json(blindDir + 'results.json');
const currentBlind = Object.fromEntries(batches.map((b) => [b, results[b].candidate.summary]));
const fields = {
  expression: '孩子的表达',
  behavior: '看到的动作',
  response: '大人的回应',
  inference: '成人推测',
  result: '后来发生的事',
  opportunity: '发生机会',
  outcome: '步骤结果',
  support: '帮助方式',
  rushed: '时间压力',
};
for (const name of ['chromium', 'webkit']) {
  const replay = json('docs/quicknote-blind/' + name + '.json');
  assert.equal(replay.version, version);
  assert.equal(replay.engine, name);
  assert.equal(replay.offline, true);
  assert.deepEqual(
    replay.rows,
    rows.map(({ id, actual }) => ({
      id,
      actual: actual.map((f) => ({
        title: f.subject + ' · ' + fields[f.field],
        value: f.value,
        source: f.source,
        evidence: f.evidence,
      })),
    })),
  );
}
const frozen = json(blindDir + 'freeze.json');
for (const [file, hash] of Object.entries({
  ...frozen.sources,
  ...frozen.artifacts,
  ...json(blindDir + 'checksums.json'),
})) {
  assert.equal(digest(file).toUpperCase(), hash, file);
}
const blindGoalMet = Object.values(currentBlind).every(
  (x) =>
    x.critical === 0 &&
    x.precision >= 0.95 &&
    x.recall >= 0.8 &&
    !x.invented &&
    !x.invalidEvidence &&
    x.size >= 60,
);
assert.ok(blindGoalMet, 'Current quick note blind criteria were not met');
// Passing the historical T01–T48 suite alone cannot authorize a new release.
const study = 'docs/field-study-20261213/';
const latest = json(study + 'thirtyfourth/results.json').summary;
const sceneRegression = [
  'sealed',
  'second-sealed',
  'third-sealed',
  'fourth-sealed',
  'fifth-sealed',
  'sixth-sealed',
  'seventh-sealed',
  'ninth-sealed',
  'tenth-sealed',
  'eleventh-sealed',
  'twelfth-sealed',
  'fourteenth-sealed',
  'fifteenth-sealed',
  'sixteenth-sealed',
  'seventeenth-sealed',
  'eighteenth-sealed',
  'nineteenth-sealed',
  'twentieth-sealed',
  'twentyfirst-sealed',
  'twentysecond-sealed',
  'twentythird-sealed',
  'twentyeighth-sealed',
  'twentyninth-sealed',
  'thirtieth-sealed',
  'thirtyfirst-sealed',
  'thirtysecond-sealed',
  'thirtythird-sealed',
  'thirtyfourth-sealed',
].map((set) => json(study + 'local-' + set + '/results.json').summary);
assert.ok(sceneRegression.every((x) => x.passed && !x.critical && x.size === 60));
assert.ok(log.includes('npm run test:scene'));
const sceneStudy = {
  latest,
  sceneRegression,
  independentGoalMet:
    latest.passed &&
    digest(study + 'thirtyfourth/extractor.mjs') ===
      digest(study + 'local-thirtyfourth-sealed/extractor.mjs'),
};
const summary = {
  version,
  sceneStudy,
  unit: unit.numPassedTests,
  engines,
  cold: cold.runs.length,
  pdf: pdf.pdfCount,
  evidenceFiles: paths.length,
  first,
  previousBlindGoalMet,
  regression,
  currentBlind,
  blindGoalMet,
};
console.log(summary);
writeFileSync('docs/upgrade/release-audit.json', JSON.stringify({ ...summary, evidence }, null, 2) + '\n');

if (!sceneStudy.independentGoalMet) {
  console.warn('变化卡尚未通过修复后的独立新题验证，暂停发布。');
  if (process.argv.includes('--publish')) process.exitCode = 1;
}
