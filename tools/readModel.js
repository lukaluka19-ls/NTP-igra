// Reads a rigged .glb and returns its body mesh in the rest pose.

import { readFileSync } from 'node:fs';

const COMPONENTS = {
  5121: { size: 1, method: 'readUInt8', max: 255 },
  5123: { size: 2, method: 'readUInt16LE', max: 65535 },
  5125: { size: 4, method: 'readUInt32LE', max: 4294967295 },
  5126: { size: 4, method: 'readFloatLE', max: 1 },
};
const WIDTHS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

function splitChunks(path) {
  const file = readFileSync(path);
  const jsonLength = file.readUInt32LE(12);
  const gltf = JSON.parse(file.toString('utf8', 20, 20 + jsonLength));
  return { gltf, binary: file.subarray(20 + jsonLength + 8) };
}

function readAccessor({ gltf, binary }, index) {
  const accessor = gltf.accessors[index];
  const view = gltf.bufferViews[accessor.bufferView];
  const { size, method, max } = COMPONENTS[accessor.componentType];
  const width = WIDTHS[accessor.type];
  const stride = view.byteStride || size * width;
  const start = (view.byteOffset || 0) + (accessor.byteOffset || 0);
  const readValue = offset => (accessor.normalized ? binary[method](offset) / max : binary[method](offset));
  return Array.from({ length: accessor.count }, (_, i) =>
    Array.from({ length: width }, (_, c) => readValue(start + i * stride + c * size)));
}

// matrices are column major, as in glTF
function multiply(a, b) {
  return Array.from({ length: 16 }, (_, i) => {
    const column = Math.floor(i / 4), row = i % 4;
    return a[row] * b[column * 4] + a[4 + row] * b[column * 4 + 1] + a[8 + row] * b[column * 4 + 2] + a[12 + row] * b[column * 4 + 3];
  });
}

function localMatrix(node) {
  if (node.matrix) return node.matrix;
  const [x, y, z, w] = node.rotation || [0, 0, 0, 1];
  const [sx, sy, sz] = node.scale || [1, 1, 1];
  const [tx, ty, tz] = node.translation || [0, 0, 0];
  return [
    (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0,
    tx, ty, tz, 1,
  ];
}

function placeNodes(gltf) {
  const worlds = [];
  function place(index, parent) {
    worlds[index] = multiply(parent, localMatrix(gltf.nodes[index]));
    for (const child of gltf.nodes[index].children || []) place(child, worlds[index]);
  }
  for (const root of gltf.scenes[gltf.scene || 0].nodes) place(root, IDENTITY);
  return worlds;
}

const transform = (m, p, w) => [0, 1, 2].map(row => m[row] * p[0] + m[4 + row] * p[1] + m[8 + row] * p[2] + m[12 + row] * w);

function normalize(vector) {
  const length = Math.hypot(...vector) || 1;
  return vector.map(value => value / length);
}

export function readModel(path, meshNodeName) {
  const model = splitChunks(path);
  const { gltf } = model;
  const meshNode = gltf.nodes.find(node => node.name === meshNodeName);
  if (!meshNode) throw new Error(`${path} has no node called ${meshNodeName}`);

  const skin = gltf.skins[meshNode.skin];
  const worlds = placeNodes(gltf);
  const inverseBinds = readAccessor(model, skin.inverseBindMatrices);
  const skinMatrices = skin.joints.map((node, i) => multiply(worlds[node], inverseBinds[i]));
  const boneNames = skin.joints.map(node => gltf.nodes[node].name);

  const primitive = gltf.meshes[meshNode.mesh].primitives[0];
  const positions = readAccessor(model, primitive.attributes.POSITION);
  const normals = readAccessor(model, primitive.attributes.NORMAL);
  const joints = readAccessor(model, primitive.attributes.JOINTS_0);
  const weights = readAccessor(model, primitive.attributes.WEIGHTS_0);
  const indices = readAccessor(model, primitive.indices).map(([index]) => index);

  function skinVector(vector, vertex, w) {
    const moved = joints[vertex].map(joint => transform(skinMatrices[joint], vector, w));
    return [0, 1, 2].map(axis => moved.reduce((sum, point, k) => sum + point[axis] * weights[vertex][k], 0));
  }

  return {
    vertices: positions.map((position, i) => ({ position: skinVector(position, i, 1), normal: normalize(skinVector(normals[i], i, 0)) })),
    triangles: Array.from({ length: indices.length / 3 }, (_, i) => indices.slice(i * 3, i * 3 + 3)),
    weldKeys: positions.map(position => position.map(value => value.toFixed(4)).join()),
    weightFor: (vertex, bones) => joints[vertex].reduce((sum, joint, k) => sum + (bones.includes(boneNames[joint]) ? weights[vertex][k] : 0), 0),
    jointPosition: name => worlds[skin.joints[boneNames.indexOf(name)]].slice(12, 15),
  };
}
