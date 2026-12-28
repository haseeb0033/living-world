import { reorder, quantize } from '@gltf-transform/functions'
import { NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression } from '@gltf-transform/extensions'
import { MeshoptEncoder } from 'meshoptimizer'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
fs.mkdirSync('public/fast', { recursive: true })
await MeshoptEncoder.ready
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const doc = await io.read('public/town.glb')
await doc.transform(
  reorder({ encoder: MeshoptEncoder }),
  quantize({
    quantizePosition: 16,
    quantizeTexcoord: 14,
    quantizeNormal: 10,
    quantizeColor: 8,
    pattern: /^(?!POSITION)/,
  })
)
doc
  .createExtension(EXTMeshoptCompression)
  .setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE })
await io.write('public/fast/town.glb', doc)
for (const filename of fs.readdirSync('public/surfaces')) {
  execFileSync('magick', [
    'public/surfaces/' + filename,
    '-strip',
    '-resize',
    '512x512',
    '-sampling-factor',
    '4:2:0',
    '-quality',
    '72',
    'public/fast/' + filename,
  ])
}
execFileSync('magick', [
  'public/portraits.png',
  '-strip',
  '-resize',
  '750x600',
  '-sampling-factor',
  '4:2:0',
  '-quality',
  '82',
  'public/fast/portraits.jpg',
])
