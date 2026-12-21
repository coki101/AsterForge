import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// Render three stills with one transient context. The cards retain only 2D pixels.
export function renderModels(targets, size, emblem) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) return;
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true });
  renderer.setSize(size, size, false);
  const camera = new T.OrthographicCamera(-2, 2, 2, -2, 0.1, 100);
  camera.position.set(4, 3, 7);
  camera.lookAt(0, 0, 0);
  const scene = new T.Scene();
  scene.add(new T.HemisphereLight(0xeeffff, 0x335361, 1.7));
  for (const [x, y, z, c] of [
    [-2, 5, 4, 0xffffff],
    [2, 1, -2, 0x5dffc1],
    [3, -4, 1, 0x4ab7ae],
  ]) {
    const key = new T.DirectionalLight(c, 2);
    key.position.set(x, y, z);
    scene.add(key);
  }
  const silver = new T.MeshPhongMaterial({
      color: 0x647783,
      specular: 0xffffff,
      shininess: 25,
    }),
    dark = new T.MeshPhongMaterial({ color: 0x152129, specular: 0xbadbe2 }),
    mint = new T.MeshPhongMaterial({
      color: 0x54f5b0,
      emissive: 0x0e7652,
      specular: 0xffffff,
    });
  targets.forEach((host, index) => {
    const i = Number(host.dataset?.model ?? index);
    if (host.dataset?.model) {
      mint.color.set(
        ["#4daaff", "#ff8836", "#ae70ff", "#ff4c59", "#ffc451", "#54f5b0"][i],
      );
      mint.emissive.copy(mint.color).multiplyScalar(0.53);
    }
    const group = new T.Group();
    scene.add(group);
    function add(geometry, material, x = 0, y = 0, z = 0) {
      const mesh = new T.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      group.add(mesh);
      return mesh;
    }
    if (emblem) {
      const geo = new T.ExtrudeGeometry(emblem, {
        depth: 4,
        bevelSegments: 5,
        steps: 1,
        bevelSize: 0.45,
        bevelThickness: 0.55,
      });
      geo.center();
      geo.scale(0.069, -0.069, 0.069);
      add(geo, [mint, silver]);
      camera.position.set(3.1, 1.25, 8);
      camera.lookAt(0, 0, 0);
    } else if (i === 3) {
      const shape = new T.Shape();
      shape.moveTo(-1.16, 0.94);
      shape.lineTo(0, 1.36);
      shape.lineTo(1.16, 0.94);
      shape.bezierCurveTo(1.1, -0.4, 1, -0.7, 0, -1.45);
      shape.bezierCurveTo(-1, -0.7, -1.1, -0.4, -1.16, 0.94);
      for (let j = 0; j < 5; j++)
        add(
          new T.ExtrudeGeometry(shape, {
            depth: 0.13,
            bevelSize: 0.04,
            bevelThickness: 0.05,
          }),
          j % 2 ? mint : silver,
          0,
          0,
          (j - 2) * 0.34,
        ).scale.setScalar(1 - j * 0.08);
      add(new T.OctahedronGeometry(0.54), mint, 0, 0, 0.92);
    } else if (i >= 4) {
      const geo =
        i === 4
          ? new T.IcosahedronGeometry(1.39)
          : new T.DodecahedronGeometry(1.31);
      const points = new Map();
      for (let j = 0; j < geo.attributes.position.count; j++) {
        const v = new T.Vector3().fromBufferAttribute(
          geo.attributes.position,
          j,
        );
        points.set(v.toArray().join(), v);
      }
      for (const v of points.values()) {
        add(new T.SphereGeometry(0.12, 12, 8), mint, ...v.toArray());
        const ray = add(
          new T.CylinderGeometry(0.025, 0.025, v.length(), 6),
          silver,
          ...v.clone().multiplyScalar(0.5).toArray(),
        );
        ray.quaternion.setFromUnitVectors(
          new T.Vector3(0, 1, 0),
          v.normalize(),
        );
      }
      const lines = new T.LineSegments(
        new T.EdgesGeometry(geo),
        new T.LineBasicMaterial({ color: mint.color }),
      );
      group.add(lines);
      geo.dispose();
      add(
        i === 4 ? new T.OctahedronGeometry(0.75) : new T.SphereGeometry(0.68),
        mint,
      );
      if (i === 5)
        for (let j = 0; j < 3; j++)
          add(
            new T.TorusGeometry(1.5, 0.035, 8, 64),
            j ? mint : silver,
          ).rotation.x = j;
    } else if (i === 0) {
      add(new T.IcosahedronGeometry(0.66, 0), mint);
      for (let j = 0; j < 3; j++) {
        const m = add(
          new T.TorusGeometry(0.92 + j * 0.28, 0.062, 10, 70),
          j === 1 ? silver : dark,
        );
        m.rotation.set(j * 0.94, 0.9 * j, 0);
        const node = new T.Mesh(new T.SphereGeometry(0.14), mint);
        node.position.x = 0.92 + j * 0.28;
        m.add(node);
      }
    } else if (i === 1) {
      for (let x = -1; x <= 1; x++)
        for (let y = -1; y <= 1; y++)
          for (let z = -1; z <= 1; z++) {
            const highlight = Math.abs(x) + Math.abs(y) + Math.abs(z) === 1;
            add(
              new RoundedBoxGeometry(0.61, 0.61, 0.61, 2, 0.07),
              highlight ? mint : y === 0 ? dark : silver,
              x * 0.74,
              y * 0.74,
              z * 0.74,
            );
          }
    } else {
      for (let j = -1; j < 2; j++) {
        const m = add(
          new RoundedBoxGeometry(2.42, 0.4, 1.55, 3, 0.12),
          j === 0 ? dark : mint,
          j * -0.16,
          j * 0.72,
          0,
        );
        m.rotation.y = -0.23;
        for (let k = -2; k < 3; k++) {
          const stripe = new T.Mesh(
            new T.BoxGeometry(0.09, 0.24, 0.02),
            j === 0 ? mint : dark,
          );
          stripe.position.set(k * 0.16 + 0.56, 0, 0.775);
          m.add(stripe);
        }
      }
    }
    renderer.render(scene, camera);
    const still = document.createElement("canvas");
    still.width = still.height = size;
    still.getContext("2d").drawImage(canvas, 0, 0);
    host.append(still);
    host.classList.add("rendered");
    group.traverse((o) => {
      o.geometry?.dispose();
      if (o.isLineSegments) o.material.dispose();
    });
    scene.remove(group);
  });
  for (const material of [silver, dark, mint]) material.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
}
