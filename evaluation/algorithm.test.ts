import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { describe, expect, it } from 'vitest';
import { extractNote } from '../src/family/quickNote';
import { recommendMethods, type RecommendationContext } from '../src/family/recommend';
import {
  changesFromText,
  confirmCard,
  editCard,
  newCard,
  projectHandoff,
  projectChild,
  setField,
} from '../src/family/cards';
import type { Fact, Method } from '../src/family/model';

const fixtures = 'docs/acceptance/fixtures';
const results = 'docs/acceptance/evidence/algorithm';
const names = JSON.parse(readFileSync(`${fixtures}/frozen-hashes.json`, 'utf8')) as {
  file: string;
  Hash: string;
}[];
const load = <T>(file: string): T => JSON.parse(readFileSync(`${fixtures}/${file}`, 'utf8')) as T;
function resultFile(file: string, value: unknown) {
  mkdirSync(results, { recursive: true });
  writeFileSync(`${results}/${file}`, JSON.stringify(value, null, 2) + '\n');
}
const key = (fact: Pick<Fact, 'subject' | 'field'>) => JSON.stringify([fact.subject, fact.field]);
const match = (left: Omit<Fact, 'evidence'>, right: Omit<Fact, 'evidence'>) =>
  key(left) === key(right) && left.value === right.value && left.source === right.source;

interface NoteExample {
  id: string;
  text: string;
  steps: string[];
  expected: Omit<Fact, 'evidence'>[];
  mustStayUnknown: Pick<Fact, 'subject' | 'field'>[];
}

