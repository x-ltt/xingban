import type { Fact } from '../model';

const stepKey = (name: string, field: string) => JSON.stringify([name, field]);

// Keep distinct quotes, even from one speaker. Step observations replace
// only the same field on the same step.
export function collectNoteFacts(original: string) {
  const facts = new Map<string, Fact>();
  let seq = 0;
  let lastKeys: string[] = [];
  let lastStart = 0;
  let correctionStart: number | undefined;

  function correct() {
    correctionStart = lastStart;
    lastKeys.forEach(key => facts.delete(key));
  }

  function clause(part: { start: number; end: number }) {
    const changes = correctionStart !== undefined;
    const start = correctionStart ?? part.start;
    correctionStart = undefined;
    const keys: string[] = [];
    function add(
      subject: string,
      field: Fact['field'],
      value: string,
      source: Fact['source'],
      from = start,
      key = String(seq++),
      end = part.end,
    ) {
      facts.set(key, { subject, field, value, source, evidence: original.slice(Math.min(start, from), end) });
      keys.push(key);
      lastKeys = keys;
      lastStart = part.start;
    }
    function observed(name: string, field: Fact['field'], value: string, from = start, end = part.end) {
      add(name, field, value, '观察描述', from, stepKey(name, field), end);
    }
    return { changes, start, add, observed };
  }

  function get(name: string, field: Fact['field']) {
    return facts.get(stepKey(name, field));
  }

  function clearIndependence(name: string) {
    if (get(name, 'support')?.value === 'none') facts.delete(stepKey(name, 'support'));
  }

  function retract(name: string) {
    for (const field of ['opportunity', 'outcome', 'support']) facts.delete(stepKey(name, field));
  }

  return { correct, clause, get, clearIndependence, retract, values: () => [...facts.values()] };
}
