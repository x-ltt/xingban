import type { Method, SceneKind } from './model';

export interface RecommendationContext {
  familyId: string;
  childId: string;
  kind: SceneKind;
  scene: string;
  day: string;
  materials: string[];
  modes?: Method['mode'][];
  preferredMode?: Method['mode'];
  picked?: string;
  excluded?: string[];
  interaction?: 'pause' | 'no';
  cardsOnly?: boolean;
}

export interface Suggestion {
  status: 'stopped' | 'template' | 'suggestion' | 'conflict';
  methods: Method[];
  reason: string;
}

const normalized = (text: string) => text.trim().normalize('NFKC').toLowerCase();

export function eligibleMethods(history:readonly Method[],context:RecommendationContext){
  if(context.cardsOnly || context.interaction)return [];
  const available=context.materials.map(normalized);
  return history.filter(method =>
    method.familyId===context.familyId && method.childId===context.childId && method.status==='active'
    && (!method.expiresOn || method.expiresOn>=context.day)
    && !context.excluded?.includes(method.id) && (method.kind===context.kind || method.kind==='any')
    && (method.mode==='any' || !context.modes || context.modes.includes(method.mode))
    && method.materials.every(item=>available.includes(normalized(item))));
}

// 自动建议比主动浏览更严格。相似文字不能证明人物与方向相同。
export function suggestForScene(history:readonly Method[],context:RecommendationContext):Suggestion {
  if(context.cardsOnly || context.interaction)return {status:'stopped',methods:[],reason:'先停在这里。'};
  const query=normalized(context.scene);
  const hits=eligibleMethods(history,context).filter(m=>query &&
    [m.scene,...(m.aliases??[])].some(alias=>normalized(alias)===query));
  if(hits.some(m=>m.conflictKey && hits.some(n=>n.id!==m.id && n.conflictKey===m.conflictKey)))
    return {status:'conflict',methods:[],reason:'家里保留了互斥的说法，请自己选一种。'};
  hits.sort((a,b)=>Number(b.favorite)-Number(a.favorite) || b.confirmedAt.localeCompare(a.confirmedAt));
  if(!hits.length)return {status:'template',methods:[],reason:query?'没有完全匹配的做法，可以手动查找。':'填入本次情境才会建议。也可以直接浏览下面的做法。'};
  const first=hits[0];
  return {status:'suggestion',methods:[first],reason:(normalized(first.scene)===query?'情境名称一致':'匹配家里指定的别名')
    +(first.favorite?'，已收藏':'')+(first.materials.length?'，材料齐备':'')+'。只沿用表达顺序和形式。'};
}

// 同类候选只用于主动选取与算法对照。
export function recommendMethods(history: readonly Method[], context: RecommendationContext): Suggestion {
  if (context.cardsOnly || context.interaction) {
    return { status: 'stopped', methods: [], reason: '这次先停在卡片和表达。' };
  }
  const scene = normalized(context.scene);
  const candidates = eligibleMethods(history,context);
  if (!candidates.length) return {
    status: 'template', methods: [], reason: '还没有适合这次的家庭做法。可第一次试用通用模板，再核对今天的事实。',
  };

  const rank = (method: Method) => method.id === context.picked ? 0
    : method.kind === context.kind && scene && normalized(method.scene) === scene ? 1
      : method.kind === context.kind ? 2 : 3;
  candidates.sort((a, b) => rank(a) - rank(b)
    || Number(b.mode === context.preferredMode) - Number(a.mode === context.preferredMode)
    || b.confirmedAt.localeCompare(a.confirmedAt));
  const first = candidates[0];
  const conflicts = first.conflictKey && rank(first) > 0
    ? candidates.filter(method => method.conflictKey === first.conflictKey && rank(method) === rank(first))
    : [];
  if (conflicts.length > 1) return {
    status: 'conflict', methods: conflicts, reason: '你保留了几种适合这次的做法。今天由你决定用哪一种。',
  };
  const basis = ['你这次主动选了这个做法', '你在相同情境保留过这个做法',
    '你在相似情境保留过这个做法', '你把这个做法保留为通用方法'][rank(first)];
  return {
    status: 'suggestion', methods: [first],
    reason: `${basis}。只沿用呈现方式，今天的人、地点、时间和选项请重新确认。`,
  };
}

export function findMethods(history: readonly Method[], search: string) {
  const needle = normalized(search);
  const grams=(s:string)=>new Set(Array.from(s.slice(1),(_,i)=>s.slice(i,i+2)));
  const query=grams(needle);
  const score=(value:string)=>{
    const s=normalized(value);
    if(!needle)return 1;
    if(s===needle)return 4;
    if(s.includes(needle))return 2;
    const other=grams(s);
    if(!query.size || !other.size)return 0;
    return 2*[...query].filter(g=>other.has(g)).length/(query.size+other.size);
  };
  const rank=(m:Method)=>Math.max(...[m.title,m.cue,m.scene,...m.materials,...(m.aliases??[])].map(score));
  return [...history].filter(m=>rank(m)>0).sort((a,b)=>rank(b)-rank(a) || Number(b.favorite)-Number(a.favorite) ||
    b.confirmedAt.localeCompare(a.confirmedAt));
}
