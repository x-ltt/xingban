import {readFileSync} from 'node:fs';
import * as current from './candidate.mjs';
import * as previous from '../A/candidate.mjs';
const inputs=JSON.parse(readFileSync(0,'utf8'));
const infer=fn=>inputs.map(({text,steps})=>fn(text,steps));
process.stdout.write(JSON.stringify({candidate:infer(current.draftNote),previous:infer(previous.draftNote),withoutClassifier:infer((t,s)=>current.analyzeNote(t,s,false))}));