import Path from "./path.js";
import Polygon from "./polygon.js";

// 台上五盏灯的坐标。灯号按题面给出的次序：
// 第一盏 (2,4)，第二盏 (14,2)，第三盏 (16,12)，第四盏 (4,14)，
// 第五盏 (10,8)，在四边形正中间。
export const LAMPS = [
  {id: 1, name: "第一盏", point: [2, 4]},
  {id: 2, name: "第二盏", point: [14, 2]},
  {id: 3, name: "第三盏", point: [16, 12]},
  {id: 4, name: "第四盏", point: [4, 14]},
  {id: 5, name: "第五盏", point: [10, 8], center: true}
];

// 以灯号为键的坐标表。
export const LAMP_POINTS = LAMPS.reduce((map, lamp) => {
  map[lamp.id] = lamp.point;
  return map;
}, {});

// 内线四笔，严格按描线笔序记录起点与终点。
// 第二笔刻意从第二盏 (14,2) 拉回中间的第五盏 (10,8)，
// 而不是从中间往外起笔。
export const INNER_STROKES = [
  {no: 1, group: "inner", from: LAMP_POINTS[5], to: LAMP_POINTS[3]}, // (10,8) -> (16,12), d² = 52
  {no: 2, group: "inner", from: LAMP_POINTS[2], to: LAMP_POINTS[5]}, // (14,2) -> (10,8),  d² = 52
  {no: 3, group: "inner", from: LAMP_POINTS[5], to: LAMP_POINTS[4]}, // (10,8) -> (4,14),  d² = 72
  {no: 4, group: "inner", from: LAMP_POINTS[5], to: LAMP_POINTS[1]}  // (10,8) -> (2,4),   d² = 80
];

// 外圈是一笔连续描完的环：从第二盏 (14,2) 出发，
// 经第一盏 (2,4)、第四盏 (4,14)、第三盏 (16,12)，回到 (14,2) 停住。
// 末点由闭合边给出，不在数组里重复。
export const OUTER_RING = [
  LAMP_POINTS[2], // (14,2) 起笔
  LAMP_POINTS[1], // (2,4)
  LAMP_POINTS[4], // (4,14)
  LAMP_POINTS[3]  // (16,12)
];

// 外圈四条边，按环上顺序，末边回到起点。
export const OUTER_EDGES = OUTER_RING.map((from, i) => {
  const to = OUTER_RING[(i + 1) % OUTER_RING.length];
  return {no: i + 1, group: "outer", from, to};
});

// 四块三角形，按题面叙述的次序：
// 第一块 5-3-2 = 26，第二块 5-4-3 = 30，
// 第三块 1-4-5 = 36，第四块 2-1-5 = 32。
// 它们正是五个点的 Delaunay 三角剖分，面积之和等于外圈面积 124。
export const TRIANGLES = [
  {no: 1, lampIds: [5, 3, 2], points: [LAMP_POINTS[5], LAMP_POINTS[3], LAMP_POINTS[2]]},
  {no: 2, lampIds: [5, 4, 3], points: [LAMP_POINTS[5], LAMP_POINTS[4], LAMP_POINTS[3]]},
  {no: 3, lampIds: [1, 4, 5], points: [LAMP_POINTS[1], LAMP_POINTS[4], LAMP_POINTS[5]]},
  {no: 4, lampIds: [2, 1, 5], points: [LAMP_POINTS[2], LAMP_POINTS[1], LAMP_POINTS[5]]}
];

// 完整笔序：四条独立内线（每笔各自起笔，之间抬笔移动），
// 随后一整圈外圈闭合描边。渲染时每个子路径以 moveTo 起笔。
export const PEN_ORDER = [
  ...INNER_STROKES.map(stroke => ({type: "segment", ...stroke})),
  {type: "ring", group: "outer", no: 5, points: OUTER_RING, close: true}
];

// 两点坐标差的平方和（题中“平方长度”，不取根号）。
export function squaredDistance(a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  return dx * dx + dy * dy;
}

// 鞋带公式求多边形有向面积的绝对值的一半。
export function polygonArea(points) {
  let twiceSigned = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    twiceSigned += a[0] * b[1] - a[1] * b[0];
  }
  return Math.abs(twiceSigned) / 2;
}

// 三角形面积。
export function triangleArea(a, b, c) {
  return polygonArea([a, b, c]);
}

