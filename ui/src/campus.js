// The campus at night: a cutaway 3D scene that doubles as the investigation map.
import * as T from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const FLOOR = 2.72, HEIGHT = 2.55, DEPTH = 4.4, BLACKWOOD = -4.6, MAIN = 6.3;
// id: [centre x, floor level, width, furniture, wall, floor]
const PLAN = {
  cs_classrooms: [BLACKWOOD - 4.35, 2, 2.9, 'classroom', 'cream', 'planks'],
  cs_hall: [BLACKWOOD - 1.45, 2, 2.9, 'hall', 'sage', 'tiles'],
  cs_office_a: [BLACKWOOD + 1.45, 2, 2.9, 'office', 'clay', 'planks'],
  cs_office_b: [BLACKWOOD + 4.35, 2, 2.9, 'office', 'sage', 'planks'],
  cs_labs: [BLACKWOOD, 1, 11.6, 'lab', 'sage', 'carpet'],
  blackwood_cafeteria: [BLACKWOOD - 2.9, 0, 5.8, 'cafeteria', 'clay', 'tiles'],
  blackwood_entrance: [BLACKWOOD + 2.9, 0, 5.8, 'entrance', 'cream', 'tiles'],
  main_labs: [MAIN, 1, 7, 'lab', 'sage', 'carpet'],
  main_entrance_1: [MAIN - 2.55, 0, 1.9, 'entrance', 'cream', 'tiles'],
  main_cafeteria: [MAIN, 0, 3.2, 'cafeteria', 'clay', 'tiles'],
  main_entrance_2: [MAIN + 2.55, 0, 1.9, 'entrance', 'cream', 'tiles']
};
const LIGHT = { classroom: '#ffd6a0', lab: '#bfe0ff', office: '#ffb86b', cafeteria: '#ffc98a', entrance: '#ffe0b0', hall: '#ffe2bd' };
const DEFAULT_ROOMS = ['cs_classrooms', 'cs_office_a', 'cs_labs', 'blackwood_cafeteria', 'blackwood_entrance', 'main_labs', 'main_cafeteria'];

let seed = 7;
const random = () => {
  seed = Math.imul(seed ^ seed >>> 15, seed | 1);
  seed ^= seed + Math.imul(seed ^ seed >>> 7, seed | 61);
  return ((seed ^ seed >>> 14) >>> 0) / 4294967296;
};
const material = (color, roughness = .8, metalness = 0, extra = {}) => new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const glowing = (emissive, emissiveIntensity, color = '#ffffff') => material(color, .4, 0, { emissive, emissiveIntensity });
function texture(width, height, draw, repeatX = 1, repeatY = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const map = new T.CanvasTexture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping; map.repeat.set(repeatX, repeatY);
  map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  return map;
}
function createTextures() {
  return {
    brick: texture(512, 512, (c, w, h) => {
      c.fillStyle = '#2c2522'; c.fillRect(0, 0, w, h);
      for (let y = 0; y < 16; y++) for (let x = -1; x < 8; x++) {
        const k = random(), left = x * 64 + (y % 2) * 32;
        c.fillStyle = `rgb(${92 + k * 40},${54 + k * 24},${44 + k * 18})`; c.fillRect(left + 2, y * 32 + 2, 60, 28);
        c.fillStyle = '#0002'; for (let i = 0; i < 7; i++) c.fillRect(left + random() * 58, y * 32 + random() * 26, random() * 9, 2);
      }
    }, 1.6, 1.4),
    planks: texture(512, 512, (c, w) => {
      for (let i = 0; i < 8; i++) {
        const k = random(); c.fillStyle = `rgb(${104 + k * 30},${73 + k * 20},${48 + k * 14})`; c.fillRect(0, i * 64, w, 63);
        for (let j = 0; j < 40; j++) { c.fillStyle = `rgba(30,15,5,${random() * .16})`; c.fillRect(random() * w, i * 64 + random() * 62, 60 + random() * 200, 1); }
      }
    }, 2, 1.5),
    tiles: texture(256, 256, c => {
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = ((x + y) % 2 ? 150 : 112) + random() * 14; c.fillStyle = `rgb(${v},${v},${v * .95})`; c.fillRect(x * 64, y * 64, 63, 63); }
    }, 3, 2),
    carpet: texture(256, 256, (c, w, h) => {
      c.fillStyle = '#3a4b58'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) { c.fillStyle = random() > .5 ? '#ffffff0d' : '#0000001c'; c.fillRect(random() * w, random() * h, 2, 2); }
    }, 3, 2)
  };
}

