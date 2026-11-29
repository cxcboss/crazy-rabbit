import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

// All dimensions use the game's rabbit-local coordinates (+Y up, +Z forward).
const eye = [12.1, 61.5, 22.8];
const neck = [0, 43.5, 0.8];
const limbs = [];
const shapes = [];

function egg(bone, x, y, z, rx, ry, rz, blend) {
  shapes.push({ bone, x, y, z, rx, ry, rz, blend });
}

function limbForm(bone, from, to, width, depth, extension, blend) {
  const delta = to.map((coordinate, axis) => coordinate - from[axis]);
  const length = Math.hypot(...delta);
  const center = from.map((coordinate, axis) => coordinate + delta[axis] * .5);
  egg(bone, ...center, width, length * .5 + extension, depth, blend);
  const shape = shapes.at(-1);
  const up = delta.map(coordinate => coordinate / length);
  const acrossLength = Math.hypot(up[1], up[0]);
  const across = [up[1] / acrossLength, -up[0] / acrossLength, 0];
  const forward = [across[1] * up[2], -across[0] * up[2], across[0] * up[1] - across[1] * up[0]];
  shape.axes = [...across, ...up, ...forward];
}

egg(0, 0, 27, -1.9, 16.8, 16.5, 15.1, 4);
egg(0, 0, 36.5, -.6, 13.6, 11.6, 11.6, 5);
egg(0, 0, 44, .6, 10.7, 10.0, 10.7, 4);
egg(0, 0, 19.1, -17.1, 7, 7.2, 7.6, 3);
egg(1, 0, 61.3, 1.5, 24.1, 21.1, 19.6, 5.6);
egg(1, 0, 48.1, 9.2, 15.7, 9.6, 13.0, 4);
for (const side of [-1, 1]) {
  egg(1, side * 12.2, 53.3, 13.5, 11.9, 10.3, 11.7, 5.5);
  egg(1, side * 5.4, 50.2, 22.2, 7.9, 5.65, 7.4, 3.8);
  egg(1, side * eye[0], eye[1], 15.7, 7.65, 9.0, 6.9, 3.3);
}
egg(1, 0, 53.1, 27.5, 3.55, 2.75, 3.6, 3.15);

for (const side of [-1, 1]) {
  const first = 2 + limbs.length * 3;
  const shoulder = [side * 12.0, 38.0, 2.0];
  const elbow = [side * 19.55, 29.1, 5.0];
  const wrist = [side * 20.9, 21.8, 8.8];
  limbs.push({ side, first, kind: 'arm', root: shoulder, knee: elbow, end: wrist });
  limbForm(first, shoulder, elbow, 5.35, 5.6, 3.7, 4.3);
  limbForm(first + 1, elbow, wrist, 4.3, 4.5, 3.1, 3.0);
  egg(first + 2, side * 21.85, 18.55, 10.05, 5.0, 5.7, 5.2, 2.8);
  egg(first + 2, side * 19.1, 20.0, 13.5, 2.7, 3.8, 2.7, 2.5);
  for (const knuckle of [-1, 0, 1]) {
    egg(first + 2, side * 21.85 + knuckle * 2.15, 15.7 + knuckle * side * .32, 11.4, 1.98, 2.9, 3.52, 1.6);
  }
  const leg = first + 3;
  const hip = [side * 8.5, 19.2, -2.2];
  const knee = [side * 11.1, 11.35, 2.6];
  const ankle = [side * 11.2, 5.45, 4.4];
  limbs.push({ side, first: leg, kind: 'leg', root: hip, knee, end: ankle });
  limbForm(leg, hip, knee, 7.2, 6.95, 4.0, 4.3);
  limbForm(leg + 1, knee, ankle, 4.85, 5.0, 2.6, 2.85);
  egg(leg + 2, side * 11.3, 4.9, 8.2, 6.85, 4.42, 9.0, 3.2);
  for (const toe of [-1, 0, 1]) {
    egg(leg + 2, side * 11.3 + toe * 3.1, 3.8, 14.15 - Math.abs(toe) * .6, 2.75, 3.15, 4.2, 1.5);
  }
}

