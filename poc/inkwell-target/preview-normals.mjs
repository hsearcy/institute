import ink from '../node_modules/@shapeshift-labs/ink-studio/index.js'
// readMesh omits normals. Ink Studio exports a single indexed creature
// primitive with tightly packed float attributes in the same vertex order.
export function previewNormals(file, positions) {
  const { document, binary } = ink.readGltfAsset(file).snapshot()
  const primitives = document.meshes.flatMap(mesh => mesh.primitives)
  if (primitives.length !== 1) return
  const accessor = document.accessors[primitives[0].attributes.NORMAL]
  if (accessor?.componentType !== 5126 || accessor.count * 3 !== positions.length) return
  const view = document.bufferViews[accessor.bufferView]
  if (view.byteStride && view.byteStride !== 12) return
  const offset = binary.byteOffset + (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0)
  return new Float32Array(binary.buffer, offset, positions.length)
}
