import {
  DEMO_ASSESSMENT,
  DEMO_CHILD,
  DEMO_COLLAB_MEMBERS,
  DEMO_PLAN_V1,
  type Assessment,
  type CollabFeedback,
  type CollabMember,
  type Observation,
  type PlanAdjustment,
  type PlanVersion,
  type ReportSnapshot,
  type ActivitySession,
} from '../data/demo';
import { DEFAULT_SETTINGS, normalizeSettings, type SettingsPrefs } from '../lib/settings';
import { emptyTown, type TownState } from '../data/town';
import { emptyCaregiver, type CaregiverState } from '../data/caregiver';

const NS = 'xingban.candidate.v1';
const NS_CORRUPT = 'xingban.candidate.v1.corrupt';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'failed';

export interface SaveState {
  status: SaveStatus;
  savedAt: string | null;
  error: string | null;
  /** 失败时保留"可重试的当前合法状态"序列化内容 */
  pending: string | null;
  corruptFound: boolean;
  /** 损坏原文的备份是否也写入失败（此时不得覆盖原值） */
  corruptBackupFailed: boolean;
}

export interface Persisted {
  version: 1;
  childId: string;
  assessment: Assessment;
  planVersions: PlanVersion[];
  currentPlanVersion: number;
  observations: Observation[];
  reports: ReportSnapshot[];
  adjustments: PlanAdjustment[];
  sessions: ActivitySession[];
  collabMembers: CollabMember[];
  collabFeedback: CollabFeedback[];
  /** Selected tools (batch 2, part 4): interest only, NOT a completed assessment. */
  selectedTools: string[];
  /** When the selection last changed; used for report selection snapshots. */
  toolsChosenAt: string | null;
  assessmentDrafts: Record<string, Record<string, number>>;
  town: TownState;
  caregiver: CaregiverState;
  /**
   * 本机偏好。形状、默认值与归一化集中在 lib/settings.ts：
   * 新增设置只需在那里加字段，旧数据缺字段时由 normalizeSettings 补齐，
   * 不因为缺一个字段就把整份演示数据当成损坏。
   */
  prefs: SettingsPrefs;
  visited: Record<string, boolean>;
}

export function emptyState(): Persisted {
  return {
    version: 1,
    childId: DEMO_CHILD.id,
    assessment: JSON.parse(JSON.stringify(DEMO_ASSESSMENT)),
    planVersions: [JSON.parse(JSON.stringify(DEMO_PLAN_V1))],
    currentPlanVersion: 1,
    observations: [],
    reports: [],
    adjustments: [],
    sessions: [],
    collabMembers: JSON.parse(JSON.stringify(DEMO_COLLAB_MEMBERS)),
    collabFeedback: [],
    selectedTools: [],
    toolsChosenAt: null,
    assessmentDrafts: {},
    town: emptyTown(),
    caregiver: emptyCaregiver(),
    prefs: { ...DEFAULT_SETTINGS },
    visited: {},
  };
}

interface LoadResult {
  state: Persisted;
  corrupt: boolean;
  corruptRaw: string | null;
  error: string | null;
}

export function loadDemo(): LoadResult {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(NS);
  } catch (e) {
    return {
      state: emptyState(),
      corrupt: false,
      corruptRaw: null,
      error: '浏览器不允许读取本地存储：' + (e as Error).message,
    };
  }
  if (!raw) return { state: emptyState(), corrupt: false, corruptRaw: null, error: null };

  try {
    const parsed = JSON.parse(raw) as Persisted;
    if (parsed.version !== 1) {
      return { state: emptyState(), corrupt: true, corruptRaw: raw, error: '本地演示数据版本不匹配。' };
    }
    const base = emptyState();
    return {
      state: {
        ...base,
        ...parsed,
        prefs: normalizeSettings(parsed.prefs),
        town: { ...base.town, ...parsed.town, support: { ...base.town.support, ...parsed.town?.support } },
        caregiver: { ...base.caregiver, ...parsed.caregiver },
        visited: { ...(parsed.visited || {}) },
      },
      corrupt: false,
      corruptRaw: null,
      error: null,
    };
  } catch (e) {
    return {
      state: emptyState(),
      corrupt: true,
      corruptRaw: raw,
      error: '本地演示数据无法解析：' + (e as Error).message,
    };
  }
}

/** 从 $state 取出纯数据（不含 saveState） */
export function snapshotDemo(state: Persisted & { saveState: SaveState }): Persisted {
  const { saveState: _ignored, ...rest } = state;
  return JSON.parse(JSON.stringify(rest)) as Persisted;
}

export function saveDemo(payload: string) {
  localStorage.setItem(NS, payload);
}

export function backupCorruptDemo(raw: string) {
  localStorage.setItem(NS_CORRUPT, raw);
}

export function clearCorruptBackup() {
  localStorage.removeItem(NS_CORRUPT);
}
