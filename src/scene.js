import * as T from 'three'
import { MeshoptDecoder } from 'meshoptimizer/decoder'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { landscape } from './scenery'
import { actors } from './people'
import { places } from './town'

const clamp = T.MathUtils.clamp,
  V = T.Vector3
export async function initScene(container, api, signal = new AbortController().signal) {
  // The live map remains interactive while the mesh downloads and shaders compile.
  signal.throwIfAborted()
  const fetchMesh = async (path) => {
    const res = await fetch(path, { signal, priority: 'high' })
    if (!res.ok) throw Error('Model unavailable (' + res.status + ')')
    return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await res.arrayBuffer(), '/')
  }
  const glb = await fetchMesh('/fast/town.glb').catch((err) => {
    signal.throwIfAborted()
    console.warn('Trying the uncompressed model', err)
    return fetchMesh('/town.glb')
  })
  signal.throwIfAborted()
  let stopped = false,
    drawn = null
  api.loaded = false
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  const canvas = renderer.domElement

  const gl = renderer.getContext()
  const ext = gl.getExtension('WEBGL_debug_renderer_info')
  const software = ext && /swiftshader|llvmpipe/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(35, 1, 0.2, 245)
  const dispose = () => {
    if (stopped) return
    stopped = true
    window.removeEventListener('resize', resize)
    canvas.removeEventListener('webglcontextlost', lost)
    const resources = new Set()
    scene.traverse((ob) => {
      if (ob.geometry) resources.add(ob.geometry)
      if (ob.material) {
        resources.add(ob.material)
        if (ob.material.map) resources.add(ob.material.map)
      }
      if (ob.isInstancedMesh) resources.add(ob)
    })
    for (const res of resources) res.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    canvas.remove()
  }
  function lost(e) {
    e.preventDefault()
    api.fail?.(Error('Graphics context lost'))
  }
  signal.addEventListener('abort', dispose, { once: true })
  canvas.addEventListener('webglcontextlost', lost)
  const sky = (scene.background = new T.Color(0xdde0d4))
  scene.fog = new T.FogExp2(sky, 0.0031)
  const sun = new T.DirectionalLight(0xffebc3, 2.5),
    hemi = new T.HemisphereLight(0xe5f2ff, 0xffdfca, 1.52)
  scene.add(sun, hemi)
  sun.castShadow = true
  const sh = sun.shadow
  sh.mapSize.set(2048, 2048)
  Object.assign(sh.camera, { left: -44, right: 44, bottom: -44, top: 44, near: 1, far: 150 })
  sh.camera.updateProjectionMatrix()
  sh.bias = -0.00023
  sh.normalBias = 0.036
  sh.radius = 2
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  const tex = new T.TextureLoader()
  const fallbackColors = {
    asphalt_02: 0x424748,
    grass_ground: 0x739244,
    concrete_pavement: 0xbcb6ae,
    cobblestone_floor_08: 0xc0b6a3,
    red_brick_03: 0x9c5035,
    brown_brick_02: 0x835541,
    dark_brick_wall: 0x454043,
    grey_roof_tiles: 0x57585b,
    clay_roof_tiles_02: 0xb5613e,
    grey_plaster_02: 0x968f87,
    white_stucco_02: 0xded6ca,
  }
  const textures = []
  const mats = {}
  for (const ob of glb.scene.children) {
    const k = ob.name
    const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
    if (k in fallbackColors) {
      mat.color.setHex(fallbackColors[k])
      // No texture is on the critical path. A failed image keeps its matching base color.
      textures.push(
        tex
          .loadAsync('/fast/' + k + '.jpg')
          .then((map) => {
            if (stopped) {
              map.dispose()
              return
            }
            map.wrapS = map.wrapT = T.RepeatWrapping
            map.colorSpace = T.SRGBColorSpace
            map.anisotropy = software ? 1 : 4
            mat.map = map
            mat.color.setScalar(k === 'grass_ground' ? 3.24 : k === 'asphalt_02' ? 1.09 : 1.72)
            mat.needsUpdate = true
            drawn = null
            renderer.shadowMap.needsUpdate = true
          })
          .catch(() => console.warn('Using base color for', k))
      )
    }
    mat.shadowSide = T.FrontSide
    if (k === 'glass') {
      mat.color.setScalar(0.85)
      // Give each pane a different amount of light instead of illuminating entire facades.
      const pos = ob.geometry.attributes.position,
        light = new Float32Array(pos.count)
      for (let i = 0; i < pos.count; i++) {
        const x = Math.round(pos.getX(i) * 0.39),
          y = Math.round(pos.getY(i) * 0.3),
          z = Math.round(pos.getZ(i) * 0.39)
        const value = Math.sin(x * 13.97 + y * 6.5 + z * 2.6)
        light[i] = value < -0.25 ? 0.015 : 0.44 + 0.49 * Math.abs(value)
      }
      ob.geometry.setAttribute('lit', new T.BufferAttribute(light, 1))
      mat.onBeforeCompile = (shader) => {
        shader.vertexShader =
          'attribute float lit; varying float lightLevel;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\nlightLevel = lit;'
          )
        shader.fragmentShader =
          'varying float lightLevel;\n' +
          shader.fragmentShader.replace(
            '#include <emissivemap_fragment>',
            '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= smoothstep(0.16,0.72,lightLevel);'
          )
      }
    }
    ob.material = mat
    ob.castShadow = ob.receiveShadow = true
    mats[k] = mat
  }
  if (api.bake) await Promise.all(textures)
  scene.add(glb.scene)
  const details = landscape(scene),
    people = actors(scene)
  const base = () =>
    api.bake
      ? { x: 0, z: 0, r: 87, alt: 1.07, az: 0.36 }
      : {
          x: innerWidth > 850 ? 3.3 : -1.3,
          z: -4.5,
          r: innerWidth < 700 ? 59 : 61,
          az: 0.555,
          alt: 0.755,
        }
  let target = base(),
    view = { ...target }
  let w,
    h,
    lastTime = 0,
    lastLight = -1,
    seconds = 0
  function resize() {
    w = container.clientWidth
    h = container.clientHeight
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(software ? 1 : 1.7, devicePixelRatio))
    renderer.setSize(w, h)
  }
  resize()
  window.addEventListener('resize', resize)
  const city = Object.entries(places).map(([k, [, , x, z, d]]) => {
    if (d === undefined) return { k, x, z, y: 2.2 }
    let a = (d * Math.PI) / 2
    const center = new V(x + Math.sin(a) * -5, 4.5, z + Math.cos(a) * -5)
    return {
      k,
      x: x + Math.sin(a),
      z: z + Math.cos(a),
      y: 5.7,
      box: new T.Box3().setFromCenterAndSize(center, new V(d % 2 ? 10 : 11.88, 10, d % 2 ? 12.8 : 10)),
    }
  })
  const ray = new T.Raycaster()
  let dots = []
  const pointers = new Map()
  let down, dragged, pinch
  const gap = () => {
    const [a, b] = [...pointers.values()]
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
  }
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onpointerdown = (e) => {
    pointers.set(e.pointerId, e)
    down = e
    dragged = false
    canvas.setPointerCapture(e.pointerId)
    if (pointers.size === 2) {
      pinch = gap()
      dragged = true
    }
  }
  canvas.onpointermove = (e) => {
    if (!pointers.has(e.pointerId)) return
    const old = pointers.get(e.pointerId)
    pointers.set(e.pointerId, e)
    const dx = e.clientX - old.clientX,
      dy = e.clientY - old.clientY
    if (pointers.size === 2) {
      const d = gap()
      target.r = clamp((target.r * pinch) / d, 10, 97)
      pinch = d
      target.az -= dx * 0.003
      return
    }
    if (!dragged && Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < 3) return
    dragged = true
    if (e.buttons === 2 || e.shiftKey) {
      target.az -= dx * 0.006
      target.alt = clamp(target.alt + dy * 0.005, 0.32, 1.29)
    } else {
      api.unfollow()
      const f = (target.r * 0.64) / h,
        c = Math.cos(target.az),
        s = Math.sin(target.az)
      target.x = clamp(target.x - (dx * c + (dy * s) / Math.sin(target.alt)) * f, -26, 26)
      target.z = clamp(target.z + (dx * s - (dy * c) / Math.sin(target.alt)) * f, -26, 26)
    }
  }
  canvas.onpointercancel = (e) => pointers.delete(e.pointerId)
  canvas.onpointerup = (e) => {
    pointers.delete(e.pointerId)
    if (dragged || e.button !== 0 || pointers.size) return
    const x = e.clientX,
      y = e.clientY
    const human = dots.filter(Boolean).find((p) => Math.abs(p.x - x) < 12 && Math.abs(p.y - y) < 23)
    if (human) {
      api.person(human.id)
      return
    }
    ray.setFromCamera(new T.Vector2((x / w) * 2 - 1, 1 - (y / h) * 2), camera)
    let best = Infinity,
      place = null
    for (let item of city) {
      let pt = item.box && ray.ray.intersectBox(item.box, new V())
      if (pt && pt.distanceTo(camera.position) < best) {
        best = pt.distanceTo(camera.position)
        place = item.k
      }
    }
    const pt = ray.ray.intersectPlane(new T.Plane(new V(0, 1, 0), 0), new V())
    if (pt && Math.abs(pt.x) < 14 && Math.abs(pt.z) < 12 && pt.distanceTo(camera.position) < best)
      place = pt.length() < 3 ? 'square' : 'park'
    if (place) api.location(place)
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    target.r = clamp(target.r * Math.exp(e.deltaY * 0.0011), 10, 97)
  }
  api.command = (key, arg) => {
    if (key === 'reset') {
      target = base()
      api.unfollow()
    }
    if (key === 'zoom') target.r = clamp(target.r * arg, 10, 97)
    if (key === 'rotate') target.az += (arg * Math.PI) / 4
    if (key === 'follow') {
      api.lastPlace = null
      target.r = 18
      target.alt = 0.72
    }
    if (key === 'focus') {
      const [, , x, z, d] = places[arg]
      target = { x, z, alt: 0.52, az: d !== undefined ? (d * Math.PI) / 2 + 0.2 : 0.65, r: 24 }
    }
  }
  const project = (x, y, z) => {
    const pt = new V(x, y, z).project(camera)
    return { x: ((pt.x + 1) * w) / 2, y: ((1 - pt.y) * h) / 2, behind: pt.z > 1 || pt.z < 0 }
  }
  const markers = new Map()
  let blocked = []
  const findEl = (id) => {
    if (!markers.get(id)?.isConnected) markers.set(id, document.getElementById(id))
    return markers.get(id)
  }
  function marker(id, pt, visible) {
    const el = findEl(id)
    if (!el) return
    if (
      !visible ||
      !pt ||
      blocked.some(
        (rect) =>
          pt.x + 48 > rect.left && pt.x - 48 < rect.right && pt.y > rect.top && pt.y - 28 < rect.bottom
      ) ||
      pt.behind ||
      pt.x < 20 ||
      pt.y < 30 ||
      pt.x > w - 20 ||
      pt.y > h - 15
    ) {
      el.style.display = 'none'
      return
    }
    el.style.display = 'flex'
    el.style.transform =
      'translate3d(' + pt.x.toFixed(1) + 'px,' + pt.y.toFixed(1) + 'px,0) translate(-50%,-100%)'
  }
  function frame(now) {
    if (stopped) return
    try {
      draw(now)
    } catch (e) {
      if (api.fail) api.fail(e)
      else throw e
      return
    }
    requestAnimationFrame(frame)
  }
  function draw(now) {
    const world = api.world
    if (!world || document.hidden || now - lastTime < (software ? 50 : 16)) return
    const dt = Math.min((now - lastTime) * 0.001, 0.24)
    lastTime = now
    const t =
      world.time +
      world.frac +
      Math.min(1.5, (performance.now() - api.stamp) * 0.001) * world.speed * world.minutesPerSecond
    seconds += dt * world.speed
    const pos = people(world, t, seconds, dt)
    if (api.follow != null) {
      let id = api.follow,
        pt = pos[id] || [places[world.people[id].at][2], 0, places[world.people[id].at][3]]
      target.x = pt[0]
      target.z = pt[2]
      let loc = places[world.people[id].at]
      if (!world.people[id].trip && loc[4] !== undefined && api.lastPlace !== loc) {
        let a = (loc[4] * Math.PI) / 2 + 0.24
        target.az += Math.atan2(Math.sin(a - target.az), Math.cos(a - target.az))
        api.lastPlace = loc
      }
      if (world.people[id].trip) api.lastPlace = null
    }
    for (let k in view) view[k] = T.MathUtils.lerp(view[k], target[k], 1 - Math.exp(-dt * 8))
    let { r, az, alt, x, z } = view
    const s = r * Math.cos(alt)
    camera.position.set(x + s * Math.sin(az), r * Math.sin(alt) + 1, z + s * Math.cos(az))
    camera.lookAt(x, 1, z)
    camera.updateMatrixWorld()
    let hour = (t % 1440) / 60,
      light = clamp(Math.min((hour - 5.1) / 2, (20.3 - hour) / 2), 0, 1)
    const night = 1 - light
    if (Math.abs(hour - lastLight) > 0.11) {
      lastLight = hour
      sun.position.set(-45 + Math.max(0, hour - 11) * 10, 37 + Math.cos((hour - 12) * 0.32) * 11, 31)
      renderer.shadowMap.needsUpdate = true
    }
    const warm = clamp(Math.abs(hour - 12) / 7, 0, 1)
    sun.color
      .set(0xfff4e4)
      .lerp(new T.Color(0xffc586), warm ** 2)
      .lerp(new T.Color(0x9cbdff), night)
    sun.intensity = 0.53 + light * 2.73
    hemi.color.set(0xd6e7ff).lerp(new T.Color(0x93b7fe), night)
    hemi.groundColor.set(0xffeadd).lerp(new T.Color(0x69758b), night)
    hemi.intensity = 0.69 + light * 0.66
    sky.set(0xeedebe).lerp(new T.Color(0x182345), night)
    scene.fog.color.copy(sky)
    mats.lamp.emissive.set(0xffcd7b).multiplyScalar(0.06 + night * 1.8)
    mats.glass.emissive.set(0xffad54).multiplyScalar(0.016 + night * 0.64)
    details(seconds, night, pos)
    blocked = [...document.querySelectorAll('.feed,.panel,.stats,nav,.brand,.time')].map((el) =>
      el.getBoundingClientRect()
    )
    const busy = []
    const open = (pt, width, height) =>
      !busy.some((b) => Math.abs(b.x - pt.x) < width && Math.abs(b.y - pt.y) < height)
    for (let site of city) {
      let pt = project(site.x, site.y, site.z)
      let show =
        pt.y > (w < 820 ? 150 : 105) &&
        pt.x < w - 56 &&
        pt.x > 56 &&
        api.labels &&
        site.k !== 'square' &&
        (site.box || site.k === 'park') &&
        (!site.k.match(/^h\d/) || r < 40) &&
        open(pt, 122, 40)
      marker('site-' + site.k, pt, show)
      if (show) busy.push(pt)
    }
    dots = pos.map((v, id) => {
      if (!v) {
        marker('name-' + id, null, false)
        return null
      }
      const pt = project(v[0], v[1] + 2.12, v[2])
      let q = world.people[id],
        show =
          api.follow === id ||
          (pt.y > (w < 820 ? 145 : 97) &&
            api.labels &&
            open(pt, 88, 39) &&
            (q.trip || ['square', 'park'].includes(q.at) || r < 34 || id === 1 || id === 5 || id === 6))
      marker('name-' + id, pt, show)
      if (show) busy.push(pt)
      return { ...project(v[0], v[1] + 1, v[2]), id }
    })
    const key = [w, h, r, az, alt, x, z, world.time, world.speed].map((v) => v.toFixed(3)).join('/')
    if (world.speed || drawn !== key) {
      renderer.render(scene, camera)
      drawn = key
    }
    if (!api.loaded) {
      if (gl.isContextLost()) throw Error('WebGL unavailable')
      container.prepend(canvas)
      api.loaded = true
      api.ready()
    }
  }
  requestAnimationFrame(frame)
  return dispose
}
