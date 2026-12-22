// GrabCut: colour models (Gaussian mixtures) for head and background, refined with a minimum graph cut.
const K = 5, GAMMA = 50, ROUNDS = 6;
export const BG = 0, FG = 1, PR_BG = 2, PR_FG = 3;

function kmeans(samples, k) {
  const n = samples.length / 3, centres = [];
  for (let i = 0; i < k; i++) { const s = Math.floor((i + 0.5) * n / k) * 3; centres.push([samples[s], samples[s + 1], samples[s + 2]]); }
  const label = new Uint8Array(n);
  for (let round = 0; round < 12; round++) {
    const sum = centres.map(() => [0, 0, 0, 0]);
    for (let i = 0; i < n; i++) {
      let best = 0, bestD = Infinity;
      for (let c = 0; c < k; c++) {
        const d = (samples[i * 3] - centres[c][0]) ** 2 + (samples[i * 3 + 1] - centres[c][1]) ** 2 + (samples[i * 3 + 2] - centres[c][2]) ** 2;
        if (d < bestD) { bestD = d; best = c; }
      }
      label[i] = best;
      const t = sum[best]; t[0] += samples[i * 3]; t[1] += samples[i * 3 + 1]; t[2] += samples[i * 3 + 2]; t[3]++;
    }
    sum.forEach((t, c) => { if (t[3]) centres[c] = [t[0] / t[3], t[1] / t[3], t[2] / t[3]]; });
  }
  return label;
}

function fitGmm(samples, label) {
  const comps = [];
  const n = samples.length / 3;
  for (let c = 0; c < K; c++) {
    let count = 0; const m = [0, 0, 0];
    for (let i = 0; i < n; i++) if (label[i] === c) { count++; m[0] += samples[i * 3]; m[1] += samples[i * 3 + 1]; m[2] += samples[i * 3 + 2]; }
    if (!count) continue;
    m[0] /= count; m[1] /= count; m[2] /= count;
    const s = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < n; i++) if (label[i] === c) {
      const d = [samples[i * 3] - m[0], samples[i * 3 + 1] - m[1], samples[i * 3 + 2] - m[2]];
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) s[a * 3 + b] += d[a] * d[b];
    }
    for (let j = 0; j < 9; j++) s[j] /= count;
    s[0] += 4; s[4] += 4; s[8] += 4;
    const det = s[0] * (s[4] * s[8] - s[5] * s[7]) - s[1] * (s[3] * s[8] - s[5] * s[6]) + s[2] * (s[3] * s[7] - s[4] * s[6]);
    const inv = [
      (s[4] * s[8] - s[5] * s[7]) / det, (s[2] * s[7] - s[1] * s[8]) / det, (s[1] * s[5] - s[2] * s[4]) / det,
      (s[5] * s[6] - s[3] * s[8]) / det, (s[0] * s[8] - s[2] * s[6]) / det, (s[2] * s[3] - s[0] * s[5]) / det,
      (s[3] * s[7] - s[4] * s[6]) / det, (s[1] * s[6] - s[0] * s[7]) / det, (s[0] * s[4] - s[1] * s[3]) / det,
    ];
    comps.push({ w: count / n, m, inv, norm: 1 / Math.sqrt(det * (2 * Math.PI) ** 3) });
  }
  return comps;
}

function compDensity(c, r, g, b) {
  const d0 = r - c.m[0], d1 = g - c.m[1], d2 = b - c.m[2], v = c.inv;
  const q = d0 * (v[0] * d0 + v[1] * d1 + v[2] * d2) + d1 * (v[3] * d0 + v[4] * d1 + v[5] * d2) + d2 * (v[6] * d0 + v[7] * d1 + v[8] * d2);
  return c.w * c.norm * Math.exp(-0.5 * q);
}
export const density = (gmm, r, g, b) => gmm.reduce((sum, c) => sum + compDensity(c, r, g, b), 0) + 1e-30;

function bestComp(gmm, r, g, b) {
  let best = 0, bestP = -1;
  gmm.forEach((c, i) => { const p = compDensity(c, r, g, b); if (p > bestP) { bestP = p; best = i; } });
  return best;
}

function samplesOf(px, mask, want) {
  const out = [];
  for (let i = 0; i < mask.length; i++) if (want(mask[i])) out.push(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]);
  return Float64Array.from(out);
}

function refit(px, mask, gmm, want) {
  const samples = samplesOf(px, mask, want), n = samples.length / 3;
  let label;
  if (!gmm) label = kmeans(samples, K);
  else { label = new Uint8Array(n); for (let i = 0; i < n; i++) label[i] = bestComp(gmm, samples[i * 3], samples[i * 3 + 1], samples[i * 3 + 2]); }
  return fitGmm(samples, label);
}