// 把完整笔序驱动到任意 Path 风格的上下文上
// （src/path.js 的 Path、src/polygon.js 的 Polygon、测试里的 Context 均可）。
export function renderPenWire(context) {
  for (const subpath of PEN_ORDER) {
    if (subpath.type === "segment") {
      context.moveTo(subpath.from[0], subpath.from[1]);
      context.lineTo(subpath.to[0], subpath.to[1]);
    } else {
      const [first, ...rest] = subpath.points;
      context.moveTo(first[0], first[1]);
      for (const point of rest) {
        context.lineTo(point[0], point[1]);
      }
      if (subpath.close) context.closePath();
    }
  }
  return context;
}

// 生成与笔序一致的 SVG path 字符串，例如
// M10,8L16,12M14,2L10,8M10,8L4,14M10,8L2,4M14,2L2,4L4,14L16,12Z
export function penWirePath() {
  return renderPenWire(new Path()).value();
}

// 汇总题面核对过的全部平方长度与面积数字。
export function penWireStats() {
  const innerStrokes = INNER_STROKES.map(stroke => {
    const dx = stroke.to[0] - stroke.from[0];
    const dy = stroke.to[1] - stroke.from[1];
    return {
      no: stroke.no,
      from: stroke.from.slice(),
      to: stroke.to.slice(),
      dx,
      dy,
      squaredLength: dx * dx + dy * dy
    };
  });

  const outerEdges = OUTER_EDGES.map(edge => {
    const dx = edge.to[0] - edge.from[0];
    const dy = edge.to[1] - edge.from[1];
    return {
      no: edge.no,
      from: edge.from.slice(),
      to: edge.to.slice(),
      dx,
      dy,
      squaredLength: dx * dx + dy * dy
    };
  });

  const triangles = TRIANGLES.map(triangle => ({
    no: triangle.no,
    lampIds: triangle.lampIds.slice(),
    area: triangleArea(...triangle.points)
  }));

  const innerSquaredTotal = innerStrokes.reduce((sum, s) => sum + s.squaredLength, 0);
  const outerSquaredTotal = outerEdges.reduce((sum, e) => sum + e.squaredLength, 0);
  const outerArea = polygonArea(OUTER_RING);
  const triangleAreaTotal = triangles.reduce((sum, t) => sum + t.area, 0);
  const areas = triangles.map(t => t.area);

  return {
    lamps: LAMPS.map(lamp => ({id: lamp.id, name: lamp.name, point: lamp.point.slice(), center: !!lamp.center})),
    innerStrokes,
    outerEdges,
    triangles,
    innerSquaredLengths: innerStrokes.map(s => s.squaredLength), // [52, 52, 72, 80]
    outerSquaredLengths: outerEdges.map(e => e.squaredLength),     // [148, 104, 148, 104]
    innerSquaredTotal,                                             // 256
    outerSquaredTotal,                                             // 504
    totalSquared: innerSquaredTotal + outerSquaredTotal,          // 760
    outerArea,                                                      // 124
    triangleAreaTotal,                                              // 124
    triangleAreas: areas,                                           // [26, 30, 36, 32]
    differences: {
      thirdMinusFirst: innerStrokes[2].squaredLength - innerStrokes[0].squaredLength, // 20
      fourthMinusThird: innerStrokes[3].squaredLength - innerStrokes[2].squaredLength, // 8
      outerLongMinusShort: outerEdges[0].squaredLength - outerEdges[1].squaredLength, // 44
      innerFirstTwoSum: innerStrokes[0].squaredLength + innerStrokes[1].squaredLength, // 104
      innerFirstTwoMinusFourth:
        innerStrokes[0].squaredLength + innerStrokes[1].squaredLength - innerStrokes[3].squaredLength, // 24
      maxTriangleMinusMinTriangle: Math.max(...areas) - Math.min(...areas), // 10
      secondMinusSmallest: areas[1] - Math.min(...areas),                   // 4
      largestMinusFourth: Math.max(...areas) - areas[3]                     // 4
    }
  };
}

// PenWire：把“五盏灯描线笔序”封装成可渲染、可核验的对象。
export default class PenWire {
  constructor() {
    this.lamps = LAMPS;
    this.order = PEN_ORDER;
  }

  // 驱动任意 Path 风格上下文。
  render(context) {
    return renderPenWire(context);
  }

  // 返回 SVG path 字符串。
  path() {
    return penWirePath();
  }

  // 返回 Polygon 风格的点序列（每个子路径一组点）。
  polygon() {
    return renderPenWire(new Polygon()).value();
  }

  // 返回全部长度、面积与差值台账。
  stats() {
    return penWireStats();
  }
}
