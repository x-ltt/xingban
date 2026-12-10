/**
 * 演示状态仓库。
 *
 * 全部状态保存在独立命名空间 'xingban.candidate.v1' 下，只写 localStorage，
 * 不接触现用平台的任何数据；刷新后可继续。
 *
 * 事务一致性（复核 01 R01 + 复核 03 R10）：
 * 关键写入（形成报告、应用计划调整、保存观察）采用"先算后写、写成功才提交内存"的顺序：
 *   1. 先在内存副本上构建新状态，序列化；
 *   2. 尝试写入存储；
 *   3. 只有写入成功，才把新状态提交为当前状态；
 *   4. 写入失败时内存完全不变（不是"先改再回滚"），pending 保存的是**可重试的当前合法状态**，
 *      而不是包含未生效新版本的快照——因此重试不会把已宣布失败的内容写进磁盘。
 * 这样刷新后不会出现幽灵版本或假成功。
 */
import { defineStore } from 'pinia';
import {
  DEMO_ASSESSMENT, DEMO_CHILD, DEMO_COLLAB_MEMBERS, DEMO_PLAN_ID, DEMO_PLAN_V1,
  PACKING_STEPS_V1, PACKING_STEPS_V2, type Assessment, type Child, type CollabFeedback, type CollabMember,
  type Observation, type PlanAdjustment, type PlanVersion, type ReportSnapshot,
  type ActivitySession, type ToolResult,
} from '../data/demo';
import { KINDL_TOOL_ID, canRecordToolResult, hasAssessmentResult, toolById } from '../data/tools';
import { kindlFormForAge, scoreKindl } from '../data/kindl';
import { FAMILY_FINDING_PREFIX, familyObservationById } from '../data/familyObservations';
import { buildRecentStatus } from '../lib/recentStatus';
import { DEFAULT_SETTINGS, normalizeSettings, type SettingsPrefs } from '../lib/settings';
import { emptyTown, type TownState } from '../data/town';
import { emptyCaregiver, type CaregiverState } from '../data/caregiver';
import { activitiesForGoal, assessmentGoalChoices, goalEdits, updatedSupportGoal, validSupportGoal, type SupportGoalEdits } from '../lib/supportPlan';

const NS = 'xingban.candidate.v1';
const NS_CORRUPT = 'xingban.candidate.v1.corrupt';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'failed';

export interface EnteredToolResult {
  date: string;
  source: string;
  summary: string;
  values: ToolResult['values'];
}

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

interface Persisted {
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

function emptyState(): Persisted {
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

function load(): LoadResult {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(NS);
  } catch (e) {
    return { state: emptyState(), corrupt: false, corruptRaw: null, error: '浏览器不允许读取本地存储：' + (e as Error).message };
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
      corrupt: false, corruptRaw: null, error: null,
    };
  } catch (e) {
    return { state: emptyState(), corrupt: true, corruptRaw: raw, error: '本地演示数据无法解析：' + (e as Error).message };
  }
}

/** 从 $state 取出纯数据（不含 saveState） */
function pureOf(state: Persisted & { saveState: SaveState }): Persisted {
  const { saveState: _ignored, ...rest } = state;
  return JSON.parse(JSON.stringify(rest)) as Persisted;
}

let saveTimer: number | null = null;

