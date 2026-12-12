/**
 * 报告导出。
 *
 * 任务书第六节要求：
 * - 打印排版可通过浏览器"另存为 PDF"导出（按钮写清是打印，不宣传成已生成 PDF）；
 * - 提供当前版本 JSON 下载；
 * - 导出对应"当前选中的这一版"，不是最新一版或屏幕上的单张卡片；
 * - 排版隐藏导航和点点，保留演示标识、数据日期、来源、缺口、附录和版本。
 */
import type { ReportSnapshot } from '../data/demo';

/** 打印当前页面。真正的 PDF 由浏览器打印对话框生成，我们不伪造文件。 */
export function printCurrentView() {
  window.print();
}

/** 下载当前选中报告版本的完整 JSON 数据。 */
export function downloadReportJson(report: ReportSnapshot, childCode: string) {
  const payload = {
    _说明: '本文件为 童屿同行合成演示的报告数据导出，内容为合成演示资料。',
    _导出时间: new Date().toISOString(),
    _导出范围: '当前选中版本（不是最新版本，也不是屏幕截图）',
    report: {
      id: report.id,
      kind: report.kind,
      version: report.version,
      status: report.status,
      childCode,
      formedAt: report.formedAt,
      dataCutoff: report.dataCutoff,
      preparedBy: report.preparedBy,
      refs: report.refs,
      payload: report.payload,
    },
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `童屿同行-演示-${report.kind}-v${report.version}-${childCode}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/** 下载任意演示状态（供验收核对，不是正式备份）。 */
export function downloadStateJson(state: unknown, name = '童屿同行-演示-演示状态') {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
