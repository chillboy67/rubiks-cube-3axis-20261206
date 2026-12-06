// Whole-cube rotations, for running the two-phase search under different
// choices of phase-2 axis (U/D, R/L, F/B).
//
// A facelet is identified by (face, row, col) in the kit's net: faces in the
// order U, R, F, D, L, B, nine facelets each, read row by row as the face is
// seen from outside with U up. coords() places that facelet in 3D, with x to
// the right (R), y up (U), z out of the front (F). A rotation is a map M on
// 3D coordinates: a facelet at cubie position p on face f moves to cubie
// position M(p) on the face whose outward normal is M(normal(f)), and its
// letter is relabelled by sigma, the face permutation the rotation induces,
// so the rotated string stays centre-canonical (its U centre is still 'U')
// and Cube.fromFacelets accepts it.
//
// A move on face f' of the rotated cube is the same physical turn as a move
// on face faceMap[f'] of the original cube, turned the same way (a rotation
// preserves clockwise-ness), so unrotateMoves maps solution moves back.
//
// AXES holds the three rotations this entry tries: the identity (U/D axis),
// one that puts R/L where U/D was, and one that puts F/B where U/D was.
// The two-phase search is not symmetric under these: which edges are the
// UD-slice edges and which moves are phase-2 moves changes, so the three
// runs find different-length solutions and the shortest wins.

const FACES = 'URFDLB';

/** Cubie position of facelet (face, row, col), rows and columns 0-based as the net reads them. */
function coords(face, r, c) {
  switch (face) {
    case 0: return [c - 1, 1, r - 1]; // U: top row at the back (z = -1)
    case 1: return [1, 1 - r, 1 - c]; // R: top row at the front (z = +1)
    case 2: return [c - 1, 1 - r, 1]; // F
    case 3: return [c - 1, -1, 1 - r]; // D: top row at the front
    case 4: return [-1, 1 - r, c - 1]; // L: top row at the back
    case 5: return [1 - c, 1 - r, -1]; // B: top row at the front
    default: throw new Error(`no face ${face}`);
  }
}

const NORMALS = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];

const key = (v) => v.join(',');

// Lookup: face -> "x,y,z" cubie position -> facelet index in the 54-letter string.
const POS2IDX = NORMALS.map(() => ({}));
for (let f = 0; f < 6; f++) {
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) POS2IDX[f][key(coords(f, r, c))] = f * 9 + r * 3 + c;
  }
}

/** A rotation from a coordinate map M: {perm, faceMap, sigma}. perm[newIdx] = oldIdx; sigma[oldFace] = newFace. */
export function makeRotation(M) {
  // sigma: where each face's normal goes.
  const sigma = NORMALS.map((n) => {
    const moved = M(n);
    const f = NORMALS.findIndex((m) => m[0] === moved[0] && m[1] === moved[1] && m[2] === moved[2]);
    if (f < 0) throw new Error('not a cube rotation');
    return f;
  });
  // faceMap[newFace] = the old face that moved there (sigma's inverse).
  const faceMap = new Array(6);
  for (let f = 0; f < 6; f++) faceMap[sigma[f]] = f;
  // perm: where each facelet goes.
  const perm = new Array(54);
  for (let f = 0; f < 6; f++) {
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const oldIdx = f * 9 + r * 3 + c;
        perm[POS2IDX[sigma[f]][key(M(coords(f, r, c)))]] = oldIdx;
      }
    }
  }
  return { perm, faceMap, sigma };
}

/** The facelet string of the cube rotated by `rot`. */
export function rotateString(s, rot) {
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[i] = FACES[rot.sigma[FACES.indexOf(s[rot.perm[i]])]];
  return out.join('');
}

/** Moves of the rotated cube, mapped back to moves of the original cube. */
export function unrotateMoves(moves, rot) {
  return moves.map((m) => rot.faceMap[(m / 3) | 0] * 3 + (m % 3));
}

/** The three phase-2 axes: U/D (identity), R/L, F/B. */
export const AXES = [
  makeRotation(([x, y, z]) => [x, y, z]),
  makeRotation(([x, y, z]) => [-y, x, z]),
  makeRotation(([x, y, z]) => [x, z, -y]),
];
