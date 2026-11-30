import * as THREE from 'three';

const canvas = document.querySelector('#world');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#9ab4c2');
scene.fog = new THREE.Fog('#9ab4c2', 28, 70);
const camera = new THREE.PerspectiveCamera(67, window.innerWidth / window.innerHeight, 0.1, 150);

scene.add(new THREE.HemisphereLight('#d7e7e9', '#293943', 2.05));
const sun = new THREE.DirectionalLight('#fff1d4', 3.1);
sun.position.set(-7, 14, 6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -18; sun.shadow.camera.right = 18; sun.shadow.camera.top = 20; sun.shadow.camera.bottom = -18;
scene.add(sun);

const mat = (color, roughness = 0.75, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const palette = {
  ink: mat('#17272c', .5, .18), dark: mat('#26363b', .5, .25), brass: mat('#b99d68', .33, .72),
  stone: mat('#b9c1bc', .32, .12), wall: mat('#d7d9d2', .82), green: mat('#b7d85d', .48, .08),
  glass: new THREE.MeshPhysicalMaterial({ color: '#a9c6d0', roughness: .17, metalness: .1, transparent: true, opacity: .33, side: THREE.DoubleSide })
};
const stageGroups = {};
let currentRoot;
function makeStage(id) {
  const group = new THREE.Group(); group.name = id; group.visible = false; scene.add(group); stageGroups[id] = group; return group;
}
function setBuildRoot(group) { currentRoot = group; }
function box(name, size, position, material, cast = true, receive = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.name = name; mesh.position.set(...position); mesh.castShadow = cast; mesh.receiveShadow = receive; currentRoot.add(mesh); return mesh;
}
function cylinder(name, radiusTop, radiusBottom, height, position, material, segments = 18) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), material);
  mesh.name = name; mesh.position.set(...position); mesh.castShadow = true; mesh.receiveShadow = true; currentRoot.add(mesh); return mesh;
}
function sphere(name, radius, position, material, scale = [1, 1, 1]) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 20, 16), material);
  mesh.name = name; mesh.position.set(...position); mesh.scale.set(...scale); mesh.castShadow = true; currentRoot.add(mesh); return mesh;
}
function textTexture(lines, background = '#17272c') {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const ctx = c.getContext('2d'); ctx.fillStyle = background; ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = '#d6f379'; ctx.lineWidth = 3; ctx.strokeRect(18, 18, c.width - 36, c.height - 36);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2f0e7'; ctx.font = '600 39px Arial'; ctx.fillText(lines[0], 512, 102);
  ctx.fillStyle = '#d6f379'; ctx.font = '500 16px Arial'; ctx.fillText(lines[1], 512, 170);
  const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace; return texture;
}
function sign(lines, position, size, bg) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), new THREE.MeshBasicMaterial({ map: textTexture(lines, bg), side: THREE.DoubleSide }));
  mesh.position.set(...position); currentRoot.add(mesh); return mesh;
}
function makePlant(x, z, scale = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(scale); currentRoot.add(g);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(.48, .36, .75, 16), mat('#677276', .65)); pot.position.y = .36; pot.castShadow = true; g.add(pot);
  const soil = new THREE.Mesh(new THREE.CylinderGeometry(.39, .39, .05, 16), mat('#28352d')); soil.position.y = .75; g.add(soil);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const leaf = new THREE.Mesh(new THREE.CapsuleGeometry(.095, .8 + (i % 3) * .18, 4, 7), mat(i % 2 ? '#637e61' : '#7d9a71', .8));
    leaf.position.set(Math.cos(a) * .27, 1.28 + (i % 3) * .1, Math.sin(a) * .27); leaf.rotation.z = Math.cos(a) * .3; leaf.rotation.x = Math.sin(a) * .3; leaf.castShadow = true; g.add(leaf);
  }
}
function makePerson(x, z, outfit = '#31495a') {
  const group = new THREE.Group(); group.name = 'studio receptionist'; group.position.set(x, 0, z); currentRoot.add(group);
  const skin = mat('#c88c70'), suit = mat(outfit, .52), hair = mat('#2b2424', .9), shirt = mat('#ece8d9', .72);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(.34, .74, 4, 10), suit); torso.position.y = 1.65; torso.castShadow = true; group.add(torso);
  const collar = new THREE.Mesh(new THREE.ConeGeometry(.19, .4, 4), shirt); collar.position.set(0, 1.96, .02); collar.rotation.y = Math.PI / 4; group.add(collar);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.28, 20, 16), skin); head.position.y = 2.36; head.scale.set(.85, 1, .83); head.castShadow = true; group.add(head);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(.29, 18, 12, 0, Math.PI * 2, 0, Math.PI * .54), hair); cap.position.set(0, 2.42, -.015); cap.scale.set(.9, 1.08, .9); group.add(cap);
  const bun = new THREE.Mesh(new THREE.SphereGeometry(.16, 14, 12), hair); bun.position.set(0, 2.52, -.2); group.add(bun);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(.105, .48, 3, 8), suit); arm.position.set(side * .42, 1.62, .04); arm.rotation.z = side * -.22; arm.castShadow = true; group.add(arm);
  }
}
function desk(x, z, width = 5.7) {
  box('reception desk body', [width, 1.1, 1.3], [x, .76, z], palette.dark);
  box('reception desktop', [width + .35, .16, 1.55], [x, 1.38, z], palette.brass);
  box('desk front inset', [width - .9, .62, .055], [x, .73, z + .67], mat('#36484a', .38, .2));
  box('desk light strip', [width - 1.3, .035, .07], [x, .42, z + .72], palette.green, false);
  box('reception monitor', [1.15, .72, .12], [x - 1.12, 1.85, z - .4], mat('#152228', .3, .25));
  box('monitor stand', [.15, .31, .15], [x - 1.12, 1.53, z - .38], palette.brass);
  box('guest book', [.75, .06, .54], [x + 1.15, 1.51, z], mat('#374649', .9));
}

