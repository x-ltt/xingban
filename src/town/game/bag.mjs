const svg = (drawing) =>
  `<svg viewBox="0 0 72 72" aria-hidden="true" class="bag-illustration" stroke="#554b70" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${drawing}</svg>`;
const items = {
  bottle: {
    name: '水壶',
    color: '#deeaf8',
    art: svg(
      '<rect x="25" y="10" width="22" height="12" rx="4" fill="#ffd27c"/><path d="M25 23c-6 5-7 9-7 15v16a8 8 0 0 0 8 8h20a8 8 0 0 0 8-8V38c0-6-3-11-8-15Z" fill="#8dbbda"/><path d="M19 42h34v13c0 4-3 7-7 7H26c-4 0-7-3-7-7Z" fill="#b7deec"/><path d="M28 30v7" stroke="#eefaff"/>',
    ),
  },
  towel: {
    name: '小毛巾',
    color: '#f9e3d9',
    art: svg(
      '<path d="m18 14 41 11-9 35L9 49Z" fill="#f2aa93"/><path d="m16 22 41 11m-46 9 41 11" stroke="#b8696c"/><path d="m24 15-2 5m8-4-2 6m8-4-2 6m8-4-2 6m9-4-2 6m8-4-2 6M13 50l-2 6m8-4-2 6m8-4-2 6m8-4-2 6m8-4-2 6m8-4-2 6" stroke="#ae6c6c"/>',
    ),
  },
  shoes: {
    name: '运动鞋',
    color: '#efe5f8',
    art: svg(
      '<path d="M13 35c6 0 14 2 17-8l7-12 11 7v13c0 6 6 10 13 12 4 2 5 5 2 9H14c-5 0-7-4-6-8Z" fill="#aa99db"/><path d="M9 51h54l-2 7H17c-5 0-8-2-8-7Z" fill="#f9f0d9"/><path d="m29 30 10 3m-13 3 11 2m-14 4 10 2" stroke="#f6edff"/>',
    ),
  },
  umbrella: {
    name: '雨伞',
    color: '#faecd3',
    art: svg(
      '<path d="M11 36c1-14 12-23 25-23s24 9 25 23c-6-4-12-4-17 0-5-4-11-4-16 0-6-4-12-4-17 0Z" fill="#f1b86d"/><path d="M28 36c0-8 3-17 8-23 5 6 8 15 8 23" fill="#f8d890"/><path d="M36 11v-3m0 26v22c0 6 10 7 11 0v-4" fill="none"/>',
    ),
  },
  raincoat: {
    name: '雨衣',
    color: '#e3eee7',
    art: svg(
      '<path d="M27 23c-3-7 0-15 9-15s12 8 9 15l12 4 7 20-12 4-3-12 2 23H21l2-23-3 12-12-4 7-20Z" fill="#8fc8b5"/><path d="M27 23c2 4 5 7 9 7s7-3 9-7M36 30v32" fill="none"/><path d="M31 43h-5v8h5m10-8h5v8h-5" fill="none"/>',
    ),
  },
  cover: {
    name: '书包防雨罩',
    color: '#e0ebfa',
    art: svg(
      '<path d="M25 19c5-5 17-5 22 0l7 8v24c0 7-6 11-12 11H30c-6 0-12-4-12-11V27Z" fill="#96aee4"/><path d="M27 34c8-6 18-5 25 0m-31 9c8-6 20-5 27 0M37 48c-4 4-4 8 0 8s3-4 0-8Z" fill="none" stroke="#eaf1ff"/><path d="M30 16V11h12v5" fill="none"/>',
    ),
  },
  tissues: {
    name: '纸巾',
    color: '#f4e8ee',
    art: svg(
      '<path d="M11 32v18c0 6 5 10 11 10h28c6 0 11-4 11-10V32" fill="#d9abc6"/><ellipse cx="36" cy="32" rx="25" ry="8" fill="#efcadd"/><path d="M25 31c5-6 2-15 6-20 7 4 4 8 9 10 2 1 4 7 6 10" fill="#fffdf6"/><path d="M26 34c5 2 14 2 20 0" fill="none"/>',
    ),
  },
  notebook: {
    name: '小本子',
    color: '#faecd7',
    art: svg(
      '<rect x="17" y="12" width="41" height="49" rx="5" fill="#f8c283"/><path d="M25 12v49" stroke="#ac6a5b"/><path d="M13 21h12m-12 9h12m-12 9h12m-12 9h12" fill="none"/><rect x="32" y="24" width="17" height="11" rx="3" fill="#fff6de"/><path d="M35 29h11" stroke="#a36d5d"/>',
    ),
  },
};

const scenes = {
  sport: {
    name: '体育课',
    prompt: '等一下要上体育课，你想带些什么？',
    suggestions: '水壶能在口渴时用上，小毛巾可以擦汗。要换鞋时，也可以放一双运动鞋。',
    priority: ['bottle', 'towel', 'shoes', 'notebook', 'tissues', 'cover', 'umbrella', 'raincoat'],
  },
  rain: {
    name: '雨天出门',
    prompt: '外面在下雨，你想怎么保护自己和书包？',
    suggestions: '雨伞和雨衣都能帮你挡雨。担心书包淋湿的话，还可以加个防雨罩。',
    priority: ['umbrella', 'raincoat', 'cover', 'tissues', 'bottle', 'notebook', 'towel', 'shoes'],
  },
};

