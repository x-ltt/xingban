import { shallowRef } from 'vue';
import type { Card, FamilyData, JournalItem, LifeEvent, Method } from './model';
import { removeEvent } from './data';
import { archive, forget, type Work } from './play/works';

interface Removal {
  title: string;
  detail: string;
  change: (data: FamilyData) => void;
}

// Prepare the scope and explanation together. Only the adult confirmation invokes change.
export function useRemoval() {
  const removeChoice = shallowRef<Removal>();

  function removeWork(item: Work) {
    removeChoice.value = {
      title: item.prompt ? '删除这段家庭录音？' : '删除这件作品？',
      detail: '将删除「' + item.title + '」及其所附的媒体。其他独立收藏的副本将保留。',
      change(family) {
        if (!item.prompt) return forget(family, item.id);
        for (const other of archive(family)) {
          if (other.prompt === item.prompt) forget(family, other.id);
        }
      },
    };
  }

  function deleteEntry(entry: JournalItem) {
    removeChoice.value = {
      title: '删除这条私密资料？',
      detail: entry.title + ' · ' + entry.day,
      change: (value) => {
        value.journal = value.journal.filter((item) => item.id !== entry.id);
        value.deleted.push(entry.id);
      },
    };
  }
  function deleteEvent(event: LifeEvent) {
    removeChoice.value = {
      title: '删除这条生活记录？',
      detail: '关联的正式观察和含这条记录的报告快照也会删除。依赖该记录的做法会解除来源并停止参与建议。',
      change: (value) => removeEvent(value, event.id),
    };
  }

  function deleteMethod(method: Method) {
    removeChoice.value = {
      title: '删除这条做法？',
      detail: '这条做法会从查找和推荐移除，独立保存的生活记录仍可查看。',
      change: (value) => {
        value.methods = value.methods.filter((item) => item.id !== method.id);
        value.deleted.push(method.id);
      },
    };
  }

  function deleteCard(card: Card) {
    removeChoice.value = {
      title: '删除这组卡片及其历史？',
      detail: '这张卡及各版本、关联的生活记录、正式观察和报告快照都将删除。已交付的纸张需自行回收。',
      change: (value) => {
        removeCardSeries(value, card.seriesId);
      },
    };
  }

  return { removeChoice, removeWork, deleteEntry, deleteEvent, deleteMethod, deleteCard };
}

function removeCardSeries(family: FamilyData, seriesId: Card['seriesId']) {
  const ids = new Set(family.cards.filter((card) => card.seriesId === seriesId).map((card) => card.id));
  // 事件的关联观察、家庭办法和报告由 removeEvent 统一处理。
  const relatedEvents = family.events.filter((event) => event.cardId !== null && ids.has(event.cardId));
  for (const event of relatedEvents) removeEvent(family, event.id);

  // 有些报告只引用卡片，未引用事件。
  const reports = new Set(family.reports.filter((report) => report.cardIds.some((id) => ids.has(id))));
  family.reports = family.reports.filter((report) => !reports.has(report));
  family.cards = family.cards.filter((card) => !ids.has(card.id));
  family.deleted.push(...ids, ...Array.from(reports, (report) => report.id));
}
