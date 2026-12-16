// What the page and the background drawing of the homepage threads both need.
export type Line = { p: number[]; c: number; layer: number; w: number }; // points from 0 to 1, colour, layer, width
export type Spark = { line: number; time: number; delay: number };
type Size = { w: number; h: number; width: number };
export type ToWorker = { rest: boolean } | Size | (Size & { canvas: OffscreenCanvas; lines: Line[]; sparks: Spark[]; down: boolean; still: boolean });

export const INK = ['#1877FF', '#4B45F2', '#9A33F2', '#F02F87', '#FF7A12'];
// For each layer: seconds, start, direction, height from, height to, slant in degrees.
export const SWAY = [[13, 0, 1, 0.9, 1.06, -1.1], [15, 0, 1, 1.07, 0.91, 0.9], [17, 6, -1, 0.9, 1.06, -1.1], [14, 4, -1, 1.07, 0.91, 0.9]];
