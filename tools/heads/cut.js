import { HEADS } from './heads.js';
import { grabCut, density, BG, FG, PR_FG, PR_BG } from './grabcut.js';

const MARGIN = 14;

const load = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.src = '/' + src; });

function inPolygon(poly, x, y) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function distToPolyline(line, x, y) {
  let best = Infinity;
  for (let i = 0; i + 1 < line.length; i++) {
    const [ax, ay] = line[i], [bx, by] = line[i + 1], dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return best;
}

function keepLargest(bin, w, h) {
  const label = new Int32Array(w * h).fill(-1), sizes = [];
  const stack = [];
  for (let s = 0; s < w * h; s++) {
    if (!bin[s] || label[s] >= 0) continue;
    const id = sizes.length; let size = 0; stack.push(s); label[s] = id;
    while (stack.length) {
      const p = stack.pop(); size++;
      const x = p % w, y = (p / w) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + dx, Y = y + dy, q = Y * w + X;
        if (X >= 0 && X < w && Y >= 0 && Y < h && bin[q] && label[q] < 0) { label[q] = id; stack.push(q); }
      }
    }
    sizes.push(size);
  }
  const big = sizes.indexOf(Math.max(...sizes));
  for (let i = 0; i < w * h; i++) bin[i] = label[i] === big ? 1 : 0;
}
function fillHoles(bin, w, h) {
  const outside = new Uint8Array(w * h), stack = [];
  for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
  while (stack.length) {
    const p = stack.pop(); if (outside[p] || bin[p]) continue; outside[p] = 1;
    const x = p % w, y = (p / w) | 0;
    if (x > 0) stack.push(p - 1); if (x < w - 1) stack.push(p + 1); if (y > 0) stack.push(p - w); if (y < h - 1) stack.push(p + w);
  }
  for (let i = 0; i < w * h; i++) if (!outside[i]) bin[i] = 1;
}
function blur(a, w, h) {
  const out = new Float32Array(a.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const X = x + dx, Y = y + dy; if (X < 0 || X >= w || Y < 0 || Y >= h) continue;
      const k = dx || dy ? (dx && dy ? 1 : 2) : 4; s += a[Y * w + X] * k; n += k;
    }
    out[y * w + x] = s / n;
  }
  return out;
}

