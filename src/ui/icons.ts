/** 内联 SVG 图标，本地绘制，不依赖外部图标库或网络。 */
export const ICONS: Record<string, string> = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/><path d="M9.5 20v-5.5h5V20"/>',
  profile:
    '<circle cx="12" cy="8" r="3.6"/><path d="M4.8 20c.6-3.7 3.6-5.6 7.2-5.6s6.6 1.9 7.2 5.6"/>',
  plan: '<rect x="4" y="4.5" width="16" height="16" rx="2.5"/><path d="M8 3v3.5M16 3v3.5"/><path d="M8 11h8M8 15h5"/>',
  course: '<path d="M4 5.5c2.6-1 5.2-1 8 0 2.8-1 5.4-1 8 0v13c-2.6-1-5.2-1-8 0-2.8-1-5.4-1-8 0z"/><path d="M12 5.5v13"/>',
  knowledge: '<path d="M6 4.5h12a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2h-7l-4 3v-3H6a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2Z"/><path d="M8 9h8m-8 4h5"/>',
  edit: '<path d="m14.5 5.5 4 4M5 19l4.6-.9L20 7.7a1.5 1.5 0 0 0 0-2.1l-1.6-1.6a1.5 1.5 0 0 0-2.1 0L5.9 14.4 5 19Z"/>',
  external: '<path d="M13 5h6v6m-8 2 8-8M9 5H6a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3"/>',
  record: '<path d="M5 20V4.5"/><path d="M5 6.5h11l-1.8 3 1.8 3H5"/>',
  support: '<path d="M12 20s-7-4.2-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.8-7 9-7 9z"/>',
  collab: '<circle cx="8.5" cy="9" r="2.8"/><circle cx="16" cy="10.5" r="2.2"/><path d="M3.6 19c.5-3 2.7-4.6 4.9-4.6s4.4 1.6 4.9 4.6"/><path d="M14 18.6c.3-2.2 1.8-3.4 3.4-3.4 1.3 0 2.5.8 3 2.2"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3.5v2.4M12 18.1v2.4M4.8 7.9l2 1.2M17.2 14.9l2 1.2M4.8 16.1l2-1.2M17.2 9.1l2-1.2"/>',
  star: '<path d="M12 3.4l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17.4 6.6 20.3l1-6.1L3.2 9.9l6.1-.9z"/>',
  chart: '<path d="M4 20V4"/><path d="M4 20h16"/><rect x="7.5" y="12" width="3" height="5"/><rect x="13" y="8" width="3" height="9"/>',
  check: '<path d="M4.5 12.5 9.5 17.5 19.5 6.5"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  print: '<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="7" rx="2"/><path d="M7 14h10v6H7z"/>',
  download: '<path d="M12 4v10"/><path d="M8 11l4 4 4-4"/><path d="M4.5 19h15"/>',
  pause: '<rect x="8" y="5.5" width="3" height="13" rx="1"/><rect x="13" y="5.5" width="3" height="13" rx="1"/>',
  play: '<path d="M8 5.5v13l11-6.5z"/>',
  mic: '<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5.5 10.5v1a6.5 6.5 0 0 0 13 0v-1M12 18v3m-3 0h6"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>',
  sound: '<path d="M5 9.5h3l4-3.2v11.4L8 14.5H5z"/><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18 6.8a7 7 0 0 1 0 10.4"/>',
  mute: '<path d="M5 9.5h3l4-3.2v11.4L8 14.5H5z"/><path d="M16 10l4 4M20 10l-4 4"/>',
  help: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.6a2.5 2.5 0 1 1 3.3 2.4c-.6.2-.9.8-.9 1.4v.4"/><circle cx="12" cy="17" r=".9" fill="currentColor" stroke="none"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  arrow: '<path d="M5 12h13"/><path d="M12.5 6.5 19 12l-6.5 5.5"/>',
  back: '<path d="M19 12H6"/><path d="M11.5 6.5 5 12l6.5 5.5"/>',
};

export function iconPath(name: string): string {
  return ICONS[name] || ICONS.arrow;
}