// Exterior: a close, low-angle forecourt and glass tower entrance.
const exterior = makeStage('exterior'); setBuildRoot(exterior);
box('forecourt', [48, .35, 48], [0, -.22, 2], mat('#718087', .4, .12));
box('tower core', [22, 34, .75], [0, 17, -13], mat('#344b54', .27, .36));
box('tower west edge', [1.15, 35, .9], [-11.1, 17.5, -12.7], palette.brass);
box('tower east edge', [1.15, 35, .9], [11.1, 17.5, -12.7], palette.brass);
box('tower crown', [23, 1.1, 1.1], [0, 34.4, -12.8], palette.ink);
for (let r = 0; r < 8; r++) {
  const y = 3.4 + r * 3.7;
  for (let c = 0; c < 6; c++) {
    const x = -8.9 + c * 3.55;
    box(`tower glazing ${r}-${c}`, [2.6, 3.05, .08], [x, y, -12.56], new THREE.MeshPhysicalMaterial({ color: c % 2 ? '#71909a' : '#8da5a9', roughness: .22, metalness: .22, transparent: true, opacity: .88 }), false, false);
  }
  box(`tower floor line ${r}`, [21.4, .11, .14], [0, y - 1.83, -12.43], palette.brass, false, false);
}
for (let c = 0; c < 7; c++) box(`tower mullion ${c}`, [.075, 31, .16], [-10.4 + c * 3.46, 18, -12.4], palette.ink, false, false);
box('entry pavilion', [11.5, 5.2, 4], [0, 2.6, -8.8], mat('#26383f', .29, .24));
box('entry glass', [8.7, 3.8, .09], [0, 2.35, -6.72], palette.glass, false, false);
box('entrance door left', [2, 3.7, .14], [-1, 2.3, -6.63], mat('#66828b', .22, .22), false, false);
box('entrance door right', [2, 3.7, .14], [1, 2.3, -6.63], mat('#66828b', .22, .22), false, false);
box('entry canopy', [14, .38, 3.1], [0, 5.25, -7.7], palette.brass);
sign(['CHRISTOPHER & ASSOCIATES', 'DESIGN WITH DISTINCTION'], [0, 7.1, -12.25], [9.1, 2.25]);
for (const x of [-9, 9]) {
  box('forecourt plinth', [3.2, .45, 2.6], [x, .08, -5.4], palette.dark);
  cylinder('architectural tree trunk', .14, .25, 3.1, [x, 1.75, -5.4], mat('#6b5b49'));
  sphere('architectural tree crown', 1.25, [x, 3.8, -5.4], mat('#667e69'), [1, 1.25, 1]);
}
for (let i = 0; i < 7; i++) box('approach light', [.08, .65, .08], [-7.2 + i * 2.4, .32, 1.2], palette.green, false);

// Lobby: the original atrium scene, now connected to the visit.
const atrium = makeStage('atrium'); setBuildRoot(atrium);
box('polished stone floor', [24, .25, 26], [0, -.18, -1.2], palette.stone);
box('atrium back wall', [24, 9, .42], [0, 4.3, -13.8], palette.wall);
box('left wing', [.45, 9, 26], [-12, 4.3, -1.2], palette.wall);
box('right wing', [.45, 9, 26], [12, 4.3, -1.2], palette.wall);
box('upper mezzanine', [24, .5, 3.2], [0, 6.65, -7.5], mat('#738187', .52, .15));
box('ceiling canopy', [24, .38, 26], [0, 8.8, -1.2], mat('#d2d7d2', .55));
box('ceiling inset', [11, .08, 13], [0, 8.56, -2.2], mat('#75858a', .4, .2), false);
for (let i = 0; i < 7; i++) {
  const x = -9.4 + i * 3.13;
  box(`window ${i + 1}`, [2.75, 6.4, .12], [x, 4.15, 11.72], palette.glass, false, false);
  box(`window mullion ${i + 1}`, [.065, 6.55, .18], [x + 1.52, 4.15, 11.62], palette.brass, false, false);
}
box('window sill', [24, .22, .3], [0, .78, 11.52], palette.dark);
for (let i = 0; i < 13; i++) {
  const w = 1.2 + ((i * 7) % 5) * .38, h = 2.8 + ((i * 11) % 7) * .68;
  box(`distant city ${i + 1}`, [w, h, .35], [-11 + i * 1.85, h / 2 - .35, 20], mat('#728993', .85), false, false);
}
box('ceiling light', [2.1, .045, .58], [0, 8.34, -1.2], new THREE.MeshBasicMaterial({ color: '#fff0cf' }), false, false);
for (const x of [-8, -4, 0, 4, 8]) { const light = new THREE.PointLight('#ffe2ad', 9, 8, 2); light.position.set(x, 7.95, -1.2); atrium.add(light); }
sign(['CHRISTOPHER & ASSOCIATES', 'DESIGN WITH DISTINCTION'], [0, 5.75, -13.48], [7.8, 1.95]);
desk(0, -4.1); makePerson(1.45, -5.05);
for (const x of [7.1, 9.35]) {
  box('elevator surround', [1.95, 5.7, .42], [x, 2.85, -13.42], palette.dark);
  box('elevator doors', [1.55, 4.75, .08], [x, 2.45, -13.16], mat('#89969a', .34, .58));
  box('elevator split', [.035, 4.65, .1], [x, 2.45, -13.09], mat('#536269', .32, .55), false);
  box('elevator light', [.04, 4.82, .04], [x - .76, 2.47, -13.06], palette.green, false);
  box('floor indicator', [.65, .34, .07], [x, 5.58, -13.12], mat('#182529', .24));
  const number = new THREE.Mesh(new THREE.PlaneGeometry(.48, .19), new THREE.MeshBasicMaterial({ map: textTexture(['48', 'DESIGN FLOOR']), side: THREE.DoubleSide }));
  number.scale.set(.42, .36, 1); number.position.set(x, 5.58, -13.065); atrium.add(number);
}
box('elevator direction panel', [2.2, .7, .08], [8.2, 6.1, -13.12], mat('#25373a', .43));
sign(['THE DESIGN FLOOR', 'ELEVATORS · 01—02'], [8.2, 6.1, -13.065], [2.05, .55]);
makePlant(-9, -3.2, 1.1); makePlant(9.6, -2.8, .92); makePlant(-9.5, 7.6, .82);

// Elevator ride: a compact cabin makes the floor transition a scene of its own.
const lift = makeStage('lift'); setBuildRoot(lift);
box('lift cabin floor', [8, .25, 9], [0, -.15, 0], mat('#56666b', .26, .27));
box('lift ceiling', [8, .3, 9], [0, 7, 0], mat('#d8d8d0', .46));
box('lift back wall', [8, 7, .3], [0, 3.5, -4.4], mat('#738187', .32, .35));
box('lift side left', [.3, 7, 9], [-4, 3.5, 0], mat('#26373c', .34, .3));
box('lift side right', [.3, 7, 9], [4, 3.5, 0], mat('#26373c', .34, .3));
box('lift door left', [1.94, 6.4, .12], [-1, 3.2, 4.25], mat('#b2b7b1', .26, .55));
box('lift door right', [1.94, 6.4, .12], [1, 3.2, 4.25], mat('#b2b7b1', .26, .55));
box('lift center seam', [.035, 6.3, .13], [0, 3.2, 4.17], palette.dark, false);
box('lift handrail', [6.4, .12, .16], [0, 1.15, -4.15], palette.brass);
sign(['48TH FLOOR', 'DESIGN DEPARTMENT · SUITE 4801'], [0, 4.35, -4.18], [4.8, 1.35]);
box('lift control panel', [.22, 3.4, .22], [-3.5, 3.3, .6], palette.brass);
box('lift floor display', [.09, .75, .7], [-3.34, 5.2, .6], palette.ink);
for (let i = 0; i < 6; i++) cylinder('lift button', .13, .13, .09, [-3.32, 4.3 - i * .48, .6], i === 0 ? palette.green : palette.brass, 14);
const liftLight = new THREE.PointLight('#ffe7bb', 15, 12, 2); liftLight.position.set(0, 6.4, 0); lift.add(liftLight);

