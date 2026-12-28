import { useMemo } from 'react'
import { Text } from '@react-three/drei'
import { CanvasTexture, FrontSide, RepeatWrapping, SRGBColorSpace } from 'three'

// Phông cảnh theo chủ đề của bài (lớp học, nhà, đồ ăn, đồ chơi, con vật): góc phòng kiểu "nhà búp bê" gồm sàn,
// tường sau (−Z) và tường trái (−X) — đúng hai bức tường camera mặc định nhìn thấy (camera đứng phía trước, lệch phải).
// Tường chỉ vẽ mặt quay vào phòng, nên khi xoay ra sau tường tự ẩn, không che vật.
// Chỉ để trang trí: không phải vật trong cảnh, không ảnh hưởng tới bố cục hay chấm quan hệ.

function canvasTexture(w, h, draw, repeat = null) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  if (repeat) {
    t.wrapS = t.wrapT = RepeatWrapping
    t.repeat.set(...repeat)
  }
  return t
}

const planks = (base, line) => (g, w, h) => {
  g.fillStyle = base
  g.fillRect(0, 0, w, h)
  g.strokeStyle = line
  g.lineWidth = 3
  for (let y = 0; y <= h; y += h / 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke() }
  for (let i = 0; i < 4; i++) {
    const x = ((i * 37) % 4) * (w / 4) + w / 8
    g.beginPath(); g.moveTo(x, i * (h / 4)); g.lineTo(x, (i + 1) * (h / 4)); g.stroke()
  }
}
const checker = (a, b) => (g, w, h) => {
  g.fillStyle = a; g.fillRect(0, 0, w, h)
  g.fillStyle = b; g.fillRect(0, 0, w / 2, h / 2); g.fillRect(w / 2, h / 2, w / 2, h / 2)
}
const tiles = (base, line) => (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h)
  g.strokeStyle = line; g.lineWidth = 4; g.strokeRect(0, 0, w, h)
}
const stripes = (a, b) => (g, w, h) => {
  g.fillStyle = a; g.fillRect(0, 0, w, h)
  g.fillStyle = b; g.fillRect(0, 0, w / 2, h)
}
const dots = (base, colors) => (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h)
  colors.forEach((c, i) => {
    g.fillStyle = c
    g.beginPath(); g.arc((i % 2 ? 0.75 : 0.25) * w, (i < 2 ? 0.25 : 0.75) * h, w * 0.08, 0, Math.PI * 2); g.fill()
  })
}
const grass = (g, w, h) => {
  g.fillStyle = '#9bd67a'; g.fillRect(0, 0, w, h)
  g.fillStyle = '#8acb69'
  for (let i = 0; i < 40; i++) g.fillRect((i * 53) % w, (i * 97) % h, 6, 14)
}

// Kiểu phòng của từng chủ đề
const THEMES = {
  classroom: { floor: planks('#e9c99a', '#d4ad79'), wall: stripes('#fff4d6', '#fdefc9'), board: true, window: true },
  house: { floor: planks('#d9a877', '#c08d5d'), wall: stripes('#eaf4ff', '#dcebfb'), window: true, frame: true },
  food: { floor: checker('#fdfdfd', '#ffd8cf'), wall: tiles('#ffffff', '#d9eef3'), window: true, wallTile: 0.25 },
  toys: { floor: checker('#fff3c4', '#ffe49a'), wall: dots('#fde7f1', ['#ffd24d', '#7fc8ff', '#8fd3a6', '#ff9f9f']), frame: true },
  animals: { floor: grass, outdoor: true },
}

// Chủ đề của bài: chủ đề gặp nhiều nhất trong các vật của bài (mỗi mô hình thư viện có một chủ đề)
export function lessonTopic(slides, models) {
  const byId = new Map(models.map((m) => [m.id, m]))
  const count = new Map()
  for (const s of slides) for (const o of s.scene.objects) {
    const t = byId.get(o.modelId)?.topic
    if (t) count.set(t, (count.get(t) ?? 0) + 1)
  }
  return [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'house'
}

function Window({ position, rotationY = 0, size }) {
  const tex = useMemo(() => canvasTexture(128, 128, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, '#8fd0ff'); sky.addColorStop(1, '#dff3ff')
    g.fillStyle = sky; g.fillRect(0, 0, w, h)
    g.fillStyle = '#ffffff'
    g.beginPath(); g.arc(w * 0.3, h * 0.35, 14, 0, Math.PI * 2); g.arc(w * 0.42, h * 0.32, 18, 0, Math.PI * 2); g.arc(w * 0.54, h * 0.36, 13, 0, Math.PI * 2); g.fill()
    g.strokeStyle = '#ffffff'; g.lineWidth = 10; g.strokeRect(0, 0, w, h)
    g.lineWidth = 6; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke()
  }), [])
  return (
    <mesh position={position} rotation-y={rotationY}>
      <planeGeometry args={[size, size]} />
      <meshBasicMaterial map={tex} side={FrontSide} />
    </mesh>
  )
}

function Frame({ position, size }) {
  const tex = useMemo(() => canvasTexture(128, 96, (g, w, h) => {
    g.fillStyle = '#c98b4f'; g.fillRect(0, 0, w, h)
    g.fillStyle = '#e8f7ff'; g.fillRect(10, 10, w - 20, h - 20)
    g.fillStyle = '#8fd3a6'; g.beginPath(); g.moveTo(10, h - 10); g.lineTo(w * 0.4, h * 0.4); g.lineTo(w * 0.7, h - 10); g.fill()
    g.fillStyle = '#ffd24d'; g.beginPath(); g.arc(w * 0.72, h * 0.35, 9, 0, Math.PI * 2); g.fill()
  }), [])
  return (
    <mesh position={position}>
      <planeGeometry args={[size * 1.33, size]} />
      <meshBasicMaterial map={tex} />
    </mesh>
  )
}

