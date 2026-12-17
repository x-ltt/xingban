<script setup lang="ts">
import BackButton from '../ui/BackButton.vue';
import { RouterLink } from 'vue-router';
import Panel from '../ui/Panel.vue';
</script>

<template>
  <div class="page-head">
    <span class="eyebrow">关于本演示</span>
    <h1>童屿同行 · 合成演示</h1>
    <p class="muted">
      这里用一份虚构的孩子档案，演示怎样从一次日常活动开始，记下孩子的表达和大人的回应，再回看哪些办法有帮助。请用示例内容体验。
    </p>
  </div>

  <Panel title="可以从收书包开始">
    <ol>
      <li>在「课程与活动」里打开《出门前的小准备》，看看怎样把收书包拆成小步骤。</li>
      <li>
        到「生活记录与成长回顾」看一条记录，分清孩子做了什么、得到了哪些帮助。屏幕练习和生活观察分开记录。
      </li>
      <li>打开「孩子的支持计划」，比较调整前后的步骤。想留一份纸质记录时，可以打印相应版本的报告。</li>
    </ol>
    <RouterLink class="btn" to="/courses">去看课程与活动</RouterLink>
  </Panel>

  <Panel title="数据与隐私" description="档案和报告仍保存在本机。">
    <ul class="plain">
      <li class="small">首次打开时看到的儿童档案和生活观察是示例，可在此基础上体验填写与回顾。</li>
      <li class="small">
        演示记录和家庭资料分开保存。换一台设备或清除浏览器数据后，这里的记录不会自动跟过来。
      </li>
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

  <Panel title="内容来源">
    <p class="small">
      评估工具页列出了适用说明和文献出处。报告中的分数来自示例数据，不能用来判断孩子的能力、作出诊断或评估治疗效果。
    </p>
    <p class="small">文献介绍了活动所参考的方法。童屿同行的具体课程仍需在真实家庭中验证。</p>
    <RouterLink to="/child-profile/tools" class="small">查看完整文献与来源附录 →</RouterLink>
  </Panel>

  <div class="row">
    <BackButton to="/home">回演示首页</BackButton>
    <RouterLink to="/family" class="btn">回家庭模式</RouterLink>
    <RouterLink to="/settings" class="btn" style="text-decoration: none">设置</RouterLink>
  </div>
</template>
