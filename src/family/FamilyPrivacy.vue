<script setup lang="ts">
import { ref, watch } from 'vue';
import { persistenceMessage, type useVault } from './vault';
import type { ImportPreview } from './data';
import { localDay } from './dates';
import { archive } from './play/works';
import { downloadJson } from './download';
import type { Profile } from './model';
import FamilyDialog from './FamilyDialog.vue';

const props = defineProps<{ vault: ReturnType<typeof useVault> }>();
const emit = defineEmits<{ profile: [Profile]; restored: [ImportPreview]; cleared: []; authorize: [] }>();
const profile = ref<Profile>({ alias: '', wayToCommunicate: '', preferredSupport: '' });
const backupPass = ref('');
const repeatPass = ref('');
const importPass = ref('');
const file = ref<File>();
const preview = ref<ImportPreview>();
const clearing = ref(false);
const clearPass = ref('');
const note = ref('');
const error = ref('');

watch(
  () => props.vault.data.value?.profile,
  (value) => {
    if (value) profile.value = { ...value };
  },
  { immediate: true },
);
watch(props.vault.generation, () => {
  profile.value = { alias: '', wayToCommunicate: '', preferredSupport: '' };
  backupPass.value = repeatPass.value = importPass.value = clearPass.value = '';
  preview.value = undefined;
});

function fileChanged(event: Event) {
  file.value = (event.target as HTMLInputElement).files?.[0];
  preview.value = undefined;
}

async function exportFile() {
  note.value = error.value = '';
  if (backupPass.value !== repeatPass.value) {
    error.value = '两次备份口令不一致。';
    return;
  }
  try {
    const payload = await props.vault.backup(backupPass.value);
    downloadJson(`童屿同行-加密家庭备份-${localDay()}.json`, payload);
    backupPass.value = repeatPass.value = '';
    note.value = '已请求浏览器下载加密备份。请确认文件和备份口令分别妥善保管。';
  } catch (failure) {
    error.value = persistenceMessage(failure);
  }
}

async function inspect() {
  note.value = error.value = '';
  preview.value = undefined;
  if (!file.value) {
    error.value = '请选择从童屿同行导出的加密备份。';
    return;
  }
  try {
    preview.value = await props.vault.previewImport(file.value, importPass.value);
    importPass.value = '';
  } catch (failure) {
    error.value = persistenceMessage(failure);
  }
}

async function clear() {
  error.value = '';
  try {
    await props.vault.clear(clearPass.value);
    clearing.value = false;
    emit('cleared');
  } catch (failure) {
    error.value = persistenceMessage(failure);
  }
}
</script>