export async function cutHead(head) {
  const img = await load(head.src);
  const [rx0, ry0, rx1, ry1] = head.rect;
  const ox = Math.max(0, rx0 - MARGIN), oy = Math.max(0, ry0 - MARGIN);
  const w = Math.min(img.width, rx1 + MARGIN) - ox, h = Math.min(img.height, ry1 + MARGIN) - oy;
  const work = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true });
  work.drawImage(img, -ox, -oy);
  const data = work.getImageData(0, 0, w, h), px = data.data;
  const jaw = head.jaw.map(([x, y]) => [x - ox, y - oy]);
  const L = jaw[0], R = jaw[jaw.length - 1];
  const x0 = rx0 - ox, y0 = ry0 - oy, x1 = rx1 - ox, y1 = ry1 - oy;
  const region = [[x0, y0], [x1, y0], [x1, R[1]], ...jaw.slice().reverse(), [x0, L[1]]];
  const chinY = Math.max(...jaw.map(p => p[1]));
  const cx = (x0 + x1) / 2, cy = (y0 + chinY) / 2 + 4, ex = (x1 - x0) * 0.3, ey = (chinY - y0) * 0.3;
  const mask = new Uint8Array(w * h);
  // a traced outline: trust it, and let colour decide only the last pixels at its edge
  const traced = head.outline && head.outline.map(([x, y]) => [x - ox, y - oy]);
  const band = head.band ?? 2.5;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, inRect = x >= x0 && x < x1 && y >= y0 && y < y1;
    if (!inRect || !inPolygon(region, x + 0.5, y + 0.5)) mask[i] = BG;
    else if (traced) {
      const inside = inPolygon(traced, x + 0.5, y + 0.5), d = distToPolyline([...traced, traced[0]], x + 0.5, y + 0.5);
      mask[i] = d < band ? (inside ? PR_FG : PR_BG) : inside ? FG : BG;
    }
    else if (((x - cx) / ex) ** 2 + ((y - cy) / ey) ** 2 < 1 || (inPolygon(jaw, x + 0.5, y + 0.5) && distToPolyline(jaw, x + 0.5, y + 0.5) > (head.inset ?? 6))) mask[i] = FG;
    else if ((head.keep || []).some(([kx, ky, kr]) => Math.hypot(x + ox - kx, y + oy - ky) < kr)) mask[i] = FG;
    else if ((head.drop || []).some(([kx, ky, kr]) => Math.hypot(x + ox - kx, y + oy - ky) < kr)) mask[i] = BG;
    else mask[i] = PR_FG;
  }
  const { fg, bg } = grabCut(px, w, h, mask);
  const bin = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) bin[i] = mask[i] === FG || mask[i] === PR_FG ? 1 : 0;
  keepLargest(bin, w, h);
  fillHoles(bin, w, h);
  // soft edge: near the border, lean on how head-like or background-like the colour is
  let alpha = Float32Array.from(bin);
  const soft = blur(blur(alpha, w, h), w, h);
  for (let i = 0; i < w * h; i++) {
    if (soft[i] <= 0.02 || soft[i] >= 0.98) continue;
    const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2];
    const pf = density(fg, r, g, b), pb = density(bg, r, g, b), colour = pf / (pf + pb);
    alpha[i] = Math.max(0, Math.min(1, 0.55 * soft[i] + 0.45 * colour));
  }
  alpha = blur(alpha, w, h);
  // clean cut under the jaw
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (y < L[1] - 2 && y < R[1] - 2) continue;
    const d = distToPolyline(jaw, x + 0.5, y + 0.5), inside = inPolygon(region, x + 0.5, y + 0.5);
    if (d < 1.2) alpha[i] *= Math.max(0, Math.min(1, 0.5 + (inside ? d : -d) / 1.2));
    else if (!inside) alpha[i] = 0;
  }
  // pull edge colours towards the head's own colours so no background fringe shows
  const out = work.createImageData(w, h), o = out.data;
  for (let i = 0; i < w * h; i++) {
    const a = alpha[i];
    let r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2];
    if (a > 0.01 && a < 0.97) {
      const x = i % w, y = (i / w) | 0; let sr = 0, sg = 0, sb = 0, n = 0;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        const X = x + dx, Y = y + dy, j = Y * w + X;
        if (X >= 0 && X < w && Y >= 0 && Y < h && alpha[j] >= 0.97) { sr += px[j * 4]; sg += px[j * 4 + 1]; sb += px[j * 4 + 2]; n++; }
      }
      if (n) { const t = 1 - a; r = r * (1 - t) + sr / n * t; g = g * (1 - t) + sg / n * t; b = b * (1 - t) + sb / n * t; }
    }
    o[i * 4] = r; o[i * 4 + 1] = g; o[i * 4 + 2] = b; o[i * 4 + 3] = Math.round(a * 255);
  }
  // crop to the head
  let bx0 = w, by0 = h, bx1 = 0, by1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (o[(y * w + x) * 4 + 3] > 4) { bx0 = Math.min(bx0, x); by0 = Math.min(by0, y); bx1 = Math.max(bx1, x); by1 = Math.max(by1, y); }
  bx0 = Math.max(0, bx0 - 2); by0 = Math.max(0, by0 - 2); bx1 = Math.min(w - 1, bx1 + 2); by1 = Math.min(h - 1, by1 + 2);
  work.putImageData(out, 0, 0);
  const result = Object.assign(document.createElement('canvas'), { width: bx1 - bx0 + 1, height: by1 - by0 + 1 });
  result.getContext('2d').drawImage(work.canvas, -bx0, -by0);
  const check = Object.assign(document.createElement('canvas'), { width: w, height: h }), cx2 = check.getContext('2d');
  cx2.drawImage(img, -ox, -oy);
  const shown = cx2.getImageData(0, 0, w, h);
  for (let i = 0; i < w * h; i++) { const k = 0.25 + 0.75 * alpha[i]; shown.data[i * 4] *= k; shown.data[i * 4 + 1] *= k; shown.data[i * 4 + 2] = shown.data[i * 4 + 2] * k + (1 - k) * 160; }
  cx2.putImageData(shown, 0, 0);
  return { canvas: result, check, ox, oy, w, h };
}

async function main() {
  const only = new URLSearchParams(location.search).get('only');
  const list = HEADS.filter(hd => !only || hd.key === only);
  const zoom = +(new URLSearchParams(location.search).get('z') || 2.2);
  window.results = {};
  for (const head of list) {
    const t = performance.now();
    const res = await cutHead(head);
    window.results[head.key] = res.canvas;
    const box = document.createElement('div'); box.className = 'card';
    box.innerHTML = `<b>${head.key}</b> ${res.canvas.width}x${res.canvas.height} (${Math.round(performance.now() - t)} ms)<br>`;
    const ch = Object.assign(document.createElement('canvas'), { width: res.check.width * zoom, height: res.check.height * zoom });
    ch.getContext('2d').drawImage(res.check, 0, 0, ch.width, ch.height); box.appendChild(ch);
    for (const back of ['#7a2a1a', '#1a1a2a']) {
      const c = Object.assign(document.createElement('canvas'), { width: res.canvas.width * zoom, height: res.canvas.height * zoom });
      const x = c.getContext('2d'); x.fillStyle = back; x.fillRect(0, 0, c.width, c.height);
      x.drawImage(res.canvas, 0, 0, c.width, c.height); box.appendChild(c);
    }
    document.body.appendChild(box);
  }
  document.title = 'done';
}
window.saveAll = async () => {
  const done = [];
  for (const [key, canvas] of Object.entries(window.results)) {
    done.push(await (await fetch('/save/' + key, { method: 'POST', body: canvas.toDataURL('image/png') })).text());
  }
  return done;
};
main();