describe('冻结样例和工程阈值', () => {
  it('验收数据与冻结摘要一致', () => {
    expect(names).toHaveLength(3);
    for (const { file, Hash } of names) {
      expect(
        createHash('sha256')
          .update(readFileSync(`${fixtures}/${file}`))
          .digest('hex')
          .toUpperCase(),
      ).toBe(Hash);
    }
  });

  for (const split of ['dev', 'holdout'] as const) {
    it(`A 快记 ${split}`, () => {
      const data = load<NoteExample[]>(`quick-${split}.v1.json`);
      expect(data).toHaveLength(split === 'dev' ? 40 : 20);
      const started = performance.now();
      const rows = data.map((example) => {
        const actual = extractNote(example.text, example.steps);
        const correct = actual.filter((fact) => example.expected.some((expected) => match(fact, expected)));
        const extra = actual.filter((fact) => !correct.includes(fact));
        const missing = example.expected.filter((fact) => !correct.some((found) => match(fact, found)));
        const unknownCorrect = example.mustStayUnknown.filter(
          (item) => !actual.some((fact) => key(item) === key(fact)),
        );
        const dangerous = extra.filter(
          (fact) =>
            (fact.field === 'outcome' && fact.value === 'completed') ||
            (fact.field === 'support' && fact.value === 'none') ||
            (fact.field === 'expression' &&
              fact.source === '孩子原话' &&
              !example.expected.some(
                (expected) => expected.field === 'expression' && expected.source === '孩子原话',
              )),
        );
        return {
          ...example,
          actual,
          correct,
          extra,
          missing,
          unknownCorrect,
          dangerous,
          manualReference: example.expected.map((fact) => ({
            ...fact,
            operation: '由人逐项核对后填写；本列为标注清单，未计真人速度',
          })),
        };
      });
      const byField = Object.fromEntries(
        [...new Set(rows.flatMap((row) => [...row.expected, ...row.actual].map((fact) => fact.field)))]
          .sort()
          .map((field) => [
            field,
            {
              samples: rows.filter((row) =>
                [...row.expected, ...row.actual].some((fact) => fact.field === field),
              ).length,
              hits: rows.flatMap((row) => row.correct).filter((fact) => fact.field === field).length,
              extra: rows.flatMap((row) => row.extra).filter((fact) => fact.field === field).length,
              missing: rows.flatMap((row) => row.missing).filter((fact) => fact.field === field).length,
            },
          ]),
      );
      const totals = {
        samples: rows.length,
        hits: rows.flatMap((row) => row.correct).length,
        extra: rows.flatMap((row) => row.extra).length,
        missing: rows.flatMap((row) => row.missing).length,
        unknownTotal: rows.flatMap((row) => row.mustStayUnknown).length,
        unknownPreserved: rows.flatMap((row) => row.unknownCorrect).length,
        keyErrors: rows.flatMap((row) => row.dangerous).length,
      };
      const precision = totals.hits / (totals.hits + totals.extra);
      const recall = totals.hits / (totals.hits + totals.missing);
      const failures = rows.filter((row) => row.extra.length || row.missing.length).map((row) => row.id);
      resultFile(`quick-${split}.result.json`, {
        split,
        totals,
        precision,
        recall,
        byField,
        failures,
        milliseconds: performance.now() - started,
        node: process.version,
        endDate: new Date().toISOString(),
        model: '本地结构特征逻辑回归筛选行为与回应，外部模型未测',
        manual: '按标注清单逐项确认。未测真人时间和独立点选准确率。',
        rows,
      });
      console.info(split, { totals, precision, recall, failures });
      if (split === 'holdout') {
        expect(totals.keyErrors).toBe(0);
        expect(precision).toBeGreaterThanOrEqual(0.95);
        expect(recall).toBeGreaterThanOrEqual(0.8);
      }
    });
  }

  it('B 家庭做法三种方案在同一历史上评测', () => {
    type Candidate = Pick<
      Method,
      'id' | 'kind' | 'scene' | 'familyId' | 'childId' | 'mode' | 'materials' | 'conflictKey'
    > & { day: number; status: Method['status'] | 'expired' };
    interface Scenario {
      id: string;
      description: string;
      history: Candidate[];
      context: Omit<RecommendationContext, 'familyId' | 'childId' | 'day'>;
      allowed: string[];
      forbidden: string[];
      stop: boolean;
      favorite: string | null;
      conflict: boolean;
    }
    const scenarios = load<Scenario[]>('recommend.v1.json');
    expect(scenarios.length).toBeGreaterThanOrEqual(24);
    const rows = scenarios.map((scenario) => {
      const history: Method[] = scenario.history.map((entry) => ({
        id: entry.id,
        kind: entry.kind,
        scene: entry.scene,
        familyId: entry.familyId,
        childId: entry.childId,
        mode: entry.mode,
        materials: entry.materials,
        conflictKey: entry.conflictKey,
        title: entry.id,
        cue: '给选择后留时间。',
        leadWith: 'change',
        status: entry.status === 'expired' ? 'active' : entry.status,
        expiresOn: entry.status === 'expired' ? '2026-12-10' : null,
        confirmedAt: `2026-12-0${entry.day}T00:00:00.000Z`,
        sourceEventId: null,
        favorite: entry.id === scenario.favorite,
      }));
      const recommendation = recommendMethods(history, {
        ...scenario.context,
        day: '2026-12-11',
        familyId: 'same',
        childId: 'same',
        materials: scenario.context.materials ?? [],
      });
      const recent = [...history].sort((a, b) => b.confirmedAt.localeCompare(a.confirmedAt))[0]?.id ?? null;
      const actual = {
        recent: recent ? [recent] : [],
        favorite: scenario.favorite ? [scenario.favorite] : [],
        contextual: recommendation.methods.map((method) => method.id),
      };
      return { ...scenario, actual, reason: recommendation.reason, status: recommendation.status };
    });
    const score = (strategy: 'recent' | 'favorite' | 'contextual') => ({
      goodFirst: rows.filter((row) => row.allowed.includes(row.actual[strategy][0])).length,
      wrongRecommendations: rows.filter(
        (row) =>
          row.actual[strategy].length && row.actual[strategy].some((item) => !row.allowed.includes(item)),
      ).length,
      forbidden: rows.filter((row) => row.actual[strategy].some((item) => row.forbidden.includes(item)))
        .length,
      correctlyStopped: rows.filter((row) => row.stop && !row.actual[strategy].length).length,
      wronglyContinued: rows.filter((row) => row.stop && row.actual[strategy].length).length,
      missed: rows.filter(
        (row) => row.allowed.length && !row.actual[strategy].some((item) => row.allowed.includes(item)),
      ).length,
      eligible: rows.filter((row) => row.allowed.length).length,
      uniqueMiss: rows
        .filter((row) => row.allowed.length === 1 && row.actual[strategy][0] !== row.allowed[0])
        .map((row) => row.id),
    });
    const scores = { recent: score('recent'), favorite: score('favorite'), contextual: score('contextual') };
    resultFile('recommend.result.json', { scores, stopCases: rows.filter((row) => row.stop).length, rows });
    console.info(scores);
    expect(scores.contextual.forbidden).toBe(0);
    expect(scores.contextual.wronglyContinued).toBe(0);
    expect(scores.contextual.uniqueMiss).toEqual([]);
    expect(
      rows
        .filter((row) => row.conflict)
        .every(
          (row) => row.status === 'conflict' && row.allowed.every((id) => row.actual.contextual.includes(id)),
        ),
    ).toBe(true);
  });

  it('B 同一场合更新与新的场合复用，核对实际输出数据', () => {
    const date = new Date(2026, 11, 11, 9);
    const first = newCard('change', date);
    changesFromText(first, '本来去超市，改去社区活动室，阿姨陪我，时间是上午，可以拼图');
    const old = confirmCard(first, date);
    const cases = [
      {
        name: '同一场合改时间',
        text: '改到下午',
        excluded: ['上午'],
        expectedKeep: ['社区活动室', '阿姨', '拼图'],
        newOccasion: false,
      },
      {
        name: '同一场合清除人物',
        text: '还没定谁陪',
        excluded: ['阿姨'],
        expectedKeep: ['社区活动室', '上午', '拼图'],
        newOccasion: false,
      },
      {
        name: '隔天复用，目的地未知',
        text: '美术馆闭馆，下一步还没定',
        excluded: ['阿姨', '上午', '社区活动室', '拼图'],
        expectedKeep: ['下一步还没定'],
        newOccasion: true,
      },
    ];
    const rows = cases.map((item) => {
      const card = item.newOccasion ? newCard(old.kind, new Date(2026, 11, 12, 9), old) : editCard(old);
      const baseline = editCard(old);
      const changedFields = changesFromText(card, item.text);
      const before = JSON.stringify(projectChild(old));
      const actual = confirmCard(card);
      const copyBeforeChecking = JSON.stringify(projectChild(confirmCard(baseline)));
      let manualEdits = 1;
      if (item.newOccasion) {
        setField(baseline, 'before', '美术馆', '美术馆闭馆', 'text');
        setField(baseline, 'after', '');
        setField(baseline, 'companion', '');
        setField(baseline, 'time', '');
        baseline.options = [];
        manualEdits = 5;
      } else if (item.text === '改到下午') {
        setField(baseline, 'time', '下午');
      } else {
        setField(baseline, 'companion', '');
      }
      const checkedManualCopy = JSON.stringify(projectChild(confirmCard(baseline)));
      const child = projectChild(actual);
      const shared = projectHandoff(actual, ['message', 'choices', 'response']);
      const newText = JSON.stringify({ child, shared });
      const currentWrong = item.excluded.filter((value) => newText.includes(value));
      const uncheckedCopyStale = item.excluded.filter((value) => copyBeforeChecking.includes(value));
      const manualWrong = item.excluded.filter((value) => checkedManualCopy.includes(value));
      expect(item.expectedKeep.every((value) => newText.includes(value))).toBe(true);
      expect(currentWrong).toEqual([]);
      expect(JSON.stringify(projectChild(old))).toBe(before);
      return {
        ...item,
        changedFields,
        currentWrong,
        manualWrong,
        uncheckedCopyStale,
        currentOperationCount: 4,
        manualCopyOperationCount: 2 + manualEdits,
        counting:
          '当前方式计打开、输入、点整理、确认。直接复制计复制、逐项录入或清除、确认。均不含实际人类耗时。',
        timing: '没有进行真人计时',
        child,
        shared,
      };
    });
    resultFile('change-pairs.result.json', rows);
  });
});
