import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { places } from './town'
import lamps from './lamps.json'

const V = T.Vector3,
  C = T.Color,
  PI = Math.PI
let seed = 84
const r = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
function canvasMap(size, draw, h = size) {
  const el = document.createElement('canvas')
  el.width = size
  el.height = h
  draw(el.getContext('2d'), size)
  const t = new T.CanvasTexture(el)
  t.colorSpace = T.SRGBColorSpace
  return t
}
const lambert = (props) => new T.MeshLambertMaterial(props)
function batch(scene, geo, array, material, shadows = true) {
  const mesh = new T.InstancedMesh(geo, material, array.length)
  const obj = new T.Object3D()
  array.forEach(([x, y, z, w, h, d, c, a = 0, b = 0, f = 0, q], i) => {
    obj.position.set(x, y, z)
    obj.scale.set(w, h, d)
    obj.rotation.set(a, b, f, 'YXZ')
    if (q) obj.quaternion.copy(q)
    obj.updateMatrix()
    mesh.setMatrixAt(i, obj.matrix)
    mesh.setColorAt(i, new C(c))
  })
  mesh.castShadow = shadows
  mesh.receiveShadow = true
  scene.add(mesh)
  return mesh
}
export function landscape(scene) {
  seed = 42
  const branches = [],
    clusters = [],
    shadows = [],
    petals = [],
    hedges = []
  const shadowMap = canvasMap(64, (ctx) => {
    let g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, '#000b')
    g.addColorStop(0.46, '#0005')
    g.addColorStop(1, '#0000')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 64, 64)
  })
  const shadow = (x, y, z, w, d) => shadows.push([x, y, z, w, d, 1, 0x151319, -PI / 2])
  function limb(a, b, w) {
    const c = a.clone().lerp(b, 0.5)
    branches.push([
      ...c.toArray(),
      w,
      a.distanceTo(b),
      w,
      '#604635',
      0,
      0,
      0,
      new T.Quaternion().setFromUnitVectors(new V(0, 1, 0), b.clone().sub(a).normalize()),
    ])
  }
  const foliage = canvasMap(256, (ctx) => {
    for (let i = 0; i < 95; i++) {
      const a = r() * PI * 2,
        b = Math.sqrt(r()) * 106,
        x = 128 + Math.sin(a) * b,
        y = 128 + Math.cos(a) * b
      ctx.strokeStyle = '#54543e'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(128, 128)
      ctx.lineTo(x, y)
      ctx.stroke()
      for (let j = 0; j < 14; j++) {
        let l = 34 + r() * 48 + (0.5 - y / 256) * 22
        ctx.fillStyle = 'hsl(' + (60 + r() * 25) + ',' + (32 + r() * 23) + '%,' + l + '%)'
        ctx.beginPath()
        ctx.ellipse(
          x + r() * 24 - 12,
          y + r() * 24 - 12,
          r() * 5 + 3,
          r() * 3 + 1.8,
          r() * PI,
          0,
          PI * 2
        )
        ctx.fill()
      }
    }
  })
  function tree(x, z, h, near = true) {
    const tint = new C(
      ['#94b35e', '#729c56', '#adc057', '#608953', '#98af59', '#c3b451'][Math.floor(r() * 6)]
    )
    const base = new V(x, 0, z),
      mid = new V(x + 0.15 * r(), h * 0.4, z + 0.13)
    limb(base, mid, 0.037 * h)
    shadow(x, 0.146, z, h * 0.72, h * 0.72)
    const m = near ? 10 : 6
    for (let i = 0; i < m; i++) {
      const a = i * 2.399,
        sz = h * (0.19 + 0.1 * r()) * Math.sqrt(1 - i / m)
      const p = new V(
        x + Math.cos(a) * sz,
        h * (0.49 + (i / m) * 0.34 + r() * 0.14),
        z + Math.sin(a) * sz
      )
      limb(mid.clone().lerp(base, r() * 0.3), p, 0.013 * h)
      for (let j = 0; j < (near ? 8 : 4); j++) {
        const w = h * (0.29 + r() * 0.24),
          d = p.clone().add(new V(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(h * 0.24))
        const c = tint.clone().multiplyScalar(0.48 + (d.y / h - 0.4) * 1.78 + r() * 0.6)
        clusters.push([d.x, d.y, d.z, w, w * 0.95, w, c, r() * PI, r() * PI, r() * PI])
      }
    }
  }
  for (let s of [-1, 1]) {
    for (let b of [-1, 1]) {
      tree(s * 9.25, b * 6.26, 6.1 + r() * 2.4)
      tree(s * 5.32, b * 6.15, 4.3 + r() * 1.32)
      for (let j = 0; j < 20; j++) {
        let x = s * (3.6 + j * 0.391),
          z = b * (8.14 + r() * 0.21)
        hedges.push([
          x,
          0.4,
          z,
          0.47,
          0.34 + r() * 0.25,
          0.48,
          '#' + ['4e742e', '678630', '395d24', '799540'][j % 4],
        ])
        clusters.push([x, 0.59, z, 1.46, 1.47, 1.37, '#7fa050', r() * 3, r() * 3, r() * 3])
        for (let ii = 0; ii < 3; ii++)
          petals.push([
            x + r() * 0.45,
            0.3 + r() * 0.36,
            z - 0.52 * b,
            0.108,
            0.114,
            0.106,
            ['#dc515b', '#db8c37', '#f4e9d8'][Math.floor(j / 3) % 3],
          ])
      }
      shadow(s * 7.4, 0.14, b * 8, 11, 2)
      tree(s * 19.8, b * 19.62, 8.1)
      tree(s * 21, b * 6.4, 6.7)
      tree(s * 6.05, b * 20.32, 5.6)
    }
    for (let j = -5; j <= 5; j++) {
      tree(s * (36 + r() * 2), j * 6, 7 + r() * 6, false)
      tree(j * 6, s * (34 + r() * 2), 7 + r() * 6, false)
    }
  }
  for (const [k, [, , x, z, d]] of Object.entries(places))
    if (d !== undefined) shadow(x, 0.023, z, d % 2 ? 5 : 18, d % 2 ? 18 : 5)
  shadow(0, 0.032, 0, 7, 7)
  batch(scene, new T.CylinderGeometry(0.48, 1, 1, 6), branches, lambert())
  batch(
    scene,
    new T.PlaneGeometry(1, 1),
    clusters,
    lambert({ map: foliage, side: T.DoubleSide, alphaTest: 0.46, emissive: 0x081504 })
  )
  batch(scene, new T.IcosahedronGeometry(1, 1), hedges, lambert())
  batch(scene, new T.IcosahedronGeometry(1), petals, lambert())
  batch(
    scene,
    new T.PlaneGeometry(1, 1),
    shadows,
    new T.MeshBasicMaterial({ transparent: true, depthWrite: false, map: shadowMap }),
    false
  )
  // Individually lettered building fascias and dimensional brass lettering.
  const signs = {
    cafe: 'M O R N I N G   B R E W',
    market: 'G R E E N   B A S K E T',
    hospital: '✚   S T.   W I L L O W',
    wood: 'O A K   &   C O .',
    tech: 'B L U E B I R D   L A B S',
    brick: 'E M B E R   W O R K S',
    bank: 'W I L L O W   B A N K',
  }
  const lettering = []
  for (let k in signs) {
    const [, , x, z, d] = places[k],
      a = (d * PI) / 2
    const texture = canvasMap(
      1024,
      (ctx) => {
        ctx.fillStyle = '#fff1ce'
        ctx.font = 'bold 61px Georgia, serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(signs[k], 512, 51, k === 'bank' ? 340 : 960)
      },
      96
    )
    const mat = lambert({ map: texture, transparent: true, alphaTest: 0.15 })
    const sign = new T.Mesh(new T.PlaneGeometry(7.6, 0.7), mat)
    sign.position.set(x + Math.sin(a) * 0.39, 3.405, z + Math.cos(a) * 0.39)
    sign.rotation.y = a
    scene.add(sign)
    lettering.push(mat)
  }
  const glowTex = canvasMap(128, (ctx) => {
    let g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (let [i, c] of [
      [0, '#fff8d9'],
      [0.08, '#ffcf7bce'],
      [0.29, '#ffb14b55'],
      [0.6, '#ffbc421a'],
      [1, '#ffae3600'],
    ])
      g.addColorStop(i, c)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
  })
  const glowMat = new T.SpriteMaterial({ map: glowTex, blending: T.AdditiveBlending, depthWrite: false })
  const pools = []
  for (let [x, z] of lamps) {
    let sp = new T.Sprite(glowMat)
    sp.position.set(x, 3.85, z)
    sp.scale.set(6, 6, 1)
    scene.add(sp)
    pools.push([x, 0.044, z, 10, 10, 1, '#ffe1a3', -PI / 2])
  }
  const poolMat = new T.MeshBasicMaterial({
    map: glowTex,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  batch(scene, new T.PlaneGeometry(1, 1), pools, poolMat, false)
  const drops = new T.BufferGeometry(),
    buffer = new T.BufferAttribute(new Float32Array(3 * 380), 3)
  drops.setAttribute('position', buffer)
  const water = new T.Points(
    drops,
    new T.PointsMaterial({
      color: '#e9faff',
      size: 0.083,
      transparent: true,
      opacity: 0.77,
      depthWrite: false,
    })
  )
  water.frustumCulled = false
  scene.add(water)
  const cars = traffic(scene, shadowMap)
  return (seconds, night, people) => {
    glowMat.opacity = night
    poolMat.opacity = night * 0.96
    for (const mat of lettering) mat.emissive.setScalar(0.13 * night)
    for (let i = 0; i < 380; i++) {
      const f = ((i / 380) * 13 + seconds * 0.93) % 1,
        a = Math.floor(i / 38) * 0.6283 + Math.sin(i * 321) * 0.055
      const l = i > 305 ? f * 0.67 : 0.98 + 0.98 * f
      buffer.setXYZ(
        i,
        Math.sin(a) * l,
        (i > 305 ? 3.01 + f * 2.9 - f * f * 4.3 : 2.063 + f * 0.69 - f * f * 2.14) +
          Math.cos(i * 6) * 0.064,
        Math.cos(a) * l
      )
    }
    buffer.needsUpdate = true
    cars(seconds, people)
  }
}
function traffic(scene, shadowMap) {
  const palette = ['#3b535c', '#b43d32', '#ebe8df', '#333939', '#b39b72', '#c1cace', '#356489']
  let cars = []
  const wheel = new T.CylinderGeometry(0.326, 0.326, 0.218, 12)
  const pieces = []
  function part(g, x, y, z, color, rot = 0) {
    const p = g.index ? g.toNonIndexed() : g.clone()
    p.rotateZ(rot)
    p.translate(x, y, z)
    const colors = []
    for (let i = 0; i < p.attributes.position.count; i++) colors.push(...new C(color).toArray())
    p.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    pieces.push(p)
  }
  const box = (x, y, z, w, h, d, c) => part(new T.BoxGeometry(w, h, d), x, y, z, c)
  for (let i of [-1, 1]) {
    for (let j of [-1, 1]) {
      part(wheel, 0.85 * i, 0.316, 1.34 * j, 0x191b1a, PI / 2)
      part(new T.CylinderGeometry(0.186, 0.186, 0.22, 10), 0.856 * i, 0.316, 1.34 * j, 0xa2a09b, PI / 2)
      box(i * 0.61, 0.68, j * 2.11, 0.44, 0.16, 0.09, j === 1 ? 0xfbf8de : 0xc93325)
    }
    box(i * 0.803, 1.07, 0.03, 0.13, 0.57, 0.114, 0x191a18)
    box(i * 0.89, 0.44, 0, 0.075, 0.13, 1.83, 0x191e25)
    for (let j of [-1, 1]) box(i * 0.897, 0.736, j * 0.55, 0.038, 0.046, 0.28, 0xa8acad)
    box(i * 0.943, 0.97, 0.65, 0.23, 0.14, 0.177, 0x161a20)
    box(0, 0.42, i * 2.08, 1.51, 0.145, 0.12, 0x252527)
    box(0, 0.56, i * 2.15, 0.42, 0.139, 0.033, 0xe9e6de)
  }
  const glass = new T.CylinderGeometry(1, 1, 1, 4).rotateY(PI / 4)
  const pts = glass.attributes.position
  for (let i = 0; i < pts.count; i++) {
    let up = pts.getY(i) > 0
    pts.setXYZ(
      i,
      pts.getX(i) * (up ? 0.99 : 1.23),
      pts.getY(i) * 0.57,
      pts.getZ(i) * (up ? 1.21 : 2.09) - 0.1
    )
  }
  glass.computeVertexNormals()
  part(glass, 0, 1.09, 0, 0x283a45)
  const base = mergeGeometries(pieces)
  const mat = lambert({ vertexColors: true })
  const sh = new T.MeshBasicMaterial({ transparent: true, map: shadowMap, depthWrite: false })
  const routes = [
    [18.6, 5, 1],
    [15.55, -7, -1],
    [-15.46, 3, 1],
    [-18.47, 7, -1],
    [-13.5, -8, 2],
    [16.5, 9, -2],
  ]
  routes.forEach(([lane, start, dir], i) => {
    const group = new T.Group()
    const g = new T.Mesh(base, mat)
    group.add(g)
    let body = lambert({ color: palette[i] })
    for (let [y, w, h, d, z] of [
      [0.613, 1.79, 0.537, 4.21, 0],
      [1.39, 1.442, 0.074, 1.82, -0.11],
    ]) {
      const piece = new T.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(0.175, h * 0.47)), body)
      piece.position.set(0, y, z)
      piece.receiveShadow = true
      group.add(piece)
    }
    const s = new T.Mesh(new T.PlaneGeometry(3.8, 7), sh)
    s.rotation.x = -PI / 2
    s.position.y = 0.024
    group.add(s)
    scene.add(group)
    group.rotation.y = Math.abs(dir) === 2 ? (dir * PI) / 4 : dir === 1 ? 0 : PI
    cars.push({
      group,
      lane,
      f: start,
      axis: Math.abs(dir) === 2 ? 0 : 2,
      sign: Math.sign(dir),
      speed: 3.65 + i * 0.18,
    })
  })
  let last = 0
  return (t, people) => {
    let dt = Math.min(1, t - last)
    last = t
    for (let car of cars) {
      const { axis, lane, group, sign, speed } = car,
        across = 2 - axis
      const ahead = (v) => (v - car.f) * sign
      const braking = people.some(
        (p) => p && Math.abs(p[across] - lane) < 2.53 && ahead(p[axis]) > 0 && ahead(p[axis]) < 4.75
      )
      const intersection = cars.some(
        (other) =>
          other.axis !== axis &&
          ahead(other.lane) > 0 &&
          ahead(other.lane) < 4.32 &&
          Math.abs(other.f - lane) < (axis === 0 ? 6 : 3.72)
      )
      car.f += braking || intersection ? 0 : sign * dt * speed
      if (car.f * sign > 59) car.f = -59 * sign
      group.position.set(axis === 0 ? car.f : lane, -0.18, axis === 0 ? lane : car.f)
    }
  }
}
