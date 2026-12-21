'use strict';
// Small drawing primitives with no game knowledge.

function circlePath(x, y, radius) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TAU);
}

function seg(a, b) {
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
}

function outline(color, width) {
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}
function moveTo(p) { ctx.moveTo(p[0], p[1]); }
function lineTo(p) { ctx.lineTo(p[0], p[1]); }
function curveTo(control, p) { ctx.quadraticCurveTo(control[0], control[1], p[0], p[1]); }

function polyline(points) {
  ctx.beginPath();
  moveTo(points[0]);
  points.slice(1).forEach(lineTo);
  ctx.stroke();
}

function star(x, y, radius, color) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? radius * 0.45 : radius;
    ctx.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  outline('#7a5d00', 1.5);
}

function roundedBox(x, y, w, h, radius, fill) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  if (!fill) return;
  ctx.fillStyle = fill;
  ctx.fill();
}

function verticalGradient(y0, y1, stops) {
  const gradient = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  return gradient;
}

function beginProp(x, y, rot, scaleX, scaleY) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scaleX, scaleY);
}

function fillDot(x, y, radius, color) {
  ctx.fillStyle = color;
  circlePath(x, y, radius);
  ctx.fill();
}

function linearGradient(b, x0, y0, x1, y1, stops) {
  const gradient = b.createLinearGradient(x0, y0, x1, y1);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  return gradient;
}

function radialGradient(b, x0, y0, r0, x1, y1, r1, stops) {
  const gradient = b.createRadialGradient(x0, y0, r0, x1, y1, r1);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  return gradient;
}

function fillRectWith(b, style, x, y, w, h) {
  b.fillStyle = style;
  b.fillRect(x, y, w, h);
}

function fillCircleWith(b, style, x, y, radius) {
  b.fillStyle = style;
  b.beginPath();
  b.arc(x, y, radius, 0, TAU);
  b.fill();
}

function strokeCircle(b, style, width, x, y, radius) {
  b.strokeStyle = style;
  b.lineWidth = width;
  b.beginPath();
  b.arc(x, y, radius, 0, TAU);
  b.stroke();
}

function fillPolygon(b, style, points) {
  b.fillStyle = style;
  b.beginPath();
  points.forEach(([x, y], i) => i ? b.lineTo(x, y) : b.moveTo(x, y));
  b.closePath();
  b.fill();
}
