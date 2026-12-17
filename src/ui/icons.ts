/** 内联 SVG 图标，本地绘制，不依赖外部图标库或网络。 */
export const ICONS: Record<string, string> = {
  expand: '<path d="M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6"/>',
  shrink: '<path d="M3 9h6V3M15 3v6h6M21 15h-6v6M9 21v-6H3"/>',
  map: '<path d="M2 5l7-2 6 3 7-2v15l-7 2-6-3-7 2zM9 3v15M15 6v15"/>',
  voyage:
    '<path d="M3 6a3 3 0 1 0 6 0 3 3 0 0 0-6 0M9 6h7a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h7 M15 18a3 3 0 1 0 6 0 3 3 0 0 0-6 0"/>',
  bag: '<path d="M4 19V9q0-4 5-4h6q5 0 5 4v10q0 2-2 2H6q-2 0-2-2M9 5V3h6v2M8 21v-8h8v8M8 9h8"/>',
  letter: '<path d="M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2M3 6l9 7 9-7"/>',
  list: '<path d="M8 5h13M8 12h13M8 19h13M3 5h.6M3 12h.6M3 19h.6"/>',
  school: '<path d="M3 21h18M5 20V9l7-6 7 6v11M9 20v-6h6v6M11 10h2"/>',
  shop: '<path d="M4 10v10h16V10M2 10l3-7h14l3 7q-2 4-5 0-3 4-5 0-2 4-5 0-2 4-5 0M8 20v-5h4v5"/>',
  leaf: '<path d="M3 19h18M12 19V9M12 15Q21 16 21 6 12 7 12 15M12 13Q3 13 3 4q9 0 9 9"/>',
  ball: '<path d="M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M3 10q6-3 12 0t6 0M7 5q8 6 5 16M17 5q-4 4-5 6"/>',
  water: '<path d="M12 2Q5 10 5 14a7 7 0 0 0 14 0Q19 10 12 2zM9 15q.2 2 2.5 2.5"/>',
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/><path d="M9.5 20v-5.5h5V20"/>',
  profile: '<circle cx="12" cy="8" r="3.6"/><path d="M4.8 20c.6-3.7 3.6-5.6 7.2-5.6s6.6 1.9 7.2 5.6"/>',
  plan: '<rect x="4" y="4.5" width="16" height="16" rx="2.5"/><path d="M8 3v3.5M16 3v3.5"/><path d="M8 11h8M8 15h5"/>',
  course:
    '<path d="M4 5.5c2.6-1 5.2-1 8 0 2.8-1 5.4-1 8 0v13c-2.6-1-5.2-1-8 0-2.8-1-5.4-1-8 0z"/><path d="M12 5.5v13"/>',
  knowledge:
    '<path d="M6 4.5h12a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2h-7l-4 3v-3H6a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2Z"/><path d="M8 9h8m-8 4h5"/>',
  edit: '<path d="m14.5 5.5 4 4M5 19l4.6-.9L20 7.7a1.5 1.5 0 0 0 0-2.1l-1.6-1.6a1.5 1.5 0 0 0-2.1 0L5.9 14.4 5 19Z"/>',
  external: '<path d="M13 5h6v6m-8 2 8-8M9 5H6a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3"/>',
  record: '<path d="M5 20V4.5"/><path d="M5 6.5h11l-1.8 3 1.8 3H5"/>',
  support: '<path d="M12 20s-7-4.2-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.8-7 9-7 9z"/>',
  collab:
    '<circle cx="8.5" cy="9" r="2.8"/><circle cx="16" cy="10.5" r="2.2"/><path d="M3.6 19c.5-3 2.7-4.6 4.9-4.6s4.4 1.6 4.9 4.6"/><path d="M14 18.6c.3-2.2 1.8-3.4 3.4-3.4 1.3 0 2.5.8 3 2.2"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3.5v2.4M12 18.1v2.4M4.8 7.9l2 1.2M17.2 14.9l2 1.2M4.8 16.1l2-1.2M17.2 9.1l2-1.2"/>',
  star: '<path d="M12 3.4l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17.4 6.6 20.3l1-6.1L3.2 9.9l6.1-.9z"/>',
  chart:
    '<path d="M4 20V4"/><path d="M4 20h16"/><rect x="7.5" y="12" width="3" height="5"/><rect x="13" y="8" width="3" height="9"/>',
  check: '<path d="M4.5 12.5 9.5 17.5 19.5 6.5"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  print: '<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="7" rx="2"/><path d="M7 14h10v6H7z"/>',
  download: '<path d="M12 4v10"/><path d="M8 11l4 4 4-4"/><path d="M4.5 19h15"/>',
  pause:
    '<rect x="8" y="5.5" width="3" height="13" rx="1"/><rect x="13" y="5.5" width="3" height="13" rx="1"/>',
  play: '<path d="M8 5.5v13l11-6.5z"/>',
  mic: '<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5.5 10.5v1a6.5 6.5 0 0 0 13 0v-1M12 18v3m-3 0h6"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>',
  sound:
    '<path d="M5 9.5h3l4-3.2v11.4L8 14.5H5z"/><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18 6.8a7 7 0 0 1 0 10.4"/>',
  mute: '<path d="M5 9.5h3l4-3.2v11.4L8 14.5H5z"/><path d="M16 10l4 4M20 10l-4 4"/>',
  help: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.6a2.5 2.5 0 1 1 3.3 2.4c-.6.2-.9.8-.9 1.4v.4"/><circle cx="12" cy="17" r=".9" fill="currentColor" stroke="none"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  look: '<path d="M2 12Q12 -2 22 12Q12 26 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  toilet: '<path d="M5 3h5v9H5zM4 12h16q0 6-7 6l1 3H8l1-4q-4-1-5-5Z"/><path d="M11 10h9"/>',
  arrow: '<path d="M5 12h13"/><path d="M12.5 6.5 19 12l-6.5 5.5"/>',
  back: '<path d="M19 12H6"/><path d="M11.5 6.5 5 12l6.5 5.5"/>',
};

export function iconPath(name: string): string {
  return ICONS[name] || ICONS.arrow;
}
