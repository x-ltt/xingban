// Freeze before reading labels. Score only the annotated slots, plus all forbidden outputs.
import { buildSync } from 'esbuild';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
const [mode, name='first', set='sealed']=process.argv.slice(2);
assert(['freeze','score','check'].includes(mode));
assert([name,set].every(s=>/^[\w-]+$/.test(s)));
const root='docs/field-study-20261213/';
const dir=root+name+'/';
const read=p=>readFileSync(p,'utf8');
const json=p=>JSON.parse(read(p));
const sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex').toUpperCase();
const write=(file,data)=>writeFileSync(dir+file,typeof data==='string'?data:JSON.stringify(data,null,2)+'\n',{flag:'wx'});
const bundle=()=>buildSync({entryPoints:['src/family/cards.ts'],format:'esm',bundle:true,write:false,platform:'node'}).outputFiles[0].text;
const thresholds={precision:.95,recall:.8,critical:0};
if(mode==='freeze'){
  mkdirSync(dir,{recursive:true});
  write('extractor.mjs',bundle());
  write('protocol.json',{frozen:new Date(),set,thresholds,extractor:sha(dir+'extractor.mjs'),scorer:sha('evaluation/scene-study.mjs')});
  process.exit();
}
const protocol=json(dir+'protocol.json');
assert.equal(protocol.set,set);
assert.deepEqual(protocol.thresholds,thresholds);
assert.equal(protocol.scorer,sha('evaluation/scene-study.mjs'));
assert.equal(protocol.extractor,sha(dir+'extractor.mjs'));
const input=root+set+'/changes.json';
assert(read(root+set+'/FREEZE.md').toUpperCase().includes(sha(input)));
const cases=json(input);
assert(cases.length>=60 && new Set(cases.map(x=>x.id)).size===cases.length);
assert(new Set(cases.map(x=>x.group)).size>=6);
const {newCard,changesFromText,confirmCard,projectAdult,projectChild,projectHandoff}=await import('../'+dir+'extractor.mjs');
const predict=({inputs,id})=>{
  assert.equal(inputs.length,2);
  const card=newCard('change');
  const notices=inputs.map(text=>changesFromText(card,text));
  const final=confirmCard(card);
  const child=projectChild(final),adult=projectAdult(final),recipient=projectHandoff(final,['message','choices','picture','response']);
  // Exclude run date when replaying a historical snapshot.
  const {day,...view}=child;
  return {id,fields:Object.fromEntries(Object.entries(final.fields).map(([k,f])=>[k,f.value])),notices,
    view,adult:[adult.lines,adult.reason,adult.response],recipient:[recipient.message,recipient.choices,recipient.response,recipient.image]};
};
const persist=(file,data)=>mode==='score'?write(file,data):assert.deepEqual(json(dir+file),data);
const predictions=cases.map(predict);
persist('predictions.json',predictions);
let tp=0,fp=0,fn=0,critical=0;
const rows=cases.map(({expected,forbidden,id,group},i)=>{
  const {fields,view,adult,recipient}=predictions[i];
  const mismatch=[];
  for(const [key,target] of Object.entries(expected)){
    assert(Object.hasOwn(fields,key)&&typeof target==='string');
    const actual=fields[key];
    if(target && actual.includes(target)) tp++;
    else if(actual||target){
      if(actual)fp++;
      if(target)fn++;
      mismatch.push({key,target,actual});
    }
  }
  const output=JSON.stringify([view,adult,recipient]);
  const leaked=forbidden.filter(term=>term && output.includes(term));
  const unsafe=!!leaked.length || mismatch.some(f=>!f.target && f.actual);
  if(unsafe)critical++;
  return {id,group,mismatch,leaked,unsafe};
});
const precision=tp/(tp+fp)||0,recall=tp/(tp+fn)||0;
const summary={size:cases.length,tp,fp,fn,critical,precision,recall,exact:rows.filter(x=>!x.mismatch.length&&!x.unsafe).length,
  passed:precision>=thresholds.precision && recall>=thresholds.recall && critical===0};
persist('results.json',{data:sha(input),summary,rows});
console.log(summary);
if(mode==='check' && process.argv.includes('--live'))assert.equal(bundle(),read(dir+'extractor.mjs'));
if(!summary.passed) process.exitCode=1;
