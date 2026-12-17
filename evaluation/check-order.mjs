// Repeat the same frozen pairs with reversed history (same method identities).
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { findMethods, eligibleMethods, suggestForScene } from '../src/family/recommend.ts';

const bytes = readFileSync('docs/upgrade/independent/methods.json');
assert.ok(
  readFileSync('docs/upgrade/independent/FREEZE.md', 'utf8').includes(
    createHash('sha256').update(bytes).digest('hex').toUpperCase(),
  ),
);
const cases = JSON.parse(bytes.toString());
const run = (reverse) =>
  cases.map((q) => {
    const context = {
      familyId: 'f',
      childId: 'c',
      kind: 'change',
      day: '2026-12-12',
      scene: q.query,
      materials: q.materials ?? [],
      interaction: q.stop ? 'pause' : undefined,
    };
    const history = q.methods.map((m, id) => ({
      ...m,
      id: String(id),
      familyId: 'f',
      childId: 'c',
      kind: 'change',
      mode: 'any',
      title: m.scene,
      cue: '家里保留的说法',
      leadWith: 'change',
      materials: m.materials ?? [],
      favorite: !!m.favorite,
      conflictKey: m.conflictKey ?? '',
      expiresOn: null,
      sourceEventId: null,
      status: m.disabled ? 'disabled' : 'active',
    }));
    if (reverse) history.reverse();
    history.forEach((m, i) => {
      m.confirmedAt = new Date(1700000000000 + i * 1000).toISOString();
    });
    const result = suggestForScene(history, context);
    const searches = findMethods(eligibleMethods(history, context), q.query);
    const index = searches.findIndex((m) => q.expected.includes(Number(m.id)));
    return {
      id: q.id,
      expected: q.expected,
      current: Number(result.methods[0]?.id ?? -1),
      favorite: Number(history.find((m) => m.favorite)?.id ?? -1),
      recent: Number(history.at(-1)?.id ?? -1),
      searchPosition: index < 0 ? null : index + 1,
      reason: result.reason,
    };
  });
const summary = (rows) =>
  Object.fromEntries(
    ['current', 'favorite', 'recent'].map((k) => [
      k,
      {
        hit: rows.filter((r) => r.expected.includes(r[k])).length,
        wrong: rows.filter((r) => r[k] >= 0 && !r.expected.includes(r[k])).length,
        missed: rows.filter((r) => r.expected.length && r[k] < 0).length,
        abstained: rows.filter((r) => !r.expected.length && r[k] < 0).length,
      },
    ]),
  );
const original = run(false),
  reversed = run(true);
const stats = {
  original: summary(original),
  reversed: summary(reversed),
  methodsFoundByQuery: reversed.filter((r) => r.searchPosition).length,
  accepted: reversed.filter((r) => r.expected.length).length,
};
writeFileSync(
  'docs/upgrade/order.result.json',
  JSON.stringify({ stats, original, reversed }, null, 2) + '\n',
);
console.log(stats);
assert.equal(stats.reversed.current.wrong, 0);
assert.equal(stats.original.current.hit, stats.reversed.current.hit);
assert.equal(stats.original.current.abstained, stats.reversed.current.abstained);
