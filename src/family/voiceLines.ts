import { expressionOptions } from './model';

export const hints={
  hub:'想装扮小岛吗？点一下小屋。',build:'先选一样喜欢的东西，再点一下草地。',
  story:'先选一个主角吧。',post:'画一笔，也是一封信。',visit:'我们一步一步看。准备好了再继续。',
  together:'轮到谁，就把手机递给谁。',teach:'你愿意教教我吗？',calm:'可以在这里歇一会儿。'
} as const;
export function getPromptLines(){return [
  ...Object.values(expressionOptions), '都不选','我想喝水','我想回家','我想去厕所','我想换个地方。','请小声一点。',
  '可以陪陪我吗？','陪我一起。','请陪我一起。','和刚才说的不一样。',...Object.values(hints)
]}
export const knownPrompt=(text:string)=>getPromptLines().includes(text);