// Floor 48 corridor: short approach from the elevator to the studio door.
const corridor = makeStage('corridor'); setBuildRoot(corridor);
box('design floor corridor', [18, .24, 24], [0, -.18, -1], mat('#a9b2ad', .3, .1));
box('corridor back wall', [18, 7, .4], [0, 3.4, -13], mat('#24383e', .5, .1));
box('corridor left wall', [.36, 7, 24], [-9, 3.4, -1], mat('#d7d9d2', .7));
box('corridor right wall', [.36, 7, 24], [9, 3.4, -1], mat('#d7d9d2', .7));
box('corridor ceiling', [18, .26, 24], [0, 7.1, -1], mat('#d5d9d2', .58));
box('corridor runner', [5.4, .035, 19], [0, -.035, -1.9], mat('#73827f', .83));
box('corridor runner inset', [3.2, .04, 18.5], [0, -.01, -1.9], mat('#a8b29e', .78));
for (let i = 0; i < 8; i++) box(`corridor glass panel ${i}`, [1.85, 4.7, .08], [-7.1 + i * 2.03, 3.2, 10.75], palette.glass, false, false);
box('corridor window rail', [16.2, .12, .15], [0, 5.6, 10.65], palette.brass, false, false);
for (const x of [-6, 0, 6]) box('ceiling strip', [2.4, .06, .4], [x, 6.55, -1], new THREE.MeshBasicMaterial({ color: '#f7edcd' }), false, false);
box('office door surround', [5.4, 5.9, .38], [0, 2.95, -12.55], palette.dark);
box('office glass door', [3.9, 4.8, .11], [0, 2.5, -12.3], palette.glass, false, false);
sign(['CHRISTOPHER & ASSOCIATES', 'DESIGN STUDIO · SUITE 4801'], [0, 5.4, -12.2], [4.8, 1.05]);
box('suite number plaque', [1.5, .55, .08], [3.25, 4.9, -12.2], palette.brass, false, false);
makePlant(-6.4, -4.7, .9); makePlant(6.2, 3.4, .9);

// Office reception: a second, more personal version of the welcome desk.
const office = makeStage('office'); setBuildRoot(office);
box('office floor', [22, .25, 24], [0, -.18, -1], mat('#d0ccc1', .36, .05));
box('office rear wall', [22, 8, .42], [0, 3.8, -13], mat('#253940', .64));
box('office left wall', [.38, 8, 24], [-11, 3.8, -1], mat('#d9dbd3', .75));
box('office right wall', [.38, 8, 24], [11, 3.8, -1], mat('#d9dbd3', .75));
box('office ceiling', [22, .28, 24], [0, 8.05, -1], mat('#d8d9d2', .56));
for (let i = 0; i < 6; i++) box('office window', [3.25, 5.4, .1], [-8.1 + i * 3.25, 3.7, 10.6], palette.glass, false, false);
sign(['MAKE SOMETHING', 'DESIGN DEPARTMENT · SUITE 4801'], [0, 6.25, -12.75], [6.8, 1.6]);
desk(0, -4.2, 6.4); makePerson(1.55, -5.15, '#53606b');
box('design shelf', [4.3, 3.2, .5], [-7.5, 1.6, -7.2], mat('#677276', .64));
for (let i = 0; i < 4; i++) box('design book', [.55, 1.7 + (i % 2) * .4, .58], [-8.9 + i * .9, 1.1 + (i % 2) * .2, -6.85], [mat('#bd825f'), mat('#536f77'), mat('#ccbd8e'), mat('#707c61')][i]);
box('work table', [5.3, .16, 2.2], [-6.8, 1, 2.3], mat('#8c7657', .44));
for (const x of [-9.1, -4.5]) for (const z of [1.35, 3.25]) box('work table leg', [.14, .98, .14], [x, .43, z], mat('#364449', .52, .18));
for (let i = 0; i < 3; i++) box('sample design board', [1.25, .06, 1.5], [-8.1 + i * 1.4, 1.11, 2.2], [mat('#d96e4f'), mat('#5a7481'), mat('#d6c987')][i], false);
makePlant(8.3, -5.6, .95);

// Final gallery: display the generated commission artwork as a proper framed piece.
const gallery = makeStage('gallery'); setBuildRoot(gallery);
box('gallery floor', [22, .25, 24], [0, -.18, -1], mat('#9da8a3', .28, .16));
box('gallery feature wall', [14, 9, .55], [0, 4.25, -10.6], mat('#d5d7d0', .8));
box('gallery left wing', [.42, 9, 22], [-10, 4.25, -1], mat('#24373d', .58));
box('gallery right wing', [.42, 9, 22], [10, 4.25, -1], mat('#24373d', .58));
box('gallery ceiling', [20, .28, 22], [0, 8.8, -1], mat('#e3e1d8', .6));
sign(['CHRISTOPHER & ASSOCIATES', 'A DESIGN COMMISSION'], [-2.7, 7.05, -10.28], [6.6, 1.35]);
box('print frame', [4.7, 7.1, .3], [-2.7, 3.85, -10.08], palette.brass);
box('print backing', [4.42, 6.82, .13], [-2.7, 3.85, -9.88], mat('#f1eee3', .48));
const printTexture = new THREE.TextureLoader().load('./assets/skyline-bloom-print.png'); printTexture.colorSpace = THREE.SRGBColorSpace;
const printMaterial = new THREE.MeshBasicMaterial({ map: printTexture });
const print = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 6.15), printMaterial); print.position.set(-2.7, 3.85, -9.79); gallery.add(print);
box('gallery bench', [4.4, .42, 1], [-2.7, .23, -4.2], mat('#25383d', .38, .1));
for (const x of [-6.7, 6.7]) {
  const spot = new THREE.SpotLight('#fff0cf', 38, 16, Math.PI / 6, .45, 1.5); spot.position.set(x, 7.9, -7); spot.target.position.set(x * .45, 2.6, -9.4); gallery.add(spot, spot.target);
}
sign(['SKYLINE BLOOM', 'LIMITED EDITION ART PRINT'], [4.3, 3.3, -9.8], [3.7, 1.05], '#25383d');
makePlant(-7.2, -2.9, .9);

