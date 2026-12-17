import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const root = 'docs/quicknote-blind/';
export const blindDir = root + 'runs/release-GHI/';
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const answers = json(blindDir + 'predictions.json');
export const batches = json(blindDir + 'freeze.json').protocol.batches;
assert.deepEqual(batches, ['G', 'H', 'I']);
export const rows = batches.flatMap((batch) => {
  const notes = json(root + 'sealed/' + batch + '/notes.json');
  const predictions = answers[batch].candidate;
  assert.equal(notes.length, 60);
  assert.equal(predictions.length, notes.length);
  return notes.map((note, i) => ({ ...note, actual: predictions[i] }));
});
