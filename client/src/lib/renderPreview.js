// Vẽ ảnh xem trước 256 × 256 nền trong suốt cho một mô hình (sau khi quản trị viên tải lên, F40),
// cùng cách đặt camera và ánh sáng với scripts/preview-page.html để ảnh đồng bộ với thư viện gốc.
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

const SIZE = 256
const VIEW = new THREE.Vector3(0.6, 0.45, 1).normalize() // nhìn chéo từ phía trước (+Z), hơi cao

export async function renderPreview(url) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  try {
    renderer.setSize(SIZE, SIZE)
    renderer.setClearColor(0x000000, 0)
    const scene = new THREE.Scene()
    scene.add(new THREE.HemisphereLight(0xffffff, 0x9a9a9a, 2.2))
    const sun = new THREE.DirectionalLight(0xffffff, 2.0)
    sun.position.set(2, 4, 3)
    scene.add(sun)
    const gltf = await new GLTFLoader().loadAsync(url)
    scene.add(gltf.scene)
    const camera = new THREE.PerspectiveCamera(30, 1, 0.001, 1000)
    const sphere = new THREE.Box3().setFromObject(gltf.scene).getBoundingSphere(new THREE.Sphere())
    const distance = (sphere.radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2))) * 1.02
    camera.position.copy(sphere.center).addScaledVector(VIEW, distance)
    camera.near = distance / 100
    camera.far = distance * 100
    camera.updateProjectionMatrix()
    camera.lookAt(sphere.center)
    renderer.render(scene, camera)
    return await new Promise((ok) => renderer.domElement.toBlob(ok, 'image/png'))
  } finally {
    renderer.dispose()
    renderer.forceContextLoss()
  }
}