// The visitor avatar remains in the same world while each stage group changes.
const player = new THREE.Group(); player.name = 'visitor'; scene.add(player);
const avatar = new THREE.Group(); avatar.visible = false; player.add(avatar);
const avatarBodyMat = mat('#d5e0dc', .64, .08), avatarAccent = mat('#d6f379', .45, .1), avatarSkin = mat('#be8c70', .76);
const avatarTorso = new THREE.Mesh(new THREE.CapsuleGeometry(.28, .62, 4, 9), avatarBodyMat); avatarTorso.position.y = 1.08; avatarTorso.castShadow = true; avatar.add(avatarTorso);
const avatarHead = new THREE.Mesh(new THREE.SphereGeometry(.22, 16, 14), avatarSkin); avatarHead.position.y = 1.74; avatarHead.castShadow = true; avatar.add(avatarHead);
const avatarBand = new THREE.Mesh(new THREE.TorusGeometry(.223, .045, 8, 20), avatarAccent); avatarBand.position.y = 1.7; avatar.add(avatarBand);
const avatarLegL = new THREE.Mesh(new THREE.CapsuleGeometry(.115, .47, 3, 8), mat('#364c58', .7)); avatarLegL.position.set(-.13, .42, 0); avatar.add(avatarLegL);
const avatarLegR = avatarLegL.clone(); avatarLegR.position.x = .13; avatar.add(avatarLegR);
const avatarArmL = new THREE.Mesh(new THREE.CapsuleGeometry(.09, .45, 3, 8), avatarBodyMat); avatarArmL.position.set(-.36, 1.04, 0); avatarArmL.rotation.z = -.12; avatar.add(avatarArmL);
const avatarArmR = avatarArmL.clone(); avatarArmR.position.x = .36; avatarArmR.rotation.z = .12; avatar.add(avatarArmR);
const avatarShadow = new THREE.Mesh(new THREE.CircleGeometry(.43, 24), new THREE.MeshBasicMaterial({ color: '#142124', transparent: true, opacity: .35, depthWrite: false }));
avatarShadow.rotation.x = -Math.PI / 2; avatarShadow.position.y = .02; player.add(avatarShadow);

const stageInfo = [
  { key: 'exterior', location: 'ARRIVAL', title: 'A very serious address', description: 'Christopher & Associates welcomes you to the corporate home of custom design.', rationale: 'I could never afford a skyscraper in real life, but in the metaverse the possibilities are wide open. A larger-than-life headquarters lets even a small studio show how ambitious it feels about its work.', spawn: [0, 0, 8.5], yaw: 0, bounds: [-11, 11, -6.7, 10.5], hint: 'Enter the headquarters' },
  { key: 'atrium', location: 'ATRIUM', title: 'Welcome to headquarters', description: 'The receptionist will point you toward the design floor.', rationale: 'Good customer service starts with making people feel welcome. A greeter gives each visitor a human introduction, answers questions, and helps them find their way to the next step.', spawn: [0, 0, 6.2], yaw: 0, bounds: [-10.7, 10.7, -12.3, 10.5], colliders: [{ x: 0, z: -4.1, w: 6.1, d: 1.7 }, { x: -9, z: -3.2, w: 1.3, d: 1.3 }, { x: 9.6, z: -2.8, w: 1.2, d: 1.2 }], hint: 'Speak with reception' },
  { key: 'lift', location: 'ELEVATOR', title: 'Forty-eight floors, give or take', description: 'A brief ride to the Christopher & Associates design floor.', rationale: 'Familiar details make an unfamiliar virtual place easier to understand. The elevator adds a recognizable real-world touch and gives the visit a small moment of anticipation on the way to the studio.', spawn: [0, 0, .4], yaw: 0, cameraDistance: 2.8, cameraHeight: 1.7, bounds: [-3.4, 3.4, -3.5, 3.2], hint: 'Press E to ride to floor 48' },
  { key: 'corridor', location: 'FLOOR 48', title: 'The design floor', description: 'Suite 4801 is just beyond the glass doors.', rationale: 'A corridor and suite door make the arrival feel familiar. The route helps visitors understand where they are and creates a clear transition from the public lobby to the design team.', spawn: [0, 0, 7.5], yaw: 0, bounds: [-8, 8, -11.6, 10], hint: 'Enter the design office' },
  { key: 'office', location: 'DESIGN OFFICE', title: 'What can we make for you?', description: 'The studio takes custom briefs for identity, campaign art, illustration, and more.', rationale: 'Visitors should be able to quickly see what the business offers and how to get help. This office introduces the studio’s design services and staff. In the metaverse, a small business can show its work and atmosphere without the cost or space limits of a real studio.', spawn: [0, 0, 6.2], yaw: 0, bounds: [-9.7, 9.7, -11, 10], colliders: [{ x: 0, z: -4.2, w: 6.9, d: 1.8 }, { x: -7.5, z: -7.2, w: 4.5, d: .9 }], hint: 'Ask the design secretary' },
  { key: 'gallery', location: 'FEATURED DESIGN', title: 'Skyline Bloom', description: 'A one-off concept from the Christopher & Associates studio.', rationale: 'The gallery turns the product into an experience: visitors can explore, personalize, and preview a design. A simple checkout could turn that interest into a paid download. In this demo, checkout is playfully stuck in the elevator.', spawn: [0, 0, 6.2], yaw: 0, bounds: [-9.4, 9.4, -9, 10], hint: 'Explore the featured commission' }
];
let stageIndex = 0;
let activeView = 'first';
let cameraYaw = 0;
let cameraPitch = .18;
let isDragging = false;
let lastPointer = { x: 0, y: 0 };
let walkPhase = 0;
let rideStarted = false;
let toastTimer;
let dialogueAction = () => { document.querySelector('#dialogue').hidden = true; };
const keys = new Set();
const clock = new THREE.Clock();

const welcome = document.querySelector('#welcome');
const dialogue = document.querySelector('#dialogue');
const interactionHint = document.querySelector('#interactionHint');
const commissionCard = document.querySelector('#commissionCard');
const designBuilder = document.querySelector('#designBuilder');
const rideOverlay = document.querySelector('#rideOverlay');
const crosshair = document.querySelector('.crosshair');
const viewButtons = [...document.querySelectorAll('.view-option')];

function showToast(message) {
  const toast = document.querySelector('#toast'); toast.textContent = message; toast.classList.add('visible');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('visible'), 2200);
}
function showDialogue({ kicker, role, title, copy, actionLabel = 'CONTINUE EXPLORING', action }) {
  document.querySelector('#dialogueKicker').textContent = kicker;
  document.querySelector('#dialogueRole').textContent = role;
  document.querySelector('#dialogueTitle').textContent = title;
  document.querySelector('#dialogueCopy').textContent = copy;
  document.querySelector('#dialogueAction').textContent = actionLabel;
  dialogueAction = action || (() => { dialogue.hidden = true; }); dialogue.hidden = false;
}
document.querySelector('#closeDialogue').addEventListener('click', () => { dialogue.hidden = true; });
document.querySelector('#dialogueAction').addEventListener('click', () => dialogueAction());
function openDesignBuilder() {
  dialogue.hidden = true; commissionCard.hidden = true; designBuilder.hidden = false;
  document.querySelector('#designTitle').focus();
}
function closeDesignBuilder() {
  designBuilder.hidden = true; commissionCard.hidden = stageIndex !== 5;
}
document.querySelector('#commissionButton').addEventListener('click', openDesignBuilder);
document.querySelector('#closeBuilder').addEventListener('click', closeDesignBuilder);

