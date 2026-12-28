import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, Grid, Html, OrbitControls, PerspectiveCamera, Text, TransformControls, useGLTF } from '@react-three/drei'
import { CanvasTexture, Color, MathUtils, RepeatWrapping, SRGBColorSpace, Vector2, Vector3 } from 'three'
import { CAMERA_FOV_DEG } from '../../../shared/layout/camera.js'
import { TEXT_CARD_BBOX } from '../../../shared/layout/place.js'
import { landingPoint, landingRegions } from '../../../shared/layout/spatial.js'
import Room, { slideRoom } from './Room.jsx'

const HIGHLIGHT = new Color('#2f6fd6')
// Kiểu dữ liệu khi kéo một mô hình từ thư viện vào cảnh (màn hình soạn): thả lên vật nào thì thay vật đó
export const MODEL_DRAG_TYPE = 'application/x-peekaboo-model'
const SPEED = 8 // tốc độ vật trượt tới vị trí mới (F35); càng lớn càng nhanh

// Một mô hình: bản sao riêng (kể cả vật liệu) để tô sáng vật được chọn không lan sang slide khác
function ModelMesh({ modelId, selected }) {
  const { scene } = useGLTF(`/models/${modelId}.glb`)
  const object = useMemo(() => {
    const copy = scene.clone(true)
    copy.traverse((o) => {
      if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone()
    })
    return copy
  }, [scene])
  useEffect(() => {
    object.traverse((o) => {
      if (!o.isMesh) return
      for (const m of [o.material].flat()) {
        if (!m.emissive) continue
        m.emissive.copy(selected ? HIGHLIGHT : new Color(0))
        m.emissiveIntensity = selected ? 0.35 : 1
      }
    })
  }, [object, selected])
  return <primitive object={object} />
}

// Thẻ chữ thay thế khi vật không có mô hình (BR09)
function TextCard({ label, selected }) {
  const [w, h, d] = TEXT_CARD_BBOX
  return (
    <>
      <mesh position={[0, h / 2, 0]}>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color={selected ? '#ffe08a' : '#fff6d8'} />
      </mesh>
      <Text position={[0, h / 2, d / 2 + 0.002]} fontSize={0.06} maxWidth={w * 0.9} color="#5b4a1a" anchorX="center" anchorY="middle">
        {label}
      </Text>
    </>
  )
}

/**
 * Một vật trong cảnh: tâm đáy ở position, tỉ lệ scale, xoay rotationY (độ) — quy ước docs/10, mục 1.
 * Khi vị trí đích đổi (đổi giới từ, F35), vật trượt mượt tới chỗ mới thay vì nhảy.
 */
function SceneObject({ object, selected, onSelect, onGrab, draggingRef, setRef, bubble, height }) {
  const group = useRef()
  const target = useMemo(() => ({ p: new Vector3(...object.position), s: object.scale, r: MathUtils.degToRad(object.rotationY) }), [object])
  useLayoutEffect(() => {
    // Lần đầu: đặt ngay vào chỗ, không trượt
    if (!group.current.userData.placed) {
      group.current.position.copy(target.p)
      group.current.scale.setScalar(target.s)
      group.current.rotation.y = target.r
      group.current.userData.placed = true
    }
  }, [target])
  useFrame((_, dt) => {
    const g = group.current
    if (!g || draggingRef.current) return
    const k = 1 - Math.exp(-dt * SPEED)
    g.position.lerp(target.p, k)
    g.scale.setScalar(MathUtils.lerp(g.scale.x, target.s, k))
    g.rotation.y = MathUtils.lerp(g.rotation.y, target.r, k)
  })
  // Báo đối tượng 3D của vật lên trên (để gắn ô kéo, xoay); bị gỡ khỏi cảnh thì báo xoá
  useEffect(() => {
    const g = group.current
    setRef?.(object.key, g)
    return () => setRef?.(object.key, null, g)
  }, [object.key, setRef])
  return (
    <group
      ref={group}
      onClick={onSelect && ((e) => { e.stopPropagation(); onSelect(object.key) })}
      onPointerDown={onGrab && ((e) => { e.stopPropagation(); onGrab(e) })}
      onPointerOver={(onSelect || onGrab) && ((e) => { e.stopPropagation(); document.body.style.cursor = onGrab ? 'grab' : 'pointer' })}
      onPointerOut={(onSelect || onGrab) && (() => { document.body.style.cursor = '' })}
    >
      {object.modelId ? <ModelMesh modelId={object.modelId} selected={selected} /> : <TextCard label={object.key} selected={selected} />}
      {selected && bubble && (
        <Html position={[0, height + 0.05, 0]} center zIndexRange={[20, 0]}>
          <div className="bubble" onPointerDown={(e) => e.stopPropagation()}>{bubble}</div>
        </Html>
      )}
    </group>
  )
}

