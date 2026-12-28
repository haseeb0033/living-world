import * as T from 'three'
import { profiles, positionAt, spot } from './town'

const skin = ['#f2c09b', '#cf936c', '#a86242', '#75402b'],
  hair = ['#211918', '#44271a', '#69402a', '#a04b29', '#d8b274', '#72716d'],
  cloth = ['#d8675e', '#e3ddc6', '#416b99', '#4a7754', '#edac36', '#996790', '#f1f0ec']
export function coordinates(p, t) {
  if (p.trip) return positionAt(p.trip, t)
  return spot(p.at, p.id)
}
export function actors(scene) {
  const temp = new T.Object3D(),
    matrix = new T.Matrix4()
  const mesh = new T.InstancedMesh(new T.SphereGeometry(1, 9, 7), new T.MeshLambertMaterial(), 760)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled = false
  scene.add(mesh)
  mesh.setColorAt(0, new T.Color())
  const shade = new T.InstancedMesh(
    new T.CircleGeometry(0.66, 14),
    new T.MeshBasicMaterial({ color: 0x221712, transparent: true, opacity: 0.31, depthWrite: false }),
    20
  )
  shade.frustumCulled = false
  scene.add(shade)
  const people = profiles.map((_, i) => ({ yaw: i * 3, x: null, z: null }))
  const jacket = new T.InstancedMesh(
    new T.LatheGeometry(
      [
        [0, 0.843],
        [0.188, 0.844],
        [0.196, 0.867],
        [0.18, 1.052],
        [0.203, 1.22],
        [0.22, 1.339],
        [0.19, 1.398],
        [0.092, 1.44],
        [0.078, 1.458],
        [0, 1.45],
      ].map(([x, y]) => new T.Vector2(x, y)),
      14
    ),
    mesh.material,
    20
  )
  jacket.frustumCulled = false
  scene.add(jacket)
  jacket.setColorAt(0, new T.Color())
  const worldMatrix = new T.Matrix4()
  let n = 0
  function oval(x, y, z, w, h, d, c, tilt = 0, roll = 0) {
    temp.position.set(x, y, z)
    temp.rotation.set(tilt, 0, roll)
    temp.scale.set(w, h, d)
    temp.updateMatrix()
    mesh.setMatrixAt(n, worldMatrix.multiplyMatrices(matrix, temp.matrix))
    mesh.setColorAt(n++, new T.Color(c))
  }
  return (world, time, sec, dt) => {
    n = 0
    const out = []
    for (const p of world.people) {
      let i = p.id,
        a = people[i]
      const [, , , color, hairIdx, shirt, style] = profiles[i]
      const face = skin[color],
        cut = hair[hairIdx],
        top = cloth[shirt],
        pants = ['#2c3843', '#463b38', '#444d5c', '#37333c'][i % 4]
      let [x, z] = coordinates(p, time)
      const next = coordinates(p, time + 0.1)
      const walking = p.trip && time < p.trip.end
      if (walking) {
        a.yaw = Math.atan2(next[0] - x, next[1] - z)
        x += 0.18 * Math.cos(a.yaw)
        z -= 0.18 * Math.sin(a.yaw)
      } else if (p.at === 'square') a.yaw = Math.atan2(-x, -z)
      else a.yaw = i * 2.39 + Math.sin(sec * 0.8 + i) * 0.2
      let blend =
        a.x === null || Math.hypot(x - a.x, z - a.z) > 7 || world.speed === 0 ? 1 : Math.min(1, dt * 8)
      a.x = (a.x ?? x) * (1 - blend) + x * blend
      a.z = (a.z ?? z) * (1 - blend) + z * blend
      x = a.x
      z = a.z
      if (!p.alive || p.action === 'Sleeping') {
        out.push(null)
        jacket.setMatrixAt(i, new T.Matrix4().makeScale(0, 0, 0))
        shade.setMatrixAt(i, new T.Matrix4().makeScale(0, 0, 0))
        continue
      }
      const y =
        (Math.abs(x) > 14 && Math.abs(x) < 20 && Math.abs(z) < 18) ||
        (Math.abs(z) > 12 && Math.abs(z) < 18 && Math.abs(x) < 20)
          ? -0.173
          : 0.023
      out.push([x, y, z])
      temp.rotation.set(-Math.PI / 2, 0, 0)
      temp.position.set(x, y + 0.026, z)
      temp.scale.set(0.9, 0.54, 1)
      temp.updateMatrix()
      shade.setMatrixAt(i, temp.matrix)
      const female = [1, 3, 4, 5].includes(style)
      const height = (female ? 0.995 : 1.045) + (i % 4) * 0.012
      let phase = walking ? Math.sin(sec * 6.45 + i) : 0,
        bounce = walking ? 0.052 * Math.abs(phase) : 0.01 * Math.sin(sec * 1.2 + i)
      matrix
        .makeRotationY(a.yaw)
        .scale(new T.Vector3(height, height, height))
        .setPosition(x, y + bounce, z)
      jacket.setMatrixAt(
        i,
        worldMatrix.copy(matrix).scale(new T.Vector3(female ? 0.96 : 1.08, 1, 0.686))
      )
      jacket.setColorAt(i, new T.Color(top))
      oval(0, 1.425, 0, 0.114, 0.038, 0.119, top)
      for (let j = 0; j < 4; j++)
        oval(0, 1.355 - 0.12 * j, 0.144 - 0.006 * j, 0.009, 0.008, 0.011, '#f1d8ba')
      oval(0, 0.91, 0, 0.2, 0.184, 0.141, pants)
      oval(0, 1.48, 0, 0.085, 0.129, 0.079, face)
      oval(0, 1.635, 0.009, 0.125, 0.166, 0.139, face)
      oval(0, 1.561, 0.059, 0.096, 0.088, 0.098, face)
      oval(0, 1.556, 0.154, 0.036, 0.007, 0.006, '#9b5547')
      oval(0, 1.725, -0.025, 0.145, 0.13, 0.155, cut)
      oval(0, 1.63, -0.088, 0.144, 0.171, 0.112, cut)
      oval(0, 1.619, 0.14, 0.025, 0.034, 0.026, face)
      if (style === 1 || style === 3)
        oval(0, 1.511, -0.121, 0.174, style === 3 ? 0.145 : 0.268, 0.1, cut)
      if (style === 4 || style === 5)
        oval(0, style === 4 ? 1.52 : 1.84, -0.154, 0.108, style === 4 ? 0.197 : 0.11, 0.101, cut)
      if (style === 2) oval(0, 1.542, 0.054, 0.116, 0.083, 0.103, cut)
      for (const s of [-1, 1]) {
        const u = s * phase
        oval(s * 0.049, 1.648, 0.137, 0.016, 0.011, 0.01, '#31211a')
        oval(s * 0.049, 1.679, 0.132, 0.026, 0.007, 0.006, cut)
        oval(s * 0.124, 1.616, 0.002, 0.018, 0.04, 0.022, face)
        if (style === 1 || style === 3) oval(s * 0.131, 1.585, -0.04, 0.043, 0.195, 0.087, cut, 0.22)
        if (i === 3 || i === 11) oval(s * 0.053, 1.646, 0.144, 0.046, 0.034, 0.005, '#392f30')
        oval(s * 0.097, 0.667, u * 0.096, 0.104, 0.283, 0.114, pants, -u * 0.435)
        oval(s * 0.102, 0.296, u * 0.251 - 0.036, 0.081, 0.277, 0.087, pants, -u * 0.25 + 0.163)
        oval(s * 0.105, 0.081, u * 0.303 - 0.017, 0.081, 0.073, 0.155, '#282426')
        oval(s * 0.105, 0.041, u * 0.303 - 0.016, 0.083, 0.031, 0.157, '#b3a99c')
        oval(s * 0.226, 1.21, -u * 0.086, 0.078, 0.204, 0.089, top, u * 0.45, s * 0.121)
        oval(s * 0.244, 0.952, -u * 0.217 + 0.044, 0.058, 0.164, 0.063, top, u * 0.41 - 0.31)
        oval(s * 0.241, 0.807, -u * 0.275 + 0.099, 0.053, 0.091, 0.058, face)
      }
      if (i % 3 === 0) oval(0, 1.156, -0.165, 0.174, 0.254, 0.094, '#7e4e31')
    }
    jacket.instanceMatrix.needsUpdate = true
    jacket.instanceColor.needsUpdate = true
    mesh.count = n
    mesh.instanceMatrix.needsUpdate = true
    mesh.instanceColor.needsUpdate = true
    shade.instanceMatrix.needsUpdate = true
    return out
  }
}
