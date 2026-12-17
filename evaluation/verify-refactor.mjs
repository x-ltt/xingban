// The historical studies require byte-identical sources. Re-run their original
// checks in isolation, then check today's *entire* output against every fixture.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { copyFileSync, cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { buildSync } from 'esbuild';

const kind = process.argv[2];
assert(['notes', 'scene'].includes(kind));
const json = (file) => JSON.parse(readFileSync(file, 'utf8'));
const sets = json('evaluation/history/scene-sets.json');
assert.equal(sets.length, 28);
assert.equal(new Set(sets.flat()).size, 56);
const release = 'docs/quicknote-blind/runs/release-GHI/';
const study = 'docs/field-study-20261213/';
function replayFrozenSources() {
  const dir = mkdtempSync(join(tmpdir(), 'tongyu-replay-'));
  const links = [];
  function verify(...args) {
    execFileSync(process.execPath, args, { cwd: dir, stdio: 'inherit' });
  }
  try {
    for (const folder of ['docs', 'tests', 'evaluation']) {
      const target = join(dir, folder);
      symlinkSync(resolve(folder), target, 'junction');
      links.push(target);
    }
    for (const file of ['package.json', 'tsconfig.json']) copyFileSync(file, join(dir, file));
    if (kind === 'scene') cpSync('node_modules/zod', join(dir, 'node_modules/zod'), { recursive: true });
    cpSync('src/family', join(dir, 'src/family'), { recursive: true });
    for (const file of ['cards.ts', 'quickNote.ts', 'QuickNoteForm.vue']) {
      copyFileSync('evaluation/history/ac63ec8/' + file + '.txt', join(dir, 'src/family', file));
    }
    if (kind === 'notes') {
      verify('evaluation/train-note.mjs', '--check');
      verify('evaluation/note-blind.mjs', 'replay', 'A');
      verify('evaluation/note-release.mjs', 'check', 'GHI');
      verify('evaluation/check-note.mjs');
    } else {
      for (const [run, set] of sets) verify('evaluation/scene-study.mjs', 'check', run, set, '--live');
    }
  } finally {
    for (const link of links) unlinkSync(link);
    rmSync(dir, { recursive: true });
  }
}

replayFrozenSources();

const entry = kind === 'notes' ? 'quickNote' : 'cards';
const bytes = buildSync({
  entryPoints: ['src/family/' + entry + '.ts'],
  format: 'esm',
  bundle: true,
  write: false,
  platform: 'node',
}).outputFiles[0].contents;
const pins = {
  quickNote: '30b5d08d7d21c88227be7f55bb6fcf13180e9f216901a1a085eb401952754f2a',
  cards: '95b448bcf63629b38de860f38477844b6d0087fef27100dceaf86bdd3358e741',
};
assert.equal(createHash('sha256').update(bytes).digest('hex'), pins[entry], 'Live extractor changed');
const live = await import('data:text/javascript;base64,' + Buffer.from(bytes).toString('base64'));
const canonical = (value) => JSON.parse(JSON.stringify(value));
let count = 0;
if (kind === 'notes') {
  const predictions = json(release + 'predictions.json');
  for (const batch of 'ABCDEFGHI') {
    const cases = json('docs/quicknote-blind/sealed/' + batch + '/notes.json');
    const infer = (fn) => canonical(cases.map(({ text, steps }) => fn(text, steps)));
    assert.deepEqual(infer(live.draftNote), predictions[batch].candidate);
    assert.deepEqual(
      infer((t, s) => live.analyzeNote(t, s, false)),
      predictions[batch].withoutClassifier,
    );
    count += cases.length;
  }
} else {
  for (const [run, set] of sets) {
    const actual = json(study + set + '/changes.json').map(({ inputs, id }) => {
      const card = live.newCard('change');
      const notices = inputs.map((text) => live.changesFromText(card, text));
      const final = live.confirmCard(card);
      const { day, ...view } = live.projectChild(final);
      const adult = live.projectAdult(final);
      const recipient = live.projectHandoff(final, ['message', 'choices', 'picture', 'response']);
      return {
        id,
        fields: Object.fromEntries(Object.entries(final.fields).map(([k, f]) => [k, f.value])),
        notices,
        view,
        adult: [adult.lines, adult.reason, adult.response],
        recipient: [recipient.message, recipient.choices, recipient.response, recipient.image],
      };
    });
    assert.deepEqual(canonical(actual), json(study + run + '/predictions.json'));
    count += actual.length;
  }
}
console.log('Live replay matches archived predictions:', kind, count);