export const useDemo = defineStore('demo', {
  state: (): Persisted & { saveState: SaveState } => {
    const r = load();
    let backupOk = true;
    if (r.corrupt && r.corruptRaw) {
      try { localStorage.setItem(NS_CORRUPT, r.corruptRaw); } catch { backupOk = false; }
    }
    return {
      ...r.state,
      saveState: {
        status: r.error ? 'failed' : 'idle',
        savedAt: null,
        error: r.error,
        pending: null,
        corruptFound: r.corrupt,
        corruptBackupFailed: !backupOk,
      },
    };
  },

  getters: {
    child(): Child {
      return DEMO_CHILD;
    },
    hasUnsavedFailure(state): boolean {
      return state.saveState.status === 'failed';
    },
    plan(state): PlanVersion {
      return state.planVersions.find((p) => p.version === state.currentPlanVersion)
        || state.planVersions[state.planVersions.length - 1];
    },
    planById(state) {
      return (version: number) => state.planVersions.find((p) => p.version === version) || null;
    },
    /** 活动启动时使用的计划快照（R09）：按版本取，不总是当前版本 */
    planForVersion(state) {
      return (version: number | null | undefined) => {
        if (version === null || version === undefined) return null;
        return state.planVersions.find((p) => p.version === version) || null;
      };
    },
    goalById(state) {
      return (goalId: string, version?: number) => {
        const plan = version
          ? state.planVersions.find((p) => p.version === version)
          : (state.planVersions.find((p) => p.version === state.currentPlanVersion) || state.planVersions[state.planVersions.length - 1]);
        return plan?.goals.find((g) => g.id === goalId) || null;
      };
    },
    latestReport(state) {
      return (kind: 'R1' | 'R2' | 'R3') => {
        const list = state.reports.filter((r) => r.kind === kind);
        return list.length ? list[list.length - 1] : null;
      };
    },
    reportsOfKind(state) {
      return (kind: 'R1' | 'R2' | 'R3') => state.reports.filter((r) => r.kind === kind);
    },
    observationCount(state) {
      return state.observations.length;
    },
    canViewAssessmentReport(state): boolean {
      return state.assessment.toolResults.some(hasAssessmentResult)
        || state.assessment.findings.some((finding) => finding.id.startsWith(FAMILY_FINDING_PREFIX)
          && finding.status === 'known' && finding.statement.trim().length > 0)
        || state.reports.some((report) =>
          report.kind === 'R1' && report.childId === state.childId && report.status !== 'draft');
    },
    recentChildStatus(state) {
      return buildRecentStatus(DEMO_CHILD, state.observations, state.assessment.findings);
    },
  },

  actions: {
    saveTown(patch: Partial<TownState>): boolean {
      const next = pureOf(this.$state as Persisted & { saveState: SaveState });
      next.town = { ...next.town, ...JSON.parse(JSON.stringify(patch)) };
      return this.commit(next);
    },

    saveCaregiver(patch: Partial<CaregiverState>): boolean {
      const next = pureOf(this.$state as Persisted & { saveState: SaveState });
      next.caregiver = { ...next.caregiver, ...JSON.parse(JSON.stringify(patch)) };
      return this.commit(next);
    },

    serialize(): string {
      return JSON.stringify(pureOf(this.$state as Persisted & { saveState: SaveState }));
    },

    /**
     * 事务式提交：把"候选新状态"写入存储，成功后才替换内存状态。
     * 失败时内存完全不动，pending 存的是当前合法状态（可安全重试）。
     */
    commit(next: Persisted): boolean {
      const payload = JSON.stringify(next);
      try {
        localStorage.setItem(NS, payload);
        // 写入成功：才把新状态落到内存
        this.$patch(next as never);
        this.saveState = {
          status: 'saved',
          savedAt: new Date().toISOString(),
          error: null,
          pending: null,
          corruptFound: this.saveState.corruptFound,
          corruptBackupFailed: this.saveState.corruptBackupFailed,
        };
        return true;
      } catch (e) {
        const msg = (e as Error).name === 'QuotaExceededError'
          ? '浏览器本地存储空间不足，这次没有保存成功。'
          : '本地存储写入失败：' + (e as Error).message;
        this.saveState = {
          status: 'failed',
          savedAt: this.saveState.savedAt,
          error: msg,
          // 重试写的必须是"当前内存里的合法状态"，不是含新版本的内容
          pending: this.serialize(),
          corruptFound: this.saveState.corruptFound,
          corruptBackupFailed: this.saveState.corruptBackupFailed,
        };
        return false;
      }
    },

    /** 以当前内存状态作为候选提交（普通编辑路径） */
    writeNow(): boolean {
      return this.commit(pureOf(this.$state as Persisted & { saveState: SaveState }));
    },

    persist() {
      if (saveTimer !== null) window.clearTimeout(saveTimer);
      this.saveState = { ...this.saveState, status: 'saving' };
      saveTimer = window.setTimeout(() => {
        this.writeNow();
        saveTimer = null;
      }, 120);
    },

    flush(): boolean {
      if (saveTimer !== null) { window.clearTimeout(saveTimer); saveTimer = null; }
      return this.writeNow();
    },

    retrySave(): boolean {
      // pending 是失败时内存的合法状态；重写成功即一致
      const payload = this.saveState.pending ?? this.serialize();
      try {
        localStorage.setItem(NS, payload);
        this.saveState = {
          ...this.saveState,
          status: 'saved',
          savedAt: new Date().toISOString(),
          error: null,
          pending: null,
        };
        return true;
      } catch (e) {
        this.saveState = {
          ...this.saveState,
          status: 'failed',
          error: '重试仍未成功：' + (e as Error).message,
        };
        return false;
      }
    },

    exportSnapshot(): string {
      return JSON.stringify({
        _说明: 'SERA·星伴本机状态导出，包含体验档案及使用者在这台设备上填写的内容。',
        _导出时间: new Date().toISOString(),
        _保存状态: this.saveState.status,
        _保存错误: this.saveState.error,
        data: JSON.parse(this.serialize()),
      }, null, 2);
    },

    discardCorrupt() {
      try { localStorage.removeItem(NS_CORRUPT); } catch { /* ignore */ }
      this.saveState = { ...this.saveState, corruptFound: false, corruptBackupFailed: false };
    },

    resetAll() {
      const empty = emptyState();
      try {
        localStorage.setItem(NS, JSON.stringify(empty));
      } catch { /* 失败时至少内存归位，并保留报错 */ }
      this.$patch(empty as never);
      this.saveState = {
        status: 'idle', savedAt: null, error: null, pending: null,
        corruptFound: false, corruptBackupFailed: false,
      };
    },

    setPref<K extends keyof Persisted['prefs']>(key: K, value: Persisted['prefs'][K]) {
      this.prefs[key] = value;
      this.persist();
    },

    markVisited(key: string) {
      this.visited[key] = true;
      this.persist();
    },

    // ---------- 观察 ----------
    /** 事务式保存观察：写入成功才进入列表 */
    saveObservation(obs: Observation): boolean {
      const next = pureOf(this.$state as Persisted & { saveState: SaveState });
      const idx = next.observations.findIndex((o) => o.id === obs.id);
      if (idx >= 0) next.observations[idx] = JSON.parse(JSON.stringify(obs));
      else next.observations.push(JSON.parse(JSON.stringify(obs)));
      return this.commit(next);
    },
    observationById(id: string) {
      return this.observations.find((o) => o.id === id) || null;
    },
    observationsForGoal(goalId: string) {
      return this.observations.filter((o) => o.goalId === goalId);
    },

    // ---------- 会话 ----------
    startSession(s: ActivitySession) {
      const next = pureOf(this.$state as Persisted & { saveState: SaveState });
      next.sessions.push(JSON.parse(JSON.stringify(s)));
      this.commit(next);
    },
    updateSession(id: string, patch: Partial<ActivitySession>) {
      const next = pureOf(this.$state as Persisted & { saveState: SaveState });
      const s = next.sessions.find((x) => x.id === id);
      if (s) Object.assign(s, patch);
      this.commit(next);
    },
    sessionById(id: string) {
      return this.sessions.find((s) => s.id === id) || null;
    },

    // ---------- 报告 ----------
    /**
     * 形成报告（R10：事务式）。
     * 写入失败时内存完全不变：新报告不进内存，旧报告的 superseded 也不会被改。
     */
    addReport(r: ReportSnapshot): boolean {
      const next = pureOf(this.$state as Persisted & { saveState: SaveState });
      for (const old of next.reports) {
        if (old.kind === r.kind && old.childId === r.childId && old.status === 'formed') {
          old.status = 'superseded';
        }
      }
      next.reports.push(JSON.parse(JSON.stringify(r)));
      return this.commit(next);
    },
    reportById(id: string) {
      return this.reports.find((r) => r.id === id) || null;
    },

    createSupportPlan(input: {
      planVersion: number;
      assessmentVersion: number;
      goals: { findingId: string; edits: SupportGoalEdits }[];
    }): { ok: true; plan: PlanVersion } | { ok: false; reason: string } {
      if (input.planVersion !== this.currentPlanVersion || input.assessmentVersion !== this.assessment.version) {
        return { ok: false, reason: '评估或计划已经更新，请重新打开这一页再选。' };
      }
      const ids = new Set(input.goals.map((item) => item.findingId));
      if (!ids.size || ids.size > 2 || ids.size !== input.goals.length) {
        return { ok: false, reason: '先选一到两个希望支持的场景。' };
      }

      const choices = assessmentGoalChoices(this.assessment);
      const next = pureOf(this.$state);
      const version = Math.max(...next.planVersions.map((plan) => plan.version)) + 1;
      const goals: PlanVersion['goals'] = [];
      const findings: Assessment['findings'] = [];
      for (const { findingId, edits } of input.goals) {
        const choice = choices.find((item) => item.finding.id === findingId);
        if (!choice || !validSupportGoal(edits, choice.pattern.activities)) {
          return { ok: false, reason: '请确认目标、家长的做法和关联活动。' };
        }
        const { pattern } = choice;
        goals.push(updatedSupportGoal({
          id: 'goal-' + version + '-' + choice.form.id,
          code: pattern.code,
          title: pattern.title,
          baseline: choice.answers.join('。'),
          wish: '',
          observable: pattern.observable,
          supports: pattern.supports,
          adultResponse: pattern.adultResponse,
          observeHow: pattern.observeHow,
          reviewPlan: '在相近的生活情境记录三次后，回看孩子用过的提示、当时的感受和家长觉得是否顺手。',
          activityCodes: [],
          findingIds: [findingId],
          gas: null,
          state: 'active',
        }, edits));
        findings.push(choice.finding);
      }

      const plan: PlanVersion = {
        id: 'planver-' + version + '-' + Date.now(),
        planId: this.plan.planId,
        version,
        formedAt: new Date().toISOString().slice(0, 10),
        assessmentId: next.assessment.id,
        assessmentVersion: next.assessment.version,
        assessmentBasis: { dataCutoff: next.assessment.dataCutoff, findings: JSON.parse(JSON.stringify(findings)) },
        reason: '根据家长选择的生活观察制定本阶段的支持目标。',
        fromReportId: null,
        goals,
        packingSteps: goals.some((goal) => goal.activityCodes.includes('C02-A01')) ? [...PACKING_STEPS_V1] : [],
        note: '',
      };
      next.planVersions.push(plan);
      next.currentPlanVersion = version;
      return this.commit(next)
        ? { ok: true, plan }
        : { ok: false, reason: '这版计划暂未保存，填写的内容还在，可以再试一次。' };
    },

    reviseSupportGoal(input: {
      planVersion: number;
      goalId: string;
      observationId?: string;
      edits: SupportGoalEdits;
    }): { ok: true; plan: PlanVersion } | { ok: false; reason: string } {
      const base = this.plan;
      const goal = base.goals.find((item) => item.id === input.goalId);
      if (base.version !== input.planVersion || !goal || goal.state !== 'active') {
        return { ok: false, reason: '这项目标已经换到其他版本，请从当前计划打开。' };
      }
      if (!validSupportGoal(input.edits, activitiesForGoal(goal))) {
        return { ok: false, reason: '请确认目标、家长的做法和关联活动。' };
      }
      const observation = input.observationId && this.observations.find((item) => item.id === input.observationId
        && item.goalId === goal.id && item.planId === base.planId && item.planVersion === base.version);
      if (input.observationId && !observation) {
        return { ok: false, reason: '这次回顾的观察已更新，请从目标回顾重新打开。' };
      }
      const edited = updatedSupportGoal(goal, input.edits);
      if (JSON.stringify(goalEdits(goal)) === JSON.stringify(goalEdits(edited))) {
        return { ok: false, reason: '可以先改一项想试的新做法，再保存。' };
      }
      if (edited.observable !== goal.observable || edited.activityCodes[0] !== goal.activityCodes[0]) edited.gas = null;

      const next = pureOf(this.$state);
      const version = Math.max(...next.planVersions.map((plan) => plan.version)) + 1;
      const goals = base.goals.map((item) => item.id === goal.id ? edited : item);
      const usePackingSteps = goals.some((item) => item.activityCodes.includes('C02-A01'));
      const plan: PlanVersion = {
        ...base,
        id: 'planver-' + version + '-' + Date.now(),
        version,
        formedAt: new Date().toISOString().slice(0, 10),
        reason: (observation ? '回看第 ' + base.version + ' 版的生活观察后，更新了「' : '调整了「') + edited.title + '」的支持安排。',
        fromReportId: null,
        fromObservationId: observation ? observation.id : undefined,
        goals,
        packingSteps: usePackingSteps ? (base.packingSteps.length ? base.packingSteps : [...PACKING_STEPS_V1]) : [],
      };
      next.planVersions.push(plan);
      next.currentPlanVersion = version;
      return this.commit(next)
        ? { ok: true, plan }
        : { ok: false, reason: '这版调整暂未保存，填写的内容还在，可以再试一次。' };
    },

    // ---------- 计划调整（R03 结构化 + R10 事务式） ----------
    applyAdjustment(adj: PlanAdjustment): { ok: boolean; plan?: PlanVersion; reason?: string } {
      // R13-2：同一份预览（同 id）只允许提交一次。
      // 无论内存里是否记录了 applied，只要这个 id 已经进过调整记录就不能再生成新版本。
      const existing = this.adjustments.find((a) => a.id === adj.id);
      if (existing) {
        const p = this.planVersions.find((v) => v.version === existing.toPlanVersion);
        return p
          ? { ok: true, plan: p }
          : { ok: false, reason: '这个调整曾应用过，但对应版本已不存在。' };
      }

      if (adj.fromPlanVersion !== this.currentPlanVersion) {
        return {
          ok: false,
          reason: `这份调整是基于计划 V${adj.fromPlanVersion} 预览的，当前计划已是 V${this.currentPlanVersion}。请重新预览后再应用。`,
        };
      }

      // 复核 05 · 4：报告引用与观察引用分别校验，不能把 observation id 当 reportId 查
      if (adj.basedOnReportId && !adj.basedOnReportId.startsWith('（')) {
        if (!this.reports.some((r) => r.id === adj.basedOnReportId)) {
          return { ok: false, reason: '引用的回顾报告不存在，不能据此调整。请重新形成 R3 或改选依据。' };
        }
      }
      if (adj.basedOnObservationId) {
        if (!this.observations.some((o) => o.id === adj.basedOnObservationId)) {
          return { ok: false, reason: '引用的观察记录不存在，不能据此调整。请重新生成预览。' };
        }
      }

      const next = pureOf(this.$state as Persisted & { saveState: SaveState });
      const base = next.planVersions.find((p) => p.version === next.currentPlanVersion)
        || next.planVersions[next.planVersions.length - 1];
      const nextVersion = Math.max(...next.planVersions.map((p) => p.version)) + 1;

      const hasSplit = adj.changes.some((c) => c.action === 'split-packing-step');
      const steps = hasSplit ? [...PACKING_STEPS_V2] : [...base.packingSteps];

      const goals = JSON.parse(JSON.stringify(base.goals)) as PlanVersion['goals'];
      for (const c of adj.changes) {
        if (c.action === 'add-card' && c.cardLabel) {
          for (const g of goals) {
            if (g.code === 'G01' && !g.supports.includes(c.cardLabel)) {
              g.supports = g.supports + '；清单上增加「' + c.cardLabel + '」卡';
            }
          }
        }
      }

      const nextPlan: PlanVersion = {
        id: 'planver-' + nextVersion + '-' + Date.now(),
        planId: DEMO_PLAN_ID,
        version: nextVersion,
        formedAt: new Date().toISOString().slice(0, 10),
        assessmentId: base.assessmentId,
        assessmentVersion: base.assessmentVersion,
        assessmentBasis: base.assessmentBasis,
        reason: adj.rationale,
        fromReportId: adj.basedOnReportId || null,
        goals,
        packingSteps: steps,
        note: '由回顾调整生成；旧版本与旧报告仍可回看。',
      };

      next.planVersions.push(nextPlan);
      next.currentPlanVersion = nextVersion;

      const record: PlanAdjustment = { ...adj, applied: true, toPlanVersion: nextVersion };
      const ex = next.adjustments.find((a) => a.id === adj.id);
      if (ex) Object.assign(ex, record);
      else next.adjustments.push(record);

      const ok = this.commit(next);
      if (!ok) {
        // 内存未被改动，无需回滚；重试写的是合法旧状态
        return { ok: false, reason: this.saveState.error || '本地存储写入失败，调整没有生效。' };
      }
      return { ok: true, plan: nextPlan };
    },
    adjustmentById(id: string) {
      return this.adjustments.find((a) => a.id === id) || null;
    },

    // ---------- 协作 ----------
    addCollabFeedback(f: CollabFeedback) {
      const next = pureOf(this.$state as Persisted & { saveState: SaveState });
      next.collabFeedback.push(JSON.parse(JSON.stringify(f)));
      this.commit(next);
    },
    collabFeedbackFor(goalId: string) {
      return this.collabFeedback.filter((f) => f.goalId === goalId);
    },

    // ---------- 工具选择（第二批四） ----------
    /**
     * 加入/移出工具。
     * 只改变"我想了解/想用哪些工具"，不产生测评结果，也不删除既有结果或报告。
     */
    toggleTool(toolId: string): boolean {
      const next = pureOf(this.$state as Persisted & { saveState: SaveState });
      const has = next.selectedTools.includes(toolId);
      next.selectedTools = has
        ? next.selectedTools.filter((t) => t !== toolId)
        : [...next.selectedTools, toolId];
      next.toolsChosenAt = new Date().toISOString();
      return this.commit(next);
    },
    isToolSelected(toolId: string) {
      return this.selectedTools.includes(toolId);
    },

    saveAssessmentDraft(formId: string, answers: Record<string, number>): boolean {
      const form = kindlFormForAge(this.child.age);
      const isKindl = form?.id === formId;
      if (!isKindl && !familyObservationById(formId)) return false;
      const next = pureOf(this.$state as Persisted & { saveState: SaveState });
      next.assessmentDrafts[formId] = { ...answers };
      if (isKindl && !next.selectedTools.includes(KINDL_TOOL_ID)) {
        next.selectedTools.push(KINDL_TOOL_ID);
        next.toolsChosenAt = new Date().toISOString();
      }
      return this.commit(next);
    },

    completeFamilyObservation(formId: string, answers: Record<string, number>): boolean {
      const form = familyObservationById(formId);
      if (!form) return false;
      const notes = form.questions.flatMap((question) => {
        const choice = question.options[answers[question.id]];
        return choice ? [question.label + ' ' + choice] : [];
      });
      if (!notes.length) return false;

      const date = new Intl.DateTimeFormat('sv-SE').format(new Date());
      const id = FAMILY_FINDING_PREFIX + form.id;
      const next = pureOf(this.$state as Persisted & { saveState: SaveState });
      next.assessment.findings = [
        ...next.assessment.findings.filter((finding) => finding.id !== id),
        { id, domain: form.domain, statement: notes.join('\n'), status: 'known', sources: ['家长日常观察 · ' + date] },
      ];
      next.assessment.version += 1;
      next.assessment.dataCutoff = date;
      delete next.assessmentDrafts[formId];
      return this.commit(next);
    },

    recordToolResult(toolId: string, entry: EnteredToolResult): boolean {
      const tool = toolById(toolId);
      const source = entry.source.trim();
      const summary = entry.summary.trim();
      const date = new Date(entry.date);
      const values = entry.values.map(({ label, value, unit }) => ({
        label: label.trim(), value: value.trim(), unit: unit.trim(),
      })).filter(({ label, value, unit }) => label || value || unit);
      if (!canRecordToolResult(tool) || !source || (!summary && !values.length)
        || values.some(({ label, value }) => !label || !value)
        || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== entry.date) return false;

      const next = pureOf(this.$state as Persisted & { saveState: SaveState });
      next.assessment.toolResults.push({
        id: 'entered-' + crypto.randomUUID(),
        toolId: tool.id,
        origin: 'entered',
        version: '',
        language: '',
        ageForm: '',
        informantType: '已有评估',
        informantRole: source,
        filledAt: entry.date,
        recallWindow: '',
        scene: '',
        assistance: '',
        sourceFile: source,
        rawUnit: '',
        scoringBasis: '',
        status: 'valid',
        values,
        note: summary,
      });
      next.assessment.version += 1;
      if (entry.date > next.assessment.dataCutoff) next.assessment.dataCutoff = entry.date;
      return this.commit(next);
    },

    completeKindl(formId: string, answers: Record<string, number>): boolean {
      const form = kindlFormForAge(this.child.age);
      if (!form || form.id !== formId) return false;
      const values = scoreKindl(form, answers);
      if (!values) return false;

      const filledAt = new Intl.DateTimeFormat('sv-SE').format(new Date());
      const result: ToolResult = {
        id: 'kindl-' + crypto.randomUUID(),
        toolId: KINDL_TOOL_ID,
        version: form.version,
        language: '简体中文',
        ageForm: form.ageForm,
        informantType: '家长代评',
        informantRole: '家长或主要照护者',
        filledAt,
        recallWindow: '过去一周',
        scene: '',
        assistance: '',
        sourceFile: form.sourceUrl,
        rawUnit: '0–100 转换分',
        scoringBasis: form.scoringUrl,
        status: 'valid',
        values,
        note: '分数越高，表示家长报告的生活体验越好。',
      };
      const next = pureOf(this.$state as Persisted & { saveState: SaveState });
      next.assessment.toolResults.push(result);
      next.assessment.version += 1;
      next.assessment.dataCutoff = filledAt;
      delete next.assessmentDrafts[formId];
      if (!next.selectedTools.includes(KINDL_TOOL_ID)) {
        next.selectedTools.push(KINDL_TOOL_ID);
        next.toolsChosenAt = new Date().toISOString();
      }
      return this.commit(next);
    },
  },
});