function ellipsoid(shape, x, y, z) {
  let dx = x - shape.x, dy = y - shape.y, dz = z - shape.z;
  if (shape.axes) {
    const a = shape.axes;
    const u = dx * a[0] + dy * a[1] + dz * a[2];
    const v = dx * a[3] + dy * a[4] + dz * a[5];
    dz = dx * a[6] + dy * a[7] + dz * a[8];
    dx = u; dy = v;
  }
  const a = dx / shape.rx, b = dy / shape.ry, c = dz / shape.rz;
  const length = Math.sqrt(a * a + b * b + c * c);
  if (length < .0001) return -Math.min(shape.rx, shape.ry, shape.rz);
  const normalLength = Math.sqrt((a / shape.rx) ** 2 + (b / shape.ry) ** 2 + (c / shape.rz) ** 2);
  return length * (length - 1) / normalLength;
}

function field(x, y, z, boneDistances) {
  let distance = Infinity;
  if (boneDistances) boneDistances.fill(Infinity);
  for (const shape of shapes) {
    const value = ellipsoid(shape, x, y, z);
    if (boneDistances) boneDistances[shape.bone] = Math.min(boneDistances[shape.bone], value);
    const join = Math.max(0, shape.blend - Math.abs(distance - value)) / shape.blend;
    distance = Math.min(distance, value) - join * join * shape.blend / 4;
  }
  return distance;
}

const spacing = 1.49;
const origin = [-34.3, -5.64, -30.35];
const dimensions = [48, 65, 47];
const [nx, ny, nz] = dimensions;
const row = nx, plane = nx * ny;
const fieldGrid = new Float32Array(nx * ny * nz);
const cellVertex = new Int32Array(fieldGrid.length).fill(-1);
const corners = Array.from({ length: 8 }, (_, i) => [i & 1, (i >> 1) & 1, i >> 2]);
const offsets = corners.map(([x, y, z]) => x + y * row + z * plane);
const edges = [];
for (let i = 0; i < 8; i++) for (const axis of [1, 2, 4]) if (!(i & axis)) edges.push([i, i | axis]);

for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
  fieldGrid[x + y * row + z * plane] = field(origin[0] + x * spacing, origin[1] + y * spacing, origin[2] + z * spacing);
}

const vertices = [], triangles = [];
const boneCount = 2 + limbs.length * 3;
const boneDistances = new Float32Array(boneCount);
for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
  const cell = x + y * row + z * plane;
  const values = offsets.map(offset => fieldGrid[cell + offset]);
  if (values.every(value => value >= 0) || values.every(value => value < 0)) continue;
  const position = [0, 0, 0];
  let crossings = 0;
  for (const [a, b] of edges) {
    if ((values[a] < 0) === (values[b] < 0)) continue;
    const t = values[a] / (values[a] - values[b]);
    for (let component = 0; component < 3; component++) {
      position[component] += corners[a][component] + t * (corners[b][component] - corners[a][component]);
    }
    crossings++;
  }
  const [px, py, pz] = position.map((coordinate, axis) => origin[axis] + ([x, y, z][axis] + coordinate / crossings) * spacing);
  const epsilon = .13;
  const gx = field(px + epsilon, py, pz) - field(px - epsilon, py, pz);
  const gy = field(px, py + epsilon, pz) - field(px, py - epsilon, pz);
  const gz = field(px, py, pz + epsilon) - field(px, py, pz - epsilon);
  const length = Math.hypot(gx, gy, gz) || 1;
  const normal = [gx / length, gy / length, gz / length];
  field(px, py, pz, boneDistances);
  const nearest = Math.min(...boneDistances);
  const weightList = Array.from(boneDistances, (distance, joint) => ({ joint, weight: Math.max(0, 1 - (distance - nearest) / 5.7) ** 2 }))
    .sort((a, b) => b.weight - a.weight).slice(0, 4);
  const total = weightList.reduce((sum, entry) => sum + entry.weight, 0);
  const weights = weightList.map(entry => Math.floor(255 * entry.weight / total));
  weights[0] += 255 - weights.reduce((sum, value) => sum + value, 0);
  let occlusion = 0;
  for (const [radius, strength] of [[2.4, .056], [5.1, .043], [9.0, .026]]) {
    occlusion += strength * Math.max(0, radius - field(px + normal[0] * radius, py + normal[1] * radius, pz + normal[2] * radius));
  }
  cellVertex[cell] = vertices.length;
  vertices.push({ position: [px, py, pz], normal, ao: 1 - Math.min(.49, occlusion), joints: weightList.map(entry => entry.joint), weights });
}

