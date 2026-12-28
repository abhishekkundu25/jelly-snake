import * as THREE from "three";
import type { Picture } from "../contract";

/** Plain shapes, until src/picture is there. */
export function createPicture(canvas: HTMLCanvasElement, colours: readonly { readonly css: string }[]): Picture {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 1, 200);
  scene.background = new THREE.Color("#0d0908");
  scene.add(new THREE.HemisphereLight("#fff", "#443", 2));
  const lamp = new THREE.DirectionalLight("#fff", 2);
  lamp.position.set(-5, 12, -4);
  scene.add(lamp);
  const geometry = new THREE.BufferGeometry(), snake = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, side: THREE.DoubleSide }));
  snake.frustumCulled = false;
  const fruit = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshStandardMaterial({ roughness: 0.2 }));
  const eyes = [0, 1].map(() => new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), new THREE.MeshBasicMaterial({ color: "#fff" })));
  scene.add(snake, fruit, ...eyes);
  const palette = colours.map(({ css }) => new THREE.Color(css));
  let table: THREE.Mesh | null = null, aspect = 1, halfWidth = 0;
  const colour = new Float32Array(700 * 12 * 3);
  const ray = new THREE.Raycaster(), hit = new THREE.Vector3(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  let width = 1, height = 1;

  function look(dish: { halfWidth: number; halfDepth: number }) {
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    for (let far = 10; far < 200; far += 0.5) {
      camera.position.set(0, far * Math.sin(1.05), far * Math.cos(1.05));
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      const isIn = [-1, 1].every((x) => [-1, 1].every((z) => {
        hit.set(x * (dish.halfWidth + 0.6), 0, z * (dish.halfDepth + 0.6)).project(camera);
        return Math.abs(hit.x) < 0.98 && Math.abs(hit.y) < 0.94;
      }));
      if (isIn) break;
    }
  }

  return {
    resize(w, h, ratio) {
      width = w;
      height = h;
      aspect = w / h;
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      halfWidth = 0;
    },
    draw(_dt, truth, _lumps, { skin, face }) {
      const { dish } = truth;
      if (halfWidth !== dish.halfWidth) {
        halfWidth = dish.halfWidth;
        if (table) scene.remove(table);
        const { halfDepth: d, halfWidth: w, corner: r } = dish;
        const shape = new THREE.Shape().moveTo(-w + r, -d).lineTo(w - r, -d).absarc(w - r, -d + r, r, -Math.PI / 2, 0, false).lineTo(w, d - r).absarc(w - r, d - r, r, 0, Math.PI / 2, false).lineTo(-w + r, d).absarc(-w + r, d - r, r, Math.PI / 2, Math.PI, false).lineTo(-w, -d + r).absarc(-w + r, -d + r, r, Math.PI, Math.PI * 1.5, false);
        table = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ color: "#3a2a26" }));
        table.rotation.x = -Math.PI / 2;
        scene.add(table);
        look(dish);
      }
      for (let i = 0; i < skin.vertices; i++) (palette[truth.colours[Math.min(truth.colours.length - 1, Math.floor(skin.rest[i * 3]!))]!] ?? palette[0]!).toArray(colour, i * 3);
      geometry.setAttribute("position", new THREE.BufferAttribute(skin.position, 3));
      geometry.setAttribute("normal", new THREE.BufferAttribute(skin.normal, 3));
      geometry.setAttribute("color", new THREE.BufferAttribute(colour, 3));
      geometry.setIndex(new THREE.BufferAttribute(skin.index, 1));
      geometry.setDrawRange(0, skin.indices);
      snake.visible = truth.phase !== "over";
      eyes[0]!.position.fromArray(face.left);
      eyes[1]!.position.fromArray(face.right);
      fruit.visible = !!truth.fruit;
      if (truth.fruit) {
        const { x, z, radius } = truth.fruit;
        fruit.position.set(x, radius, z);
        fruit.scale.setScalar(radius);
        fruit.material.color.copy(palette[truth.fruit.colour]!);
      }
      renderer.render(scene, camera);
    },
    toTable(x, y) {
      ray.setFromCamera(new THREE.Vector2((x / width) * 2 - 1, 1 - (y / height) * 2), camera);
      ray.ray.intersectPlane(ground, hit);
      return { x: hit.x, z: hit.z };
    },
  };
}
