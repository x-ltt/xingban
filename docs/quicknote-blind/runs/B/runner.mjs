import {readFileSync} from 'node:fs';
import * as current from './candidate.mjs';
import * as previous from './baseline.mjs';
const inputs=JSON.parse(readFileSync(0,'utf8'));
const infer=fn=>inputs.map(({text,steps})=>fn(text,steps));
process.stdout.write(JSON.stringify({
  candidate:infer(current.draftNote),
  withoutClassifier:infer((text,steps)=>current.analyzeNote(text,steps,false)),
  baseline:infer(previous.draftNote)
}));