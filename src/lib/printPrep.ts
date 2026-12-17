/**
 * 打印准备（R17 + 复核 05 · 3）。
 *
 * 问题：printWithDetails 先 openAllDetails，window.print() 又触发 beforeprint
 * 再次 openAllDetails，把"原始折叠状态"覆盖成"已经全部打开"，
 * 于是 afterprint/finally 无法恢复原本折叠的 details。
 *
 * 方案：整个准备/恢复过程幂等。
 * - 只有第一次准备才记录原始状态；
 * - 嵌套或重复调用不会覆盖已记录的状态；
 * - 恢复后清空记录，允许下一次打印重新记录。
 * 同时覆盖：页面按钮打印 与 浏览器 Ctrl+P。
 */
interface DetailsState {
  el: HTMLDetailsElement;
  open: boolean;
}

/** 已记录的原状态；非空表示当前处于"准备过、尚未恢复"的状态 */
let saved: DetailsState[] | null = null;
/** 已经恢复过的标记，防止 afterprint 与 finally 重复恢复 */
let restoredOnce = false;

/** 记录原始状态（幂等：已记录则不覆盖） */
export function openAllDetails(root: ParentNode = document): void {
  if (saved === null) {
    saved = Array.from(root.querySelectorAll<HTMLDetailsElement>('details')).map((el) => ({
      el,
      open: el.open,
    }));
  }
  for (const s of saved) {
    if (s.el.isConnected && !s.el.open) s.el.open = true;
  }
  restoredOnce = false;
}

/** 恢复原状态（幂等：已恢复过则直接返回） */
export function restoreDetails(): void {
  if (saved === null || restoredOnce) return;
  for (const s of saved) {
    if (s.el.isConnected) s.el.open = s.open;
  }
  restoredOnce = true;
}

/** 完全清空记录，允许下一次打印重新捕获 */
export function resetDetailsTracking(): void {
  saved = null;
  restoredOnce = false;
}

/** 是否处于"已准备但未恢复"的中间状态（供测试与诊断） */
export function detailsTrackingActive(): boolean {
  return saved !== null && !restoredOnce;
}

/** 当前记录到的原始展开状态（供测试） */
export function recordedDetailStates(): boolean[] {
  return saved ? saved.map((s) => s.open) : [];
}

/**
 * 页面按钮打印。
 * 先展开折叠内容，等布局稳定后调浏览器打印，结束后恢复。
 * 若浏览器在 print 期间触发了 beforeprint/afterprint，由于两组动作都幂等，
 * 原始状态不会被覆盖。
 */
export async function printWithDetails(): Promise<void> {
  openAllDetails();
  await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
  try {
    window.print();
  } finally {
    restoreDetails();
    // 打印结束后彻底清空，下一次打印重新捕获原始状态
    resetDetailsTracking();
  }
}

/**
 * 浏览器自身的打印快捷键（Ctrl+P）走同一逻辑。
 * 注意：这里不能在 afterprint 里 reset，否则与按钮路径的 finally 竞争；
 * 采用"恢复后清空"的顺序，并依赖幂等标记避免重复恢复。
 */
export function installPrintHooks(): () => void {
  const before = () => {
    openAllDetails();
  };
  const after = () => {
    restoreDetails();
    resetDetailsTracking();
  };
  window.addEventListener('beforeprint', before);
  window.addEventListener('afterprint', after);
  return () => {
    window.removeEventListener('beforeprint', before);
    window.removeEventListener('afterprint', after);
  };
}
