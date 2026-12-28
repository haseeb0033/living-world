import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { places, spot, positionAt, first } from './town'

// Project onto the exact camera used by assets/render-map.mjs, in baked image pixels.
const W = 1536,
  H = 1344,
  az = 0.36,
  alt = 1.07
const sc = Math.sin(az),
  cc = Math.cos(az),
  sa = Math.sin(alt),
  ca = Math.cos(alt)
function screen(x, z, y = 0) {
  const side = cc * x - sc * z,
    depth = sc * x + cc * z
  const scale = (H * 0.5) / Math.tan((35 * Math.PI) / 360) / (87 - ca * depth - sa * (y - 1))
  return [W / 2 + scale * side, H / 2 + scale * (sa * depth - ca * (y - 1))]
}
const bound = (x, min, max) => Math.min(max, Math.max(min, x))
const center = { x: W / 2, y: H * 0.44, zoom: 1 }
const sites = Object.entries(places).map(([id, [label, , x, z, face]]) => ({
  id,
  label,
  point: id === 'park' ? screen(-8, 5, 1) : screen(x, z, face === undefined ? 1 : 5),
}))
export default function LightMap({ api, w, night, watch, names, Avatar }) {
  const [view, setView] = useState(center),
    [size, resize] = useState([innerWidth, innerHeight])
  const ref = useRef(null),
    drag = useRef(null)
  const [width, height] = size
  const scale = Math.max(width / W, height / H) * view.zoom
  const positions = w.people.map((p) =>
    screen(...(p.trip ? positionAt(p.trip, w.time + w.frac).slice(0, 2) : spot(p.at, p.id)), 0.9)
  )
  const [cx, cy] = watch == null ? [view.x, view.y] : positions[watch]
  const left = bound(width / 2 - cx * scale, width - W * scale, 0),
    top = bound(height / 2 - cy * scale, height - H * scale, 0)
  useLayoutEffect(() => {
    api.mapCommand = (key, arg) => {
      if (key === 'reset') setView(center)
      if (key === 'zoom') setView((old) => ({ ...old, zoom: bound(old.zoom / arg, 1, 3) }))
      if (key === 'follow') setView((old) => ({ ...old, zoom: 1.8 }))
      if (key === 'focus') {
        const [x, y] = sites.find((s) => s.id === arg).point
        setView({ x, y, zoom: 1.5 })
      }
    }
    return () => {
      api.mapCommand = null
    }
  }, [api])
  useEffect(() => {
    const update = () => resize([innerWidth, innerHeight])
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  const occupied = []
  const style = ([x, y]) => ({ left: x * scale, top: y * scale })
  return (
    <div
      className="lightmap"
      ref={ref}
      onWheel={(e) => api.mapCommand('zoom', Math.exp(0.001 * e.deltaY))}
      onPointerDown={(e) => {
        if (e.target.closest('button')) return
        drag.current = { x: e.clientX, y: e.clientY, cx, cy }
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (!d) return
        api.unfollow()
        const dx = (d.x - e.clientX) / scale,
          dy = (d.y - e.clientY) / scale
        setView({ zoom: view.zoom, x: bound(d.cx + dx, 0, W), y: bound(d.cy + dy, 0, H) })
      }}
      onLostPointerCapture={() => {
        drag.current = null
      }}
    >
      <div
        className="map-sheet"
        style={{
          width: W * scale,
          height: H * scale,
          left,
          top,
          backgroundImage: 'url(/map-' + (night ? 'night' : 'day') + '.jpg)',
        }}
      >
        {names &&
          sites.map(({ id, point, label }) =>
            id === 'square' || (id.startsWith('h') && id !== 'hospital' && view.zoom < 1.4) ? null : (
              <button
                key={id}
                style={style(point)}
                className="map-site"
                onClick={() => api.location(id)}
              >
                {label}
              </button>
            )
          )}
        {w.people.map((p) => {
          if (!p.alive || (p.action === 'Sleeping' && watch !== p.id)) return null
          const [x, y] = positions[p.id]
          const dx = x * scale,
            dy = y * scale
          const tagged =
            names &&
            (watch === p.id ||
              !occupied.some(([a, b]) => Math.abs(a - dx) < 95 && Math.abs(b - dy) < 50))
          if (tagged) occupied.push([dx, dy])
          return (
            <button
              className={'map-resident ' + (watch === p.id ? 'selected' : '')}
              key={p.id}
              style={{ left: dx, top: dy }}
              onClick={() => api.person(p.id)}
              title={p.name}
            >
              <Avatar id={p.id} size={26} />
              {tagged && <b>{first(p.id)}</b>}
            </button>
          )
        })}
      </div>
    </div>
  )
}
