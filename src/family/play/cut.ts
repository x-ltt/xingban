// Segment the connected region around the chosen spot. Fall back to a square
// detail on busy textures and uniform backdrops. Nothing leaves this browser.
export async function cut(src: string, x: number, y: number, tolerance: number) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const canvas = document.createElement('canvas');
  const size = 160;
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const w = img.naturalWidth,
    h = img.naturalHeight;
  const r = Math.min(w, h) * 0.21;
  ctx.drawImage(img, (w * x) / 100 - r, (h * y) / 100 - r, 2 * r, 2 * r, 0, 0, size, size);
  const pixels = ctx.getImageData(0, 0, size, size);
  const { data } = pixels;
  const seed = (size * size + size) / 2;
  const seen = new Uint8Array(size * size);
  const queue = [seed];
  seen[seed] = 1;
  if (tolerance > 0)
    for (let n = 0; n < queue.length; n++) {
      const p = queue[n];
      for (const i of [p - size, p + size, p - 1, p + 1]) {
        if (i < 0 || i >= seen.length || seen[i] || Math.abs((i % size) - (p % size)) > 1) continue;
        const dist = Math.hypot(...[0, 1, 2].map((c) => data[4 * i + c] - data[4 * seed + c]));
        if (dist <= tolerance && data[4 * i + 3]) {
          seen[i] = 1;
          queue.push(i);
        }
      }
    }
  const segmented = queue.length > 250 && queue.length < 0.88 * seen.length;
  if (segmented) {
    for (let i = 0; i < seen.length; i++) if (!seen[i]) data[4 * i + 3] = 0;
    ctx.putImageData(pixels, 0, 0);
  }
  return { cut: canvas.toDataURL('image/png'), segmented };
}
