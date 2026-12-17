/**
 * 报告 view model（R06）。
 *
 * 问题：此前正文直接读当前 store，标题与下载读快照 → 新增观察后会出现
 * "标题是旧版、正文已变化、JSON 又是另一份"。
 *
 * 方案：所有报告页先构建一个 ReportView，正文、图表、来源、日期、附录、
 * 打印与下载全部只读这一个对象。
 * - 查看已保存版本 → 完全来自该快照（冻结）
 * - 查看整理中内容 → 明确标为草稿，导出包含实际完整内容
 */
import type { ReportSnapshot } from '../data/demo';
import { NINE_DOMAINS } from '../data/tools';
import type { DomainRow } from './charts';

export type ReportKind = 'R1' | 'R2' | 'R3';

/** 统一的报告视图模型：页面与导出共用 */
export interface ReportView {
  kind: ReportKind;
  /** 显示用的版本号；草稿为 0 */
  version: number;
  /** 是否来自已保存快照 */
  fromSnapshot: boolean;
  isDraft: boolean;
  statusText: string;
  reportId: string;
  childCode: string;
  dataCutoff: string;
  formedAt: string;
  preparedBy: string;
  refs: { kind: string; id: string; version?: number }[];
  domains: DomainRow[];
  /** 完整正文数据；各报告页只从这里取 */
  body: Record<string, unknown>;
  gaps: string[];
  /** 附录（来源编号与说明） */
  appendix: { id: string; name: string; source: string; note: string; url?: string }[];
}

/** 世界：从快照重建（冻结内容，不读当前 store） */
export function viewFromSnapshot(r: ReportSnapshot, childCode: string): ReportView {
  const payload = (r.payload || {}) as Record<string, unknown>;
  const domains =
    (payload.domains as DomainRow[] | undefined) ||
    NINE_DOMAINS.map((d) => ({
      domain: d,
      status: 'gap' as const,
      summary: '快照未包含该领域资料。',
      sources: [],
    }));
  return {
    kind: r.kind,
    version: r.version,
    fromSnapshot: true,
    isDraft: r.status === 'draft',
    statusText:
      r.status === 'formed'
        ? '已形成版本'
        : r.status === 'superseded'
          ? '已被新版本接续（内容保持冻结）'
          : '草稿',
    reportId: r.id,
    childCode,
    dataCutoff: r.dataCutoff,
    formedAt: r.formedAt,
    preparedBy: r.preparedBy,
    refs: r.refs,
    domains,
    body: payload,
    gaps: (payload.gaps as string[] | undefined) || [],
    appendix: (payload.appendix as ReportView['appendix'] | undefined) || [],
  };
}

/** 草稿：从当前状态构建，但明确标记；导出同样使用这份内容 */
export function viewAsDraft(input: {
  kind: ReportKind;
  childCode: string;
  dataCutoff: string;
  preparedBy: string;
  domains: DomainRow[];
  body: Record<string, unknown>;
  gaps: string[];
  appendix: ReportView['appendix'];
  refs: { kind: string; id: string; version?: number }[];
}): ReportView {
  return {
    kind: input.kind,
    version: 0,
    fromSnapshot: false,
    isDraft: true,
    statusText: '整理中（尚未形成版本）',
    reportId: '（草稿预览，未形成版本）',
    childCode: input.childCode,
    dataCutoff: input.dataCutoff,
    formedAt: new Date().toISOString().slice(0, 10),
    preparedBy: input.preparedBy,
    refs: input.refs,
    domains: input.domains,
    body: input.body,
    gaps: input.gaps,
    appendix: input.appendix,
  };
}

/** 导出用的完整 JSON：草稿与正式版本使用同一结构，内容来自同一个 view */
export function reportJsonOf(view: ReportView): string {
  return JSON.stringify(
    {
      _说明: '童屿同行演示报告数据导出。体验档案和本机填写结果按正文所列来源显示。',
      _导出时间: new Date().toISOString(),
      _导出范围: view.fromSnapshot
        ? '已保存的报告快照（冻结内容，不随当前状态变化）'
        : '当前整理中的草稿（未形成版本，内容与屏幕一致）',
      report: {
        id: view.reportId,
        kind: view.kind,
        version: view.version,
        status: view.statusText,
        isDraft: view.isDraft,
        childCode: view.childCode,
        formedAt: view.formedAt,
        dataCutoff: view.dataCutoff,
        preparedBy: view.preparedBy,
        refs: view.refs,
        domains: view.domains,
        gaps: view.gaps,
        appendix: view.appendix,
        body: view.body,
      },
    },
    null,
    2,
  );
}