function cleanDraft(draft) {
  if (!draft || !Array.isArray(draft.items)) return { items: [], checked: false };
  const known = draft.items.filter((key) => Object.hasOwn(items, key));
  return { items: [...new Set(known)], checked: draft.checked === true };
}

function restore(saved) {
  return {
    scene: saved?.scene === 'rain' ? 'rain' : 'sport',
    choices: {
      sport: cleanDraft(saved?.choices?.sport),
      rain: cleanDraft(saved?.choices?.rain),
    },
  };
}

function packing(state) {
  const scene = scenes[state.scene];
  const pack = state.choices[state.scene];
  return `
    <header class="bag-cover">
      <div class="bag-cover-copy">
        <h1><span>出门前，</span><span>书包带什么？</span></h1>
        <p>选一个要去的地方，把想带的东西放进书包。</p>
        <div class="bag-scenes" role="group" aria-label="选择出门的情况">
          ${Object.entries(scenes)
            .map(
              ([key, value]) =>
                `<button type="button" data-bag-scene="${key}" aria-pressed="${key === state.scene}">${value.name}</button>`,
            )
            .join('')}
        </div>
      </div>
      <img src="/town/bag.webp" alt="" class="bag-cover-art">
    </header>
    <div class="bag-game">
      <section class="bag-desk" aria-labelledby="bag-desk-title">
        <h2 id="bag-desk-title">桌面上的东西</h2>
        <p>${scene.prompt}</p>
        <div class="bag-items">
          ${scene.priority
            .map((key) => {
              const item = items[key];
              const packed = pack.items.includes(key);
              return `<button type="button" class="bag-item" data-bag-item="${key}" aria-pressed="${packed}" style="--bag-item-color:${item.color}">
              ${item.art}<span>${item.name}</span>${packed ? '<small>已放入</small>' : ''}
            </button>`;
            })
            .join('')}
        </div>
      </section>
      <section class="bag-pack" aria-labelledby="bag-pack-title">
        <h2 id="bag-pack-title">我的书包</h2>
        <div class="bag-pocket">
          ${
            pack.items.length
              ? `<ul class="bag-packed" aria-label="书包里的物品">
            ${pack.items.map((key) => `<li><button type="button" data-bag-remove="${key}" aria-label="取出${items[key].name}">${items[key].art}<span>${items[key].name}</span><small>取出</small></button></li>`).join('')}
          </ul>`
              : '<p class="bag-empty">点一下桌上的东西，就能把它放进来。</p>'
          }
        </div>
        <div class="bag-actions">
          <button type="button" class="btn primary" data-bag-action="finish" ${pack.items.length ? '' : 'disabled'}>把清单做成卡</button>
          <button type="button" class="btn" data-bag-action="check" aria-expanded="${pack.checked}">${pack.checked ? '收起准备提示' : '看看准备提示'}</button>
          <button type="button" class="btn ghost" data-bag-action="reset" ${pack.items.length ? '' : 'disabled'}>重新收书包</button>
        </div>
        ${pack.checked ? `<p class="bag-tip" role="status">${scene.suggestions}</p>` : ''}
      </section>
    </div>`;
}

export function mountBag(root, saved, callbacks) {
  const view = document.createElement('article');
  view.className = 'bag-screen';
  root.replaceChildren(view);
  const lifetime = new AbortController();
  let state = restore(saved);
  view.innerHTML = packing(state);

  function update(next, selector) {
    if (!callbacks.onChange(next)) return;
    state = next;
    view.innerHTML = packing(state);
    view.querySelector(selector)?.focus({ preventScroll: true });
  }

  view.addEventListener(
    'click',
    (event) => {
      const button = event.target.closest?.('button');
      if (!button || !view.contains(button)) return;
      const { bagScene, bagItem, bagRemove, bagAction } = button.dataset;
      const next = restore(state);
      if (Object.hasOwn(scenes, bagScene)) {
        if (state.scene === bagScene) return;
        next.scene = bagScene;
        update(next, `[data-bag-scene="${bagScene}"]`);
        return;
      }

      const current = next.choices[next.scene];
      const item = bagItem ?? bagRemove;
      if (Object.hasOwn(items, item)) {
        const at = current.items.indexOf(item);
        if (at === -1) current.items.push(item);
        else current.items.splice(at, 1);
        if (bagRemove) {
          const nextItem = current.items[Math.min(at, current.items.length - 1)];
          update(next, nextItem ? `[data-bag-remove="${nextItem}"]` : '[data-bag-action="check"]');
        } else update(next, `[data-bag-item="${item}"]`);
        return;
      }

      if (bagAction === 'check') {
        current.checked = !current.checked;
        update(next, '[data-bag-action="check"]');
      } else if (bagAction === 'reset') {
        next.choices[next.scene] = { items: [], checked: false };
        update(next, '[data-bag-item]');
      } else if (bagAction === 'finish' && current.items.length) {
        const names = current.items.map((key) => items[key].name);
        const scene = scenes[state.scene].name;
        callbacks.onFinish({ phrase: `${scene}，我想带${names.join('、')}。`, theme: 'route', items: names });
      }
    },
    { signal: lifetime.signal },
  );

  return () => {
    lifetime.abort();
    view.remove();
  };
}
