import {
  ACESFilmicToneMapping, BackSide, BoxGeometry, BufferAttribute, Color, Curve, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, PerspectiveCamera,
  PMREMGenerator, Scene, SphereGeometry, TubeGeometry, Vector3, WebGLRenderer,
} from "three";

const TUBE = 0.27, SEGMENTS = 260, SIDES = 56, GAP = 0.24;

class Circle extends Curve<Vector3> {
  getPoint(t: number, out = new Vector3()) {
    // Starts at the left, where the gap is, so that drawing less of the tube opens it there.
    const a = Math.PI + t * Math.PI * 2;
    return out.set(Math.cos(a), Math.sin(a), 0);
  }
}

/** A dark studio with a few long lamps. Polished metal is only as good as what it reflects. */
function studio() {
  const s = new Scene();
  const box = new BoxGeometry();
  const add = (color: number, strength: number, pos: [number, number, number], size: [number, number, number]) => {
    const m = new Mesh(box, new MeshBasicMaterial({ color: new Color(color).multiplyScalar(strength) }));
    m.position.set(...pos); m.scale.set(...size); m.lookAt(0, 0, 0); s.add(m);
  };
  // The room shades from a bright ceiling to a dark horizon and back, which is what makes metal look like metal.
  const dome = new SphereGeometry(20, 64, 128), at = dome.attributes.position!, shade = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) {
    const y = at.getY(i) / 20, x = at.getX(i) / 20;
    const v = y > 0 ? 0.1 + 1.25 * y ** 0.8 : 0.62 * Math.max(0, 1 + y * 1.25) ** 2.2 + 0.05;
    const l = v * (0.82 + 0.3 * Math.sin(x * 5 + y * 3));
    shade.set([l, l * 0.975, l * 1.0], i * 3);
  }
  dome.setAttribute("color", new BufferAttribute(shade, 3));
  s.add(new Mesh(dome, new MeshBasicMaterial({ vertexColors: true, side: BackSide })));
  add(0xffffff, 11, [0, 9, 2], [9, 3.2, 0.1]); add(0xffffff, 7, [-9, 1, 4], [1.6, 10, 0.1]); add(0xffeee6, 6, [9, 2, 3], [2.6, 9, 0.1]);
  add(0xffffff, 3, [2, -2, 10], [7, 1, 0.1]); add(0x151015, 1, [0, -9, 0], [16, 5, 0.1]); add(0x0a080a, 1, [-5, 2, 9], [1.6, 9, 0.1]); add(0x120e12, 1, [5, 4, 8], [1.1, 9, 0.1]); add(0x2a262b, 1, [0, 3, -9], [12, 2, 0.1]); add(0xff9aa8, 2.2, [5, -7, -6], [8, 2, 0.1]);
  return s;
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const ease = (v: number) => { const x = clamp(v); return x * x * x * (x * (x * 6 - 15) + 10); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function startRings(host: HTMLElement) {
  const track = host.closest<HTMLElement>("[data-track]");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  const scene = new Scene(), camera = new PerspectiveCamera(28, 1, 0.1, 50);
  camera.position.z = 10;
  const pm = new PMREMGenerator(renderer), env = pm.fromScene(studio(), 0.015);
  scene.environment = env.texture;

  const tube = new TubeGeometry(new Circle(), SEGMENTS, TUBE, SIDES, false), cap = new SphereGeometry(TUBE, 48, 32);
  const chrome = new MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: 0.07 });
  const lacquer = new MeshPhysicalMaterial({ color: 0x7a0216, metalness: 0.25, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.72 });
  const a = new Mesh(tube, chrome);
  const openTube = tube.clone(), b = new Group(), end1 = new Mesh(cap, lacquer), end2 = new Mesh(cap, lacquer);
  b.add(new Mesh(openTube, lacquer), end1, end2);
  const all = new Group(); all.add(a, b); scene.add(all);

  const circle = new Circle();
  function setGap(gap: number) {
    // Draw a whole number of segments and start past the middle of the gap, so both ends move.
    const hidden = Math.round((gap / 2) * SEGMENTS);
    openTube.setDrawRange(hidden * SIDES * 6, (SEGMENTS - hidden * 2) * SIDES * 6);
    circle.getPoint(hidden / SEGMENTS, end1.position); circle.getPoint(1 - hidden / SEGMENTS, end2.position);
  }

  let p = 0, w = 0, h = 0, mx = 0, my = 0, tx = 0, ty = 0, frame = 0, visible = true, first = true;
  const read = () => {
    if (!track) return 1;
    const r = track.getBoundingClientRect();
    return clamp(-r.top / Math.max(1, r.height - innerHeight));
  };
  function size() {
    w = host.clientWidth; h = host.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, w < 700 ? 1.5 : 1.75));
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  function draw(now: number) {
    frame = 0;
    const goal = read();
    p = first || calm ? goal : p + (goal - p) * 0.085; first = false;
    tx += (mx - tx) * 0.05; ty += (my - ty) * 0.05;
    const t = calm ? 0 : now / 1000, tall = w / h < 0.85;
    const right = tall ? 0 : 0.42, spread = tall ? 0.42 : 1;

    const meet = ease((p - 0.12) / 0.5), close = ease((p - 0.66) / 0.2), turn = ease((p - 0.18) / 0.8);
    const float = (1 - meet) * 0.09;
    a.position.set(mix(-0.2 + right, -0.5, meet), mix(0.95 * spread, 0, meet) + Math.sin(t * 0.7) * float, mix(-0.6, 0, meet));
    a.rotation.set(mix(0.75, 0, meet) + Math.sin(t * 0.4) * float, mix(-0.75, 0, meet) + t * 0.1 * (1 - meet), 0);
    b.position.set(mix(1.1, 0.5, meet), mix(tall ? 0.05 : -0.72, 0, meet) + Math.cos(t * 0.6) * float, mix(0.9, 0, meet));
    // Side-on to the other ring, so that the ring passes through the gap.
    b.rotation.set(mix(0.55, Math.PI / 2, meet), mix(0.5, 0, meet), mix(-0.9, 0, meet) + Math.sin(t * 0.5) * float);
    setGap(GAP * (1 - close));

    all.rotation.set(mix(0.05, 0.55, turn) + ty * 0.14, mix(0, 0.65, turn) + close * Math.PI * 0.5 + tx * 0.22 + (calm ? 0 : Math.sin(t * 0.25) * 0.08), mix(0, 0.18, turn));
    const s = (tall ? mix(0.6, 0.7, meet) : 1.12) * mix(1, 0.98, turn);
    all.scale.setScalar(s);
    const half = Math.tan((camera.fov * Math.PI) / 360) * 10;
    all.position.set(tall ? 0 : half * camera.aspect * (track ? 0.45 : 0), tall && track ? half * mix(0.5, 0.42, meet) : 0, 0);
    renderer.render(scene, camera);
    if (visible && (!calm || Math.abs(goal - p) > 0.001)) next();
  }
  const next = () => { if (!frame) frame = requestAnimationFrame(draw); };
  const move = (e: PointerEvent) => { mx = (e.clientX / innerWidth) * 2 - 1; my = (e.clientY / innerHeight) * 2 - 1; };
  const resize = new ResizeObserver(() => { size(); next(); });
  const seen = new IntersectionObserver(([e]) => { visible = e!.isIntersecting; if (visible) next(); });
  renderer.domElement.addEventListener("webglcontextlost", () => { host.classList.add("still"); host.classList.remove("live"); });
  host.append(renderer.domElement); host.classList.add("live");
  resize.observe(host); seen.observe(host);
  addEventListener("pointermove", move, { passive: true }); addEventListener("scroll", next, { passive: true });

  return () => {
    cancelAnimationFrame(frame); resize.disconnect(); seen.disconnect();
    removeEventListener("pointermove", move); removeEventListener("scroll", next);
    renderer.domElement.remove(); tube.dispose(); openTube.dispose(); cap.dispose(); chrome.dispose(); lacquer.dispose(); env.dispose(); pm.dispose(); renderer.dispose();
  };
}