// Dinic max flow on a graph with source n and sink n + 1.
function maxflowCut(n, edges) {
  const N = n + 2, S = n, T = n + 1, E = edges.length / 3;
  const head = new Int32Array(N).fill(-1), next = new Int32Array(E * 2), to = new Int32Array(E * 2), cap = new Float64Array(E * 2);
  for (let e = 0; e < E; e++) {
    const a = edges[e * 3], b = edges[e * 3 + 1], c = edges[e * 3 + 2], rev = edges.rev ? edges.rev[e] : 0;
    to[2 * e] = b; cap[2 * e] = c; next[2 * e] = head[a]; head[a] = 2 * e;
    to[2 * e + 1] = a; cap[2 * e + 1] = rev; next[2 * e + 1] = head[b]; head[b] = 2 * e + 1;
  }
  const level = new Int32Array(N), it = new Int32Array(N), queue = new Int32Array(N);
  const bfs = () => {
    level.fill(-1); level[S] = 0; let qh = 0, qt = 0; queue[qt++] = S;
    while (qh < qt) { const u = queue[qh++]; for (let e = head[u]; e !== -1; e = next[e]) if (cap[e] > 1e-9 && level[to[e]] < 0) { level[to[e]] = level[u] + 1; queue[qt++] = to[e]; } }
    return level[T] >= 0;
  };
  const stackNode = new Int32Array(N), stackEdge = new Int32Array(N);
  const dfs = () => {
    // iterative augmenting path search along the level graph
    let pushed = 0;
    for (;;) {
      let depth = 0; stackNode[0] = S; let u = S, found = false;
      while (true) {
        if (u === T) { found = true; break; }
        let e = it[u];
        while (e !== -1 && !(cap[e] > 1e-9 && level[to[e]] === level[u] + 1)) e = next[e];
        it[u] = e;
        if (e === -1) { if (depth === 0) break; level[u] = -1; depth--; u = stackNode[depth]; it[u] = next[it[u]]; continue; }
        stackEdge[depth] = e; depth++; stackNode[depth] = to[e]; u = to[e];
      }
      if (!found) return pushed;
      let f = Infinity;
      for (let d = 0; d < depth; d++) f = Math.min(f, cap[stackEdge[d]]);
      for (let d = 0; d < depth; d++) { cap[stackEdge[d]] -= f; cap[stackEdge[d] ^ 1] += f; }
      pushed += f;
    }
  };
  while (bfs()) { for (let i = 0; i < N; i++) it[i] = head[i]; dfs(); }
  // nodes reachable from the source in the residual graph are the head
  const side = new Uint8Array(n), seen = new Uint8Array(N);
  let qh = 0, qt = 0; queue[qt++] = S; seen[S] = 1;
  while (qh < qt) { const u = queue[qh++]; for (let e = head[u]; e !== -1; e = next[e]) if (cap[e] > 1e-9 && !seen[to[e]]) { seen[to[e]] = 1; queue[qt++] = to[e]; } }
  for (let i = 0; i < n; i++) side[i] = seen[i];
  return side;
}

export function grabCut(px, w, h, mask) {
  const n = w * h;
  const NB = [[1, 0], [0, 1], [1, 1], [-1, 1]];
  let sum = 0, count = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (const [dx, dy] of NB) {
    const X = x + dx, Y = y + dy; if (X < 0 || X >= w || Y >= h) continue;
    const i = (y * w + x) * 4, j = (Y * w + X) * 4;
    sum += (px[i] - px[j]) ** 2 + (px[i + 1] - px[j + 1]) ** 2 + (px[i + 2] - px[j + 2]) ** 2; count++;
  }
  const beta = 1 / (2 * sum / count);
  const links = [], linkRev = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (const [dx, dy] of NB) {
    const X = x + dx, Y = y + dy; if (X < 0 || X >= w || Y >= h) continue;
    const a = y * w + x, b = Y * w + X, i = a * 4, j = b * 4;
    const d = (px[i] - px[j]) ** 2 + (px[i + 1] - px[j + 1]) ** 2 + (px[i + 2] - px[j + 2]) ** 2;
    const wt = GAMMA * Math.exp(-beta * d) / Math.hypot(dx, dy);
    links.push(a, b, wt); linkRev.push(wt);
  }
  let fg = null, bg = null;
  for (let round = 0; round < ROUNDS; round++) {
    fg = refit(px, mask, fg, m => m === FG || m === PR_FG);
    bg = refit(px, mask, bg, m => m === BG || m === PR_BG);
    const edges = links.slice(), rev = linkRev.slice();
    const BIG = 1e9;
    for (let i = 0; i < n; i++) {
      let toS, toT;
      if (mask[i] === FG) { toS = BIG; toT = 0; } else if (mask[i] === BG) { toS = 0; toT = BIG; } else {
        const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2];
        toS = -Math.log(density(bg, r, g, b)); toT = -Math.log(density(fg, r, g, b));
      }
      edges.push(n, i, toS); rev.push(0);
      edges.push(i, n + 1, toT); rev.push(0);
    }
    edges.rev = rev;
    const side = maxflowCut(n, edges);
    for (let i = 0; i < n; i++) if (mask[i] === PR_FG || mask[i] === PR_BG) mask[i] = side[i] ? PR_FG : PR_BG;
  }
  return { mask, fg, bg };
}