const artCanvas = document.createElement('canvas'); artCanvas.width = 768; artCanvas.height = 1152;
let generatedDesign = false;
const colorStories = {
  terracotta: { paper: '#f1e5cc', ink: '#102c3a', accent: '#e45f43', second: '#73958e', highlight: '#f1c96f' },
  electric: { paper: '#e9f2d7', ink: '#14276b', accent: '#9cde48', second: '#3268c5', highlight: '#f1b847' },
  tide: { paper: '#e5eee4', ink: '#133d48', accent: '#f07860', second: '#59a9a5', highlight: '#eac566' }
};
const designStories = {
  botanical: { name: 'Botanical composition', variations: [
    { name: 'Single stem', description: 'A sculptural flower and branching stem with broad leaves.' },
    { name: 'Wild garden', description: 'An asymmetrical garden study with layered stems, blossoms, and foliage.' },
    { name: 'Leaf study', description: 'A pattern-led botanical print with oversized leaves and fine vein details.' }
  ] },
  identity: { name: 'Geometric identity', variations: [
    { name: 'Monogram seal', description: 'A framed monogram surrounded by precise concentric arcs.' },
    { name: 'Modular mark', description: 'A modular brand mark assembled from offset blocks and a bold initial.' },
    { name: 'Studio badge', description: 'A compact studio badge with a geometric crest and custom initial.' }
  ] },
  celebration: { name: 'Celebration poster', variations: [
    { name: 'Radial burst', description: 'An energetic headline poster with a radial burst and confetti.' },
    { name: 'Ribbon stack', description: 'A festive layered poster with sweeping ribbons and celebratory type.' },
    { name: 'Confetti field', description: 'A bright, pattern-rich celebration print with scattered shapes and a central medallion.' }
  ] }
};
const designVariationIndex = { botanical: -1, identity: -1, celebration: -1 };
function generateDesign() {
  const titleInput = document.querySelector('#designTitle');
  const title = titleInput.value.trim().slice(0, 26) || 'My City in Bloom'; titleInput.value = title;
  const type = document.querySelector('#designType').value;
  const story = designStories[type] || designStories.botanical;
  designVariationIndex[type] = (designVariationIndex[type] + 1) % story.variations.length;
  const variation = story.variations[designVariationIndex[type]];
  const colors = colorStories[document.querySelector('#designPalette').value] || colorStories.terracotta;
  const ctx = artCanvas.getContext('2d');
  ctx.clearRect(0, 0, artCanvas.width, artCanvas.height);
  ctx.fillStyle = colors.paper; ctx.fillRect(0, 0, artCanvas.width, artCanvas.height);
  ctx.fillStyle = colors.ink; ctx.fillRect(0, 0, artCanvas.width, 72);
  ctx.fillStyle = colors.paper; ctx.font = '600 16px Arial'; ctx.textAlign = 'left'; ctx.fillText('CHRISTOPHER & ASSOCIATES', 48, 45);
  ctx.textAlign = 'right'; ctx.fillText('CUSTOM CONCEPT', 720, 45);

  ctx.save(); ctx.beginPath(); ctx.rect(36, 100, 696, 790); ctx.clip();
  const drawLeaf = (x, y, width, height, rotation, color) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rotation); ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(width * .18, -height * .5, width * .92, -height * .52, width, 0); ctx.bezierCurveTo(width * .7, height * .48, width * .18, height * .42, 0, 0); ctx.fill();
    ctx.strokeStyle = colors.paper; ctx.globalAlpha = .58; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(4, 0); ctx.quadraticCurveTo(width * .46, 1, width - 5, 0); ctx.stroke(); ctx.restore();
  };
  const drawFlower = (x, y, size, petals = 5) => {
    ctx.fillStyle = colors.accent;
    for (let i = 0; i < petals; i++) { const a = i * Math.PI * 2 / petals; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * size * .55, y + Math.sin(a) * size * .55, size * .32, size * .56, a, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = colors.highlight; ctx.beginPath(); ctx.arc(x, y, size * .22, 0, Math.PI * 2); ctx.fill();
  };
  const drawStar = (x, y, outer, inner, points = 8) => {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) { const radius = i % 2 ? inner : outer, angle = i * Math.PI / points - Math.PI / 2; const px = x + Math.cos(angle) * radius, py = y + Math.sin(angle) * radius; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.closePath(); ctx.fill();
  };
  const initial = title.trim()[0].toUpperCase();
  if (type === 'botanical') {
    if (designVariationIndex[type] === 0) {
      ctx.fillStyle = colors.second; ctx.fillRect(36, 100, 696, 790);
      ctx.fillStyle = colors.paper; ctx.beginPath(); ctx.arc(384, 474, 250, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = colors.ink; ctx.lineWidth = 13; ctx.beginPath(); ctx.moveTo(384, 810); ctx.bezierCurveTo(320, 650, 452, 465, 384, 230); ctx.stroke();
      for (let i = 0; i < 7; i++) { const y = 360 + i * 62, side = i % 2 ? 1 : -1; drawLeaf(384, y, side * (140 + (i % 3) * 18), 75, side * .16, i % 2 ? colors.accent : colors.second); }
      drawFlower(384, 255, 112);
    } else if (designVariationIndex[type] === 1) {
      ctx.fillStyle = colors.paper; ctx.fillRect(36, 100, 696, 790);
      ctx.fillStyle = colors.highlight; ctx.beginPath(); ctx.arc(580, 250, 115, 0, Math.PI * 2); ctx.fill();
      const stems = [[170, 820, 220, 340], [350, 820, 370, 230], [550, 820, 510, 390], [650, 820, 600, 300]];
      stems.forEach(([x0, y0, x1, y1], i) => {
        ctx.strokeStyle = i % 2 ? colors.accent : colors.ink; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 - 35, (y0 + y1) / 2, x1, y1); ctx.stroke();
        for (let j = 0; j < 4; j++) { const y = 690 - j * 90 - i * 13, side = (j + i) % 2 ? 1 : -1; drawLeaf(x0 + side * 5, y, side * (85 + (i % 2) * 22), 43, side * .24, j % 2 ? colors.second : colors.accent); }
        drawFlower(x1, y1, 60 + (i % 2) * 17, 6);
      });
      ctx.fillStyle = colors.second; ctx.beginPath(); ctx.moveTo(115, 815); ctx.lineTo(654, 815); ctx.lineTo(590, 885); ctx.lineTo(180, 885); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = colors.second; ctx.fillRect(36, 100, 696, 790);
      for (let row = 0; row < 5; row++) for (let col = 0; col < 4; col++) {
        const x = 135 + col * 165 + (row % 2) * 30, y = 190 + row * 145;
        ctx.fillStyle = (row + col) % 2 ? colors.paper : colors.highlight; ctx.beginPath(); ctx.arc(x, y, 60, 0, Math.PI * 2); ctx.fill();
        drawLeaf(x - 10, y + 10, 78, 42, -.45 + (row % 2) * .9, (row + col) % 2 ? colors.accent : colors.ink);
      }
      ctx.fillStyle = colors.paper; ctx.font = '700 20px Arial'; ctx.textAlign = 'center'; ctx.fillText('FIELD NOTES · NO. 01', 384, 850);
    }
  } else if (type === 'identity') {
    if (designVariationIndex[type] === 0) {
      ctx.fillStyle = colors.second; ctx.fillRect(36, 100, 696, 790);
      ctx.fillStyle = colors.accent; ctx.beginPath(); ctx.moveTo(36, 100); ctx.lineTo(490, 100); ctx.lineTo(36, 554); ctx.closePath(); ctx.fill();
      ctx.fillStyle = colors.highlight; ctx.beginPath(); ctx.moveTo(732, 890); ctx.lineTo(732, 536); ctx.lineTo(378, 890); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = colors.paper; ctx.lineWidth = 12; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(384, 490, 270 - i * 42, 0, Math.PI * 1.5); ctx.stroke(); }
      ctx.fillStyle = colors.ink; ctx.font = '800 300px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(initial, 384, 510);
    } else if (designVariationIndex[type] === 1) {
      ctx.fillStyle = colors.paper; ctx.fillRect(36, 100, 696, 790);
      ctx.fillStyle = colors.ink; ctx.fillRect(36, 100, 210, 790); ctx.fillRect(246, 100, 486, 220);
      ctx.fillStyle = colors.accent; ctx.fillRect(246, 320, 230, 570); ctx.fillStyle = colors.second; ctx.fillRect(476, 320, 256, 360); ctx.fillStyle = colors.highlight; ctx.fillRect(476, 680, 256, 210);
      ctx.fillStyle = colors.paper; ctx.font = '800 155px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(initial, 141, 495);
      ctx.fillStyle = colors.ink; ctx.font = '700 25px Arial'; ctx.fillText('C&A  /  STUDIO', 489, 207);
      ctx.strokeStyle = colors.paper; ctx.lineWidth = 12; ctx.beginPath(); ctx.arc(606, 500, 86, .2, Math.PI * 1.8); ctx.stroke();
    } else {
      ctx.fillStyle = colors.paper; ctx.fillRect(36, 100, 696, 790);
      ctx.fillStyle = colors.second; ctx.beginPath(); ctx.moveTo(384, 150); ctx.lineTo(650, 285); ctx.lineTo(605, 630); ctx.lineTo(384, 825); ctx.lineTo(163, 630); ctx.lineTo(118, 285); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = colors.highlight; ctx.lineWidth = 15; ctx.beginPath(); ctx.moveTo(384, 190); ctx.lineTo(603, 302); ctx.lineTo(565, 602); ctx.lineTo(384, 760); ctx.lineTo(203, 602); ctx.lineTo(165, 302); ctx.closePath(); ctx.stroke();
      ctx.fillStyle = colors.accent; drawStar(384, 310, 90, 42, 6);
      ctx.fillStyle = colors.ink; ctx.font = '800 280px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(initial, 384, 550);
    }
    ctx.fillStyle = type === 'identity' && designVariationIndex[type] === 1 ? colors.ink : colors.paper; ctx.font = '700 18px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText('A MARK WITH A POINT OF VIEW', 384, 850);
  } else {
    if (designVariationIndex[type] === 0) {
      const burst = ctx.createRadialGradient(384, 470, 40, 384, 470, 430); burst.addColorStop(0, colors.highlight); burst.addColorStop(1, colors.accent); ctx.fillStyle = burst; ctx.fillRect(36, 100, 696, 790);
      for (let i = 0; i < 42; i++) { const angle = i * 2.399, radius = 95 + (i % 6) * 50, x = 384 + Math.cos(angle) * radius, y = 470 + Math.sin(angle) * radius; ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.fillStyle = i % 2 ? colors.paper : colors.second; ctx.fillRect(-5, -18 - (i % 4) * 3, 10, 36 + (i % 4) * 6); ctx.restore(); }
      ctx.fillStyle = colors.ink; ctx.save(); ctx.translate(384, 490); ctx.rotate(-.08); ctx.fillRect(-300, -95, 600, 190); ctx.restore();
      ctx.fillStyle = colors.paper; ctx.font = '800 34px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('MAKE THE MOMENT', 384, 455); ctx.fillText('MATTER', 384, 510);
      ctx.fillStyle = colors.second; ctx.save(); ctx.translate(384, 690); ctx.rotate(.04); ctx.fillRect(-220, -36, 440, 72); ctx.restore(); ctx.fillStyle = colors.paper; ctx.font = '700 20px Arial'; ctx.fillText('A REASON TO CELEBRATE', 384, 690);
    } else if (designVariationIndex[type] === 1) {
      ctx.fillStyle = colors.ink; ctx.fillRect(36, 100, 696, 790);
      ctx.fillStyle = colors.accent; ctx.beginPath(); ctx.moveTo(36, 760); ctx.bezierCurveTo(180, 530, 280, 930, 438, 620); ctx.bezierCurveTo(540, 420, 620, 730, 732, 450); ctx.lineTo(732, 890); ctx.lineTo(36, 890); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = colors.highlight; ctx.lineWidth = 70; ctx.beginPath(); ctx.moveTo(25, 380); ctx.bezierCurveTo(190, 130, 440, 610, 748, 240); ctx.stroke();
      ctx.strokeStyle = colors.second; ctx.lineWidth = 32; ctx.beginPath(); ctx.moveTo(25, 680); ctx.bezierCurveTo(240, 420, 410, 850, 748, 520); ctx.stroke();
      ctx.fillStyle = colors.paper; ctx.font = '800 70px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('GOOD THINGS', 384, 420); ctx.fillText('AHEAD', 384, 500);
      ctx.fillStyle = colors.highlight; [[130,180],[620,210],[130,610],[620,750],[500,355],[250,720]].forEach(([x,y],i)=>drawStar(x,y,23,10,4));
    } else {
      ctx.fillStyle = colors.second; ctx.fillRect(36, 100, 696, 790);
      for (let i = 0; i < 70; i++) { const x = 60 + (i * 173) % 648, y = 125 + (i * 97) % 730, size = 8 + (i % 5) * 4; ctx.save(); ctx.translate(x, y); ctx.rotate(i * .47); ctx.fillStyle = i % 3 ? colors.accent : colors.highlight; if (i % 2) ctx.fillRect(-size, -size, size * 2, size * 2); else drawStar(0, 0, size * 1.5, size * .65, 5); ctx.restore(); }
      ctx.fillStyle = colors.highlight; ctx.beginPath(); ctx.arc(384, 475, 206, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = colors.paper; ctx.lineWidth = 13; ctx.beginPath(); ctx.arc(384, 475, 174, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = colors.ink; ctx.font = '800 190px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(initial, 384, 465);
      ctx.fillStyle = colors.paper; ctx.font = '700 24px Arial'; ctx.fillText('LET’S CELEBRATE', 384, 735);
    }
  }
  ctx.restore();

  ctx.strokeStyle = colors.ink; ctx.lineWidth = 3; ctx.strokeRect(24, 24, 720, 1104);
  ctx.fillStyle = colors.ink; ctx.fillRect(36, 900, 696, 228);
  ctx.fillStyle = colors.highlight; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.font = '600 14px Arial'; ctx.fillText(type === 'identity' ? 'IDENTITY STUDY' : type === 'celebration' ? 'CAMPAIGN POSTER' : 'EDITORIAL ART PRINT', 66, 950);
  let fontSize = 58; ctx.font = `800 ${fontSize}px Arial`;
  while (ctx.measureText(title.toUpperCase()).width > 630 && fontSize > 30) { fontSize -= 2; ctx.font = `800 ${fontSize}px Arial`; }
  ctx.fillStyle = colors.paper; ctx.fillText(title.toUpperCase(), 66, 1035);
  ctx.fillStyle = colors.highlight; ctx.font = '500 16px Arial'; ctx.fillText('AN ORIGINAL DESIGN CONCEPT · SUITE 4801', 66, 1080);

  const texture = new THREE.CanvasTexture(artCanvas); texture.colorSpace = THREE.SRGBColorSpace;
  if (printMaterial.map) printMaterial.map.dispose();
  printMaterial.map = texture; printMaterial.needsUpdate = true;
  document.querySelector('#featuredTitle').textContent = title;
  document.querySelector('#featuredDescription').textContent = `${variation.description} “${title}” · ${colors.ink}, ${colors.accent}, and ${colors.highlight}.`;
  document.querySelector('#builderStatus').textContent = `Gallery updated: ${story.name.toLowerCase()} · ${variation.name} · “${title}”. Generate again to see another variation. High-resolution download: $18.`;
  document.querySelector('#downloadDesign').disabled = false;
  generatedDesign = true;
}
document.querySelector('#generateDesign').addEventListener('click', generateDesign);
document.querySelector('#downloadDesign').addEventListener('click', () => {
  if (!generatedDesign) return;
  document.querySelector('#builderStatus').textContent = 'Checkout is temporarily offline. Our payment system took the elevator and has been stuck between floors 47 and 48. Your preview is still on the gallery wall.';
});

function updateViewButtons() {
  viewButtons.forEach(button => {
    const selected = button.dataset.view === activeView;
    button.classList.toggle('active', selected); button.setAttribute('aria-pressed', String(selected));
  });
  document.querySelector('#experience').classList.toggle('third-person', activeView === 'third');
  avatar.visible = activeView === 'third';
  crosshair.hidden = activeView === 'third';
}
function setView(view) {
  if (view === activeView) return;
  if (activeView === 'first') {
    const dir = new THREE.Vector3(); camera.getWorldDirection(dir);
    cameraYaw = Math.atan2(-dir.x, -dir.z); activeView = 'third'; showToast('Third person · drag to look around');
  } else {
    activeView = 'first'; camera.rotation.order = 'YXZ'; camera.rotation.set(-cameraPitch, cameraYaw, 0, 'YXZ');
    if (welcome.classList.contains('dismissed')) showToast('First person · drag to look around');
  }
  updateViewButtons();
}
viewButtons.forEach(button => button.addEventListener('click', () => setView(button.dataset.view)));

function setStage(index, { toast = true } = {}) {
  stageIndex = THREE.MathUtils.clamp(index, 0, stageInfo.length - 1);
  for (const group of Object.values(stageGroups)) group.visible = false;
  const info = stageInfo[stageIndex]; stageGroups[info.key].visible = true;
  player.position.set(...info.spawn); cameraYaw = info.yaw; cameraPitch = .18;
  camera.rotation.order = 'YXZ'; camera.rotation.set(0, cameraYaw, 0, 'YXZ');
  dialogue.hidden = true; commissionCard.hidden = stageIndex !== 5; designBuilder.hidden = true; rideOverlay.hidden = true;
  document.querySelector('#sceneEyebrow').textContent = `YOUR VISIT · 0${stageIndex + 1} / 06`;
  document.querySelector('#sceneTitle').textContent = info.title;
  document.querySelector('#sceneDescription').textContent = info.description;
  document.querySelector('#sceneRationale').textContent = info.rationale;
  document.querySelector('#locationName').textContent = info.location;
  document.querySelector('#previousScene').disabled = stageIndex === 0;
  const next = document.querySelector('#nextScene');
  const labels = ['ENTER HEADQUARTERS', 'VISIT THE ELEVATOR', 'RIDE TO FLOOR 48', 'ENTER THE OFFICE', 'VIEW A DESIGN', 'RESTART THE VISIT'];
  next.querySelector('span').textContent = labels[stageIndex];
  if (toast && welcome.classList.contains('dismissed')) showToast(info.location.toLowerCase().replace(/\b\w/g, s => s.toUpperCase()));
  updateViewButtons();
}
document.querySelector('#previousScene').addEventListener('click', () => setStage(stageIndex - 1));
document.querySelector('#nextScene').addEventListener('click', () => advanceScene());
function advanceScene() {
  if (stageIndex === 2) startElevatorRide();
  else if (stageIndex === 5) setStage(0);
  else setStage(stageIndex + 1);
}

function startElevatorRide() {
  if (rideStarted) return;
  rideStarted = true; rideOverlay.hidden = false;
  const start = performance.now(), duration = 2600;
  const step = now => {
    const progress = Math.min((now - start) / duration, 1);
    document.querySelector('#floorReadout').textContent = String(1 + Math.floor(progress * 47)).padStart(2, '0');
    document.querySelector('#rideProgress').style.width = `${progress * 100}%`;
    if (progress < 1) requestAnimationFrame(step);
    else setTimeout(() => { rideStarted = false; setStage(3); }, 250);
  };
  requestAnimationFrame(step);
}

function distanceTo(x, z) { return Math.hypot(player.position.x - x, player.position.z - z); }
function currentInteraction() {
  if (stageIndex === 0 && distanceTo(0, -5.9) < 3.5) return { hint: 'Enter the headquarters', act: () => setStage(1) };
  if (stageIndex === 1) {
    if (distanceTo(.8, -5.2) < 4.35) return { hint: 'Speak with reception', act: () => showDialogue({
      kicker: 'FRONT DESK', role: 'ATRIUM RECEPTION', title: 'Welcome to Christopher & Associates.',
      copy: 'We turn ideas into designs with a level of corporate seriousness that is probably unnecessary. The elevator is just over there.', actionLabel: 'GOT IT'
    }) };
    if (distanceTo(8.2, -10.1) < 3.4) return { hint: 'Take the elevator to floor 48', act: () => setStage(2) };
  }
  if (stageIndex === 2) return { hint: 'Press E to ride to floor 48', act: startElevatorRide };
  if (stageIndex === 3 && distanceTo(0, -8.3) < 4.2) return { hint: 'Enter the design office', act: () => setStage(4) };
  if (stageIndex === 4 && distanceTo(.8, -5.25) < 4.35) return { hint: 'Ask what we can make', act: () => showDialogue({
    kicker: 'DESIGN RECEPTION', role: 'YOUR DESIGN BRIEF', title: 'What can we make for you?',
    copy: 'Custom identities, campaign art, illustrations, event graphics, and the occasional unnecessarily important slide cover. Tell us the idea; we will make it look like it was always meant to exist.',
    actionLabel: 'SHOW ME A DESIGN', action: () => { dialogue.hidden = true; setStage(5); }
  }) };
  if (stageIndex === 5 && distanceTo(0, -8.8) < 6) return { hint: 'Make your own design', act: openDesignBuilder };
  return null;
}
function interact() {
  if (!welcome.classList.contains('dismissed')) return;
  if (!dialogue.hidden) { dialogueAction(); return; }
  const interaction = currentInteraction();
  if (interaction) interaction.act(); else showToast('Explore the space or use the scene controls to continue');
}

canvas.addEventListener('pointerdown', event => {
  if (event.button !== 0 || !welcome.classList.contains('dismissed')) return;
  isDragging = true; lastPointer = { x: event.clientX, y: event.clientY }; canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointerup', () => { isDragging = false; });
canvas.addEventListener('pointermove', event => {
  if (!isDragging) return;
  const dx = event.clientX - lastPointer.x, dy = event.clientY - lastPointer.y;
  cameraYaw -= dx * .0042; cameraPitch = THREE.MathUtils.clamp(cameraPitch + dy * .0032, -.05, .72);
  lastPointer = { x: event.clientX, y: event.clientY };
});
canvas.addEventListener('pointercancel', () => { isDragging = false; });
document.querySelector('#enterButton').addEventListener('click', () => {
  welcome.classList.add('dismissed'); showToast('You have arrived outside · explore, then select Enter Headquarters');
});
document.addEventListener('keydown', event => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement || event.target instanceof HTMLTextAreaElement) return;
  const key = event.key.toLowerCase();
  if (['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright',' '].includes(key)) event.preventDefault();
  keys.add(key);
  if (key === 'v' && !event.repeat) setView(activeView === 'first' ? 'third' : 'first');
  if (key === 'e' && !event.repeat) interact();
  if (key === 'pageup' && !event.repeat) setStage(stageIndex - 1);
  if (key === 'pagedown' && !event.repeat) advanceScene();
});
document.addEventListener('keyup', event => keys.delete(event.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());

function collides(x, z) {
  const info = stageInfo[stageIndex], [minX, maxX, minZ, maxZ] = info.bounds, radius = .36;
  if (x < minX || x > maxX || z < minZ || z > maxZ) return true;
  return (info.colliders || []).some(c => Math.abs(x - c.x) < c.w / 2 + radius && Math.abs(z - c.z) < c.d / 2 + radius);
}
function movePlayer(dt) {
  if (!welcome.classList.contains('dismissed') || !dialogue.hidden || !designBuilder.hidden || rideStarted) return;
  let forward = 0, right = 0;
  if (keys.has('w') || keys.has('arrowup')) forward += 1;
  if (keys.has('s') || keys.has('arrowdown')) forward -= 1;
  if (keys.has('d') || keys.has('arrowright')) right += 1;
  if (keys.has('a') || keys.has('arrowleft')) right -= 1;
  if (!forward && !right) { avatarLegL.rotation.x = 0; avatarLegR.rotation.x = 0; avatarArmL.rotation.x = 0; avatarArmR.rotation.x = 0; return; }
  const length = Math.hypot(forward, right); forward /= length; right /= length;
  const fwd = new THREE.Vector3(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
  const side = new THREE.Vector3(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));
  const delta = fwd.multiplyScalar(forward).add(side.multiplyScalar(right));
  const speed = (keys.has('shift') ? 5 : 3.2) * dt;
  const nextX = player.position.x + delta.x * speed, nextZ = player.position.z + delta.z * speed;
  if (!collides(nextX, player.position.z)) player.position.x = nextX;
  if (!collides(player.position.x, nextZ)) player.position.z = nextZ;
  if (activeView === 'third') avatar.rotation.y = Math.atan2(delta.x, delta.z) + Math.PI;
  walkPhase += dt * (keys.has('shift') ? 11 : 7);
  const swing = Math.sin(walkPhase) * .38;
  avatarLegL.rotation.x = swing; avatarLegR.rotation.x = -swing;
  avatarArmL.rotation.x = -swing * .58; avatarArmR.rotation.x = swing * .58;
}
function updateCamera() {
  if (activeView === 'first') {
    camera.position.set(player.position.x, 1.68, player.position.z);
    camera.rotation.order = 'YXZ'; camera.rotation.set(-cameraPitch, cameraYaw, 0, 'YXZ');
  }
  else {
    const info = stageInfo[stageIndex], distance = info.cameraDistance ?? 4.4, height = info.cameraHeight ?? 2.05;
    camera.position.set(player.position.x + Math.sin(cameraYaw) * distance, height + Math.sin(cameraPitch) * 1.8, player.position.z + Math.cos(cameraYaw) * distance);
    camera.lookAt(player.position.x, 1.1, player.position.z);
  }
  const interaction = currentInteraction();
  interactionHint.hidden = !interaction || !dialogue.hidden || !welcome.classList.contains('dismissed') || !rideOverlay.hidden;
  if (interaction && !interactionHint.hidden) interactionHint.querySelector('span').textContent = interaction.hint;
}
function animate() {
  const dt = Math.min(clock.getDelta(), .04); movePlayer(dt); updateCamera(); renderer.render(scene, camera);
}
renderer.setAnimationLoop(animate);
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight); renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7));
});

setStage(0, { toast: false });