// Camera: đổi slide hoặc bấm "về góc mặc định" thì nhảy ngay; cảnh đổi trên cùng slide (F35) thì lia mượt
function CameraRig({ camera, sceneKey, resetToken }) {
  const controls = useThree((s) => s.controls)
  const cam = useThree((s) => s.camera)
  const anim = useRef(null)
  const lastJump = useRef(null)
  useEffect(() => {
    if (!controls) return
    const jumpKey = `${sceneKey}|${resetToken}`
    const to = { p: new Vector3(...camera.position), t: new Vector3(...camera.target) }
    if (lastJump.current !== jumpKey) {
      lastJump.current = jumpKey
      anim.current = null
      cam.position.copy(to.p)
      controls.target.copy(to.t)
      controls.update()
    } else {
      anim.current = to
    }
  }, [camera, sceneKey, resetToken, controls, cam])
  useEffect(() => {
    if (!controls) return
    const stop = () => { anim.current = null } // người xem tự xoay thì thôi lia
    controls.addEventListener('start', stop)
    return () => controls.removeEventListener('start', stop)
  }, [controls])
  useFrame((_, dt) => {
    const a = anim.current
    if (!a || !controls) return
    const k = 1 - Math.exp(-dt * 5)
    cam.position.lerp(a.p, k)
    controls.target.lerp(a.t, k)
    controls.update()
    if (cam.position.distanceTo(a.p) < 1e-3 && controls.target.distanceTo(a.t) < 1e-3) anim.current = null
  })
  return null
}

// Kéo, xoay, phóng to vật được chọn bằng chuột (F24); thả chuột thì báo vị trí mới lên trên
function Gizmo({ object, mode, draggingRef, onChange }) {
  if (!object) return null
  const done = (e) => {
    // Chờ cảnh mới (vị trí vừa kéo) được vẽ rồi mới cho vật trượt lại, tránh giật về chỗ cũ một khung hình
    setTimeout(() => { draggingRef.current = false }, 150)
    const o = e?.target?.object
    if (!o) return
    const round = (v) => Math.round(v * 1000) / 1000
    onChange({
      position: [round(o.position.x), round(Math.max(0, o.position.y)), round(o.position.z)],
      rotationY: round(MathUtils.clamp(MathUtils.radToDeg(MathUtils.euclideanModulo(o.rotation.y + Math.PI, 2 * Math.PI) - Math.PI), -180, 180)),
      scale: round(Math.max(0.05, o.scale.x)),
    })
  }
  return (
    <TransformControls
      object={object}
      mode={mode}
      showY={mode !== 'rotate'}
      showX={mode !== 'rotate'}
      showZ={mode !== 'rotate'}
      size={0.8}
      onMouseDown={() => { draggingRef.current = true }}
      onMouseUp={done}
      onObjectChange={(e) => {
        // Phóng to đều cả ba chiều; xoay chỉ quanh trục đứng
        const o = e?.target?.object
        if (!o) return
        if (mode === 'scale') o.scale.setScalar(o.scale.y)
        if (mode === 'rotate') { o.rotation.x = 0; o.rotation.z = 0 }
      }}
    />
  )
}

/**
 * Kéo vật bằng chuột hoặc ngón tay trong bài tập "đặt vật đúng chỗ" (F37): vật đi theo con trỏ trên sàn, gặp mặt bàn,
 * lòng hộp thì đứng lên mặt đó (shared/layout/spatial.js). Trong lúc kéo tắt xoay camera; thả tay thì báo vị trí mới.
 */
