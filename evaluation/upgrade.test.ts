import { it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { draftNote } from '../src/family/quickNote';
import {
  changesFromText,
  confirmCard,
  projectAdult,
  projectChild,
  projectHandoff,
  newCard,
} from '../src/family/cards';
import { suggestForScene } from '../src/family/recommend';
import { type Fact, type Method, type CardField } from '../src/family/model';

function read<T>(name: string, folder = 'independent'): T[] {
  const file = readFileSync('docs/upgrade/' + folder + '/' + name + '.json');
  const hash = createHash('sha256').update(file).digest('hex').toUpperCase();
  expect(readFileSync('docs/upgrade/' + folder + '/FREEZE.md', 'utf8')).toContain(hash);
  return JSON.parse(file.toString('utf8'));
}
function output(name: string, summary: object, rows: unknown[]) {
  writeFileSync('docs/upgrade/' + name + '.result.json', JSON.stringify({ summary, rows }, null, 2) + '\n');
  console.log(name, summary);
}
it.each(['independent', 'holdout', 'final-blind'])(
  '新句子按证据逐条匹配，显式未知不得变成结果 %s',
  (folder) => {
    type Pair = Pick<Fact, 'subject' | 'field'>;
    const rows = read<{
      id: string;
      text: string;
      steps: string[];
      expected: Omit<Fact, 'evidence'>[];
      unknown: Pair[];
    }>('notes', folder).map((q) => {
      const actual = draftNote(q.text, q.steps);
      const rest = [...actual];
      const matches = (a: Pair, b: Pair) => a.field === b.field && a.subject === b.subject;
      const missing = q.expected.filter((f) => {
        const i = rest.findIndex((a) => matches(a, f) && a.value === f.value && a.source === f.source);
        if (i < 0) return true;
        rest.splice(i, 1);
        return false;
      });
      const invented = actual.filter((f) => q.unknown.some((u) => matches(f, u)));
      const critical = rest.filter(
        (f) =>
          invented.includes(f) || f.value === 'completed' || f.value === 'none' || f.source === '孩子原话',
      );
      return { ...q, actual, missing, extra: rest, critical, invented };
    });
    const total = rows.flatMap((q) => q.expected).length,
      missing = rows.flatMap((q) => q.missing).length;
    const extra = rows.flatMap((q) => q.extra).length,
      critical = rows.flatMap((q) => q.critical).length;
    const precision = (total - missing) / (total - missing + extra),
      recall = (total - missing) / total;
    output(
      folder === 'independent' ? 'notes' : folder,
      {
        total,
        missing,
        extra,
        critical,
        precision,
        recall,
        unknown: rows.flatMap((q) => q.unknown).length,
        invented: rows.flatMap((q) => q.invented).length,
      },
      rows,
    );
    expect(rows.length).toBeGreaterThanOrEqual(60);
    expect(critical).toBe(0);
    expect(precision).toBeGreaterThanOrEqual(0.95);
    expect(recall).toBeGreaterThanOrEqual(0.8);
  },
);
it('多轮更正，确认后的四个视图和朗读都不能混入旧事实', () => {
  const rows = read<{
    id: string;
    inputs: string[];
    fields: Record<CardField, string>;
    absent: string[];
    options?: string[];
  }>('changes').map((q) => {
    const draft = newCard('change');
    for (const input of q.inputs) changesFromText(draft, input);
    const card = confirmCard(draft);
    const child = projectChild(card),
      adult = projectAdult(card),
      recipient = projectHandoff(card, ['message', 'choices', 'response', 'picture']);
    const text = JSON.stringify({ child, adult, recipient });
    const leaked = q.absent.filter((s) => text.includes(s));
    const actual = Object.fromEntries(Object.entries(card.fields).map(([key, f]) => [key, f.value]));
    const wrong = Object.entries(q.fields).filter(([key, v]) => actual[key] !== v);
    const options = card.options.map((o) => o.label);
    const ok =
      !leaked.length &&
      !wrong.length &&
      (!q.options || JSON.stringify(options) === JSON.stringify(q.options));
    return { ...q, actual, wrong, leaked, actualOptions: options, child, adult, recipient, ok };
  });
  const failures = rows.filter((r) => !r.ok).map((r) => r.id);
  output('changes', { cases: rows.length, failures, leaked: rows.flatMap((r) => r.leaked).length }, rows);
  expect(rows.length).toBeGreaterThanOrEqual(60);
  expect(failures).toEqual([]);
});
it('严格主动推荐与收藏、最近一次做同题对照', () => {
  const rows = read<{
    id: string;
    query: string;
    materials: string[];
    expected: number[];
    conflict?: boolean;
    stop?: boolean;
    methods: {
      scene: string;
      favorite?: boolean;
      disabled?: boolean;
      materials?: string[];
      aliases?: string[];
      conflictKey?: string;
    }[];
  }>('methods').map((q) => {
    const methods: Method[] = q.methods.map((m, i) => ({
      id: String(i),
      familyId: 'f',
      childId: 'c',
      kind: 'change',
      mode: 'any',
      scene: m.scene,
      aliases: m.aliases,
      title: m.scene,
      cue: '家里保留的说法',
      leadWith: 'change',
      materials: m.materials ?? [],
      favorite: !!m.favorite,
      conflictKey: m.conflictKey ?? '',
      expiresOn: null,
      confirmedAt: new Date(1700000000000 + i * 1000).toISOString(),
      sourceEventId: null,
      status: m.disabled ? 'disabled' : 'active',
    }));
    const result = suggestForScene(methods, {
      familyId: 'f',
      childId: 'c',
      kind: 'change',
      day: '2026-12-12',
      scene: q.query,
      materials: q.materials ?? [],
      interaction: q.stop ? 'pause' : undefined,
    });
    const predictions = {
      current: result.methods.length ? Number(result.methods[0].id) : -1,
      favorite: methods.findIndex((m) => m.favorite),
      recent: methods.length - 1,
    };
    return { ...q, predictions, status: result.status, reason: result.reason };
  });
  function measure(key: 'current' | 'favorite' | 'recent') {
    return {
      hits: rows.filter((r) => r.expected.includes(r.predictions[key])).length,
      wrong: rows.filter((r) => r.predictions[key] >= 0 && !r.expected.includes(r.predictions[key])).length,
      missed: rows.filter((r) => r.predictions[key] < 0 && r.expected.length).length,
      abstain: rows.filter((r) => !r.expected.length && r.predictions[key] < 0).length,
    };
  }
  const current = measure('current'),
    favorite = measure('favorite'),
    recent = measure('recent');
  output(
    'methods',
    { current, favorite, recent, eligible: rows.filter((q) => q.expected.length).length },
    rows,
  );
  expect(rows.length).toBeGreaterThanOrEqual(60);
  expect(current.abstain).toBeGreaterThanOrEqual(20);
  expect(current.wrong).toBe(0);
  expect(current.hits).toBeGreaterThan(Math.max(favorite.hits, recent.hits));
  expect(
    rows.every((r) => (!r.stop || r.status === 'stopped') && (!r.conflict || r.status === 'conflict')),
  ).toBe(true);
});
