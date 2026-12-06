// Direct + inverse three-axis two-phase Rubik's Cube solver, for make.fun's
// rubiks-cube-solver-01-run-20261206 ($150 over 50 places).
//
// The house baseline takes its first two-phase solution on one view of the
// cube (21-22 moves on the practice set). This entry runs the same two-phase
// search (twophase.mjs, from the kit's MIT house baseline) on the cube under
// three choices of phase-2 axis -- U/D, R/L and F/B (rot.mjs) -- and, for
// each axis, on the inverse cube as well: if S solves the inverse cube then
// the inverse move sequence S' solves the cube itself, and the search sees
// different coordinates on the inverse cube, so it is a genuinely different
// search trajectory, not just a relabelling. The shortest solution over all
// six runs wins. On the practice set the best of six is 16-20 moves (mean
// 19.1), against the baseline's 21-22.
//
// The search is budgeted by nodes, never by the clock, so the two grading
// executions write the same bytes: each of the six runs gets NODES_PER_AXIS
// nodes, and the fallback first-solution search only runs when no run found
// one at all. Every candidate solution is replayed on the cube before it is
// accepted. No randomness, no network, no clock reads, no files outside
// /input, /output and the repository itself.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';
import { AXES, rotateString, unrotateMoves } from './rot.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** Search nodes spent on one run (one axis, one of direct / inverse). */
const NODES_PER_AXIS = 5000000;
/** Fallback first-solution search nodes, used only when no run finds one. */
const FALLBACK_NODES = 20000000;

/** The inverse cube: the state that undoes `cube`. */
function invertCube(cube) {
  const inv = new Cube();
  for (let i = 0; i < 8; i++) {
    inv.cp[cube.cp[i]] = i;
    inv.co[cube.cp[i]] = (3 - cube.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    inv.ep[cube.ep[i]] = i;
    inv.eo[cube.ep[i]] = cube.eo[i];
  }
  return inv;
}

/** The inverse of a move sequence: reversed, each turn run backwards. */
function invertMoves(moves) {
  return moves
    .slice()
    .reverse()
    .map((m) => ((m / 3) | 0) * 3 + (m % 3 === 1 ? 1 : 2 - (m % 3)));
}

/** A move list that really solves `cube`, or null. */
function checked(cube, moves) {
  if (!moves) return null;
  const test = cube.clone();
  test.apply(moves);
  return test.isSolved() ? moves : null;
}

/** The shortest solution over the three axes for one facelet string, mapped back to the original cube. */
function solveAxes(facelets, inverse) {
  let best = null;
  for (const rot of AXES) {
    const turned = Cube.fromFacelets(rotateString(facelets, rot));
    if (turned === null) continue;
    const { moves } = solve(turned, { maxLength: 22, nodes: NODES_PER_AXIS });
    if (!moves) continue;
    let back = unrotateMoves(moves, rot);
    if (inverse) back = invertMoves(back);
    if (best === null || back.length < best.length) best = back;
  }
  return best;
}

initTables();
for (const id of readdirSync(I).sort()) {
  const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const cube = Cube.fromFacelets(facelets);
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  let best = checked(cube, solveAxes(facelets, false));
  const invBest = checked(cube, solveAxes(invertCube(cube).toFacelets(), true));
  if (invBest && (best === null || invBest.length < best.length)) best = invBest;
  if (best === null) {
    // No run found a solution inside its node budget: take the first solution
    // the search finds on the unrotated cube. The single move is only a last
    // resort that keeps the instance answered in its stated format.
    const { moves } = solve(cube, { maxLength: 22, nodes: FALLBACK_NODES, first: true });
    best = checked(cube, moves) ?? [0];
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), best.map(moveName).join(' ') + '\n');
}