// Bảng đen trên tường lớp học, viết giới từ của slide bằng phấn
function Board({ position, width, word }) {
  const h = width * 0.5
  return (
    <group position={position}>
      <mesh position={[0, 0, -0.005]}>
        <planeGeometry args={[width + 0.08, h + 0.08]} />
        <meshStandardMaterial color="#b98552" />
      </mesh>
      <mesh>
        <planeGeometry args={[width, h]} />
        <meshStandardMaterial color="#2f5d4a" />
      </mesh>
      {word && (
        <Text position={[0, 0, 0.005]} fontSize={h * 0.32} maxWidth={width * 0.9} color="#f4f1e6" anchorX="center" anchorY="middle">
          {word}
        </Text>
      )}
    </group>
  )
}

function Tree({ position, size }) {
  return (
    <group position={position}>
      <mesh position={[0, size * 0.25, 0]}>
        <cylinderGeometry args={[size * 0.06, size * 0.08, size * 0.5, 8]} />
        <meshStandardMaterial color="#9a6b43" />
      </mesh>
      <mesh position={[0, size * 0.75, 0]}>
        <sphereGeometry args={[size * 0.32, 14, 12]} />
        <meshStandardMaterial color="#6cc06a" />
      </mesh>
    </group>
  )
}

/**
 * Kích thước phòng cho một slide (vật mốc ở gốc toạ độ): extent là độ rộng của cảnh trên sàn, height là chiều cao
 * vật cao nhất (m). Bảng (lớp học) hoặc tranh treo ở bên phải các vật để không bị che.
 */
export function slideRoom(extent, height, word) {
  const wallH = Math.max(height * 1.5, extent * 1.4, 1)
  const left = -Math.max(extent * 2.6, 1.2) // chừa chỗ cho vật xuất phát của bài tập kéo thả
  const back = -Math.max(extent * 1.6, 0.8)
  const boardW = Math.min(-left * 0.66, wallH * 0.8)
  return {
    left, right: -left * 1.2, back, front: -back * 2, height: wallH,
    boards: [{ x: extent * 1.1 + boardW / 2, y: wallH * 0.6, width: boardW, word }],
  }
}

/**
 * topic: một trong TOPICS
 * bounds: { left, right, back, front, height, boards: [{ x, y, width, word }] } — tường trái ở x = left, tường sau ở
 * z = back; sàn trải tới right, front. Mỗi mục boards là một bảng đen (lớp học) hoặc tranh treo (chủ đề khác).
 */
export default function Room({ topic, bounds }) {
  const theme = THEMES[topic] ?? THEMES.house
  const { left, right, back, front, height: wallH, boards = [] } = bounds
  const width = right - left
  const depth = front - back
  const tileSize = theme.wallTile ?? 0.5
  const floorTex = useMemo(() => canvasTexture(128, 128, theme.floor, [width / 0.8, depth / 0.8]), [theme, width, depth])
  const wallTex = useMemo(() => theme.wall && canvasTexture(64, 64, theme.wall, [width / tileSize, wallH / tileSize]), [theme, width, wallH, tileSize])
  const sideTex = useMemo(() => theme.wall && canvasTexture(64, 64, theme.wall, [depth / tileSize, wallH / tileSize]), [theme, depth, wallH, tileSize])
  const cx = left + width / 2
  const cz = back + depth / 2
  // Cây ngoài trời: cách đều dọc hàng rào, khoảng 1,5 m một cây
  const trees = theme.outdoor ? Math.max(3, Math.round(width / 1.5)) : 0
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[cx, -0.003, cz]}>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial map={floorTex} />
      </mesh>
      {theme.outdoor ? (
        <>
          {Array.from({ length: trees }, (_, i) => (
            <Tree key={i} position={[left + ((i + 0.5) / trees) * width, 0, back - (i % 2) * 0.3]} size={wallH * (0.9 + (i % 2) * 0.3)} />
          ))}
          {[0.12, 0.22].map((h) => (
            <mesh key={h} position={[cx, wallH * h, back + 0.02]}>
              <boxGeometry args={[width, wallH * 0.04, 0.03]} />
              <meshStandardMaterial color="#f2e3c6" />
            </mesh>
          ))}
        </>
      ) : (
        <>
          <mesh position={[cx, wallH / 2, back]}>
            <planeGeometry args={[width, wallH]} />
            <meshBasicMaterial map={wallTex} side={FrontSide} color="#fbf7f0" />
          </mesh>
          <mesh position={[left, wallH / 2, cz]} rotation-y={Math.PI / 2}>
            <planeGeometry args={[depth, wallH]} />
            <meshBasicMaterial map={sideTex} side={FrontSide} color="#ebe3d6" />
          </mesh>
          {/* Chân tường */}
          <mesh position={[cx, wallH * 0.03, back + 0.01]}>
            <boxGeometry args={[width, wallH * 0.06, 0.02]} />
            <meshStandardMaterial color="#ffffff" />
          </mesh>
          {theme.window && <Window position={[left + 0.01, wallH * 0.58, back + Math.min(depth * 0.3, 1.5)]} rotationY={Math.PI / 2} size={wallH * 0.4} />}
          {boards.map((b, i) => (theme.board
            ? <Board key={i} position={[b.x, b.y, back + 0.01]} width={b.width} word={b.word} />
            : theme.frame && <Frame key={i} position={[b.x, b.y, back + 0.01]} size={b.width * 0.5} />))}
        </>
      )}
    </group>
  )
}
