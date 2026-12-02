// 生成“五盏灯描线笔序”SVG 图与数值台账 JSON。
// 用法：node scripts/render-pen-wire.mjs
import {writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {dirname, join} from "node:path";
import PenWire, {
  LAMPS,
  INNER_STROKES,
  OUTER_EDGES,
  TRIANGLES,
  penWirePath,
  penWireStats
} from "../src/pen-wire.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

// 与测试中锁定的笔序字符串一致。
const expectedPath = "M10,8L16,12M14,2L10,8M10,8L4,14M10,8L2,4M14,2L2,4L4,14L16,12Z";
if (penWirePath() !== expectedPath) throw new Error("pen order path mismatch");

const stats = penWireStats();
const wire = new PenWire();

// 坐标 -> 屏幕像素（y 轴翻转，格距 34px，留边）。
const W = 780;
const H = 720;
const S = 34;
const OX = 70;
const OY = 590;
const X = x => OX + x * S;
const Y = y => OY - y * S;

const C = {
  ink: "#111827",
  muted: "#6b7280",
  inner: "#2563eb",
  outer: "#b45309",
  center: "#f59e0b",
  grid: "#eef2f7",
  panel: "#f8fafc",
  panelBorder: "#e2e8f0",
  area: ["#7c3aed", "#0284c7", "#059669", "#dc2626"]
};

const FONT = "'Noto Sans CJK SC','Noto Sans SC','Source Han Sans SC','Microsoft YaHei','PingFang SC','WenQuanYi Micro Hei',system-ui,sans-serif";

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function screenPoint(p) {
  return [X(p[0]), Y(p[1])];
}

// 画一条带白色衬底与方向箭头的线段，末端在节点圆之前缩短。
function directedLine(a, b, color, width, markerId, shorten = 17) {
  const [ax, ay] = screenPoint(a);
  const [bx, by] = screenPoint(b);
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.hypot(dx, dy) || 1;
  const ex = bx - (dx / len) * shorten;
  const ey = by - (dy / len) * shorten;
  return [
    `<line x1="${ax.toFixed(1)}" y1="${ay.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="#ffffff" stroke-width="${width + 4.5}" stroke-linecap="round" opacity="0.9"/>`,
    `<line x1="${ax.toFixed(1)}" y1="${ay.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" marker-end="url(#${markerId})"/>`
  ].join("\n  ");
}

function badge(cx, cy, text, fill, r = 12, fontSize = 12) {
  return [
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="#ffffff" stroke-width="2"/>`,
    `<text x="${cx}" y="${cy + 0.5}" text-anchor="middle" dominant-baseline="central" font-size="${fontSize}" font-weight="700" fill="#ffffff" font-family="${FONT}">${esc(text)}</text>`
  ].join("\n  ");
}

function label(x, y, text, anchor = "middle", size = 12, fill = "#374151", weight = 400) {
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" font-weight="${weight}" fill="${fill}" font-family="${FONT}" stroke="#ffffff" stroke-width="4" paint-order="stroke" stroke-linejoin="round">${esc(text)}</text>`;
}

const parts = [];
parts.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="五盏灯描线笔序图">`);
parts.push(`<rect width="${W}" height="${H}" fill="#ffffff"/>`);

parts.push(`<defs>
  <marker id="arrow-inner" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
    <path d="M0,0 L10,5 L0,10 z" fill="${C.inner}"/>
  </marker>
  <marker id="arrow-outer" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
    <path d="M0,0 L10,5 L0,10 z" fill="${C.outer}"/>
  </marker>
</defs>`);

// 浅色整数格网。
const grid = [];
for (let x = 0; x <= 18; x++) grid.push(`<line x1="${X(x)}" y1="${Y(0)}" x2="${X(x)}" y2="${Y(15)}" stroke="${C.grid}" stroke-width="1"/>`);
for (let y = 0; y <= 15; y++) grid.push(`<line x1="${X(0)}" y1="${Y(y)}" x2="${X(18)}" y2="${Y(y)}" stroke="${C.grid}" stroke-width="1"/>`);
parts.push(`<g>${grid.join("\n  ")}</g>`);

// 四块三角形区域（Delaunay 剖分）。
TRIANGLES.forEach((t, i) => {
  const pts = t.points.map(screenPoint).map(p => p.map(v => v.toFixed(1)).join(",")).join(" ");
  parts.push(`<polygon points="${pts}" fill="${C.area[i]}" fill-opacity="0.10" stroke="none"/>`);
  const cx = t.points.reduce((s, p) => s + p[0], 0) / 3;
  const cy = t.points.reduce((s, p) => s + p[1], 0) / 3;
  parts.push(label(X(cx), Y(cy), String(stats.triangleAreas[i]), "middle", 18, C.area[i], 800));
});

// 外圈四条边（先画，压在内线之下也无妨；二者只在灯点相接）。
OUTER_EDGES.forEach(e => {
  parts.push(directedLine(e.from, e.to, C.outer, 4, "arrow-outer"));
});

// 内线四笔，按笔序。
INNER_STROKES.forEach(s => {
  parts.push(directedLine(s.from, s.to, C.inner, 3.2, "arrow-inner"));
});

// 笔序徽章：内线 1-4（蓝），外圈边序 1-4（琥珀）。
const innerBadgePos = INNER_STROKES.map(s => [(s.from[0] + s.to[0]) / 2, (s.from[1] + s.to[1]) / 2]);
innerBadgePos.forEach((p, i) => parts.push(badge(X(p[0]), Y(p[1]), String(i + 1), C.inner, 12, 12)));
const outerBadgePos = OUTER_EDGES.map(e => [(e.from[0] + e.to[0]) / 2, (e.from[1] + e.to[1]) / 2]);
outerBadgePos.forEach((p, i) => parts.push(badge(X(p[0]), Y(p[1]), String(i + 1), C.outer, 13, 11)));

// 五盏灯节点与灯号。
LAMPS.forEach(lamp => {
  const [cx, cy] = screenPoint(lamp.point);
  if (lamp.center) {
    parts.push(`<circle cx="${cx}" cy="${cy}" r="13" fill="${C.center}" stroke="#92400e" stroke-width="2.5"/>`);
    parts.push(`<text x="${cx}" y="${cy + 0.5}" text-anchor="middle" dominant-baseline="central" font-size="14" font-weight="800" fill="#1f2937" font-family="${FONT}">${lamp.id}</text>`);
  } else {
    parts.push(`<circle cx="${cx}" cy="${cy}" r="12" fill="${C.ink}" stroke="#ffffff" stroke-width="2.5"/>`);
    parts.push(`<text x="${cx}" y="${cy + 0.5}" text-anchor="middle" dominant-baseline="central" font-size="13" font-weight="700" fill="#ffffff" font-family="${FONT}">${lamp.id}</text>`);
  }
});

// 坐标标签（按各灯位置避让）。
parts.push(label(X(1) - 14, Y(4) + 24, "(2,4)", "end"));
parts.push(label(X(14) + 16, Y(2) + 26, "(14,2)", "start"));
parts.push(label(X(16) + 16, Y(12) + 4, "(16,12)", "start"));
parts.push(label(X(4) - 14, Y(14) - 14, "(4,14)", "end"));
parts.push(label(X(10), Y(8) + 50, "(10,8)", "middle", 12, "#92400e", 700));

// 标题与说明。
parts.push(`<text x="${W / 2}" y="34" text-anchor="middle" font-size="22" font-weight="800" fill="${C.ink}" font-family="${FONT}">五盏灯 · 描线笔序图</text>`);
parts.push(`<text x="${W / 2}" y="56" text-anchor="middle" font-size="12.5" fill="${C.muted}" font-family="${FONT}">蓝线为内线四笔（徽章 1→4 即笔序，箭头为运笔方向）；琥珀线为外圈一环，自第二盏 (14,2) 起，经 (2,4)、(4,14)、(16,12) 回到 (14,2)</text>`);

// 底部台账面板。
parts.push(`<rect x="36" y="610" width="708" height="96" rx="12" fill="${C.panel}" stroke="${C.panelBorder}" stroke-width="1.5"/>`);
function row(y, color, text) {
  return [
    `<rect x="56" y="${y - 12}" width="16" height="16" rx="4" fill="${color}"/>`,
    `<text x="82" y="${y}" font-size="12.5" fill="#1f2937" font-family="${FONT}">${esc(text)}</text>`
  ].join("\n  ");
}
parts.push(row(638, C.inner, "内线：(10,8)→(16,12)=52　(14,2)→(10,8)=52　(10,8)→(4,14)=72　(10,8)→(2,4)=80　平方和 256"));
parts.push(row(664, C.outer, "外圈：(14,2)→(2,4)=148 →(4,14)=104 →(16,12)=148 →(14,2)=104　平方和 504　内外总计 760"));
parts.push(row(690, "#059669", "三角形面积：26 + 30 + 36 + 32 = 124 = 外圈面积；最大 36、最小 26 相差 10（30−26=4，36−32=4）"));

parts.push(`</svg>`);

const svg = parts.join("\n");
writeFileSync(join(root, "pen-wire.svg"), svg, "utf8");
writeFileSync(join(root, "pen-wire-report.json"), JSON.stringify({
  path: wire.path(),
  ...stats
}, null, 2) + "\n", "utf8");

console.log("wrote pen-wire.svg (%d bytes) and pen-wire-report.json", svg.length);
console.log("path:", wire.path());
console.log("inner d2:", stats.innerSquaredLengths, "sum", stats.innerSquaredTotal);
console.log("outer d2:", stats.outerSquaredLengths, "sum", stats.outerSquaredTotal);
console.log("total d2:", stats.totalSquared, "| outer area:", stats.outerArea, "| triangle areas:", stats.triangleAreas);