function addFace(cell, u, v, reversed) {
  const [a, b, c, d] = [cell, cell - u, cell - u - v, cell - v].map(index => cellVertex[index]);
  if (a < 0 || b < 0 || c < 0 || d < 0) throw new Error('Incomplete surface cell');
  if (reversed) triangles.push(a, c, b, a, d, c);
  else triangles.push(a, b, c, a, c, d);
}
for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
  const cell = x + y * row + z * plane;
  const inside = fieldGrid[cell] < 0;
  if (inside !== (fieldGrid[cell + 1] < 0)) addFace(cell, row, plane, !inside);
  if (inside !== (fieldGrid[cell + row] < 0)) addFace(cell, plane, 1, !inside);
  if (inside !== (fieldGrid[cell + plane] < 0)) addFace(cell, 1, row, !inside);
}

const edgeUses = new Map();
for (let i = 0; i < triangles.length; i += 3) for (let j = 0; j < 3; j++) {
  const a = triangles[i + j], b = triangles[i + (j + 1) % 3];
  const edge = Math.min(a, b) * vertices.length + Math.max(a, b);
  edgeUses.set(edge, (edgeUses.get(edge) || 0) + 1);
}
const euler = vertices.length - edgeUses.size + triangles.length / 3;
const irregular = [...edgeUses].filter(([, count]) => count !== 2);
if (euler !== 2 || irregular.length) {
  const pinches = irregular.map(([edge]) => vertices[Math.floor(edge / vertices.length)].position.map(value => Math.round(value * 10) / 10));
  throw new Error('The sculpt must form a closed surface. Euler ' + euler + ', irregular edge locations ' + JSON.stringify(pinches));
}

const stride = 18;
const packed = Buffer.alloc(vertices.length * stride + triangles.length * 2);
for (const [i, vertex] of vertices.entries()) {
  const offset = i * stride;
  for (let axis = 0; axis < 3; axis++) {
    packed.writeInt16LE(Math.round(vertex.position[axis] * 256), offset + axis * 2);
    packed.writeInt8(Math.round(vertex.normal[axis] * 127), offset + 6 + axis);
  }
  packed[offset + 9] = Math.round(vertex.ao * 255);
  for (let j = 0; j < 4; j++) {
    packed[offset + 10 + j] = vertex.joints[j];
    packed[offset + 14 + j] = vertex.weights[j];
  }
}
triangles.forEach((index, i) => packed.writeUInt16LE(index, vertices.length * stride + i * 2));
const metadata = { stride, vertexCount: vertices.length, indexCount: triangles.length, boneCount, eye, neck, limbs };
const payload = packed.toString('base64url').match(/.{1,112}/g).map(line => `  '${line}'`).join(' +\n');
const asset = fileURLToPath(new URL('../assets/rabbit/hero-mesh.js', import.meta.url));
fs.writeFileSync(asset, `// Generated by tools/build-rabbit-hero.mjs.\nconst HERO_MESH = ${JSON.stringify(metadata, null, 2)};\nHERO_MESH.data =\n${payload};\n`);
if (process.argv[2]) {
  const obj = vertices.map(vertex => 'v ' + vertex.position.join(' ')).join('\n');
  const faces = Array.from({ length: triangles.length / 3 }, (_, i) => 'f ' + triangles.slice(i * 3, i * 3 + 3).map(index => index + 1).join(' '));
  fs.writeFileSync(process.argv[2], `${obj}\n${faces.join('\n')}\n`);
}
console.log(`${vertices.length} vertices, ${triangles.length / 3} triangles, ${boneCount} bones, ${packed.length} packed bytes`);