<template>
  <div class="ty-flow">
    <header class="ty-pagehead">
      <h1>家庭资料与备份</h1>
      <p class="ty-muted">加密后保存在这台设备。忘记口令时无法解密，只能使用仍有口令的备份恢复。</p>
    </header>
    <section v-if="vault.status.value === 'open' || vault.status.value === 'empty'" class="ty-sheet">
      <h2>家庭里常用的称呼与帮助</h2>
      <p class="ty-muted">选填。用昵称就好，避免学校、地址或诊断等信息。</p>
      <form class="ty-flow ty-small-gap" @submit.prevent="emit('profile', profile)">
        <div class="ty-form-grid">
          <label>家里常用称呼<input v-model="profile.alias" type="text" maxlength="160" /></label>
          <label
            >孩子常用的表达方式<input v-model="profile.wayToCommunicate" type="text" maxlength="160"
          /></label>
          <label
            >孩子熟悉的帮助<input v-model="profile.preferredSupport" type="text" maxlength="160"
          /></label>
        </div>
        <button type="submit" class="primary" :disabled="vault.busy.value">保存家庭资料</button>
      </form>
    </section>
    <section v-if="vault.status.value === 'locked'" class="ty-sheet">
      <h2>私密资料已锁定</h2>
      <p>解锁之后可查看本机资料和导出备份。</p>
      <button type="button" class="primary" @click="emit('authorize')">成人解锁</button>
    </section>
    <section v-if="vault.status.value === 'unavailable'" class="ty-sheet">
      <h2>这台设备的资料暂时无法读取</h2>
      <p>{{ vault.problem.value }}</p>
      <button type="button" @click="vault.refresh">重试读取</button>
    </section>
    <section v-if="vault.isOpen.value" class="ty-sheet">
      <h2>导出加密备份</h2>
      <p class="ty-muted">为备份另设口令。浏览器清理数据之前，可以把这个文件保存在你信任的地方。</p>
      <form @submit.prevent="exportFile">
        <div class="ty-form-grid">
          <label
            >备份口令<input
              v-model="backupPass"
              type="password"
              autocomplete="new-password"
              minlength="8"
              required
          /></label>
          <label
            >重复备份口令<input
              v-model="repeatPass"
              type="password"
              autocomplete="new-password"
              minlength="8"
              required
          /></label>
        </div>
        <button type="submit" class="primary" :disabled="vault.busy.value">生成加密备份</button>
      </form>
    </section>
    <section v-if="vault.status.value !== 'locked' && vault.status.value !== 'loading'" class="ty-sheet">
      <h2>从加密备份恢复</h2>
      <p class="ty-muted">先核对数量与冲突，确认后才写入这台设备。</p>
      <form @submit.prevent="inspect">
        <div class="ty-form-grid">
          <label
            >选择备份文件<input type="file" accept=".json,application/json" @change="fileChanged"
          /></label>
          <label
            >备份文件的口令<input
              v-model="importPass"
              type="password"
              autocomplete="off"
              minlength="8"
              required
          /></label>
        </div>
        <button type="submit" :disabled="vault.busy.value">查看恢复预览</button>
      </form>
      <div v-if="preview" class="ty-inset" aria-label="备份恢复预览">
        <p v-if="preview.conflicts">
          {{
            preview.ownFamily
              ? '同编号资料内容不同，已停止合并。原资料没有改动。'
              : '这是另一份家庭的备份，不能混入当前家庭。请使用空白浏览器资料恢复。'
          }}
        </p>
        <template v-else>
          <p>新增 {{ preview.added }} 项，重复 {{ preview.duplicates }} 项。预览还没有写入。</p>
          <p>
            恢复后共有 {{ preview.data.cards.length }} 张卡片版本、{{
              preview.data.events.length
            }}
            条生活记录、{{ preview.data.methods.length }} 条做法、{{ preview.data.reports.length }} 份报告。
          </p>
          <p v-if="preview.data.journal.length">
            另有 {{ preview.data.journal.length }} 条私密资料，包括问卷、家长记录或阅读笔记。
          </p>
          <p v-if="archive(preview.data).some((w) => !w.prompt)">
            包括
            {{ archive(preview.data).filter((w) => !w.prompt).length }} 件家庭作品，可能含照片、画作或语音。
          </p>
          <p v-if="archive(preview.data).some((w) => w.prompt)">
            包含
            {{
              archive(preview.data).filter((w) => w.prompt).length
            }}
            段家庭常用句录音。恢复后可以在“更多”里试听和删除。
          </p>
          <p v-if="vault.damaged.value">当前库结构已损坏。确认后会以备份重新建立本机资料库。</p>
          <button
            type="button"
            class="primary"
            :disabled="vault.busy.value"
            @click="
              emit('restored', preview);
              preview = undefined;
            "
          >
            {{ vault.damaged.value ? '确认用备份修复本机' : '确认恢复到本机' }}
          </button>
        </template>
        <button type="button" @click="preview = undefined">取消恢复</button>
      </div>
    </section>
    <section v-if="vault.isOpen.value" class="ty-sheet">
      <h2>锁定或清空</h2>
      <p class="ty-muted">清空只影响这个浏览器的家庭资料，已下载的备份和交接文件由你保管。</p>
      <div class="ty-actions">
        <button type="button" @click="vault.lock(true)">锁定家庭资料</button>
        <button type="button" class="danger" @click="clearing = true">清空这台设备的家庭资料</button>
      </div>
    </section>
    <p v-if="note" role="status">{{ note }}</p>
    <p v-if="error" role="alert" class="ty-error">{{ error }}</p>
    <FamilyDialog
      v-if="clearing"
      title="清空本机家庭资料"
      :busy="vault.busy.value"
      @close="
        clearing = false;
        clearPass = '';
        error = '';
      "
    >
      <p>
        本机档案、问卷、家长记录、阅读笔记、卡片、计划、观察、家庭办法、报告和家庭作品（含照片与录音）都会删除。请确认已经备份需要保留的内容。
      </p>
      <form @submit.prevent="clear">
        <label
          >成人口令<input v-model="clearPass" type="password" autocomplete="current-password" required
        /></label>
        <p v-if="error" role="alert" class="ty-error">{{ error }}</p>
        <button type="submit" class="danger" :disabled="vault.busy.value">确认清空</button>
      </form>
    </FamilyDialog>
  </div>
</template>
