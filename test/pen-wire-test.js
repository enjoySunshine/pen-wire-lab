import assert from "node:assert";
import {it} from "vitest";
import {
  Delaunay,
  PenWire,
  LAMPS,
  LAMP_POINTS,
  INNER_STROKES,
  OUTER_RING,
  TRIANGLES,
  renderPenWire,
  penWirePath,
  penWireStats,
  squaredDistance
} from "d3-delaunay";
import Path from "../src/path.js";
import Context from "./context.js";

const CANONICAL_PATH = "M10,8L16,12" // 第一笔 (10,8) -> (16,12)
  + "M14,2L10,8"                    // 第二笔 (14,2) -> (10,8)
  + "M10,8L4,14"                    // 第三笔 (10,8) -> (4,14)
  + "M10,8L2,4"                     // 第四笔 (10,8) -> (2,4)
  + "M14,2L2,4L4,14L16,12Z";        // 外圈一圈回到 (14,2)

it("the five lamps sit at the stated coordinates, with the fifth in the middle", () => {
  assert.deepStrictEqual(LAMPS.map(lamp => lamp.point), [
    [2, 4],   // 第一盏
    [14, 2],  // 第二盏
    [16, 12], // 第三盏
    [4, 14],  // 第四盏
    [10, 8]   // 第五盏
  ]);
  assert.strictEqual(LAMPS[4].center, true);
  assert.deepStrictEqual(LAMP_POINTS[5], [10, 8]);
});

it("the four inner strokes follow the exact pen order with squared lengths 52, 52, 72, 80", () => {
  assert.deepStrictEqual(INNER_STROKES.map(s => [s.from, s.to]), [
    [[10, 8], [16, 12]],
    [[14, 2], [10, 8]], // 从第二盏起笔收回中间，不是从中间往外
    [[10, 8], [4, 14]],
    [[10, 8], [2, 4]]
  ]);
  assert.deepStrictEqual(INNER_STROKES.map(s => squaredDistance(s.from, s.to)), [52, 52, 72, 80]);

  const stats = penWireStats();
  assert.deepStrictEqual(stats.innerStrokes.map(s => [s.dx, s.dy, s.squaredLength]), [
    [6, 4, 52],
    [-4, 6, 52],
    [-6, 6, 72],
    [-8, -4, 80]
  ]);
  assert.strictEqual(stats.innerSquaredTotal, 256); // 52 + 52 + 72 + 80
});

it("the outer ring runs (14,2) -> (2,4) -> (4,14) -> (16,12) -> back", () => {
  assert.deepStrictEqual(OUTER_RING, [[14, 2], [2, 4], [4, 14], [16, 12]]);
  const stats = penWireStats();
  assert.deepStrictEqual(stats.outerEdges.map(e => [e.from, e.to, e.dx, e.dy, e.squaredLength]), [
    [[14, 2], [2, 4], -12, 2, 148],
    [[2, 4], [4, 14], 2, 10, 104],
    [[4, 14], [16, 12], 12, -2, 148],
    [[16, 12], [14, 2], -2, -10, 104]
  ]);
  assert.deepStrictEqual(stats.outerSquaredLengths, [148, 104, 148, 104]);
  assert.strictEqual(stats.outerSquaredTotal, 504); // 148 + 104 + 148 + 104
  assert.strictEqual(stats.totalSquared, 760);       // 256 + 504
});

it("the stated differences and equalities hold", () => {
  const d = penWireStats().differences;
  assert.strictEqual(d.thirdMinusFirst, 20);          // 72 - 52
  assert.strictEqual(d.fourthMinusThird, 8);         // 80 - 72
  assert.strictEqual(d.outerLongMinusShort, 44);     // 148 - 104
  assert.strictEqual(d.innerFirstTwoSum, 104);        // 52 + 52
  assert.strictEqual(d.innerFirstTwoMinusFourth, 24); // 104 - 80
  assert.strictEqual(d.maxTriangleMinusMinTriangle, 10); // 36 - 26
  assert.strictEqual(d.secondMinusSmallest, 4);       // 30 - 26
  assert.strictEqual(d.largestMinusFourth, 4);        // 36 - 32
});

it("the outer quadrilateral area is 124", () => {
  assert.strictEqual(penWireStats().outerArea, 124);
  // 与题面逐项鞋带展开一致：52 + 12 - 176 - 136 = -248，一半取绝对值。
  const terms = [
    14 * 4 - 2 * 2,   // 52
    2 * 14 - 4 * 4,   // 12
    4 * 12 - 14 * 16, // -176
    16 * 2 - 12 * 14  // -136
  ];
  assert.deepStrictEqual(terms, [52, 12, -176, -136]);
  assert.strictEqual(Math.abs(terms.reduce((a, b) => a + b, 0)) / 2, 124);
});

it("the four triangles have areas 26, 30, 36, 32 and sum back to the outer area", () => {
  const stats = penWireStats();
  assert.deepStrictEqual(TRIANGLES.map(t => t.lampIds), [
    [5, 3, 2],
    [5, 4, 3],
    [1, 4, 5],
    [2, 1, 5]
  ]);
  assert.deepStrictEqual(stats.triangleAreas, [26, 30, 36, 32]);
  assert.deepStrictEqual(stats.triangles.map(t => t.area), [26, 30, 36, 32]);
  assert.strictEqual(stats.triangleAreaTotal, 124);
  assert.strictEqual(stats.triangleAreaTotal, stats.outerArea);
});

it("the rendered Context command string records the exact pen order with lifts between strokes", () => {
  const context = new Context();
  assert.strictEqual(renderPenWire(context), context);
  assert.strictEqual(context.toString(), CANONICAL_PATH);
});

it("penWirePath() renders the same order through the SVG Path builder", () => {
  assert.strictEqual(penWirePath(), CANONICAL_PATH);
  const path = new Path();
  renderPenWire(path);
  assert.strictEqual(path.value(), CANONICAL_PATH);
});

it("PenWire instance exposes path(), stats() and render()", () => {
  const wire = new PenWire();
  assert.strictEqual(wire.path(), CANONICAL_PATH);
  assert.strictEqual(wire.stats().totalSquared, 760);
  const path = new Path();
  wire.render(path);
  assert.strictEqual(path.value(), CANONICAL_PATH);
  assert.ok(wire.polygon().length > 0);
});

it("the five lamps' Delaunay triangulation is exactly the four story triangles", () => {
  const delaunay = Delaunay.from(LAMPS.map(lamp => lamp.point));
  const sets = [];
  for (let i = 0; i < delaunay.triangles.length; i += 3) {
    sets.push([
      delaunay.triangles[i] + 1,
      delaunay.triangles[i + 1] + 1,
      delaunay.triangles[i + 2] + 1
    ].sort((a, b) => a - b).join(","));
  }
  assert.deepStrictEqual(sets.sort(), ["1,2,5", "1,4,5", "2,3,5", "3,4,5"]);
  // 每个 Delaunay 三角形的面积都与题面四块之一对应。
  const stats = penWireStats();
  const areaByLampSet = new Map(stats.triangles.map(t => [t.lampIds.slice().sort((a, b) => a - b).join(","), t.area]));
  for (const set of sets) {
    assert.ok(areaByLampSet.has(set), `unexpected triangle ${set}`);
  }
});
