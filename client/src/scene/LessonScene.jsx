import { Suspense, useMemo } from 'react'
import { Canvas } from '@react-three/fiber'
import { Grid, OrbitControls, PerspectiveCamera, Text, useGLTF } from '@react-three/drei'
import { CAMERA_FOV_DEG } from '../../../shared/layout/camera.js'
import { TEXT_CARD_BBOX } from '../../../shared/layout/place.js'

// Một mô hình trong cảnh: tâm đáy ở position, tỉ lệ scale, xoay rotationY (độ) — đúng quy ước docs/10, mục 1
function SceneModel({ modelId, position, scale, rotationY }) {
  const { scene } = useGLTF(`/models/${modelId}.glb`)
  // Mỗi cảnh dùng bản sao, để cùng một mô hình hiện được ở nhiều slide
  const object = useMemo(() => scene.clone(true), [scene])
  return <primitive object={object} position={position} scale={scale} rotation-y={(rotationY * Math.PI) / 180} />
}

// Thẻ chữ thay thế khi vật không có mô hình (BR09)
function TextCard({ label, position, scale }) {
  const [w, h, d] = TEXT_CARD_BBOX
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, h / 2, 0]}>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial color="#fff6d8" />
      </mesh>
      <Text position={[0, h / 2, d / 2 + 0.002]} fontSize={0.06} maxWidth={w * 0.9} color="#5b4a1a" anchorX="center" anchorY="middle">
        {label}
      </Text>
    </group>
  )
}

// Cảnh 3D của một slide theo cấu trúc shared/schemas/scene.schema.json; camera mặc định do bộ sắp xếp chọn (CV5.7).
// Giữ một Canvas cho mọi slide, chỉ thay nội dung bên trong theo sceneKey: tạo lại Canvas mỗi lần đổi slide
// làm trình duyệt mất ngữ cảnh WebGL (Context Lost) và khung hình trắng.
export default function LessonScene({ scene, sceneKey }) {
  const { camera, objects } = scene
  return (
    <Canvas>
      {/* Đổi slide thì tạo lại camera và điều khiển xoay, để về đúng góc nhìn mặc định của slide mới */}
      <PerspectiveCamera key={`cam-${sceneKey}`} makeDefault fov={CAMERA_FOV_DEG} position={camera.position} near={0.01} far={200} />
      <OrbitControls key={`ctl-${sceneKey}`} makeDefault target={camera.target} />
      <color attach="background" args={['#f3f2ee']} />
      <hemisphereLight args={['#ffffff', '#9a9a9a', 2.2]} />
      <directionalLight position={[2, 4, 3]} intensity={2} />
      <Suspense fallback={null}>
        <group key={sceneKey}>
          {objects.map((o) =>
            o.modelId ? (
              <SceneModel key={o.key} modelId={o.modelId} position={o.position} scale={o.scale} rotationY={o.rotationY} />
            ) : (
              <TextCard key={o.key} label={o.key} position={o.position} scale={o.scale} />
            ),
          )}
        </group>
      </Suspense>
      <Grid infiniteGrid cellSize={0.1} sectionSize={1} fadeDistance={20} cellColor="#d6d3cb" sectionColor="#b9b5aa" />
    </Canvas>
  )
}
