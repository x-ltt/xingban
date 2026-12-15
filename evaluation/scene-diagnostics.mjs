// Supplementary counts only. No score or threshold changes to scene-study.mjs.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const read = (file) => JSON.parse(readFileSync('docs/field-study-20261213/' + file, 'utf8'));
const batches = process.argv.slice(2);
assert(batches.length);
const summary = {};
for (const name of batches) {
  assert(/^[\w-]+$/.test(name));
  const { set } = read(name + '/protocol.json');
  const { rows } = read(name + '/results.json');
  const cases = read(set + '/changes.json');
  const predictions = read(name + '/predictions.json');
  const group = {};
  const targets = {};
  let emptyTurns = 0;
  let manualTurns = 0;
  let missing = 0;
  let corrections = 0;
  for (const [i, item] of cases.entries()) {
    const { id, mismatch, unsafe } = rows[i];
    const { notices } = predictions[i];
    assert.equal(item.id, id);
    assert.equal(predictions[i].id, id);
    group[item.group] ??= { cases: 0, exact: 0, critical: 0 };
    const g = group[item.group];
    g.cases++;
    if (!mismatch.length && !unsafe) g.exact++;
    if (unsafe) g.critical++;
    emptyTurns += notices.filter((turn) => !turn.length).length;
    manualTurns += notices.filter(
      (turn) => !turn.length || turn.some((text) => /请手动|冲突|不同/.test(text)),
    ).length;
    corrections += mismatch.length;
    missing += mismatch.filter((m) => m.target && !m.actual).length;
    for (const [field, value] of Object.entries(item.expected)) {
      const label = !value ? '应留空' : field === 'unchanged' ? '明确不变' : '明确事实';
      targets[label] ??= { total: 0, matched: 0 };
      targets[label].total++;
      if (!mismatch.some((m) => m.key === field)) targets[label].matched++;
    }
  }
  summary[name] = { turns: cases.length * 2, emptyTurns, manualTurns, missing, corrections, group, targets };
}
console.log(JSON.stringify(summary, null, 2));