function DragController({ active, group, objects, models, dragKey, onHoverKey, onEnd, draggingRef, limit }) {
  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera)
  const raycaster = useThree((s) => s.raycaster)
  const controls = useThree((s) => s.controls)
  const regions = useMemo(() => landingRegions(objects, new Map(models.map((m) => [m.id, m])), dragKey), [objects, models, dragKey])
  // Vòng tròn dưới chân vật đang kéo: cho thấy vật đứng ở đâu trên sàn (tránh nhầm "xa phía sau" với "trên nóc")
  const marker = useRef()
  const o = objects.find((x) => x.key === dragKey)
  const m = models.find((x) => x.id === o?.modelId)
  const radius = (Math.max((m?.bbox ?? TEXT_CARD_BBOX)[0], (m?.bbox ?? TEXT_CARD_BBOX)[2]) * (o?.scale ?? 1)) * 0.7
  useEffect(() => {
    if (!active || !group) return
    const el = gl.domElement
    let last = null
    if (controls) controls.enabled = false
    draggingRef.current = true
    document.body.style.cursor = 'grabbing'
    const move = (e) => {
      const r = el.getBoundingClientRect()
      raycaster.setFromCamera(new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera)
      const { origin, direction } = raycaster.ray
      const p = landingPoint(origin.toArray(), direction.toArray(), regions)
      if (!p || Math.hypot(p.position[0], p.position[2]) > limit) return
      last = p
      group.position.set(...p.position)
      if (marker.current) {
        marker.current.visible = true
        marker.current.position.set(p.position[0], p.position[1] + 0.003, p.position[2])
      }
      onHoverKey(p.on)
    }
    const up = () => {
      if (controls) controls.enabled = true
      document.body.style.cursor = ''
      onHoverKey(null)
      if (marker.current) marker.current.visible = false
      onEnd(last?.position ?? null)
      setTimeout(() => { draggingRef.current = false }, 150)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up, { once: true })
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
  }, [active, group, gl, camera, raycaster, controls, regions, onHoverKey, onEnd, draggingRef, limit])
  return (
    <mesh ref={marker} visible={false} rotation-x={-Math.PI / 2}>
      <ringGeometry args={[radius * 0.8, radius, 40]} />
      <meshBasicMaterial color="#2f6fd6" transparent opacity={0.6} depthTest={false} />
    </mesh>
  )
}

// Sàn kiểu "sân khấu" khi trình chiếu cho học sinh: lát ô màu kem (cỡ ô theo độ rộng của cảnh, giúp ước lượng khoảng cách),
// mờ dần ra rìa để hoà vào nền trời của trang
function canvasTexture(size, draw) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  draw(c.getContext('2d'), size)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}

function useFloorTextures(radius, tile) {
  const tiles = useMemo(() => {
    const t = canvasTexture(128, (g, n) => {
      g.fillStyle = '#fbe9c8'
      g.fillRect(0, 0, n, n)
      g.fillStyle = '#f7e2bd'
      g.fillRect(0, 0, n / 2, n / 2)
      g.fillRect(n / 2, n / 2, n / 2, n / 2)
    })
    t.wrapS = t.wrapT = RepeatWrapping
    // Mỗi ảnh kẻ 2 × 2 ô nên một lần lặp ảnh = 2 ô
    t.repeat.set(radius / tile, radius / tile)
    return t
  }, [radius, tile])
  const fade = useMemo(() => canvasTexture(256, (g, n) => {
    const grad = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2)
    grad.addColorStop(0, '#fff')
    grad.addColorStop(0.5, '#fff')
    grad.addColorStop(1, '#000')
    g.fillStyle = grad
    g.fillRect(0, 0, n, n)
  }), [])
  return { tiles, fade }
}

// Độ rộng của cảnh trên mặt sàn (m), để đặt sàn và bóng đổ vừa với các vật
function sceneExtent(objects, models) {
  let r = 0.5
  for (const o of objects) {
    const [w, , d] = models.find((m) => m.id === o.modelId)?.bbox ?? TEXT_CARD_BBOX
    r = Math.max(r, Math.hypot(o.position[0], o.position[2]) + (Math.max(w, d) * o.scale) / 2)
  }
  return r
}

