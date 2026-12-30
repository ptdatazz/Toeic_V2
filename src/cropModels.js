// Sprite 3D cho cây trồng trong FarmGame.
//
// Model thật nằm ở public/models/ với hậu tố giai đoạn theo quy ước:
//   *_mam.glb = mầm (stage 1), *_lon.glb = lớn (stage 2), *_chin.glb = chín (stage 3)
// Hiện có: cà rốt đủ 3 giai đoạn, lúa mì mới có giai đoạn chín,
// dưa hấu + ngô có giai đoạn lớn và chín. Cây chưa có model sẽ tự rơi
// về emoji như trước.
//
// Mỗi ô đất không thể gắn một canvas WebGL riêng (tối đa 30 ô -> quá giới hạn
// số context của trình duyệt), nên ta dựng cảnh 3D đúng MỘT lần bằng một
// renderer dùng chung, chụp mỗi (cây, giai đoạn) thành ảnh PNG trong suốt,
// rồi chèn <img> vào ô đất với hiệu ứng CSS sẵn có (lắc lư / nảy khi chín).
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

// stage 1 = mầm (_mam), stage 2 = lớn (_lon), stage 3 = chín (_chin)
export const CROP_MODEL_URLS = {
  wheat:      { 3: "/models/lua_my_chin.glb" },
  carrot:     { 1: "/models/ca_rot_mam.glb", 2: "/models/ca_rot_lon.glb", 3: "/models/ca_rot_chin.glb" },
  corn:       { 2: "/models/ngo_lon.glb", 3: "/models/ngo_chin.glb" },
  watermelon: { 2: "/models/dua_hau_lon.glb", 3: "/models/dua_hau_chin.glb" },
};

export const getCropModelUrl = (cropId, stage) =>
  CROP_MODEL_URLS[cropId]?.[stage] || null;

const SPRITE_SIZE = 320;
let cache = null; // { "carrot-3": "data:image/png;base64,..." }
let cachePromise = null;

function frameObject(object) {
  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  const scale = 1.7 / maxDim;
  object.scale.setScalar(scale);
  // Đặt lại: tâm đáy ở gốc tọa độ, chiều cao sau chuẩn hóa = size.y * scale
  const center = box.getCenter(new THREE.Vector3());
  object.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  const height = size.y * scale;
  const radius = Math.max(size.x, size.z) * scale * 0.5;
  return { height, radius };
}

async function buildSprites() {
  const canvas = document.createElement("canvas");
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: true, alpha: true, preserveDrawingBuffer: true,
  });
  renderer.setSize(SPRITE_SIZE, SPRITE_SIZE);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a5a, 1.15));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(3, 5, 4);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xdfeaff, 0.7);
  fill.position.set(-3, 2, -2);
  scene.add(fill);

  const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 100);
  const loader = new GLTFLoader();
  const sprites = {};

  const entries = Object.entries(CROP_MODEL_URLS)
    .flatMap(([cropId, stages]) =>
      Object.entries(stages).map(([stage, url]) => ({ key: `${cropId}-${stage}`, url })));

  for (const { key: spriteKey, url } of entries) {
    try {
      const gltf = await loader.loadAsync(url);
      const model = gltf.scene;
      const { height, radius } = frameObject(model);
      scene.add(model);

      const target = new THREE.Vector3(0, height * 0.42, 0);
      const dist = Math.max((radius + height * 0.5) / Math.tan(THREE.MathUtils.degToRad(17.5)), 2) * 1.12;
      camera.position.set(target.x + dist * 0.62, target.y + dist * 0.42, target.z + dist * 0.78);
      camera.lookAt(target);

      renderer.render(scene, camera);
      sprites[spriteKey] = renderer.domElement.toDataURL("image/png");
      scene.remove(model);
    } catch (err) {
      console.warn(`[cropModels] Không tải được ${url}:`, err);
    }
  }

  renderer.dispose();
  return sprites;
}

// Tải + chụp sprite một lần duy nhất (module cache), mọi lần gọi sau lấy lại cache.
export function loadCropSprites() {
  if (cache) return Promise.resolve(cache);
  if (!cachePromise) {
    cachePromise = buildSprites()
      .then((sprites) => { cache = sprites; return sprites; })
      .catch(() => { cache = {}; return cache; });
  }
  return cachePromise;
}