export function createCampus(canvas, { onPick, onHover, onThunder }) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Software graphics would take seconds per frame, so refuse them here.
  const probe = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }), info = probe?.getExtension('WEBGL_debug_renderer_info');
  if (!probe || /swiftshader|llvmpipe|softpipe|basic render/i.test(info ? probe.getParameter(info.UNMASKED_RENDERER_WEBGL) : '')) throw new Error('no graphics card');
  probe.getExtension('WEBGL_lose_context')?.loseContext();
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, .1, 260);
  scene.background = texture(4, 256, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h);
    [[0, '#0b1626'], [.45, '#1a2f45'], [.68, '#46505c'], [1, '#10161d']].forEach(stop => sky.addColorStop(...stop));
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
  });
  scene.fog = new T.FogExp2('#0d1722', .017);

  const maps = createTextures();
  const M = {
    brick: material('#ffffff', .92, 0, { map: maps.brick, bumpMap: maps.brick, bumpScale: 1.5 }),
    planks: material('#ffffff', .7, 0, { map: maps.planks }), tiles: material('#ffffff', .4, 0, { map: maps.tiles }), carpet: material('#ffffff', .9, 0, { map: maps.carpet }),
    cream: material('#b8b09b', .95), sage: material('#8fa09b', .95), clay: material('#a9907a', .95),
    stone: material('#7b8184', .85), dark: material('#1c2329', .6, .3), metal: material('#8f9aa1', .35, .8), wood: material('#7a5233', .55), oak: material('#a67a4d', .6),
    white: material('#d9dcd8', .6), cloth: material('#33485a', .9), red: material('#8e3526', .7), leaf: material('#1f3a2b', .95), bark: material('#33271f', 1),
    paper: material('#f3ead2', .8, 0, { emissive: '#c9b98d', emissiveIntensity: .25 }), night: material('#0b1a28', .12, .5, { emissive: '#17354d', emissiveIntensity: .7 }),
    screen: glowing('#5fb7d8', 1.6, '#0b1418'), off: material('#0b1116', .2), glow: glowing('#ffd9a0', 3.2), green: glowing('#4fd18b', 3), tape: glowing('#e8a020', .35, '#e8b13b'),
    warm: glowing('#ffb765', 1.1, '#14202a'), cold: glowing('#142c3f', .4, '#14202a')
  };
  const books = ['#7c3b2b', '#2f5560', '#b38a45', '#44613f', '#5a4058'].map(color => material(color, .8));
  const add = (parent, geometry, mat, x, y, z, turn = 0) => {
    const mesh = new T.Mesh(geometry, mat);
    mesh.position.set(x, y, z); mesh.rotation.y = turn;
    mesh.castShadow = mesh.receiveShadow = !(mat.emissiveIntensity > 1);
    parent.add(mesh); return mesh;
  };
  const box = (parent, mat, w, h, d, x, y, z, turn) => add(parent, new T.BoxGeometry(w, h, d), mat, x, y, z, turn);
  const rod = (parent, mat, top, bottom, h, x, y, z, sides = 16) => add(parent, new T.CylinderGeometry(top, bottom, h, sides), mat, x, y, z);

  // ---- furniture -----------------------------------------------------------
  function chair(parent, x, z, turn = 0, mat = M.cloth) {
    const c = new T.Group();
    box(c, mat, .36, .05, .36, 0, .36, 0); box(c, mat, .36, .4, .05, 0, .6, -.17);
    for (const a of [-.15, .15]) for (const b of [-.15, .15]) box(c, M.metal, .03, .36, .03, a, .18, b);
    c.position.set(x, 0, z); c.rotation.y = turn; parent.add(c);
  }
  function plant(parent, x, z) {
    rod(parent, M.red, .16, .12, .3, x, .15, z);
    for (let i = 0; i < 9; i++) add(parent, new T.ConeGeometry(.07, .7, 5), M.leaf, x, .55, z).rotation.set((random() - .5) * 1.1, random() * 6, (random() - .5) * 1.1);
  }
  const FURNITURE = {
    classroom(r, w) {
      box(r, M.white, 1.9, .95, .05, 0, 1.45, -DEPTH / 2 + .25);
      for (const x of [-.7, .6]) for (let row = 0; row < 3; row++) {
        const z = -.8 + row * 1.05;
        box(r, M.oak, .8, .05, .45, x, .62, z); for (const q of [-.36, .36]) box(r, M.metal, .03, .6, .38, x + q, .3, z);
        chair(r, x, z + .45, Math.PI);
      }
      box(r, M.wood, .8, .8, .45, w / 2 - .6, .4, -1.65);
    },
    office(r, w) {
      box(r, M.wood, 1.5, .08, .8, .3, .78, .2); box(r, M.wood, .5, .74, .7, -.2, .37, .2); box(r, M.wood, .08, .74, .7, 1, .37, .2);
      chair(r, .35, -.55, 0, M.red); chair(r, .1, 1.15, Math.PI);
      box(r, M.wood, 1.15, 2.1, .35, -w / 2 + .75, 1.05, -DEPTH / 2 + .32);
      for (let shelf = 0; shelf < 4; shelf++) for (let i = 0; i < 8; i++) box(r, books[Math.floor(random() * 5)], .09, .3 + random() * .09, .2, -w / 2 + .28 + i * .134, .32 + shelf * .5, -DEPTH / 2 + .5);
      rod(r, M.metal, .02, .02, .4, .8, 1.02, .1); rod(r, M.glow, .08, .17, .16, .8, 1.27, .1);
      box(r, M.paper, .28, .02, .36, .2, .83, .25, .3); plant(r, w / 2 - .3, 1.6);
    },
    hall(r, w) {
      for (let i = 0; i < 6; i++) { box(r, i % 3 ? M.cloth : M.red, .38, 1.75, .4, -w / 2 + .45 + i * .4, .88, -1.75); box(r, M.metal, .03, .16, .03, -w / 2 + .57 + i * .4, 1, -1.53); }
      box(r, M.oak, 1.5, .07, .4, .1, .42, .5); for (const x of [-.5, .7]) box(r, M.dark, .06, .4, .36, x, .2, .5);
      rod(r, M.dark, .16, .13, .55, 1.05, .28, -.5); plant(r, w / 2 - .35, 1.6);
    },
    lab(r, w) {
      const columns = Math.floor((w - (w > 8 ? 1.9 : .4)) / 1.5), shift = w > 8 ? -.85 : 0;
      for (let a = 0; a < columns; a++) for (let b = 0; b < 2; b++) {
        const x = (a - (columns - 1) / 2) * 1.5 + shift, z = -1.15 + b * 1.55;
        box(r, M.white, 1.25, .05, .62, x, .7, z); for (const q of [-.58, .58]) box(r, M.dark, .04, .7, .55, x + q, .35, z);
        box(r, M.dark, .66, .42, .05, x, 1.06, z - .14); box(r, random() > .35 ? M.screen : M.off, .6, .36, .02, x, 1.06, z - .105); box(r, M.dark, .06, .2, .06, x, .81, z - .16);
        box(r, M.dark, .42, .02, .14, x, .735, z + .16); chair(r, x, z + .62, Math.PI);
      }
    },
    cafeteria(r, w) {
      const tables = w > 4 ? [[-1.7, .9], [-.1, 1.15], [1.7, .7], [.8, -.35], [-1, -.35]] : [[-.75, .9], [.8, .55]];
      for (const [x, z] of tables) {
        rod(r, M.oak, .42, .42, .05, x, .72, z, 28); rod(r, M.dark, .04, .16, .7, x, .36, z); rod(r, M.white, .04, .03, .08, x + .1, .79, z);
        for (const turn of [0, 2.1, 4.2]) { const sx = x + Math.cos(turn + x) * .62, sz = z + Math.sin(turn + x) * .62; rod(r, M.red, .15, .15, .05, sx, .46, sz); rod(r, M.metal, .02, .09, .44, sx, .22, sz, 8); }
        rod(r, M.dark, .01, .01, .7, x, 2.2, z, 6); rod(r, M.glow, .05, .15, .13, x, 1.83, z);
      }
      const counter = Math.min(3.4, w - .7);
      box(r, M.wood, counter, 1, .55, 0, .5, -1.6); box(r, M.stone, counter + .1, .06, .65, 0, 1.03, -1.6); box(r, M.metal, .6, .5, .4, -counter / 2 + .5, 1.3, -1.65);
      for (let i = 0; i < 6; i++) rod(r, M.white, .05, .04, .1, i * .18, 1.11, -1.5, 10);
    },
    entrance(r, w) {
      for (const x of w > 3 ? [-1.4, -.35, .7] : [-.35]) {
        box(r, M.metal, .16, .95, 1, x, .48, -.2); box(r, M.green, .08, .03, .2, x, .97, -.2);
        rod(r, M.metal, .025, .025, .62, x + .38, .8, -.2, 8).rotation.z = Math.PI / 2;
      }
      if (w > 3) { box(r, M.wood, 1.4, 1, .5, 1.6, .5, -1.5); plant(r, -w / 2 + .4, 1.5); }
      plant(r, w / 2 - .3, 1.6); box(r, M.cloth, Math.min(1.5, w - .7), .02, 1.1, 0, .02, 1.4);
    }
  };

  // ---- buildings -----------------------------------------------------------
  const rooms = {}, moving = new Set();
  let paper, led;
  for (const [id, [x, level, w, kind, wall, floor]] of Object.entries(PLAN)) {
    const r = new T.Group(), y = level * FLOOR; r.position.set(x, y, 0); scene.add(r);
    box(r, M[floor], w, .16, DEPTH, 0, -.08, 0); box(r, M[wall], w, HEIGHT, .12, 0, HEIGHT / 2, -DEPTH / 2 + .06); box(r, M.stone, w, .05, .14, 0, .05, -DEPTH / 2 + .15);
    const windows = Math.max(1, Math.round(w / 2));
    for (let i = 0; i < windows; i++) {
      if (['hall', 'classroom'].includes(kind) || kind === 'office' && !i) continue;
      const wx = -w / 2 + w * (i + .5) / windows;
      box(r, M.white, 1.06, 1.16, .05, wx, 1.5, -DEPTH / 2 + .14); box(r, M.night, .94, 1.04, .05, wx, 1.5, -DEPTH / 2 + .16); box(r, M.white, .04, 1.04, .06, wx, 1.5, -DEPTH / 2 + .18);
    }
    FURNITURE[kind](r, w);
    const hit = new T.Mesh(new T.BoxGeometry(w, HEIGHT, DEPTH), new T.MeshBasicMaterial({ visible: false }));
    hit.position.y = HEIGHT / 2; hit.userData.id = id; r.add(hit);
    if (x + w / 2 < (x < 1 ? BLACKWOOD + 5.8 : MAIN + 3.5) - .1) box(scene, M.brick, .14, FLOOR, DEPTH - .2, x + w / 2, y + FLOOR / 2 - .1, 0);
    rooms[id] = { w, kind, hit, active: false, flash: 0, center: new T.Vector3(x, y + HEIGHT / 2, 0) };
  }
  { // the printer that started it all
    const p = new T.Group();
    box(p, M.dark, 1.05, .75, .85, 0, .375, 0); box(p, M.white, .95, .5, .75, 0, 1, 0); box(p, M.dark, .8, .05, .6, 0, 1.28, -.03); box(p, M.dark, .72, .09, .1, 0, .98, .36);
    led = box(p, glowing('#ff5a3c', 4), .09, .05, .02, .36, 1.17, .38); paper = box(p, M.paper, .52, .015, .5, 0, .95, .55);
    moving.add(led).add(paper); p.position.set(BLACKWOOD + 4.8, FLOOR, .1); p.rotation.y = -.35; scene.add(p);
  }
  const tape = new T.Group(); moving.add(tape); scene.add(tape);
  for (const x of [-.95, .95]) rod(tape, M.dark, .035, .05, .95, x, .47, 0, 8);
  box(tape, M.tape, 1.9, .09, .02, 0, .85, 0); box(tape, M.tape, 1.9, .09, .02, 0, .55, 0);

  function shell(x, w, floors, name) {
    const h = FLOOR * floors;
    for (const side of [-1, 1]) {
      box(scene, M.brick, .24, h + .1, DEPTH + .2, x + side * (w / 2 + .12), h / 2, 0);
      for (let i = 0; i < floors; i++) for (const z of [-1, .9]) box(scene, random() > .4 ? M.warm : M.cold, .04, 1.1, .85, x + side * (w / 2 + .25), i * FLOOR + 1.35, z);
    }
    for (let i = 0; i <= floors; i++) box(scene, M.stone, w + .7, .17, DEPTH + .4, x, i * FLOOR - .1, 0);
    for (const z of [-1, 1]) box(scene, M.brick, w + .5, .55, .2, x, h + .25, z * DEPTH / 2);
    box(scene, M.dark, w, .05, DEPTH, x, h + .02, 0); box(scene, M.metal, 1.1, .7, .9, x - w / 4, h + .4, -.6); box(scene, M.metal, .8, .5, .8, x + w / 4, h + .3, -.9); rod(scene, M.metal, .03, .03, 2.2, x + w / 3, h + 1.1, -1, 6);
    const letters = texture(1024, 160, (c, cw, ch) => { c.font = '800 124px "Sofia Sans Condensed", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText(name, cw / 2, ch / 2); });
    const sign = new T.Mesh(new T.PlaneGeometry(3.7, .58), new T.MeshBasicMaterial({ map: letters, transparent: true, color: '#ffcf8a', toneMapped: false }));
    sign.position.set(x, h + .27, DEPTH / 2 + .13); scene.add(sign);
  }

  // ---- grounds -------------------------------------------------------------
  // Wet asphalt: a mirror lies under a surface whose puddles are see-through.
  const mirror = new Reflector(new T.PlaneGeometry(160, 240), { textureWidth: 640, textureHeight: 400, color: 0x8a97a3, clipBias: .003 });
  mirror.rotation.x = -Math.PI / 2; mirror.position.y = -.2; scene.add(mirror);
  const reflect = mirror.onBeforeRender; let tickCount = 0, mirrorEvery = 3;
  mirror.onBeforeRender = (...args) => { if (tickCount % mirrorEvery === 0) reflect.apply(mirror, args); };
  const puddles = texture(1024, 1024, (c, w, h) => {
    c.fillStyle = '#d2d2d2'; c.fillRect(0, 0, w, h); c.filter = 'blur(16px)';
    for (let i = 0; i < 70; i++) { c.fillStyle = `rgba(70,70,70,${.5 + random() * .5})`; c.beginPath(); c.ellipse(random() * w, random() * h, 20 + random() * 85, 10 + random() * 34, random() * 3, 0, 7); c.fill(); }
    c.filter = 'none'; for (let i = 0; i < 30000; i++) { c.fillStyle = random() > .5 ? '#ffffff16' : '#00000022'; c.fillRect(random() * w, random() * h, 2, 2); }
  }, 7, 12); puddles.colorSpace = T.NoColorSpace;
  const asphalt = new T.Mesh(new T.PlaneGeometry(160, 240), material('#27313a', .62, .1, { alphaMap: puddles, transparent: true, bumpMap: puddles, bumpScale: 2 }));
  asphalt.rotation.x = -Math.PI / 2; asphalt.position.y = -.19; asphalt.receiveShadow = true; scene.add(asphalt);
  for (let i = 0; i < 9; i++) box(scene, M.stone, 1.15, .05, .75, -1.4 + i * 1.18, -.17, 4.3 + Math.sin(i * .7) * .2);
  for (const [x, z] of [[1.85, 4.2], [-11.6, 4.6], [10.6, 4.7]]) {
    rod(scene, M.dark, .05, .09, 3.3, x, 1.45, z, 10); box(scene, M.dark, .5, .08, .2, x + .18, 3.12, z); box(scene, M.glow, .3, .05, .15, x + .27, 3.06, z);
    const lamp = new T.SpotLight('#ffc680', 75, 11, .62, .75, 1.6); lamp.position.set(x + .27, 3.05, z); lamp.target.position.set(x + .27, -.2, z + .2); scene.add(lamp, lamp.target);
    const beam = new T.Mesh(new T.ConeGeometry(1.75, 3.2, 32, 1, true), new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
      vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 v; void main(){ gl_FragColor=vec4(1.,.76,.46,pow(clamp(v.y,0.,1.),2.2)*.17); }'
    })); beam.position.set(x + .27, 1.45, z); scene.add(beam);
  }
  for (const [x, z, size] of [[1.9, -1.2, 1.2], [-13, 1.5, 1.3], [11.8, .5, 1.15], [14, -3, 1.5], [-15.5, -2.5, 1.7]]) {
    rod(scene, M.bark, .08 * size, .16 * size, 1.7 * size, x, .65 * size, z, 7);
    for (let i = 0; i < 9; i++) add(scene, new T.IcosahedronGeometry((.5 + random() * .35) * size, 1), M.leaf, x + (random() - .5) * 1.3 * size, (1.75 + random() * 1.3) * size, z + (random() - .5) * 1.3 * size).scale.y = .75;
  }
  const facades = Array.from({ length: 4 }, () => material('#0d141c', 1, 0, {
    emissive: '#ffb469', emissiveIntensity: .75, emissiveMap: texture(32, 64, (c, w, h) => {
      c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
      for (let a = 0; a < 12; a++) for (let b = 0; b < 5; b++) if (random() > .66) { c.fillStyle = random() > .3 ? '#ffd9a8' : '#9fc7e8'; c.fillRect(3 + b * 6, 3 + a * 5, 3, 2); }
    })
  }));
  for (let i = 0; i < 50; i++) { const h = 3 + random() * 9; box(scene, facades[i % 4], 1.4 + random(), h, 1.4, -47 + i * 1.9 + random(), h / 2, -20 - random() * 13).castShadow = false; }
  const moon = new T.DirectionalLight('#7fa6d6', 1.5); moon.position.set(9, 16, 13); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -20, right: 20, top: 15, bottom: -9 }); moon.shadow.bias = -.0006; moon.shadow.normalBias = .04; scene.add(moon);
  const ambient = new T.HemisphereLight('#5c7c9e', '#17130f', .75); scene.add(ambient);
  const lights = DEFAULT_ROOMS.map(() => { const light = new T.PointLight('#ffffff', 0, 7.5, 1.7); scene.add(light); return light; });

  // ---- people --------------------------------------------------------------
  function figure(coat, umbrella) {
    const person = new T.Group(), cloth = material(coat, .9);
    const body = add(person, new T.LatheGeometry([[.2, .38], [.19, .55], [.15, .8], [.17, .98], [.15, 1.06], [.06, 1.11], [.001, 1.12]].map(p => new T.Vector2(...p)), 18), cloth, 0, 0, 0); body.scale.z = .72;
    add(person, new T.SphereGeometry(.1, 16, 12), material('#a5775a', .8), 0, 1.23, 0).scale.y = 1.2; add(person, new T.SphereGeometry(.112, 16, 12), M.bark, 0, 1.27, -.025);
    add(person, new T.CapsuleGeometry(.045, .42, 4, 8), cloth, -.19, .8, 0); const arm = add(person, new T.CapsuleGeometry(.045, umbrella ? .3 : .42, 4, 8), cloth, umbrella ? .13 : .19, umbrella ? .98 : .8, umbrella ? .12 : 0);
    if (umbrella) { arm.rotation.x = -1.1; add(person, new T.SphereGeometry(.56, 10, 5, 0, Math.PI * 2, 0, 1.05), material(umbrella, .7, 0, { side: T.DoubleSide }), .05, 1.2, .1); rod(person, M.metal, .012, .012, .75, .05, 1.36, .14, 5); }
    const legs = [-.08, .08].map(x => { const leg = box(person, M.dark, .1, .5, .12, x, .22, 0); leg.geometry.translate(0, -.05, 0); return leg; });
    person.traverse(o => { o.castShadow = false; }); moving.add(person); scene.add(person);
    return { person, walk(stride) { legs[0].rotation.x = Math.sin(stride) * .5; legs[1].rotation.x = -Math.sin(stride) * .5; } };
  }
  const walkers = [['#253240', '#8e3526'], ['#40302a', '#1f2a33'], ['#2f3b31', '#2f5560'], ['#3c3346', '#b38a45']].map(([coat, umbrella], i) => ({ ...figure(coat, umbrella), x: -9 + i * 5.4, z: 3.6 + i * .62, speed: (i % 2 ? -1 : 1) * (.55 + random() * .35) }));
  const stranger = figure('#0c1115'); stranger.person.visible = false;

  // ---- weather -------------------------------------------------------------
  const DROPS = 2400, streaks = new Float32Array(DROPS * 6);
  const drops = Array.from({ length: DROPS }, () => [(random() - .5) * 46, random() * 17, random() < .72 ? 2.9 + random() * 13 : -3 - random() * 9, 13 + random() * 7]);
  const rainGeometry = new T.BufferGeometry(); rainGeometry.setAttribute('position', new T.BufferAttribute(streaks, 3));
  const rain = new T.LineSegments(rainGeometry, new T.LineBasicMaterial({ color: '#a9c8de', transparent: true, opacity: .2 })); rain.frustumCulled = false; scene.add(rain);
  const splashes = Array.from({ length: 50 }, () => {
    const ring = new T.Mesh(new T.RingGeometry(.09, .11, 18), new T.MeshBasicMaterial({ color: '#7e98a8', transparent: true, opacity: .3, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set((random() - .5) * 28, -.17, 3 + random() * 8); ring.userData.age = random(); scene.add(ring); return ring;
  });

  // Thousands of small boxes would be slow one by one, so static meshes are merged by material.
  function bake() {
    scene.updateMatrixWorld(true);
    const groups = new Map();
    scene.traverse(o => {
      if (!o.isMesh || !o.material.isMeshStandardMaterial || o === asphalt) return;
      for (let p = o; p; p = p.parent) if (moving.has(p)) return;
      const key = o.material.uuid + o.castShadow; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(o);
    });
    for (const list of groups.values()) {
      const merged = new T.Mesh(mergeGeometries(list.map(o => (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld))), list[0].material);
      merged.castShadow = list[0].castShadow; merged.receiveShadow = true;
      for (const o of list) { o.removeFromParent(); o.geometry.dispose(); }
      scene.add(merged);
    }
    renderer.shadowMap.needsUpdate = true;
  }

  // ---- picture -------------------------------------------------------------
  const composer = new EffectComposer(renderer, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 2 }));
  const bloom = new UnrealBloomPass(new T.Vector2(4, 4), .42, .7, .82);
  const film = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, time: { value: 0 } },
    vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float time; varying vec2 v;
      float grain(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2))+time)*43758.5); }
      void main(){ vec4 c=texture2D(tDiffuse,v); c.rgb*=1.-smoothstep(.42,.95,distance(v,vec2(.42,.5)))*.62; c.rgb+=(grain(v*900.)-.5)*.035; c.rgb=mix(c.rgb,c.rgb*vec3(.95,1.,1.06),.6); gl_FragColor=c; }`
  });
  composer.addPass(new RenderPass(scene, camera)); composer.addPass(bloom); composer.addPass(new OutputPass()); composer.addPass(film);

  let inset = { top: 0, right: 0, bottom: 0 }, scale = Math.min(devicePixelRatio, 1.25), active = true, focused = null, hovered = null, crime = null, opening = null, pace = 2.4, frames = 0;
  const pins = {}, aim = { position: new T.Vector3(), target: new T.Vector3() }, look = new T.Vector3(0, 5, 0), pointer = { x: 0, y: 0 }, v = new T.Vector3();
  camera.position.set(17, 15, 46);
  const HALF = Math.tan(Math.PI / 12);
  function reframe() {
    const w = innerWidth, h = innerHeight, tall = Math.max(120, h - inset.top - inset.bottom), shown = Math.max(.3, (w - inset.right) / tall), zoom = h / tall;
    const reach = (width, height) => Math.max(width / shown, height) * zoom / (2 * HALF);
    if (focused) {
      const room = rooms[focused], span = Math.min(room.w, 6.4), side = room.w > 8 && focused === 'cs_labs' ? 2.9 : 0;
      aim.position.set(room.center.x + side + .7, room.center.y + .75, reach(span + 1.2, 3.6) + 1.6); aim.target.set(room.center.x + side, room.center.y - .1, 0);
    } else {
      const distance = reach(24, 12.6); aim.position.set(5, 8.2, distance); aim.target.set(-.3, 4.1, 0);
    }
    scene.fog.density = .017 * Math.min(1, 34 / Math.max(aim.position.z, 34));
  }
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(scale); renderer.setSize(w, h, false); composer.setPixelRatio(scale); composer.setSize(w, h);
    camera.aspect = w / h; camera.setViewOffset(w, h, inset.right / 2, (inset.bottom - inset.top) / 2, w, h); camera.updateProjectionMatrix(); reframe();
  }
  addEventListener('resize', resize);

  const ray = new T.Raycaster(), spot = new T.Vector2();
  function pick(e) {
    spot.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(spot, camera);
    return ray.intersectObjects(Object.values(rooms).filter(r => r.active).map(r => r.hit))[0]?.object.userData.id ?? null;
  }
  addEventListener('pointermove', e => {
    pointer.x = e.clientX / innerWidth - .5; pointer.y = e.clientY / innerHeight - .5;
    if (e.target !== canvas || !crime || focused) return;
    const id = pick(e); if (id !== hovered) { hovered = id; onHover(id); } canvas.style.cursor = id ? 'pointer' : '';
  });
  canvas.addEventListener('click', e => { if (crime && !opening) onPick(pick(e)); });

  function runOpening(dt) {
    opening.time += dt;
    const { time, x, y } = opening, enter = Math.min(1, Math.max(0, (time - 1.4) / 1.5)), leave = Math.min(1, Math.max(0, (time - 4.3) / 1.4)), beat = time < 1.4 ? 0 : time < 3.2 ? 1 : time < 5.7 ? 2 : 3;
    if (beat !== opening.beat) { opening.beat = beat; opening.onBeat(beat); }
    stranger.person.visible = time > 1.4 && time < 5.7;
    stranger.person.position.set(x - 1.7 + enter * 1.6 + leave * 1.7, y, 1.55); stranger.person.rotation.y = enter < 1 || leave > 0 ? Math.PI / 2 : Math.PI; stranger.walk(enter < 1 || leave > 0 ? time * 8 : 0);
  }

  let last = performance.now(), clock = 0, bolt = 0, nextBolt = 9, average = .016, quality = 0, checkAt = 3;
  function draw(now) {
    requestAnimationFrame(draw);
    const dt = Math.min(Math.max(now - last, 0) / 1000, .05); last = now; // a frame can be stamped before setActive() ran
    if (!active || document.hidden) return;
    clock += dt; tickCount++; frames++;
    const ease = 1 - Math.exp(-dt * (calm ? 60 : pace)); pace = Math.min(2.8, pace + dt * .4);
    v.copy(aim.position); if (!calm) { v.x += pointer.x * (focused ? .9 : 3); v.y -= pointer.y * (focused ? .4 : 1.6); }
    camera.position.lerp(v, ease); look.lerp(aim.target, ease); camera.lookAt(look);
    if (opening) runOpening(dt);
    for (const [id, room] of Object.entries(rooms)) {
      if (!room.active) continue;
      let power = room.kind === 'lab' ? (room.w > 8 ? 17 : 11) : 9;
      if (focused && focused !== id) power *= .35; if (hovered === id || focused === id) power *= 1.6;
      if (opening) power *= id === crime ? .45 : .5;
      if (id === crime && !calm && Math.sin(clock * 23) * Math.sin(clock * 7.3) > .82) power *= .55;
      room.flash = Math.max(0, room.flash - dt * 1.4); room.light.intensity += (power * (1 + room.flash * 1.6) - room.light.intensity) * Math.min(1, dt * 9);
      const pin = pins[id]; if (!pin) continue;
      v.copy(room.center); v.y += 1.02; v.z = 2.3; v.project(camera);
      pin.style.transform = `translate(${(v.x + 1) / 2 * innerWidth}px,${(1 - v.y) / 2 * innerHeight}px) translate(-50%,-50%)`;
    }
    const feed = calm ? 1 : Math.min(1, clock % 9 / 2.4); paper.position.z = .34 + feed * .3; paper.rotation.x = feed * .14; led.material.emissiveIntensity = 2 + Math.sin(clock * 6) * 2;
    if (!calm) {
      for (const w of walkers) {
        w.person.visible = !focused; w.x += w.speed * dt; if (Math.abs(w.x) > 16) w.x = -Math.sign(w.speed) * 16;
        const stride = clock * 7 * Math.abs(w.speed); w.person.position.set(w.x, -.19 + Math.abs(Math.sin(stride)) * .045, w.z); w.person.rotation.y = w.speed > 0 ? Math.PI / 2 : -Math.PI / 2; w.walk(stride);
      }
      drops.forEach((d, i) => { d[1] -= d[3] * dt; if (d[1] < -.2) d[1] = 16; streaks.set([d[0], d[1], d[2], d[0] + .03, d[1] + .42, d[2]], i * 6); }); rainGeometry.attributes.position.needsUpdate = true;
      for (const s of splashes) { s.userData.age += dt * 1.7; if (s.userData.age > 1) { s.userData.age = 0; s.position.x = (Math.random() - .5) * 28; s.position.z = 2.8 + Math.random() * 8; } s.scale.setScalar(.4 + s.userData.age * 2.4); s.material.opacity = .32 * (1 - s.userData.age); }
      if (clock > nextBolt) { bolt = 1; nextBolt = clock + 18 + Math.random() * 14; setTimeout(onThunder, 700); } bolt = Math.max(0, bolt - dt * 1.1); ambient.intensity = .75 + bolt * 1.3;
    }
    film.uniforms.time.value = clock % 10; composer.render();
    // Slower laptops: step the picture quality down until it runs smoothly.
    average = average * .95 + dt * .05;
    if (clock > checkAt && average > .025 && quality < 4) {
      quality++; checkAt = clock + 3;
      if (quality === 1) mirrorEvery = 8; else if (quality === 2) scale *= .85; else if (quality === 3) mirror.visible = false; else { scale *= .8; bloom.enabled = false; }
      if (quality % 2 === 0) resize();
    }
  }

  const api = {
    pins,
    get camera() { return camera.position.toArray(); }, get frames() { return frames; }, get quality() { return quality; },
    setCase(places, scene) {
      crime = scene; focused = hovered = null; const ids = places.length ? places.map(p => p.id) : DEFAULT_ROOMS;
      for (const id in rooms) rooms[id].active = false;
      lights.forEach((light, i) => {
        const id = ids[i], room = rooms[id]; light.intensity = 0; if (!room) return;
        room.active = true; room.light = light; light.color.set(LIGHT[room.kind]); light.position.copy(room.center).add(v.set(0, .92, .5));
      });
      tape.visible = !!scene; if (scene) { const { center, w } = rooms[scene]; tape.position.set(center.x + (scene === 'cs_labs' ? 4.4 : 0), center.y - HEIGHT / 2, 1.85); tape.scale.x = Math.min(1, (w - .3) / 1.9); }
      reframe();
    },
    focus(id) { focused = id; hovered = null; pace = id ? 1.6 : 2.8; reframe(); },
    hover(id) { hovered = id; },
    flash(id) { if (rooms[id]) rooms[id].flash = 1; },
    startOpening(onBeat) { const { center } = rooms[crime]; opening = { time: calm ? 6 : 0, beat: -1, x: center.x + (crime === 'cs_labs' ? 2.9 : 0), y: center.y - HEIGHT / 2, onBeat }; api.focus(crime); },
    stopOpening() { opening = null; stranger.person.visible = false; },
    setInset(next) { inset = { top: 0, ...next }; resize(); },
    setActive(on) { active = on; last = performance.now(); }
  };
  api.setCase([], null); resize();
  document.fonts.load('800 60px "Sofia Sans Condensed"').catch(() => {}).then(() => { shell(BLACKWOOD, 11.6, 3, 'BLACKWOOD'); shell(MAIN, 7, 2, 'MAIN'); bake(); requestAnimationFrame(draw); });
  return api;
}