function Stage({ extent, room }) {
  if (room) {
    // Cả bài trong một phòng (room.bounds do trang trình chiếu tính) hoặc một góc phòng cho riêng slide
    const bounds = room.bounds ?? slideRoom(extent, room.height, room.word)
    const span = room.bounds ? Math.max(bounds.right - bounds.left, bounds.front - bounds.back) : extent * 3
    const center = room.bounds ? [(bounds.left + bounds.right) / 2, 0.001, (bounds.back + bounds.front) / 2] : [0, 0.001, 0]
    return (
      <>
        <Room topic={room.topic} bounds={bounds} />
        <ContactShadows position={center} scale={span} far={Math.max(1.5, extent * 2)} blur={2.4} opacity={0.45} resolution={1024} color="#6b4f2a" />
      </>
    )
  }
  const floor = Math.max(3, extent * 3.2)
  // Cảnh nhỏ (quả bóng trong hộp) thì ô nhỏ, cảnh lớn (đồ đạc) thì ô lớn hơn
  const { tiles, fade } = useFloorTextures(floor, MathUtils.clamp(extent * 0.3, 0.08, 0.5))
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.002, 0]}>
        <circleGeometry args={[floor, 64]} />
        <meshBasicMaterial map={tiles} alphaMap={fade} transparent depthWrite={false} />
      </mesh>
      <ContactShadows position={[0, 0.001, 0]} scale={extent * 3} far={Math.max(1.5, extent * 2)} blur={2.4} opacity={0.5} resolution={512} color="#6b4f2a" />
    </>
  )
}

