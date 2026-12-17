<script setup lang="ts">
import BackButton from '../ui/BackButton.vue';
/** 体验功能、数据与内容来源。 */
import { RouterLink } from 'vue-router';
import Panel from '../ui/Panel.vue';
</script>

<template>
  <div class="page-head">
    <span class="eyebrow">关于本演示</span>
    <h1>童屿同行 · 合成演示</h1>
    <p class="muted">
      面向学龄初期孤独症儿童家庭的情境化生活支持平台。本候选版用于呈现整平台结构、
      内容组织与支持链，不是正式发布版本。
    </p>
  </div>

  <Panel title="可以体验的功能">
    <ul class="plain">
      <li class="small">
        家庭栏目：首页、孩子档案与评估、孩子的支持计划、课程与活动、生活记录与成长回顾、家长支持、科普与交流、家校社协作。
      </li>
      <li class="small">童屿小岛：现场提示、故事与活动、游戏工坊、我的卡片。</li>
      <li class="small">
        全局悬浮点点：视口固定、可拖动、跨栏目保持、避让控件、可收起/隐藏/恢复、键盘可用。
      </li>
      <li class="small">
        点点对话：可以打字提问。在支持相关语音功能的浏览器里，也可以用麦克风提问并听点点读出回复。
      </li>
      <li class="small">
        评估工具库：家长可按需选择。儿童生活质量问卷 KINDL-R
        可在线填写并计分，其他工具页可查看适用说明与来源。
      </li>
      <li class="small">三份报告 R1 / R2 / R3：九维、完整正文、来源附录、版本、打印与 JSON 导出。</li>
      <li class="small">五张完整活动卡与二十个单元（其余十五个标筹备中）。</li>
      <li class="small">两项多媒体活动：《出门前的小准备》《你一下，我一下》，前者贯通完整支持链。</li>
    </ul>
  </Panel>

  <Panel title="数据与隐私" description="档案和报告仍保存在本机。">
    <ul class="plain">
      <li class="small">首次打开时看到的儿童档案和生活观察是示例，可在此基础上体验填写与回顾。</li>
      <li class="small">状态只保存在本机浏览器的 localStorage，命名空间与现用平台完全分开。</li>
      <li class="small">
        启用点点的自由对话后，发出的聊天文字和前几句对话会交给 DeepSeek
        回复。档案、报告和活动记录留在本机，请用示例内容试聊。
      </li>
      <li class="small">
        语音提问由浏览器识别，浏览器可能使用在线语音服务。童屿同行使用识别出的文字进行对话，不保存录音。
      </li>
      <li class="small">刷新后可继续；也可以在设置里导出或重置。</li>
    </ul>
  </Panel>

  <Panel title="协作与档案">
    <ul class="plain">
      <li class="small">可以在家校社协作页预览摘要。邀请和共享仅用于预览，内容留在本机。</li>
      <li class="small">当前体验使用一个本机儿童档案。</li>
    </ul>
  </Panel>

  <Panel title="内容来源" description="专业内容沿用此前阶段的既定材料。">
    <ul class="plain">
      <li class="small">工具选型：第 2 阶段《星伴筛查与评估工具选型表》（T01—T09 与 X01）。</li>
      <li class="small">课程与活动：第 3 阶段《星伴首批课程总表与 5 张示范活动卡》。</li>
      <li class="small">报告结构：第 2 阶段三份报告模板与呈现导出说明。</li>
      <li class="small">栏目组织：第 5 阶段《星伴平台栏目与页面组织稿 V1》。</li>
      <li class="small">支持链与数据含义：第 4 阶段完整支持流程体验稿及其复核修订记录。</li>
      <li class="small">点点形象与动作：第 2 阶段点点动作与场景约定。</li>
    </ul>
    <RouterLink to="/child-profile/tools" class="small">查看完整文献与来源附录 →</RouterLink>
  </Panel>

  <Panel title="关于效果表述" description="避免把设计当成已验证结论。">
    <p class="small">
      文献支持的是所采用的方法类别，不等于本平台的这些课程已经取得同样效果。
      本演示中的任何数值都是合成的界面示例，不是真实儿童的测量结果， 也不构成诊断、治疗或疗效声明。
    </p>
  </Panel>

  <div class="row">
    <BackButton to="/home">回演示首页</BackButton>
    <RouterLink to="/family" class="btn">回家庭模式</RouterLink>
    <RouterLink to="/settings" class="btn" style="text-decoration: none">设置</RouterLink>
  </div>
</template>
