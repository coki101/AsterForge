import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// A procedural studio reflection map. Broad strips light the bevels without an HDR download.
function studio() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const g = c.getContext("2d"),
    grad = g.createLinearGradient(0, 0, 0, 256);
  for (const [y, color] of [
    [0, "#223138"],
    [0.25, "#b1c7d7"],
    [0.38, "#121c23"],
    [0.49, "#32404d"],
    [0.52, "#090e13"],
    [0.76, "#4d6872"],
    [1, "#122022"],
  ])
    grad.addColorStop(y, color);
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 256);
  for (const [x, y, w, h] of [
    [45, 62, 38, 95],
    [180, 22, 98, 61],
    [308, 90, 8, 90],
    [411, 42, 45, 92],
    [0, 166, 512, 4],
  ]) {
    g.fillStyle = "white";
    g.fillRect(x, y, w, h);
  }
  const map = new T.CanvasTexture(c);
  map.mapping = T.EquirectangularReflectionMapping;
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
const tau = 2 * Math.PI;
function machine(scene, lite) {
  const body = new T.Group();
  scene.add(body);
  const env = studio();
  const metal = (color, reflectivity) =>
    new T.MeshPhongMaterial({
      color,
      specular: 0x9aafba,
      shininess: 52,
      envMap: env,
      combine: T.AddOperation,
      reflectivity,
    });
  const steel = metal(0x263039, 0.42),
    carbon = metal(0x0b1115, 0.12),
    edge = metal(0x687880, 0.62);
  const light = new T.MeshBasicMaterial({ color: 0x76ffcf }),
    line = new T.MeshBasicMaterial({ color: 0x2d997a });
  const glass = new T.MeshPhongMaterial({
    color: 0x24eeac,
    transparent: true,
    opacity: 0.27,
    depthWrite: false,
    envMap: env,
    reflectivity: 0.45,
    combine: T.AddOperation,
  });
  const slab = (w, h, y, mat, r = 0.07) => {
    const m = new T.Mesh(new RoundedBoxGeometry(w, h, w, lite ? 1 : 2, r), mat);
    m.position.y = y;
    body.add(m);
    return m;
  };
  const batch = (parent, material, boxes) => {
    const mesh = new T.InstancedMesh(
      new T.BoxGeometry(),
      material,
      boxes.length,
    );
    const o = new T.Object3D();
    boxes.forEach(([x, y, z, w, h, d, a = 0], i) => {
      o.position.set(x, y, z);
      o.rotation.y = a;
      o.scale.set(w, h, d);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    parent.add(mesh);
    return mesh;
  };
  const fins = [],
    traces = [],
    diodes = [],
    slots = [];
  // Chamfered base, heat spreader, suspended logic boards and luminous seams.
  for (const [y, w, h, m] of [
    [-1.42, 2.52, 0.14, carbon],
    [-1.31, 2.78, 0.09, steel],
    [-1.24, 2.8, 0.034, light],
    [-1.1, 2.9, 0.24, carbon],
    [-0.96, 2.88, 0.042, edge],
    [-0.9, 2.7, 0.08, steel],
    [-0.57, 2.45, 0.055, light],
    [-0.47, 2.58, 0.15, steel],
    [-0.37, 2.51, 0.05, carbon],
    [0.01, 2.21, 0.09, glass],
    [0.083, 2.24, 0.04, edge],
    [0.14, 2.12, 0.08, carbon],
    [0.2, 1.46, 0.04, light],
    [0.25, 1.38, 0.065, steel],
  ])
    slab(w, h, y, m);
  for (let i = 0; i < 4; i++) {
    const a = (i * tau) / 4,
      s = Math.sin(a),
      c = Math.cos(a);
    function add(arr, x, y, z, w, h, d) {
      arr.push([x * c + z * s, y, z * c - x * s, w, h, d, a]);
    }
    for (let j = -21; j <= 21; j++) {
      const x = j * 0.061;
      add(fins, x, -1.1, 1.45, 0.021, 0.16, 0.028);
      if (j % 3 === 0) add(diodes, x * 0.9, -0.47, 1.293, 0.06, 0.021, 0.008);
      if (Math.abs(j) < 16) {
        add(slots, x, 0.141, 1.064, 0.038, 0.045, 0.009);
        const z = 0.76 + ((j + 16) % 5) * 0.045;
        add(
          j % 4 === 0 ? diodes : traces,
          x * 0.73,
          0.183,
          z,
          0.012,
          0.008,
          (z - 0.71) * 2,
        );
        add(traces, x, -0.342, 1.09, 0.011, 0.008, 0.24);
      }
    }
    for (let j = 0; j < 7; j++) {
      const x = (j - 3) * 0.255;
      add(traces, x, -0.18, 0.765, 0.008, 0.31, 0.008);
      add(diodes, x, -0.25 + (j % 3) * 0.06, 0.765, 0.014, 0.072, 0.014);
      add(fins, x, -0.729, 0.93, 0.14, 0.24, 0.14);
      add(diodes, x, -0.73, 0.93, 0.152, 0.025, 0.152);
    }
  }
  batch(body, edge, fins);
  batch(body, line, traces);
  batch(body, light, diodes);
  batch(body, steel, slots);
  const chip = new T.Group();
  body.add(chip);
  const crystal = slab(1.17, 1.17, 1.14, glass, 0.045);
  chip.add(crystal);
  const shell = slab(0.89, 0.89, 1.14, metal(0x04382e, 0.22));
  chip.add(shell);
  const frame = new T.LineSegments(
    new T.EdgesGeometry(new T.BoxGeometry(1.164, 1.164, 1.164)),
    new T.LineBasicMaterial({ color: 0x93ffdd }),
  );
  frame.position.y = 1.14;
  chip.add(frame);
  const pins = [];
  for (let i = 0; i < 13; i++)
    for (let j = 0; j < 13; j++) {
      let x = (i - 6) * 0.082,
        z = (j - 6) * 0.082;
      if (i % 3 === 0 || j % 3 === 0)
        pins.push([x, 0.42, z, 0.007, 0.25, 0.007]);
      if (
        ((i === 0 || i === 12) && (j < 3 || j > 9)) ||
        ((j === 0 || j === 12) && (i < 3 || i > 9))
      )
        pins.push([x, 1.14, z, 0.012, 1.02, 0.012]);
    }
  batch(chip, line, pins);
  const tex = document.createElement("canvas");
  tex.width = tex.height = 256;
  const ctx = tex.getContext("2d");
  ctx.scale(4, 4);
  ctx.translate(8, 7);
  ctx.fillStyle = "#a5ffde";
  ctx.shadowBlur = 20;
  ctx.shadowColor = "#00ff99";
  for (const path of document.querySelectorAll(".brand:first-child svg path")) {
    ctx.fill(new Path2D(path.getAttribute("d")));
    if (path.nextElementSibling === null) break;
  }
  const face = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(tex),
    transparent: true,
  });
  for (let i = 0; i < 5; i++) {
    const m = new T.Mesh(new T.PlaneGeometry(0.92, 0.92), face);
    if (i === 4) m.rotation.x = -Math.PI / 2;
    else m.rotation.y = (i * tau) / 4;
    m.position.y = 1.14;
    m.translateZ(0.45);
    chip.add(m);
  }
  const ambient = new T.HemisphereLight(0xe8ffff, 0x23504b, 1.5);
  scene.add(ambient);
  const key = new T.DirectionalLight(0xdaefff, 2.2);
  key.position.set(-4, 6, 3);
  scene.add(key);
  const energy = new T.PointLight(0x36ffb0, 5, 4);
  energy.position.set(0, 0.64, 0);
  scene.add(energy);
  const bottom = energy.clone();
  bottom.position.y = -0.725;
  bottom.intensity = 3;
  scene.add(bottom);
  // Additive billboards approximate scattered light in the gaps.
  const fog = document.createElement("canvas");
  fog.width = fog.height = 128;
  const f = fog.getContext("2d"),
    g = f.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "#81ffcc");
  g.addColorStop(0.35, "#21ffb060");
  g.addColorStop(1, "#00fa9a00");
  f.fillStyle = g;
  f.fillRect(0, 0, 128, 128);
  const halo = new T.SpriteMaterial({
    map: new T.CanvasTexture(fog),
    depthWrite: false,
    blending: T.AdditiveBlending,
    opacity: 0.55,
  });
  for (const [y, w, h] of [
    [1.14, 3, 2.9],
    [0.32, 3.8, 1.2],
    [-0.22, 4, 1],
    [-0.75, 4.7, 0.9],
  ]) {
    const sprite = new T.Sprite(halo);
    sprite.scale.set(w, h, 1);
    sprite.position.y = y;
    scene.add(sprite);
  }
  const orbit = new T.Group();
  scene.add(orbit);
  const matrix = new T.Matrix4();
  const network = [],
    points = [],
    ticks = [];
  for (let i = 0; i < 180; i++) {
    const a = (i * tau) / 180,
      x = Math.cos(a),
      z = Math.sin(a);
    ticks.push([
      2.68 * x,
      -1.32,
      2.68 * z,
      i % 5 ? 0.014 : 0.029,
      0.01,
      i % 5 ? 0.046 : 0.13,
      -a + Math.PI / 2,
    ]);
    const r = 2.1 + (0.5 + 0.5 * Math.sin(i * 32)) * 1.02;
    points.push(r * x, Math.sin(i * 72.3) * 1.85, r * z);
    if (i % 15 === 0)
      network.push(new T.Vector3(x * 2.35, 0.72 * Math.sin(a * 3), z * 2.35));
  }
  batch(orbit, line, ticks);
  const dots = new T.BufferGeometry();
  dots.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  orbit.add(
    new T.Points(
      dots,
      new T.PointsMaterial({
        color: 0x80ffc8,
        size: 0.022,
        transparent: true,
        opacity: 0.8,
      }),
    ),
  );
  const cables = new T.LineLoop(
    new T.BufferGeometry().setFromPoints(network),
    new T.LineBasicMaterial({
      color: 0x54f5b0,
      transparent: true,
      opacity: 0.35,
    }),
  );
  orbit.add(cables);
  const nodes = new T.InstancedMesh(
    new T.SphereGeometry(0.043, 8, 6),
    light,
    network.length,
  );
  orbit.add(nodes);
  for (const [r, y] of [
    [2.55, -1.32],
    [2.82, -1.32],
    [2.38, 0.04],
  ]) {
    const ring = new T.Mesh(
      new T.RingGeometry(r, r + 0.005, 150),
      new T.MeshBasicMaterial({
        side: T.DoubleSide,
        color: 0x418572,
        transparent: true,
        opacity: 0.65,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = y;
    orbit.add(ring);
  }
  return {
    env,
    update(t, x, active, agents, services) {
      if (agents !== undefined) {
        nodes.count = Math.min(network.length, Number(agents));
        cables.geometry.setDrawRange(0, nodes.count);
        cables.material.opacity = active ? 0.62 + 0.24 * Math.sin(t * 4) : 0.25;
        energy.color.set(
          active ? 0x52beff : services === "0" ? 0xff894c : 0x36ffb0,
        );
      }
      body.rotation.y = -0.67 + Math.sin(t * 0.26) * 0.21 + x * 0.18;
      chip.position.y = 0.045 * Math.sin(t * 1.6);
      orbit.rotation.y = t * 0.11;
      energy.intensity = 5 + 1.6 * Math.sin(t * 2) + (active ? 3 : 0);
      halo.opacity = 0.48 + 0.08 * Math.sin(t * 2);
      network.forEach((v, i) => {
        v.y = 0.68 * Math.sin(i * 1.57 + t * 0.65);
        nodes.setMatrixAt(i, matrix.makeTranslation(v.x, v.y, v.z));
        cables.geometry.attributes.position.setXYZ(i, v.x, v.y, v.z);
      });
      cables.geometry.attributes.position.needsUpdate =
        nodes.instanceMatrix.needsUpdate = true;
    },
  };
}
export function mount(host, reduce) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    powerPreference: "low-power",
  });
  if (!context) return;
  // Keep the frame queue bounded on software and integrated renderers.
  let fence;
  const info = context.getExtension("WEBGL_debug_renderer_info");
  const software =
    !!info &&
    /swiftshader|llvmpipe|software|softpipe/i.test(
      context.getParameter(info.UNMASKED_RENDERER_WEBGL),
    );
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(34, 1, 0.1, 45),
    model = machine(scene, software);
  let t = 0,
    last = 0,
    frame,
    x = 0,
    y = 0,
    tx = 0,
    ty = 0,
    slow = 0;
  const low = innerWidth < 700 || navigator.hardwareConcurrency <= 4;
  let quality = software ? 0.8 : Math.min(devicePixelRatio, low ? 1.15 : 1.55);
  const diagnostics =
    new URLSearchParams(location.search).get("performance") === "1";
  const label = document.createElement("span");
  if (diagnostics) {
    label.className = "diagnostics";
    label.textContent = "Measuring WebGL…";
    host.parentElement.append(label);
  }
  let since = 0,
    frames = 0;
  function size() {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(
      Math.min(quality, (low ? 760 : 1550) / Math.max(w, h)),
    );
    renderer.setSize(w, h, false);
  }
  function draw(now) {
    const dt = now - last;
    if (!reduce.matches) frame = requestAnimationFrame(draw);
    if (dt < (low ? 32 : 16) && last && !reduce.matches) return;
    if (fence) {
      if (context.clientWaitSync(fence, 0, 0) === context.TIMEOUT_EXPIRED)
        return;
      context.deleteSync(fence);
    }
    if (last && dt > 70 && ++slow >= 5 && quality > 0.55) {
      quality = Math.max(0.55, quality * 0.8);
      size();
      slow = 0;
    }
    last = now;
    t += Math.min(0.06, dt / 1000);
    x += (tx - x) * 0.07;
    y += (ty - y) * 0.07;
    model.update(
      t,
      x,
      host.dataset.running === "true",
      host.dataset.agents,
      host.dataset.services,
    );
    const angle = 0.425 + y * 0.08,
      dist = Math.max(9.75, 10.75 / camera.aspect) + 0.16 * Math.sin(0.53 * t);
    camera.position.set(
      x * 0.65,
      dist * Math.sin(angle),
      dist * Math.cos(angle),
    );
    camera.lookAt(0, -0.07, 0);
    renderer.render(scene, camera);
    if (diagnostics) {
      if (!since) since = now;
      else frames++;
      if (now - since >= 2000) {
        label.textContent =
          (software ? "Software" : info ? "WebGL" : "WebGL (unknown)") +
          " · " +
          ((frames * 1000) / (now - since)).toFixed(1) +
          " FPS · " +
          canvas.width +
          "×" +
          canvas.height +
          " · " +
          renderer.info.render.calls +
          " calls";
        since = now;
        frames = 0;
      }
    }
    fence = context.fenceSync(context.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!canvas.isConnected) {
      host.append(canvas);
      host.classList.add("ready");
    }
  }
  function restart() {
    cancelAnimationFrame(frame);
    last = 0;
    size();
    draw(performance.now());
  }
  host.onpointermove = (e) => {
    if (reduce.matches) return;
    const r = host.getBoundingClientRect();
    tx = ((e.clientX - r.left) / r.width) * 2 - 1;
    ty = ((e.clientY - r.top) / r.height) * 2 - 1;
  };
  host.onpointerleave = () => {
    tx = ty = 0;
  };
  const resize = new ResizeObserver(restart);
  resize.observe(host);
  reduce.addEventListener("change", restart);
  restart();
  function dispose() {
    if (!canvas.isConnected) return;
    cancelAnimationFrame(frame);
    resize.disconnect();
    reduce.removeEventListener("change", restart);
    host.onpointerleave = host.onpointermove = null;
    scene.traverse((o) => {
      o.geometry?.dispose();
      o.material?.map?.dispose();
      o.material?.dispose();
      if (o.isInstancedMesh) o.dispose();
    });
    if (fence) context.deleteSync(fence);
    model.env.dispose();
    renderer.dispose();
    if (!context.isContextLost()) renderer.forceContextLoss();
    label.remove();
    canvas.remove();
    host.classList.remove("ready");
  }
  canvas.addEventListener("webglcontextlost", dispose, { once: true });
  return dispose;
}