// Nhận mô hình kéo từ thư viện (HTML5 drag-and-drop) và tìm vật nằm dưới con trỏ bằng tia chiếu từ camera
function DropTarget({ objects3d, onHover, onDrop }) {
  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera)
  const raycaster = useThree((s) => s.raycaster)
  useEffect(() => {
    const el = gl.domElement
    const keyAt = (e) => {
      const r = el.getBoundingClientRect()
      raycaster.setFromCamera(new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera)
      let best = null
      let dist = Infinity
      for (const [key, obj] of objects3d) {
        const hit = obj.parent && raycaster.intersectObject(obj, true)[0]
        if (hit && hit.distance < dist) { dist = hit.distance; best = key }
      }
      return best
    }
    const accepts = (e) => e.dataTransfer?.types.includes(MODEL_DRAG_TYPE)
    const over = (e) => { if (!accepts(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; onHover(keyAt(e)) }
    const leave = () => onHover(null)
    const drop = (e) => {
      if (!accepts(e)) return
      e.preventDefault()
      onHover(null)
      onDrop(e.dataTransfer.getData(MODEL_DRAG_TYPE), keyAt(e))
    }
    el.addEventListener('dragover', over)
    el.addEventListener('dragleave', leave)
    el.addEventListener('drop', drop)
    return () => {
      el.removeEventListener('dragover', over)
      el.removeEventListener('dragleave', leave)
      el.removeEventListener('drop', drop)
    }
  }, [gl, camera, raycaster, objects3d, onHover, onDrop])
  return null
}

/**
 * Cảnh 3D của một slide theo shared/schemas/scene.schema.json; camera mặc định do bộ sắp xếp chọn (CV5.7).
 * Giữ một Canvas cho mọi slide, chỉ thay nội dung bên trong: tạo lại Canvas mỗi lần đổi slide làm trình duyệt
 * mất ngữ cảnh WebGL (Context Lost).
 *   sceneKey:    định danh slide; đổi thì vật và camera đặt lại ngay (không trượt)
 *   resetToken:  tăng lên để đưa camera về góc mặc định
 *   selectedKey, onSelect(key | null): chọn vật (F34, F24); bubble: nội dung bong bóng trên vật được chọn
 *   transformMode ('translate' | 'rotate' | 'scale'), onObjectChange(key, { position, rotationY, scale }): chế độ soạn (F24)
 *   variant: 'grid' (lưới đo khoảng cách, nền xám) hoặc 'stage' (sàn, bóng đổ, nền trong suốt để thấy nền màu của trang)
 *   showGrid: thêm lưới lên sàn kiểu 'stage' (màn hình soạn, khi đang kéo, xoay vật)
 *   onDropModel(modelId, key | null): thả một mô hình kéo từ thư viện lên vật key (màn hình soạn)
 *   room: { topic, word, bounds? } — phông phòng theo chủ đề (Room.jsx) thay cho sàn trống, kiểu 'stage';
 *         có bounds thì vẽ một phòng lớn cho cả bài (các slide đứng cạnh nhau trong cùng phòng)
 *   dragKey, onDragEnd(key, position): cho kéo vật dragKey trên sàn, mặt bàn, lòng hộp (bài tập F37)
 */
export default function LessonScene({ scene, sceneKey, resetToken = 0, models = [], selectedKey = null, onSelect, bubble, transformMode = null, onObjectChange, variant = 'grid', showGrid = false, onDropModel, dragKey = null, onDragEnd, room = null }) {
  const [dropKey, setDropKey] = useState(null)
  const [grabbing, setGrabbing] = useState(false)
  const endDrag = useCallback((position) => {
    setGrabbing(false)
    if (position) onDragEnd?.(dragKey, position)
  }, [dragKey, onDragEnd])
  const { camera, objects } = scene
  const draggingRef = useRef(false)
  const [objects3d, setObjects3d] = useState(() => new Map())
  const setRef = useCallback((key, obj, old) => setObjects3d((m) => {
    if (obj) return m.get(key) === obj ? m : new Map(m).set(key, obj)
    if (m.get(key) !== old) return m // vật cùng tên đã được thay bằng đối tượng mới
    const next = new Map(m)
    next.delete(key)
    return next
  }), [])
  // Cỡ phòng tính một lần cho mỗi slide (không đổi khi vật trượt, khi làm bài tập kéo thả) để tường không nhảy
  const sizeRef = useRef(null)
  if (sizeRef.current?.key !== sceneKey) {
    sizeRef.current = {
      key: sceneKey,
      extent: sceneExtent(objects, models),
      height: Math.max(0.3, ...objects.map((o) => (models.find((m) => m.id === o.modelId)?.bbox ?? TEXT_CARD_BBOX)[1] * o.scale)),
    }
  }
  const roomSize = sizeRef.current
  const heightOf = (o) => (models.find((m) => m.id === o.modelId)?.bbox ?? TEXT_CARD_BBOX)[1] * o.scale
  const candidate = transformMode && selectedKey ? objects3d.get(selectedKey) : null
  const selectedObject = candidate?.parent ? candidate : null // chỉ gắn khi vật còn nằm trong cảnh
  return (
    <Canvas onPointerMissed={() => onSelect?.(null)} gl={{ alpha: true }}>
      <PerspectiveCamera makeDefault fov={CAMERA_FOV_DEG} position={camera.position} near={0.01} far={200} />
      <OrbitControls makeDefault target={camera.target} enabled />
      <CameraRig camera={camera} sceneKey={sceneKey} resetToken={resetToken} />
      {variant === 'grid' && <color attach="background" args={['#f3f2ee']} />}
      <hemisphereLight args={['#ffffff', variant === 'stage' ? '#c9a77a' : '#9a9a9a', 2.2]} />
      <directionalLight position={[2, 4, 3]} intensity={variant === 'stage' ? 2.3 : 2} />
      <Suspense fallback={null}>
        <group key={sceneKey}>
          {objects.map((o) => (
            <SceneObject
              key={o.key}
              object={o}
              selected={o.key === selectedKey || o.key === dropKey}
              onSelect={o.key === dragKey ? undefined : onSelect}
              onGrab={o.key === dragKey ? () => setGrabbing(true) : undefined}
              draggingRef={draggingRef}
              setRef={setRef}
              bubble={o.key === selectedKey ? bubble : null}
              height={heightOf(o)}
            />
          ))}
        </group>
      </Suspense>
      {selectedObject && (
        <Gizmo key={`${sceneKey}-${selectedKey}`} object={selectedObject} mode={transformMode} draggingRef={draggingRef}
          onChange={(v) => onObjectChange?.(selectedKey, v)} />
      )}
      {variant === 'stage' && <Stage key={sceneKey} extent={roomSize.extent} room={room && { ...room, height: roomSize.height }} />}
      {(variant === 'grid' || showGrid) && (
        <Grid position={[0, 0.0005, 0]} infiniteGrid cellSize={0.1} sectionSize={1} fadeDistance={variant === 'grid' ? 20 : 8} cellColor="#d6d3cb" sectionColor="#b9b5aa" />
      )}
      {dragKey && (
        <DragController active={grabbing} group={objects3d.get(dragKey)} objects={objects} models={models} dragKey={dragKey}
          onHoverKey={setDropKey} onEnd={endDrag} draggingRef={draggingRef} limit={sceneExtent(objects, models) * 2} />
      )}
      {onDropModel && <DropTarget objects3d={objects3d} onHover={setDropKey} onDrop={onDropModel} />}
    </Canvas>
  )
}
