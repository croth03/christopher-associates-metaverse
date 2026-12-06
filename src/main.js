import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinnedModel } from 'three/addons/utils/SkeletonUtils.js';

const canvas = document.querySelector('#world');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.48;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#07111b');
const interiorFog = new THREE.Fog('#111c29', 34, 88);
const outdoorFog = new THREE.Fog('#0b1722', 220, 880);
scene.fog = null;
const camera = new THREE.PerspectiveCamera(67, window.innerWidth / window.innerHeight, 0.1, 1200);

scene.add(new THREE.HemisphereLight('#a8c9f0', '#151a23', 2.05));
const sun = new THREE.DirectionalLight('#9dbce5', 1.8);
sun.position.set(-7, 14, 6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -18; sun.shadow.camera.right = 18; sun.shadow.camera.top = 20; sun.shadow.camera.bottom = -18;
scene.add(sun);

const mat = (color, roughness = 0.75, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const neonRed = new THREE.MeshBasicMaterial({ color: '#ff405a' });
const warmWindow = new THREE.MeshStandardMaterial({ color: '#bca37d', emissive: '#ff9d52', emissiveIntensity: .34, roughness: .28, metalness: .12 });
const cityFacadeMaterials = [0,1,2].map(() => new THREE.MeshStandardMaterial({ color:'#fff', roughness:.34, metalness:.44 }));
new THREE.TextureLoader().load('./assets/city-facade-atlas.png', atlas => {
  const panelWidth = Math.floor(atlas.image.width / 3), panelHeight = atlas.image.height;
  cityFacadeMaterials.forEach((material, index) => {
    const canvas = document.createElement('canvas'); canvas.width = panelWidth; canvas.height = panelHeight;
    canvas.getContext('2d').drawImage(atlas.image, index * panelWidth, 0, panelWidth, panelHeight, 0, 0, panelWidth, panelHeight);
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    material.map = map; material.needsUpdate = true;
  });
});
const palette = {
  ink: mat('#0b1119', .42, .38), dark: mat('#18232e', .4, .46), brass: mat('#b9c0cd', .3, .72),
  stone: mat('#414d59', .3, .24), wall: mat('#354558', .66, .22), green: mat('#ff405a', .34, .22),
  glass: new THREE.MeshPhysicalMaterial({ color: '#7896b6', roughness: .12, metalness: .32, transparent: true, opacity: .5, side: THREE.DoubleSide })
};
const plazaFoliageMaterials = [0,1,2].map(() => new THREE.MeshStandardMaterial({ color:'#c5d1c2', transparent:true, alphaTest:.12, side:THREE.DoubleSide, depthWrite:false, roughness:.9 }));
new THREE.TextureLoader().load('./assets/plaza-foliage-atlas.png', atlas => {
  const panelWidth=Math.floor(atlas.image.width/3), panelHeight=atlas.image.height;
  plazaFoliageMaterials.forEach((material,index)=>{
    const canvas=document.createElement('canvas'); canvas.width=panelWidth; canvas.height=panelHeight;
    canvas.getContext('2d').drawImage(atlas.image,index*panelWidth,0,panelWidth,panelHeight,0,0,panelWidth,panelHeight);
    const texture=new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace; texture.anisotropy=8;
    material.map=texture; material.needsUpdate=true;
  });
});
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
  ctx.strokeStyle = '#ff405a'; ctx.lineWidth = 3; ctx.strokeRect(18, 18, c.width - 36, c.height - 36);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2f0e7'; ctx.font = '600 39px Arial'; ctx.fillText(lines[0], 512, 102);
  ctx.fillStyle = '#ff405a'; ctx.font = '500 16px Arial'; ctx.fillText(lines[1], 512, 170);
  const texture = new THREE.CanvasTexture(c); texture.colorSpace = THREE.SRGBColorSpace; return texture;
}
function sign(lines, position, size, bg) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), new THREE.MeshBasicMaterial({ map: textTexture(lines, bg), side: THREE.DoubleSide }));
  mesh.position.set(...position); currentRoot.add(mesh); return mesh;
}
function makePlant(x, z, scale = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(scale); currentRoot.add(g);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(.48, .39, .62, 32), mat('#283542', .38, .42)); pot.position.y = .31; pot.castShadow = true; g.add(pot);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(.49, .49, .055, 32), mat('#9da8b5', .3, .7)); rim.position.y = .6; g.add(rim);
  const foliage = new THREE.Mesh(new THREE.CircleGeometry(.43, 32), groundcoverMaterial()); foliage.rotation.x = -Math.PI / 2; foliage.position.y = .64; g.add(foliage);
  const type=Math.abs(Math.round(x*7+z*3))%plazaFoliageMaterials.length;
  for(const angle of [0,Math.PI/2]) {
    const leaves=new THREE.Mesh(new THREE.PlaneGeometry(1.28,1.48),plazaFoliageMaterials[type]);
    leaves.position.set(0,1.35,0); leaves.rotation.y=angle; g.add(leaves);
  }
  g.traverse(object=>{if(object.isMesh){object.castShadow=true;object.receiveShadow=true;}});
  return g;
}
function makePerson(x, z, outfit = '#31495a') {
  return null;
  const skin = mat('#c88c70'), suit = mat(outfit, .52), pants = mat('#39464b',.69), shoes = mat('#252f32',.6,.08), hair = mat('#2b2424', .9), shirt = mat('#ece8d9', .72);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(.3, .58, 8, 24), suit); torso.position.y = 1.43; torso.castShadow = true; group.add(torso);
  const collar = new THREE.Mesh(new THREE.ConeGeometry(.16, .29, 6), shirt); collar.position.set(0, 1.76, .035); collar.rotation.y = Math.PI / 6; group.add(collar);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.27, 28, 20), skin); head.position.y = 2.18; head.scale.set(.86, 1, .84); head.castShadow = true; group.add(head);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(.285, 28, 18, 0, Math.PI * 2, 0, Math.PI * .54), hair); cap.position.set(0, 2.25, -.015); cap.scale.set(.92, 1.08, .92); group.add(cap);
  const bun = new THREE.Mesh(new THREE.SphereGeometry(.14, 20, 14), hair); bun.position.set(0, 2.34, -.2); group.add(bun);
  for (const side of [-1,1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(.12,.62,6,18),pants);leg.position.set(side*.14,.52,0);leg.castShadow=true;group.add(leg);
    const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(.12,.2,4,14),shoes);shoe.position.set(side*.14,.13,.06);shoe.scale.set(1,.68,1.25);group.add(shoe);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(.052,14,10),skin);ear.position.set(side*.23,2.15,0);group.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.023,12,8),mat('#282522',.35));eye.position.set(side*.072,2.19,.225);group.add(eye);
  }
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(.095, .5, 6, 18), suit); arm.position.set(side * .37, 1.42, .035); arm.rotation.z = side * -.17; arm.castShadow = true; arm.name = side < 0 ? 'left arm' : 'right arm'; group.add(arm); group.userData.idleArms.push({mesh:arm,restZ:arm.rotation.z});
    const hand = new THREE.Mesh(new THREE.SphereGeometry(.078,14,10),skin);hand.position.set(side*.39,.98,.06);group.add(hand);
  }
  return group;
}
function desk(x, z, width = 5.7) {
  box('reception desk body', [width, 1.1, 1.3], [x, .76, z], palette.dark);
  box('reception desktop', [width + .35, .16, 1.55], [x, 1.38, z], palette.brass);
  box('desk front inset', [width - .9, .62, .055], [x, .73, z + .67], mat('#36484a', .38, .2));
  box('desk light strip', [width - 1.3, .035, .07], [x, .42, z + .72], palette.green, false);
  box('reception monitor', [1.15, .72, .12], [x - 1.12, 1.85, z - .4], mat('#152228', .3, .25));
  sign(['WELCOME','HOW CAN WE HELP?'], [x - 1.12, 1.85, z - .325], [.98, .54], '#111c28');
  box('monitor stand', [.15, .31, .15], [x - 1.12, 1.53, z - .38], palette.brass);
  box('guest book', [.75, .06, .54], [x + 1.15, 1.51, z], mat('#374649', .9));
}

const pavingMaterials = new Map(), grassMaterials = new Map(), groundcoverMaterialsCache = new Map();
function tiledTexture(file, repeatX, repeatY) {
  const texture = new THREE.TextureLoader().load(file); texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(repeatX, repeatY); texture.anisotropy = 8; return texture;
}
function makePavingMaterial(width = 8, length = 8) {
  const repeatX=Math.max(1,Math.round(width/2.6)),repeatY=Math.max(1,Math.round(length/2.6)),key=`${repeatX}:${repeatY}`;
  if(pavingMaterials.has(key)) return pavingMaterials.get(key);
  const material=new THREE.MeshStandardMaterial({map:tiledTexture('./assets/paving-night-basalt.png',repeatX,repeatY),color:'#fff',roughness:.36,metalness:.18});pavingMaterials.set(key,material);return material;
}
function makeGrassMaterial(width = 8, length = 8) {
  const repeatX=Math.max(1,Math.round(width/5)),repeatY=Math.max(1,Math.round(length/5)),key=`${repeatX}:${repeatY}`;
  if(grassMaterials.has(key)) return grassMaterials.get(key);
  const material=new THREE.MeshStandardMaterial({map:tiledTexture('./assets/lawn-night-turf.png',repeatX,repeatY),color:'#b8c5bc',roughness:.94,metalness:0});grassMaterials.set(key,material);return material;
}
function groundcoverMaterial(width=1,length=1) {
  const repeatX=Math.max(1,Math.round(width/1.4)),repeatY=Math.max(1,Math.round(length/1.4)),key=`${repeatX}:${repeatY}`;
  if(groundcoverMaterialsCache.has(key)) return groundcoverMaterialsCache.get(key);
  const material=new THREE.MeshStandardMaterial({map:tiledTexture('./assets/groundcover-night.png',repeatX,repeatY),color:'#c2cbd0',roughness:.9,metalness:0,side:THREE.DoubleSide});groundcoverMaterialsCache.set(key,material);return material;
}
function outdoorTree(x, z, height = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(height); currentRoot.add(g);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.12, .23, 4.3, 12), mat('#6b5745', .92));
  trunk.position.y = 2.15; trunk.castShadow = true; g.add(trunk);
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 2 / 5, r = .8 + (i % 2) * .2;
    const canopy = new THREE.Mesh(new THREE.SphereGeometry(1.05 + (i % 3) * .08, 24, 18), mat(i % 2 ? '#536f5a' : '#668367', .9));
    canopy.position.set(Math.cos(a) * r, 4.1 + (i % 3) * .28, Math.sin(a) * r); canopy.scale.set(1, 1.17, .94); canopy.castShadow = true; canopy.receiveShadow = true; g.add(canopy);
  }
}
function plazaPath(name, x, z, width, length, rotation = 0) {
  const path = new THREE.Mesh(new THREE.BoxGeometry(width, .09, length), makePavingMaterial(width,length));
  path.name = name; path.position.set(x, -.075, z); path.rotation.y = rotation; path.receiveShadow = true; currentRoot.add(path); return path;
}
function plazaGuideLights(name,x,z,width,length,rotation=0) {
  const guideMat=new THREE.MeshStandardMaterial({color:'#668a9a',emissive:'#2684a4',emissiveIntensity:.34,roughness:.4,metalness:.18});
  for(const side of [-1,1]) {
    const offset=side*(width/2-.32);
    for(let along=-length/2+1.4;along<length/2-1;along+=3.2) {
      const px=x+Math.cos(rotation)*offset+Math.sin(rotation)*along;
      const pz=z-Math.sin(rotation)*offset+Math.cos(rotation)*along;
      const marker=box(`${name} inset guide marker`,[.035,.012,.48],[px,-.024,pz],guideMat,false,false); marker.rotation.y=rotation;
    }
  }
}
function plazaBeacon(x,z,color='#c6e6ff') {
  const shell=mat('#17232e',.28,.72), diffuser=new THREE.MeshBasicMaterial({color});
  cylinder('futuristic path beacon',.075,.11,.72,[x,.36,z],shell,18);
  cylinder('path beacon diffuser',.045,.045,.08,[x,.72,z],diffuser,18);
  const glow=new THREE.PointLight(color,1.25,5,2); glow.position.set(x,.82,z); currentRoot.add(glow);
}
function makeStoreArt(index) {
  const c=document.createElement('canvas');c.width=512;c.height=640;const ctx=c.getContext('2d');
  const palettes=[['#f3ead7','#233b3c','#cf7254','#c5bc78'],['#dfe5db','#274951','#d3a54f','#8ea4a2'],['#f5eadc','#7b4145','#e2a85d','#6f8190'],['#e8e2d7','#283739','#9e685b','#c6af83'],['#e6eadc','#34454b','#80976a','#d27e5d']];
  const [paper,ink,a,b]=palettes[index%palettes.length];ctx.fillStyle=paper;ctx.fillRect(0,0,512,640);ctx.fillStyle=ink;ctx.fillRect(0,0,512,64);
  ctx.fillStyle=paper;ctx.font='600 18px Arial';ctx.fillText('C & A  /  ORIGINAL WORK',28,40);
  if(index===0){
    ctx.fillStyle=b;ctx.beginPath();ctx.arc(366,218,84,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle=ink;ctx.lineWidth=10;ctx.beginPath();ctx.moveTo(252,528);ctx.bezierCurveTo(206,400,312,330,272,170);ctx.stroke();
    for(let i=0;i<6;i++){const y=262+i*45,side=i%2?1:-1;ctx.fillStyle=i%2?a:ink;ctx.beginPath();ctx.ellipse(272+side*50,y,65,23,side*.48,0,Math.PI*2);ctx.fill();}
    ctx.fillStyle=ink;ctx.font='700 35px Georgia';ctx.fillText('GROW',30,578);
  }else if(index===1){
    ctx.fillStyle=a;ctx.beginPath();ctx.arc(254,330,158,0,Math.PI*2);ctx.fill();ctx.fillStyle=b;ctx.beginPath();ctx.arc(330,270,100,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle=ink;ctx.lineWidth=14;ctx.beginPath();ctx.arc(254,330,194,-1.2,1.3);ctx.stroke();ctx.fillStyle=ink;ctx.font='700 90px Arial';ctx.fillText('C',170,365);ctx.font='600 27px Arial';ctx.fillText('FORM / FUNCTION',30,578);
  }else if(index===2){
    ctx.fillStyle=a;ctx.beginPath();ctx.arc(256,290,125,0,Math.PI*2);ctx.fill();
    for(let i=0;i<26;i++){const x=28+(i*83)%456,y=100+(i*137)%408;ctx.save();ctx.translate(x,y);ctx.rotate(i*.31);ctx.fillStyle=i%2?b:ink;ctx.fillRect(-8,-22,16,44);ctx.restore();}
    ctx.fillStyle=ink;ctx.font='700 38px Georgia';ctx.fillText('MAKE A MOMENT',30,578);
  }else if(index===3){
    ctx.fillStyle=a;ctx.fillRect(54,122,404,336);ctx.strokeStyle=ink;ctx.lineWidth=8;ctx.strokeRect(54,122,404,336);ctx.fillStyle=b;ctx.beginPath();ctx.arc(256,290,108,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=ink;ctx.font='700 118px Arial';ctx.textAlign='center';ctx.fillText('CA',256,332);ctx.textAlign='left';ctx.font='600 27px Arial';ctx.fillText('A DISTINCTIVE MARK',30,578);
  }else{
    ctx.fillStyle=b;ctx.beginPath();ctx.arc(396,185,63,0,Math.PI*2);ctx.fill();
    for(let i=0;i<8;i++){const w=28+(i%3)*12,h=110+(i%4)*45,x=38+i*58;ctx.fillStyle=i%2?ink:a;ctx.fillRect(x,468-h,w,h);ctx.fillStyle=paper;for(let row=0;row<Math.floor(h/28);row++)ctx.fillRect(x+6,468-h+10+row*26,5,7);}
    ctx.fillStyle=ink;ctx.font='700 33px Georgia';ctx.fillText('CITY / GARDEN',30,578);
  }
  const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;return texture;
}
function cityNeighbor(x,z,width,depth,height,style=0) {
  const stoneColors=['#252c39','#302832','#1e3339','#31323b','#382a30','#21323d','#34323a','#23372f'];
  const facade=cityFacadeMaterials[style%cityFacadeMaterials.length];
  const glazing=new THREE.MeshBasicMaterial({color:'#fff',transparent:true,opacity:0,depthWrite:false});
  const floors=Math.floor(height/3.2), front=z+depth/2+.035, back=z-depth/2-.035;
  box('unenterable city neighbor podium',[width+2,3,depth+2],[x,1.5,z],cityFacadeMaterials[(style+2)%cityFacadeMaterials.length]);
  box('unenterable city neighbor tower',[width,height,depth],[x,3+height/2,z],facade);
  for(let floor=0;floor<floors;floor++) {
    const y=4.1+floor*3.2;
    const columns=Math.max(3,Math.floor(width/2.6)), paneWidth=Math.min(2.1,(width-.8)/columns-.24);
    for(let col=0;col<columns;col++) {
      const px=x-width/2+.4+(col+.5)*(width-.8)/columns;
      const windowMat=glazing;
      box('city neighbor front window',[paneWidth,1.82,.07],[px,y,front],windowMat,false,false);
      box('city neighbor rear window',[paneWidth,1.82,.07],[px,y,back],windowMat,false,false);
    }
    const sideRows=Math.max(3,Math.floor(depth/2.8));
    for(const sideOffset of [-1,1]) for(let col=0;col<sideRows;col++) {
      const sx=x+sideOffset*(width/2+.045), pz=z-depth/2+.4+(col+.5)*(depth-.8)/sideRows;
      box('city neighbor side window',[.07,1.75,Math.min(2.1,(depth-.8)/sideRows-.24)],[sx,y,pz],glazing,false,false);
    }
    box('city neighbor floor band',[width+.08,.035,.09],[x,y-1.08,front+.02],style%3===0?neonRed:palette.dark,false,false);
    box('city neighbor rear floor band',[width+.08,.035,.09],[x,y-1.08,back-.02],style%3===0?neonRed:palette.dark,false,false);
  }
  box('city neighbor roof crown',[width+.7,.55,depth+.7],[x,height+3.25,z],mat('#111923',.3,.54));
  box('city neighbor roofline neon',[width*.62,.045,.06],[x,height+3.55,z+depth*.26],neonRed,false,false);
  box('city neighbor podium window',[width*.55,1.2,.08],[x,1.55,front+.07],glazing,false,false);
  for(const offset of [-width*.38,width*.38]) {
    box('city neighbor facade fin',[.16,height,.22],[x+offset,3+height/2,front+.08],palette.brass,false,false);
    box('city neighbor rear facade fin',[.16,height,.22],[x+offset,3+height/2,back-.08],palette.brass,false,false);
  }
  // Give nearby buildings distinct silhouettes and facade rhythms instead of a repeated tower shape.
  if(style%4===0) {
    box('setback penthouse',[width*.55,2.6,depth*.6],[x,height+4.55,z],mat('#526b6c',.3,.24));
    box('penthouse roof lip',[width*.62,.18,depth*.66],[x,height+5.9,z],palette.brass,false,false);
  } else if(style%4===1) {
    for(let floor=2;floor<floors;floor+=3) {
      const y=4.2+floor*3.2;
      box('projecting city balcony',[width+.75,.13,.75],[x,y,front+.34],mat('#d0b185',.48,.22),false,false);
      box('balcony glass rail',[width+.68,.46,.07],[x,y+.28,front+.68],new THREE.MeshPhysicalMaterial({color:'#b7d4d0',roughness:.22,transparent:true,opacity:.58}),false,false);
    }
  } else if(style%4===2) {
    for(let floor=1;floor<floors;floor+=2) {
      const y=4.1+floor*3.2;
      box('sunshade city facade',[width+.38,.18,.42],[x,y+1.05,front+.22],mat('#c58f61',.55,.13),false,false);
    }
    box('rooftop glass room',[width*.44,3.1,depth*.42],[x+width*.18,height+4.8,z],mat('#597c7e',.22,.24));
  } else {
    box('vertical glass atrium',[width*.22,height*.86,.09],[x,3+height*.5,front+.14],new THREE.MeshPhysicalMaterial({color:'#a8c4bc',roughness:.2,metalness:.14,transparent:true,opacity:.78}),false,false);
    box('roof canopy',[width+1,.25,depth+1],[x,height+3.55,z],mat('#c0a371',.35,.52),false,false);
  }
}

function makeMidcityOverlayTexture() {
  const canvas=document.createElement('canvas'); canvas.width=4096; canvas.height=2048;
  const ctx=canvas.getContext('2d'), baseline=1110, sector=canvas.width/12;
  let seed=2040;
  const random=()=>{ seed=(seed*1664525+1013904223)>>>0; return seed/4294967296; };
  const facades=['#596c70','#786c60','#62777a','#8d7560','#64746c','#6f7e80','#8a7169','#617480','#8b806d'];
  function building(x,w,h,index,depth=0) {
    const y=baseline-h, face=facades[index%facades.length], side=Math.max(7,w*.14);
    const grad=ctx.createLinearGradient(x,y,x+w,y+h);
    grad.addColorStop(0,face); grad.addColorStop(.68,face); grad.addColorStop(1,'#34484d');
    ctx.fillStyle='#293c42'; ctx.beginPath(); ctx.moveTo(x+w,y); ctx.lineTo(x+w+side,y-h*.025); ctx.lineTo(x+w+side,baseline); ctx.lineTo(x+w,baseline); ctx.closePath(); ctx.fill();
    ctx.fillStyle=grad; ctx.fillRect(x,y,w,h);
    ctx.fillStyle='rgba(226,202,151,.38)'; ctx.fillRect(x+2,y+3,Math.max(2,w-4),Math.max(2,h*.009));
    const cols=Math.max(2,Math.floor(w/(depth?24:30))), rows=Math.max(3,Math.floor(h/(depth?32:38)));
    const gap=Math.max(3,w*.1), paneW=Math.max(3,(w-gap*(cols+1))/cols);
    const floorH=Math.max(5,(h*.84)/rows);
    for(let r=0;r<rows;r++) {
      const wy=y+h*.1+r*floorH;
      for(let c=0;c<cols;c++) {
        const wx=x+gap+c*(paneW+gap);
        ctx.fillStyle=random()>.22?'rgba(211,194,151,.60)':'rgba(77,122,133,.78)';
        ctx.fillRect(wx,wy,paneW,Math.max(4,floorH*.48));
      }
      ctx.fillStyle='rgba(223,210,181,.18)'; ctx.fillRect(x,wy+floorH*.7,w,Math.max(2,floorH*.055));
    }
    if(index%3===0) { ctx.fillStyle='#2f4549'; ctx.fillRect(x+w*.34,y-16,w*.32,16); }
    if(index%5===0) { ctx.strokeStyle='rgba(211,191,143,.72)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+w*.5,y-16);ctx.lineTo(x+w*.5,y-38);ctx.stroke(); }
  }
  // A translucent, irregular green belt blends the grass edge into the distant landscape.
  const haze=ctx.createLinearGradient(0,baseline-200,0,baseline+190);
  haze.addColorStop(0,'rgba(114,132,91,0)');
  haze.addColorStop(.32,'rgba(110,130,82,.10)');
  haze.addColorStop(.72,'rgba(92,116,69,.31)');
  haze.addColorStop(1,'rgba(92,116,69,0)');
  ctx.fillStyle=haze; ctx.fillRect(0,baseline-200,canvas.width,390);
  // Layered low hills and planted edges sit along the horizon, not in the walkable plaza.
  for(let layer=0;layer<3;layer++) {
    const base=baseline-10+layer*30;
    ctx.beginPath(); ctx.moveTo(0,base);
    for(let x=0;x<=canvas.width;x+=32) {
      const y=base-20-random()*(layer===0?105:layer===1?78:48);
      ctx.lineTo(x,y);
    }
    ctx.lineTo(canvas.width,baseline+112); ctx.lineTo(0,baseline+112); ctx.closePath();
    ctx.fillStyle=['rgba(88,112,70,.40)','rgba(94,119,73,.35)','rgba(107,129,81,.25)'][layer]; ctx.fill();
  }
  // Soft foliage clumps break up the grass-to-skyline seam across the full wrap.
  for(let x=-40;x<canvas.width+60;x+=58+random()*36) {
    const y=baseline-12-random()*52, size=16+random()*32;
    const greens=['rgba(61,91,59,.76)','rgba(82,108,68,.78)','rgba(105,128,77,.72)','rgba(69,102,69,.76)'];
    ctx.fillStyle=greens[Math.floor(random()*greens.length)];
    ctx.beginPath();
    ctx.ellipse(x,y,size*.8,size*.46,0,0,Math.PI*2);
    ctx.ellipse(x-size*.5,y+size*.1,size*.57,size*.42,-.1,0,Math.PI*2);
    ctx.ellipse(x+size*.47,y+size*.06,size*.62,size*.39,.1,0,Math.PI*2);
    ctx.fill();
  }
  // City districts repeat around the full horizon, with open view corridors between clusters.
  for(let i=0;i<12;i++) {
    const center=(i+.5)*sector, count=3+Math.floor(random()*4), clusterW=sector*(.38+random()*.1);
    let cursor=center-clusterW/2;
    for(let j=0;j<count;j++) {
      const w=22+random()*42, h=85+random()*165;
      building(cursor,w,h,Math.floor(random()*facades.length),1);
      cursor+=w+5+random()*10;
    }
    const towerX=center-sector*(.24+random()*.08), towerW=34+random()*34, towerH=285+random()*220;
    building(towerX,towerW,towerH,Math.floor(random()*facades.length));
    if(i%2===0) building(center+sector*.27,30+random()*25,150+random()*130,Math.floor(random()*facades.length));
  }
  // A few pale trails continue visually from the campus toward the outer vista.
  for(let i=0;i<4;i++) {
    const cx=(i+.5)*canvas.width/4, drift=(i%2?1:-1)*22;
    ctx.beginPath(); ctx.moveTo(cx-16,baseline+92); ctx.lineTo(cx+drift-5,baseline-8); ctx.lineTo(cx+drift+5,baseline-8); ctx.lineTo(cx+16,baseline+92); ctx.closePath();
    ctx.fillStyle='rgba(192,177,143,.58)'; ctx.fill();
    ctx.strokeStyle='rgba(228,211,171,.5)';ctx.lineWidth=2;ctx.stroke();
  }
  const texture=new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace; texture.anisotropy=8; return texture;
}

// Exterior: a compact playable campus backed by a much larger panoramic world.
const exterior = makeStage('exterior'); setBuildRoot(exterior);
const panoramaTexture = new THREE.TextureLoader().load('./assets/2040-world-panorama-night.png?v=4'); panoramaTexture.colorSpace = THREE.SRGBColorSpace;
const environmentTexture = panoramaTexture.clone(); environmentTexture.mapping = THREE.EquirectangularReflectionMapping; environmentTexture.needsUpdate = true; scene.environment = environmentTexture; scene.environmentIntensity = .3;
const panorama = new THREE.Mesh(new THREE.SphereGeometry(700, 96, 64), new THREE.MeshBasicMaterial({ map: panoramaTexture, side: THREE.BackSide, fog: false }));
panorama.name = 'distant 2040 mountain and city panorama'; panorama.rotation.y = Math.PI + .82; panorama.position.y = 60; scene.add(panorama);
const midcityOverlayTexture = new THREE.TextureLoader().load('./assets/midcity-night-horizon.png?v=3'); midcityOverlayTexture.colorSpace = THREE.SRGBColorSpace; midcityOverlayTexture.anisotropy = 8;
const midcityOverlay = new THREE.Mesh(new THREE.SphereGeometry(430,128,80),new THREE.MeshBasicMaterial({map:midcityOverlayTexture,side:THREE.BackSide,transparent:true,depthWrite:false,fog:false,color:'#cbd7e8'}));
midcityOverlay.name='flat scattered 360-degree mid-distance city layer'; midcityOverlay.rotation.y=0; midcityOverlay.position.y=50; midcityOverlay.scale.y=.68; midcityOverlay.renderOrder=1; scene.add(midcityOverlay);
const campusGround = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), makeGrassMaterial(1200, 1200));
campusGround.name = 'continuous campus ground'; campusGround.rotation.x = -Math.PI / 2; campusGround.position.set(0, -.14, 0); campusGround.receiveShadow = true; exterior.add(campusGround);
box('arrival court', [64, .18, 60], [0, -.12, 1], makePavingMaterial(64, 60));
box('court edge north', [64, .22, 1.2], [0, -.12, -29.7], mat('#6d7671', .86));
box('court edge south', [64, .22, 1.2], [0, -.12, 31.7], mat('#6d7671', .86));
plazaPath('social commons promenade', -12, -1, 5.8, 30, -.42);
plazaPath('design store promenade', 12, -1, 5.8, 30, .42);
plazaPath('cross campus walk', 0, 8.5, 38, 4.8, 0);
plazaPath('main entry walk', 0, 22.5, 5.8, 15, 0);
plazaGuideLights('social commons promenade',-12,-1,5.8,30,-.42);
plazaGuideLights('design store promenade',12,-1,5.8,30,.42);
plazaGuideLights('cross campus walk',0,8.5,38,4.8,0);
plazaGuideLights('main entry walk',0,22.5,5.8,15,0);
for (const [x, z, w, d] of [[-28,-2,8,12],[-27,15,9,7],[28,-1,8,12],[27,15,9,7],[-12,23,12,5],[12,23,12,5],[-9,5,4,5],[9,5,4,5],[-8,14,5,5],[8,14,5,5]]) {
  const curb = new THREE.Mesh(new THREE.CylinderGeometry(1,1,.16,40), mat('#68736a',.82)); curb.scale.set(w/2,1,d/2); curb.position.set(x,-.07,z); curb.receiveShadow=true; exterior.add(curb);
  const bed = new THREE.Mesh(new THREE.CylinderGeometry(.97,.97,.05,40), groundcoverMaterial(w,d)); bed.scale.set(w/2,.8,d/2); bed.position.set(x,.035,z); bed.receiveShadow = true; exterior.add(bed);
}
for (const [x,z] of [[-25,7],[25,7],[-29,-1],[29,-1],[-28,-2],[-27,15],[28,-1],[27,15],[-12,23],[12,23],[-9,5],[9,5],[-25,-23],[25,-23],[-25,26],[25,26]]) makePlant(x,z,.95);
for (const [x,z,rot] of [[-18,-1,-.48],[-22,9,.2],[18,-1,.48],[22,9,-.2]]) {
  box('campus bench seat', [2.8,.18,.55], [x,.55,z], mat('#806e57',.57));
  box('campus bench back', [2.8,.82,.16], [x,.94,z-.25], mat('#465a5b',.62));
  for (const legX of [-1,1]) box('bench support', [.12,.5,.2], [x+legX,.26,z], palette.dark);
}
for (let i = 0; i < 12; i++) {
  const x = -22 + i * 4;
  cylinder('low plaza bollard', .09, .13, .85, [x,.43,12.4], mat('#596a68',.4,.35), 12);
  cylinder('bollard light', .045, .045, .06, [x,.85,12.4], neonRed, 10);
}
for (const [x,z] of [[-17,8],[17,8],[-7,-9],[7,-9],[0,20]]) {
  const pool = new THREE.PointLight('#a8c9f0', 18, 19, 2); pool.position.set(x,5,z); exterior.add(pool);
}
for (const [x,z] of [[-17,8],[17,8],[0,20]]) { const glow=new THREE.PointLight('#ff405a',3.5,11,2); glow.position.set(x,1.2,z); exterior.add(glow); }
for(const [x,z] of [[-29,-20],[-19,-20],[-9,-20],[9,-20],[19,-20],[29,-20],[-29,25],[-19,25],[-9,25],[9,25],[19,25],[29,25]]) plazaBeacon(x,z);
  box('tower core', [22, 34, .75], [0, 17, -13], cityFacadeMaterials[0]);
box('tower west edge', [1.15, 35, .9], [-11.1, 17.5, -12.7], palette.brass);
box('tower east edge', [1.15, 35, .9], [11.1, 17.5, -12.7], palette.brass);
box('tower west neon edge', [.075, 33, .08], [-10.48, 17.2, -12.19], neonRed, false, false);
box('tower east neon edge', [.075, 33, .08], [10.48, 17.2, -12.19], neonRed, false, false);
box('tower crown', [23, 1.1, 1.1], [0, 34.4, -12.8], palette.ink);
for (let r = 0; r < 8; r++) {
  const y = 3.4 + r * 3.7;
  for (let c = 0; c < 6; c++) {
    const x = -8.9 + c * 3.55;
    const glass = new THREE.MeshBasicMaterial({ color:'#fff', transparent:true, opacity:0, depthWrite:false });
    box(`tower glazing ${r}-${c}`, [2.6, 3.05, .08], [x, y, -12.56], glass, false, false);
  }
  box(`tower floor line ${r}`, [21.4, .11, .14], [0, y - 1.83, -12.43], palette.brass, false, false);
}
for (let c = 0; c < 7; c++) box(`tower mullion ${c}`, [.075, 31, .16], [-10.4 + c * 3.46, 18, -12.4], palette.ink, false, false);
box('entry pavilion', [11.5, 5.2, 4], [0, 2.6, -8.8], mat('#26383f', .29, .24));
box('entry glass', [8.7, 3.8, .09], [0, 2.35, -6.72], palette.glass, false, false);
box('entrance door left', [2, 3.7, .14], [-1, 2.3, -6.63], mat('#66828b', .22, .22), false, false);
box('entrance door right', [2, 3.7, .14], [1, 2.3, -6.63], mat('#66828b', .22, .22), false, false);
box('entry canopy', [14, .38, 3.1], [0, 5.25, -7.7], mat('#252c37',.28,.6));
box('entry canopy neon', [12.8,.045,.055], [0,5.02,-6.12], neonRed, false, false);
sign(['CHRISTOPHER & ASSOCIATES', 'DESIGN WITH DISTINCTION'], [0, 7.1, -12.25], [9.1, 2.25]);
for (const x of [-9, 9]) {
  box('forecourt plinth', [3.2, .45, 2.6], [x, .08, -5.4], palette.dark);
  makePlant(x, -5.4, .85);
}
for (let i = 0; i < 7; i++) box('approach light', [.08, .65, .08], [-7.2 + i * 2.4, .32, 1.2], neonRed, false);
// Nearby city blocks visually enclose the campus, but stand beyond its walkable bounds.
box('unenterable perimeter avenue',[96,.14,5],[0,-.18,-27],makePavingMaterial(96,5));
for(const x of [-39,39]) {
  box('district access road',[5,.08,62],[x,-.18,-2],makePavingMaterial(5,62));
  for(let z=-27;z<26;z+=8) box('district road center mark',[.045,.025,3],[x,-.125,z],neonRed,false,false);
}
// A broken 360-degree ring of non-enterable mid-rise buildings closes the grass edge
// while deliberately leaving sightlines through to the raised mountain-city panorama.
const plazaRing = [
  [0,61,14,14,28,0],[43,43,13,13,31,3],[61,0,14,14,27,1],[43,-43,15,13,34,4],
  [0,-61,15,15,40,2],[-43,-43,13,14,29,5],[-61,0,14,15,26,2],[-43,43,14,13,32,4]
];
for (const [x,z,w,d,h,style] of plazaRing) {
  box('district building forecourt',[w+8,.16,d+8],[x,-.08,z],makePavingMaterial(w+8,d+8));
  cityNeighbor(x,z,w,d,h,style);
}
plazaPath('north district walkway',0,44,7,34,0);
plazaPath('south district walkway',0,-44,7,34,0);
plazaPath('east district walkway',44,0,7,34,Math.PI/2);
plazaPath('west district walkway',-44,0,7,34,Math.PI/2);
for(const sx of [-1,1]) for(const sz of [-1,1]) plazaPath('diagonal district walkway',sx*42,sz*42,7,34,Math.atan2(sx,sz));
for(const [x,z] of [[0,34],[0,54],[0,-34],[0,-54],[34,0],[54,0],[-34,0],[-54,0],[31,31],[52,52],[31,-31],[52,-52],[-31,31],[-52,52],[-31,-31],[-52,-52]]) plazaBeacon(x,z);
// The flat wrapped overlay supplies the distant districts and landscape infill.
const skyGardenSign = sign(['SKY GARDEN','COMING SOON · NEW METAVERSE BUSINESS'],[0,1.72,53.45],[10.2,1.05],'#31524c'); skyGardenSign.rotation.y = Math.PI;
const parcelSign = sign(['DISTRICT RETAIL','VIRTUAL SPACE FOR SALE'],[53.4,1.72,0],[8.8,1.05],'#9a604a'); parcelSign.rotation.y = -Math.PI/2;
sign(['CREATIVE HOUSE','OPENING SOON · METAVERSE BUSINESS'],[0,1.72,-53.45],[10.1,1.05],'#425779');

// Contemporary campus information kiosk: dark metal, smoked glass, and a restrained light line.
const kioskMetal = mat('#18232e',.32,.58), kioskStone = mat('#28333d',.38,.42);
const kioskGlass = new THREE.MeshPhysicalMaterial({color:'#526d7a',roughness:.16,metalness:.42,transparent:true,opacity:.58,side:THREE.DoubleSide});
box('plaza kiosk base',[4.8,.22,3.3],[-8,.12,14],kioskStone);
box('plaza kiosk counter',[4.1,1.15,.72],[-8,.82,15.05],kioskMetal);
box('kiosk smoked glass front',[3.82,.76,.035],[-8,.82,15.43],kioskGlass,false,false);
box('kiosk countertop',[4.35,.15,.95],[-8,1.47,15.02],mat('#75828b',.24,.68));
box('kiosk counter light line',[3.72,.035,.045],[-8,.39,15.47],neonRed,false,false);
box('kiosk canopy',[5.7,.2,3.55],[-8,3.15,14],kioskMetal);
box('kiosk canopy front fascia',[5.7,.36,.18],[-8,2.9,15.7],mat('#101923',.3,.52));
box('kiosk canopy light line',[5.35,.035,.045],[-8,2.68,15.79],neonRed,false,false);
for(const x of [-10.45,-5.55]) for(const z of [12.4,15.6]) box('kiosk structural post',[.14,3.02,.14],[x,1.64,z],kioskMetal);
box('kiosk service display',[1.05,.58,.08],[-8,1.91,14.53],mat('#101923',.3,.44),false,false);
sign(['CAMPUS INFORMATION','EVENTS · OPEN STUDIO · COFFEE'],[-8,2.45,15.84],[3.55,.72],'#101923');
for(const [x,z] of [[7.5,15.5],[12.1,15.5]]) {
  const tabletop=mat('#313a40',.28,.28), tableMetal=mat('#222c34',.26,.62), seatMat=mat('#4f5555',.42,.2), backMat=mat('#514741',.55,.12);
  cylinder('plaza cafe table top',.88,.88,.11,[x,.94,z],tabletop,40);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(.84,.018,8,48),palette.brass); rim.rotation.x=Math.PI/2; rim.position.set(x,1.0,z); exterior.add(rim);
  cylinder('plaza cafe table stem',.11,.16,.78,[x,.50,z],tableMetal,20);
  cylinder('plaza cafe table pedestal foot',.24,.34,.08,[x,.04,z],tableMetal,28);
  for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5]) {
    const sx=x+Math.cos(a)*1.45, sz=z+Math.sin(a)*1.45;
    const chair=new THREE.Group(); chair.position.set(sx,0,sz); chair.rotation.y=Math.PI/2-a; exterior.add(chair);
    const seat=new THREE.Mesh(new THREE.BoxGeometry(.82,.14,.72),seatMat); seat.position.set(0,.56,0); seat.castShadow=true; seat.receiveShadow=true; chair.add(seat);
    const back=new THREE.Mesh(new THREE.BoxGeometry(.82,.78,.15),backMat); back.position.set(0,.98,.31); back.castShadow=true; chair.add(back);
    for(const lx of [-.29,.29]) for(const lz of [-.25,.25]) { const leg=new THREE.Mesh(new THREE.BoxGeometry(.065,.49,.065),tableMetal); leg.position.set(lx,.245,lz); leg.castShadow=true; chair.add(leg); }
  }
}

// Two walkable destinations sit on the same campus promenade.
const commonsStone = makePavingMaterial(12,10), commonsMetal = mat('#24303d', .32, .52), storeGlass = new THREE.MeshPhysicalMaterial({ color:'#7290b2', roughness:.12, metalness:.38, transparent:true, opacity:.3, side:THREE.DoubleSide });
// Social Commons: open-sided timber and glass pavilion with gathering space.
box('commons raised garden plinth', [13.5,.45,11.5], [-19,.02,-2], mat('#17242f',.42,.38));
box('commons stone floor', [11.5,.16,9.5], [-19,.29,-2], commonsStone);
for (const x of [-24,-19,-14]) for (const z of [-5,1]) {
  cylinder('commons pavilion column', .16,.2,5.4,[x,3,z],commonsMetal,16);
  cylinder('column foot', .28,.28,.2,[x,.55,z],palette.brass,16);
}
for (const z of [-5,1]) box('commons roof edge', [10.5,.22,.28], [-19,5.78,z], palette.brass);
for (const x of [-24,-14]) box('commons roof edge', [.28,.22,6.3], [x,5.78,-2], palette.brass);
box('commons shade canopy', [10.2,.12,5.8], [-19,5.63,-2], new THREE.MeshPhysicalMaterial({color:'#26384d',roughness:.18,metalness:.32,transparent:true,opacity:.72,side:THREE.DoubleSide}));
box('commons canopy edge light',[9.6,.045,.06],[-19,5.48,-4.86],neonRed,false,false);
box('commons canopy inner light',[9.2,.035,.06],[-19,5.48,.86],new THREE.MeshBasicMaterial({color:'#9bbce8'}),false,false);
for (const x of [-22.3,-19,-15.7]) {
  box('commons conversation bench', [2.5,.22,.62], [x,.76,-3.8], mat('#765e4d',.74));
  box('commons bench back', [2.5,.76,.15], [x,1.13,-4.06], mat('#465b55',.72));
  for (const lx of [-.92,.92]) box('commons bench leg', [.12,.55,.16], [x+lx,.38,-3.8], commonsMetal);
}
cylinder('commons gathering table', 1.1,1.1,.14,[-19,.87,-.4],palette.brass,32);
cylinder('commons table stem', .14,.22,.8,[-19,.4,-.4],commonsMetal,16);
sign(['SOCIAL COMMONS','MEET · CREATE · CONNECT'],[-19,4.95,-5.93],[5.6,1.15],'#26373b');
// Design Store: warm showroom glazing, clear entry, and visible product displays.
box('store garden plinth',[13.5,.42,11.5],[19,.02,-2],mat('#17242f',.42,.38));
box('store floor',[11.5,.16,9.5],[19,.27,-2],makePavingMaterial(11.5,9.5));
box('store rear wall',[11.5,5.7,.3],[19,3.12,-6.65],cityFacadeMaterials[1]);
box('store side wall left',[.3,5.7,9.1],[13.25,3.12,-2],cityFacadeMaterials[2]);
box('store side wall right',[.3,5.7,9.1],[24.75,3.12,-2],cityFacadeMaterials[2]);
box('store facade left',[.38,5.4,.28],[13.45,3.05,2.55],cityFacadeMaterials[1]);
box('store facade right',[.38,5.4,.28],[24.55,3.05,2.55],cityFacadeMaterials[1]);
box('store upper lintel',[11.3,.5,.28],[19,5.5,2.55],cityFacadeMaterials[2]);
box('store glazing left',[3.1,4.3,.08],[15.5,2.95,2.72],storeGlass,false,false);
box('store glazing right',[3.1,4.3,.08],[22.5,2.95,2.72],storeGlass,false,false);
box('store entry door left',[1.25,4.2,.08],[18.2,2.9,2.72],storeGlass,false,false);
box('store entry door right',[1.25,4.2,.08],[19.8,2.9,2.72],storeGlass,false,false);
box('store entry canopy',[12.5,.24,1.25],[19,5.65,3.05],mat('#202b38',.28,.54));
box('store entry canopy neon',[11.2,.045,.05],[19,5.5,3.7],neonRed,false,false);
box('store roof',[13,.2,10],[19,5.9,-2],mat('#111a25',.32,.46));
sign(['THE DESIGN STORE','ORIGINAL WORK · MADE HERE'],[19,5.02,2.74],[7.6,1.1],'#203237');
for (const x of [15.5,19,22.5]) { const glow=new THREE.PointLight('#ffc786',10,15,2);glow.position.set(x,4.5,-1.4);exterior.add(glow); }
for (let i=0;i<4;i++) {
  const x=16.2+i*1.86;
  box('store interior display plinth',[1.42,.13,.8],[x,.82,-.35],mat('#806d58',.55));
  box('store framed print',[1.16,1.65,.12],[x,2.05,-3.7],[mat('#c97f62'),mat('#687d83'),mat('#d4c898'),mat('#78916f')][i]);
  box('store print frame',[1.32,1.82,.08],[x,2.05,-3.78],palette.brass,false);
}
for (const x of [14.7,23.3]) makePlant(x,-5.4,.75);
for (const x of [15.5,17.5,20.5,22.5]) box('store front paving light',[.1,.08,.1],[x,.16,4.2],neonRed,false);

// Lobby: the original atrium scene, now connected to the visit.
const atrium = makeStage('atrium'); setBuildRoot(atrium);
box('polished stone floor', [24, .25, 26], [0, -.18, -1.2], makePavingMaterial(24, 26));
box('atrium back wall', [24, 9, .42], [0, 4.3, -13.8], palette.wall);
box('left wing', [.45, 9, 26], [-12, 4.3, -1.2], palette.wall);
box('right wing', [.45, 9, 26], [12, 4.3, -1.2], palette.wall);
box('upper mezzanine', [24, .5, 3.2], [0, 6.65, -7.5], mat('#738187', .52, .15));
box('ceiling canopy', [24, .38, 26], [0, 8.8, -1.2], mat('#111c27', .38,.32));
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
for (const x of [-8, -4, 0, 4, 8]) { const light = new THREE.PointLight('#ffc786', 32, 18, 2); light.position.set(x, 7.95, -1.2); atrium.add(light); }
sign(['CHRISTOPHER & ASSOCIATES', 'DESIGN WITH DISTINCTION'], [0, 5.75, -13.48], [7.8, 1.95]);
desk(0, -4.1);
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
box('lift ceiling', [8, .3, 9], [0, 7, 0], mat('#111a25', .34,.4));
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
const liftLight = new THREE.PointLight('#ffc786', 25, 16, 2); liftLight.position.set(0, 6.4, 0); lift.add(liftLight);

// Floor 48 corridor: short approach from the elevator to the studio door.
const corridor = makeStage('corridor'); setBuildRoot(corridor);
box('design floor corridor', [18, .24, 24], [0, -.18, -1], makePavingMaterial(18, 24));
box('corridor back wall', [18, 7, .4], [0, 3.4, -13], mat('#24383e', .5, .1));
box('corridor left wall', [.36, 7, 24], [-9, 3.4, -1], mat('#26374b', .58,.26));
box('corridor right wall', [.36, 7, 24], [9, 3.4, -1], mat('#26374b', .58,.26));
box('corridor ceiling', [18, .26, 24], [0, 7.1, -1], mat('#1d2a39', .42,.32));
box('corridor runner', [5.4, .035, 19], [0, -.035, -1.9], mat('#73827f', .83));
box('corridor runner inset', [3.2, .04, 18.5], [0, -.01, -1.9], mat('#a8b29e', .78));
for (let i = 0; i < 8; i++) box(`corridor glass panel ${i}`, [1.85, 4.7, .08], [-7.1 + i * 2.03, 3.2, 10.75], palette.glass, false, false);
box('corridor window rail', [16.2, .12, .15], [0, 5.6, 10.65], palette.brass, false, false);
for (const x of [-6, 0, 6]) box('ceiling strip', [2.4, .06, .4], [x, 6.55, -1], warmWindow, false, false);
for (const x of [-6,0,6]) { const light=new THREE.PointLight('#ffc786',25,16,2); light.position.set(x,6.45,-1); corridor.add(light); }
for (const x of [-8.7,8.7]) box('corridor red wayfinding strip',[.045,5.5,.045],[x,3.2,-1],neonRed,false,false);
box('office door surround', [5.4, 5.9, .38], [0, 2.95, -12.55], palette.dark);
box('office glass door', [3.9, 4.8, .11], [0, 2.5, -12.3], palette.glass, false, false);
sign(['CHRISTOPHER & ASSOCIATES', 'DESIGN STUDIO · SUITE 4801'], [0, 5.4, -12.2], [4.8, 1.05]);
box('suite number plaque', [1.5, .55, .08], [3.25, 4.9, -12.2], palette.brass, false, false);
makePlant(-6.4, -4.7, .9); makePlant(6.2, 3.4, .9);

// Office reception: a second, more personal version of the welcome desk.
const office = makeStage('office'); setBuildRoot(office);
box('office floor', [22, .25, 24], [0, -.18, -1], makePavingMaterial(22, 24));
box('office rear wall', [22, 8, .42], [0, 3.8, -13], mat('#253940', .64));
box('office left wall', [.38, 8, 24], [-11, 3.8, -1], mat('#26374b', .58,.26));
box('office right wall', [.38, 8, 24], [11, 3.8, -1], mat('#26374b', .58,.26));
box('office ceiling', [22, .28, 24], [0, 8.05, -1], mat('#1d2a39', .42,.32));
for (const x of [-10.7,10.7]) box('office red perimeter light',[.05,7.4,.05],[x,3.85,-1],neonRed,false,false);
for (let i = 0; i < 6; i++) box('office window', [3.25, 5.4, .1], [-8.1 + i * 3.25, 3.7, 10.6], palette.glass, false, false);
for (const x of [-7,-3,1,5,9]) { const light=new THREE.PointLight('#ffc786',22,17,2); light.position.set(x,7.2,-1); office.add(light); }
sign(['MAKE SOMETHING', 'DESIGN DEPARTMENT · SUITE 4801'], [0, 6.25, -12.75], [6.8, 1.6]);
desk(0, -4.2, 6.4);
box('design shelf', [4.3, 3.2, .5], [-7.5, 1.6, -7.2], mat('#677276', .64));
for (let i = 0; i < 4; i++) box('design book', [.55, 1.7 + (i % 2) * .4, .58], [-8.9 + i * .9, 1.1 + (i % 2) * .2, -6.85], [mat('#bd825f'), mat('#536f77'), mat('#ccbd8e'), mat('#707c61')][i]);
box('work table', [5.3, .16, 2.2], [-6.8, 1, 2.3], mat('#8c7657', .44));
for (const x of [-9.1, -4.5]) for (const z of [1.35, 3.25]) box('work table leg', [.14, .98, .14], [x, .43, z], mat('#364449', .52, .18));
for (let i = 0; i < 3; i++) box('sample design board', [1.25, .06, 1.5], [-8.1 + i * 1.4, 1.11, 2.2], [mat('#d96e4f'), mat('#5a7481'), mat('#d6c987')][i], false);
makePlant(8.3, -5.6, .95);

// Final gallery: display the generated commission artwork as a proper framed piece.
const gallery = makeStage('gallery'); setBuildRoot(gallery);
box('gallery floor', [22, .25, 24], [0, -.18, -1], makePavingMaterial(22, 24));
box('gallery feature wall', [14, 9, .55], [0, 4.25, -10.6], mat('#17222e', .56,.3));
box('gallery left wing', [.42, 9, 22], [-10, 4.25, -1], mat('#24373d', .58));
box('gallery right wing', [.42, 9, 22], [10, 4.25, -1], mat('#24373d', .58));
box('gallery ceiling', [20, .28, 22], [0, 8.8, -1], mat('#101923', .4,.34));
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

// Social Commons experience: a visitable shared place rather than a background prop.
const social = makeStage('social'); setBuildRoot(social);
panorama.visible = true;
box('commons landscape floor',[36,.5,34],[0,-.38,-1],makeGrassMaterial(36,34));
box('commons arrival path',[10,.08,24],[0,-.08,-3],makePavingMaterial(10,24));
cylinder('commons central gathering terrace',8.4,.25,.42,[0,.02,-7],commonsStone,64);
cylinder('commons inner lawn',5.7,.1,.13,[0,.29,-7],groundcoverMaterial(11,11),64);
for (let i=0;i<8;i++) {
  const a=i*Math.PI/4,x=Math.cos(a)*6.9,z=-7+Math.sin(a)*6.9;
  const seat=new THREE.Mesh(new THREE.BoxGeometry(3.1,.42,.85),mat(i%2?'#765e4d':'#485a58',.76));
  seat.position.set(x,.54,z);seat.rotation.y=-a;seat.castShadow=true;social.add(seat);
  const treeX=Math.cos(a)*14, treeZ=-7+Math.sin(a)*14;
}
for (const [x,z] of [[-14,-7],[-25,-7],[-14,3],[-25,3]]) makePlant(x,z,.8);
for (const x of [-7,-3,3,7]) {
  cylinder('commons light column',.14,.2,5.2,[x,2.6,-15],commonsMetal,14);
  const lamp=new THREE.Mesh(new THREE.SphereGeometry(.32,20,16),new THREE.MeshBasicMaterial({color:'#ffd6a6'}));lamp.position.set(x,5.16,-15);social.add(lamp);
  const pool=new THREE.PointLight('#ffc786',10,12,2);pool.position.set(x,4.7,-15);social.add(pool);
  const redMarker=new THREE.Mesh(new THREE.SphereGeometry(.075,12,10),neonRed);redMarker.position.set(x,5.3,-15);social.add(redMarker);
}
// A low, tactile event table and a media wall make the commons useful between meetups.
box('commons event table',[4.8,.22,2.2],[0,.9,-5],mat('#8a755f',.62));
for (const x of [-1.9,1.9]) for (const z of [-.7,.7]) box('event table leg',[.12,.86,.12],[x,.43,-5+z],commonsMetal);
box('community art wall',[12,4.3,.4],[0,2.5,-18],makePavingMaterial(12,4));
sign(['COMMUNITY WALL','SHARE IDEAS · MEET PEOPLE'],[0,4.1,-17.76],[8.6,1.2],'#26383b');
for (let i=0;i<4;i++) {
  const x=-4.2+i*2.8;
  box('community display panel',[2.1,1.7,.12],[x,2.12,-17.72],[mat('#768b7a'),mat('#8b7563'),mat('#657b86'),mat('#a28a69')][i]);
}

// Store experience: browseable showroom with physical and digital goods.
const store = makeStage('store'); setBuildRoot(store);
box('store showroom floor',[22,.26,24],[0,-.16,-1],makePavingMaterial(22,24));
box('store rear display wall',[22,8,.45],[0,3.85,-13],makePavingMaterial(22,8));
box('store side wall left',[.42,8,24],[-11,3.85,-1],makePavingMaterial(8,24));
box('store side wall right',[.42,8,24],[11,3.85,-1],makePavingMaterial(8,24));
box('store skylight roof',[21,.24,22],[0,8,-1],mat('#101923',.4,.34));
for (let i=0;i<7;i++) {
  const x=-8.3+i*2.76;
  box('store glass frontage',[2.4,5.7,.1],[x,3.65,10.62],storeGlass,false,false);
  box('store window mullion',[.08,5.9,.16],[x+1.3,3.65,10.52],palette.brass,false,false);
}
sign(['THE DESIGN STORE','TAKE A PIECE OF THE STUDIO HOME'],[0,6.2,-12.72],[7.4,1.48]);
for (let i=0;i<5;i++) {
  if (i === 2) continue; // Keep a clear center aisle to the service counter.
  const x=-7.5+i*3.75;
  box('store product island',[2.7,1.15,2.2],[x,.72,-3],mat(i%2?'#7b6753':'#47585a',.5));
  box('store product top',[2.95,.12,2.4],[x,1.35,-3],palette.brass);
  for(const side of [-1,1]) for(const z of [-.78,.78]) box('store island leg',[.12,.68,.12],[x+side*1.05,.35,-3+z],mat('#344448',.52,.18));
  box('store print backing',[1.72,2.15,.1],[x,2.45,-3.48],mat('#e9e4d8',.48));
  const art=new THREE.Mesh(new THREE.PlaneGeometry(1.48,1.91),new THREE.MeshBasicMaterial({map:makeStoreArt(i),side:THREE.DoubleSide}));art.position.set(x,2.45,-3.415);store.add(art);
  box('store price plaque',[1.35,.55,.12],[x,1.75,-1.72],mat('#24373a',.42));
  sign(['ART PRINT · $18','DIGITAL DOWNLOAD'],[x,1.75,-1.64],[1.25,.5],'#24373a');
}
box('store carpet runner',[6.8,.04,13],[0,-.005,4],mat('#707b76',.88));
box('store browse line',[19,.025,.08],[0,.005,1.2],mat('#a88f5e',.64,.18),false);
for(const x of [-7,-3.5,0,3.5,7]) {box('store lighting rail',[.08,.12,15],[x,7.72,-1],palette.brass,false);const light=new THREE.SpotLight('#fff0cf',16,12,Math.PI/5,.55,1.2);light.position.set(x,7.45,-1);light.target.position.set(x*.72,1.2,-3);store.add(light,light.target);}
desk(0,-9.4,5.4);
for (const x of [-8.6,8.6]) makePlant(x,-6.7,.82);

// The visitor avatar remains in the same world while each stage group changes.
const player = new THREE.Group(); player.name = 'visitor'; scene.add(player);
const avatar = new THREE.Group(); avatar.visible = false; player.add(avatar);
avatar.rotation.y = Math.PI;
const avatarShadow = new THREE.Mesh(new THREE.CircleGeometry(.43, 24), new THREE.MeshBasicMaterial({ color: '#142124', transparent: true, opacity: .35, depthWrite: false }));
avatarShadow.rotation.x = -Math.PI / 2; avatarShadow.position.y = .02; avatarShadow.visible = false; player.add(avatarShadow);

// Load the supplied Tripo character, normalize it to a human-scale height, and play
// its embedded walk clip only while the visitor is moving in third-person view.
let avatarMixer = null, avatarWalkAction = null;
const greeterMixers = [];
const greeterInstances = [];
new GLTFLoader().load('./assets/dude_avatar.glb', gltf => {
  const model = gltf.scene;
  model.traverse(object => {
    if (object.isMesh) { object.castShadow = true; object.receiveShadow = true; }
  });
  const bounds = new THREE.Box3().setFromObject(model);
  const dimensions = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  const scale = dimensions.y > 0 ? 2.08 / dimensions.y : 1;
  model.scale.setScalar(scale);
  model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
  avatar.add(model);
  if (gltf.animations.length) {
    avatarMixer = new THREE.AnimationMixer(model);
    const walk = gltf.animations.find(clip => /walk/i.test(clip.name)) || gltf.animations[0];
    // This walk clip contains 1.4m of forward hip translation. The site already
    // moves the visitor with WASD, so keep the hip bob but make the clip in-place.
    const hipsTrack = walk.tracks.find(track => /Hips.*\.position$/i.test(track.name));
    if (hipsTrack && hipsTrack.values.length >= 3) {
      const rootX = hipsTrack.values[0], rootZ = hipsTrack.values[2];
      for (let i = 0; i + 2 < hipsTrack.values.length; i += 3) {
        hipsTrack.values[i] = rootX; hipsTrack.values[i + 2] = rootZ;
      }
    }
    avatarWalkAction = avatarMixer.clipAction(walk);
    avatarWalkAction.play(); avatarWalkAction.paused = true;
  }
}, undefined, error => console.error('Could not load the Christopher & Associates avatar.', error));

// Give each public-facing station its own animated copy of the studio host.
// SkeletonUtils keeps the skinned copies independent while they share the
// same source model and each demonstrates a different idle animation.
new GLTFLoader().load('./assets/lady_avatar.glb', gltf => {
  const greeters = [
    { stage: 'atrium', name: 'reception host', position: [0, 0, -5.35], animation: 0 },
    { stage: 'office', name: 'design office host', position: [0, 0, -5.35], blendIdle: true },
    { stage: 'store', name: 'design store host', position: [0, 0, -10.6], animation: 1 },
    { stage: 'exterior', name: 'Social Commons host', position: [-19, 0, 4.15], animation: 2 },
    { stage: 'exterior', name: 'plaza guide', position: [-8, 0, 17.45], yaw: Math.PI / 2, animation: 3 }
  ];
  greeters.forEach((greeter, index) => {
    const host = new THREE.Group();
    host.name = greeter.name;
    host.position.set(...greeter.position);
    host.rotation.y = greeter.yaw || 0;
    stageGroups[greeter.stage].add(host);

    const model = cloneSkinnedModel(gltf.scene);
    model.traverse(object => {
      if (object.isMesh) { object.castShadow = true; object.receiveShadow = true; }
    });
    const bounds = new THREE.Box3().setFromObject(model);
    const dimensions = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const scale = dimensions.y > 0 ? 2.08 / dimensions.y : 1;
    model.scale.setScalar(scale);
    model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
    host.add(model);
    const instance = { ...greeter, host, model, collisionRadius: .52 };
    host.userData.greeterInstance = instance;
    greeterInstances.push(instance);

    if (greeter.blendIdle && gltf.animations.length > 1) {
      const mixer = new THREE.AnimationMixer(model);
      const idleA = mixer.clipAction(gltf.animations[0]);
      const idleB = mixer.clipAction(gltf.animations[1]);
      idleA.setEffectiveWeight(.62); idleB.setEffectiveWeight(.38);
      idleA.setEffectiveTimeScale(.84); idleB.setEffectiveTimeScale(.84);
      idleA.play(); idleB.play(); mixer.setTime(.7); greeterMixers.push(mixer);
    } else if (gltf.animations[greeter.animation]) {
      const clip = gltf.animations[greeter.animation];
      const mixer = new THREE.AnimationMixer(model);
      const action = mixer.clipAction(clip);
      action.setLoop(THREE.LoopRepeat, Infinity);
      action.play();
      // Start each host at a different point in the idle cycle.
      mixer.setTime(index * 1.13);
      greeterMixers.push(mixer);
    }
  });
}, undefined, error => console.error('Could not load the campus hosts.', error));
function setAvatarWalking(walking) {
  if (!avatarWalkAction) return;
  avatarWalkAction.paused = !walking;
}
const campusColliders = [
  // Headquarters entrance: glass frontage and closed doors block passage;
  // visitors use the nearby E interaction to enter the atrium.
  {x:-5.5,z:-8.8,w:.5,d:4},{x:5.5,z:-8.8,w:.5,d:4},{x:0,z:-10.7,w:11,d:.3},
  {x:-5,z:-6.72,w:1.5,d:.25},{x:5,z:-6.72,w:1.5,d:.25},
  {x:-3.15,z:-6.72,w:2.3,d:.25},{x:3.15,z:-6.72,w:2.3,d:.25},{x:0,z:-6.63,w:4.1,d:.25},
  {x:-9,z:-5.4,w:1.3,d:1.3},{x:9,z:-5.4,w:1.3,d:1.3},
  // Raised planting beds form edges around the main paved routes.
  ...[[-28,-2,8,12],[-27,15,9,7],[28,-1,8,12],[27,15,9,7],[-12,23,12,5],[12,23,12,5],[-9,5,4,5],[9,5,4,5],[-8,14,5,5],[8,14,5,5]].map(([x,z,w,d])=>({x,z,w,d})),
  // Plaza planting beds and benches.
  ...[[-25,7], [25,7], [-29,-1], [29,-1], [-28,-2], [-27,15], [28,-1], [27,15], [-12,23], [12,23], [-9,5], [9,5], [-8,14], [8,14], [-25,-23], [25,-23], [-25,26], [25,26]].map(([x,z]) => ({x,z,w:1.25,d:1.25})),
  ...[[-18,-1],[-22,9],[18,-1],[22,9]].map(([x,z]) => ({x,z,w:3.5,d:1.25})),
  // Low bollards along the central promenade.
  ...Array.from({length:12},(_,i)=>({x:-22+i*4,z:12.4,w:.32,d:.32})),
  // Landmark beacons near the walkable edge of the campus.
  ...[[-29,-20],[-19,-20],[-9,-20],[9,-20],[19,-20],[29,-20],[-29,25],[-19,25],[-9,25],[9,25],[19,25],[29,25],[0,34],[34,0],[-34,0],[31,31],[-31,31]].map(([x,z])=>({x,z,w:.45,d:.45})),
  // Public kiosk: keep its visitor-side approach open and block the counter/posts.
  {x:-8,z:14,w:4.6,d:3.1},{x:-8,z:15.05,w:4.1,d:.85},
  ...[[-10.45,12.4],[-10.45,15.6],[-5.55,12.4],[-5.55,15.6]].map(([x,z])=>({x,z,w:.32,d:.32})),
  // Café tables and the chairs around them.
  {x:7.5,z:15.5,w:4.1,d:4.1},{x:12.1,z:15.5,w:4.1,d:4.1},
  // Social Commons open pavilion: columns, seating, gathering table, and plinth edges.
  ...[-24,-19,-14].flatMap(x=>[-5,1].map(z=>({x,z,w:.48,d:.48}))),
  ...[-22.3,-19,-15.7].map(x=>({x,z:-3.8,w:3,d:1.1})),
  {x:-19,z:-.4,w:2.2,d:2.2},{x:-19,z:-7.5,w:13.5,d:.45},{x:-25.5,z:-2,w:.45,d:11.5},{x:-12.5,z:-2,w:.45,d:11.5},
  // Design Store exterior shell; leave a generous opening at the front doors.
  {x:19,z:-6.65,w:11.5,d:.45},{x:13.25,z:-2,w:.45,d:9.1},{x:24.75,z:-2,w:.45,d:9.1},
  {x:15.25,z:2.55,w:3.8,d:.38},{x:22.75,z:2.55,w:3.8,d:.38},
  {x:19,z:2.72,w:3.25,d:.3},
  ...[14.7,23.3].map(x=>({x,z:-5.4,w:1,d:1}))
];
const stageInfo = [
  { key: 'exterior', location: '2040 CAMPUS', title: 'A world beyond the plaza', description: 'The headquarters, Social Commons, and Design Store are within reach. Nearby towers make this feel like a small city; distant districts appear along the skyline.', rationale: 'I kept the original Christopher & Associates idea and expanded it for this final project. I imagine this as my own small address in the metaverse, not a picture of the whole thing. I could never afford a 48-floor headquarters in real life, but here the business can have the scale and presence I want for it. Earlier feedback pushed me to make the campus feel more like a place to visit: more realistic buildings and windows, thoughtful night lighting and ambience, and grounds that connect the spaces. I also brought in the avatar I created for an earlier assignment. The Social Commons and Design Store make the campus more than an office: people can meet, explore, find creative work, and imagine how a small business might earn money in a shared virtual world. This is my way of showing some of the metaverse’s possibilities through one personal, walkable campus.', spawn: [0, 0, 27], yaw: 0, bounds: [-35, 35, -24, 36], colliders: [...campusColliders,{x:0,z:-13,w:22,d:1.3},{x:13.25,z:-2,w:.35,d:9.1},{x:24.75,z:-2,w:.35,d:9.1},{x:19,z:-6.65,w:11.5,d:.35},{x:15.2,z:2.55,w:4.2,d:.3},{x:22.8,z:2.55,w:4.2,d:.3}], hint: 'Explore the plaza' },
  { key: 'atrium', location: 'ATRIUM', title: 'Welcome to headquarters', description: 'The reception console points you toward the design floor.', rationale: 'Good customer service starts by making visitors feel welcome. A guided reception kiosk gives each visitor a clear introduction, answers basic questions, and points the way to the next step.', spawn: [0, 0, 6.2], yaw: 0, bounds: [-10.7, 10.7, -12.3, 10.5], colliders: [{ x: 0, z: -4.1, w: 6.1, d: 1.7 }, { x: -9, z: -3.2, w: 1.3, d: 1.3 }, { x: 9.6, z: -2.8, w: 1.2, d: 1.2 }], hint: 'Use reception' },
  { key: 'lift', location: 'ELEVATOR', title: 'Forty-eight floors, give or take', description: 'A brief ride to the Christopher & Associates design floor.', rationale: 'Familiar details make an unfamiliar virtual place easier to understand. The elevator adds a recognizable real-world touch and gives the visit a small moment of anticipation on the way to the studio.', spawn: [0, 0, .4], yaw: 0, cameraDistance: 2.8, cameraHeight: 1.7, bounds: [-3.4, 3.4, -3.5, 3.2], hint: 'Press E to ride to floor 48' },
  { key: 'corridor', location: 'FLOOR 48', title: 'The design floor', description: 'Suite 4801 is just beyond the glass doors.', rationale: 'A corridor and suite door make the arrival feel familiar. The route helps visitors understand where they are and creates a clear transition from the public lobby to the design team.', spawn: [0, 0, 7.5], yaw: 0, bounds: [-8, 8, -11.6, 10], hint: 'Enter the design office' },
  { key: 'office', location: 'DESIGN OFFICE', title: 'What can we make for you?', description: 'The studio takes custom briefs for identity, campaign art, illustration, and more.', rationale: 'Visitors should be able to quickly see what the business offers and where to get help. This office introduces the studio’s design services and guided brief assistant. In the metaverse, a small business can show its work and atmosphere without the cost or space limits of a real studio.', spawn: [0, 0, 6.2], yaw: 0, bounds: [-9.7, 9.7, -11, 10], colliders: [{ x: 0, z: -4.2, w: 6.9, d: 1.8 }, { x: -7.5, z: -7.2, w: 4.5, d: .9 }], hint: 'Start a design brief' },
  { key: 'gallery', location: 'FEATURED DESIGN', title: 'Skyline Bloom', description: 'A one-off concept from the Christopher & Associates studio.', rationale: 'The gallery turns the product into an experience: visitors can explore, personalize, and preview a design. A simple checkout could turn that interest into a paid download. In this demo, checkout is playfully stuck in the elevator.', spawn: [0, 0, 6.2], yaw: 0, bounds: [-9.4, 9.4, -9, 10], hint: 'Explore the featured commission' },
  { key: 'social', location: 'SOCIAL COMMONS', title: 'Meet in the middle', description: 'An open gathering place for conversation, events, and shared creative work.', rationale: 'A social destination gives the campus a reason to return beyond a single transaction. In a fuller metaverse, visitors could attend events, meet collaborators, and contribute to shared spaces. This concept keeps the gathering place public and welcoming.', spawn: [0,0,8], yaw: 0, bounds: [-17,17,-16,15], colliders: [{x:0,z:-5,w:4.8,d:2.4},{x:0,z:-17,w:12,d:.8}], hint: 'Join the conversation' },
  { key: 'store', location: 'DESIGN STORE', title: 'Take an idea home', description: 'Browse original artwork and digital downloads. Custom design services are available in the main studio.', rationale: 'The store focuses on original digital art and downloads. Custom design work belongs in the main studio, where visitors can discuss a brief with the design team. The metaverse can make products tangible to browse while keeping delivery digital. The mock checkout remains humorously stuck between floors.', spawn: [0,0,7.5], yaw: 0, bounds: [-9.7,9.7,-10.5,10], colliders: [{x:-7.5,z:-3,w:2.95,d:2.55},{x:-3.75,z:-3,w:2.95,d:2.55},{x:3.75,z:-3,w:2.95,d:2.55},{x:7.5,z:-3,w:2.95,d:2.55},{x:0,z:-9.4,w:6.8,d:1.7}], hint: 'Browse the design store' }
];
let stageIndex = 0;
let activeView = 'first';
let cameraYaw = 0;
let cameraPitch = .18;
let isDragging = false;
let lastPointer = { x: 0, y: 0 };
let pointerStart = null;
let hoveredGreeter = null;
const greeterRaycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();
let rideStarted = false;
let toastTimer;
let dialogueAction = () => { document.querySelector('#dialogue').hidden = true; };
const keys = new Set();
const movementKeys = new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright']);
const lastMovementTap = new Map();
let sprintKey = null;
const clock = new THREE.Clock();

const welcome = document.querySelector('#welcome');
const dialogue = document.querySelector('#dialogue');
const interactionHint = document.querySelector('#interactionHint');
const commissionCard = document.querySelector('#commissionCard');
const designBuilder = document.querySelector('#designBuilder');
const rideOverlay = document.querySelector('#rideOverlay');
const viewButtons = [...document.querySelectorAll('.view-option')];
const soundToggle = document.querySelector('#soundToggle');
const titleMusicToggle = document.querySelector('#titleMusicToggle');
const ambientAudio = new Audio();
ambientAudio.preload = 'auto'; ambientAudio.volume = .22;
const titleAudio = new Audio('./assets/audio/title_screen.mp3');
titleAudio.preload = 'auto'; titleAudio.loop = true; titleAudio.volume = .42;
const footstepsAudio = new Audio('./assets/audio/soft-walking.mp3');
footstepsAudio.preload = 'auto'; footstepsAudio.loop = true; footstepsAudio.volume = .24;
const voiceAudio = new Audio(); voiceAudio.preload = 'none'; voiceAudio.volume = .95;
const ambientPlaylists = {
  0: ['outdoor-plaza-ambient.mp3'],
  1: ['lobby1.mp3', 'lobby2.mp3'],
  2: ['elevator-sound-loop.mp3'],
  3: ['quiet-hall.mp3'],
  4: ['office.mp3'],
  5: ['office.mp3'],
  6: ['social-plaza-ambient.mp3'],
  7: ['store-setting-music.mp3']
};
let audioEnabled = false;
let activeAmbientStage = -1;
let visitorWalking = false;
let titleMusicRequested = true;

function playAmbientTrack(stage, trackIndex = 0) {
  const playlist = ambientPlaylists[stage] || [];
  if (!playlist.length) { ambientAudio.pause(); activeAmbientStage = -1; return; }
  activeAmbientStage = stage;
  ambientAudio.src = `./assets/audio/${playlist[trackIndex]}`;
  ambientAudio.loop = playlist.length === 1;
  ambientAudio.onended = () => {
    if (audioEnabled && stageIndex === stage) playAmbientTrack(stage, (trackIndex + 1) % playlist.length);
  };
  ambientAudio.load();
  if (audioEnabled) ambientAudio.play().catch(() => {});
}
function setStageAmbience(stage) {
  if (activeAmbientStage !== stage) playAmbientTrack(stage);
  else if (audioEnabled && ambientAudio.paused) ambientAudio.play().catch(() => {});
}
function setFootsteps(walking) {
  visitorWalking = walking;
  if (audioEnabled && walking) {
    if (footstepsAudio.paused) footstepsAudio.play().catch(() => {});
  } else if (!footstepsAudio.paused) {
    footstepsAudio.pause(); footstepsAudio.currentTime = 0;
  }
}
function playSound(file, volume = .7) {
  if (!audioEnabled) return;
  const sound = new Audio(`./assets/audio/${file}`);
  sound.volume = volume; sound.play().catch(() => {});
}
function setAudioEnabled(enabled) {
  audioEnabled = enabled;
  soundToggle.setAttribute('aria-pressed', String(enabled));
  soundToggle.textContent = enabled ? 'SOUND ON' : 'SOUND OFF';
  if (enabled) {
    setStageAmbience(stageIndex);
    if (visitorWalking) setFootsteps(true);
  } else {
    ambientAudio.pause(); footstepsAudio.pause(); voiceAudio.pause(); stopTitleMusic();
    footstepsAudio.currentTime = 0;
  }
}
function stopTitleMusic() {
  titleMusicRequested = false; titleAudio.pause(); titleAudio.currentTime = 0;
  titleMusicToggle.setAttribute('aria-pressed', 'false'); titleMusicToggle.textContent = '♫ PLAY TITLE MUSIC';
}
function startTitleMusic() {
  titleMusicRequested = true;
  titleMusicToggle.setAttribute('aria-pressed', 'true'); titleMusicToggle.textContent = '♫ TITLE MUSIC ON · CLICK TO TURN OFF';
  titleAudio.play().catch(() => {
    if (!titleMusicRequested) return;
    titleMusicRequested = false;
    titleMusicToggle.setAttribute('aria-pressed', 'false');
    titleMusicToggle.textContent = '♫ CLICK TO START TITLE MUSIC';
  });
}
titleMusicToggle.addEventListener('click', () => titleMusicRequested ? stopTitleMusic() : startTitleMusic());
startTitleMusic();
function stopDialogueVoice() { voiceAudio.pause(); voiceAudio.currentTime = 0; }
soundToggle.addEventListener('click', () => setAudioEnabled(!audioEnabled));

function showToast(message) {
  const toast = document.querySelector('#toast'); toast.textContent = message; toast.classList.add('visible');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('visible'), 2200);
}
function showDialogue({ kicker, role, title, copy, actionLabel = 'CONTINUE EXPLORING', action, voice }) {
  document.querySelector('#dialogueKicker').textContent = kicker;
  document.querySelector('#dialogueRole').textContent = role;
  document.querySelector('#dialogueTitle').textContent = title;
  document.querySelector('#dialogueCopy').textContent = copy;
  document.querySelector('#dialogueAction').textContent = actionLabel;
  stopDialogueVoice();
  if (voice && audioEnabled) {
    voiceAudio.src = `./assets/audio/${voice}`; voiceAudio.currentTime = 0;
    voiceAudio.play().catch(() => showToast('Voice audio could not be played in this browser.'));
  }
  dialogueAction = action || (() => { dialogue.hidden = true; }); dialogue.hidden = false;
}
document.querySelector('#closeDialogue').addEventListener('click', () => { stopDialogueVoice(); dialogue.hidden = true; });
document.querySelector('#dialogueAction').addEventListener('click', () => { stopDialogueVoice(); dialogueAction(); });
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
  avatarShadow.visible = activeView === 'third';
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
  const previousStage = stageIndex;
  stageIndex = THREE.MathUtils.clamp(index, 0, stageInfo.length - 1);
  setFootsteps(false); stopDialogueVoice(); hoveredGreeter = null; canvas.style.cursor = '';
  setStageAmbience(stageIndex);
  if (previousStage === 2 && stageIndex === 3) playSound('elevator-ding.mp3', .78);
  for (const group of Object.values(stageGroups)) group.visible = false;
  const info = stageInfo[stageIndex]; stageGroups[info.key].visible = true;
  scene.fog = [0,6,7].includes(stageIndex) ? outdoorFog : interiorFog;
  document.querySelector('#experience').classList.toggle('outdoor-arrival', stageIndex === 0);
  panorama.visible = [0,1,3,4,6,7].includes(stageIndex);
  midcityOverlay.visible = panorama.visible;
  player.position.set(...info.spawn); cameraYaw = info.yaw; cameraPitch = .18;
  camera.rotation.order = 'YXZ'; camera.rotation.set(0, cameraYaw, 0, 'YXZ');
  dialogue.hidden = true; commissionCard.hidden = stageIndex !== 5; designBuilder.hidden = true; rideOverlay.hidden = true;
  document.querySelector('#sceneEyebrow').textContent = `YOUR VISIT · 0${stageIndex + 1} / 0${stageInfo.length}`;
  document.querySelector('#sceneTitle').textContent = info.title;
  document.querySelector('#sceneDescription').textContent = info.description;
  document.querySelector('#sceneRationale').textContent = info.rationale;
  document.querySelector('#locationName').textContent = info.location;
  document.querySelector('#previousScene').disabled = stageIndex === 0;
  const next = document.querySelector('#nextScene');
  const labels = ['ENTER HEADQUARTERS', 'VISIT THE ELEVATOR', 'RIDE TO FLOOR 48', 'ENTER THE OFFICE', 'VIEW A DESIGN', 'RETURN TO CAMPUS', 'RETURN TO CAMPUS', 'RETURN TO CAMPUS'];
  next.querySelector('span').textContent = labels[stageIndex];
  if (toast && welcome.classList.contains('dismissed')) showToast(info.location.toLowerCase().replace(/\b\w/g, s => s.toUpperCase()));
  updateViewButtons();
}
document.querySelector('#previousScene').addEventListener('click', () => setStage(stageIndex > 5 ? 0 : stageIndex - 1));
document.querySelector('#nextScene').addEventListener('click', () => advanceScene());
function advanceScene() {
  if (stageIndex === 2) startElevatorRide();
  else if (stageIndex >= 5) setStage(0);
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
  if (stageIndex === 0 && distanceTo(19, 4.8) < 5.5) return { hint: 'Visit the Design Store', act: () => setStage(7) };
  if (stageIndex === 1) {
    if (distanceTo(8.2, -10.1) < 3.4) return { hint: 'Take the elevator to floor 48', act: () => setStage(2) };
  }
  if (stageIndex === 2) return { hint: 'Press E to ride to floor 48', act: startElevatorRide };
  if (stageIndex === 3 && distanceTo(0, -8.3) < 4.2) return { hint: 'Enter the design office', act: () => setStage(4) };
  if (stageIndex === 5 && distanceTo(0, -8.8) < 6) return { hint: 'Make your own design', act: openDesignBuilder };
  return null;
}
function greeterAt(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  pointerNdc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
  greeterRaycaster.setFromCamera(pointerNdc, camera);
  const stage = stageGroups[stageInfo[stageIndex].key];
  const hit = greeterRaycaster.intersectObject(stage, true)[0];
  let object = hit?.object;
  while (object && !object.userData.greeterInstance) object = object.parent;
  return object?.userData.greeterInstance || null;
}
function talkToGreeter(instance) {
  const common = { kicker: 'CHRISTOPHER & ASSOCIATES', role: instance.name.toUpperCase() };
  if (instance.name === 'reception host') showDialogue({
    ...common, title: 'Welcome to headquarters.',
    copy: 'We turn ideas into designs with a level of corporate seriousness that is probably unnecessary. The elevator is just over there.',
    actionLabel: 'GOT IT', voice: 'lobby-girl.mp3'
  });
  else if (instance.name === 'design office host') showDialogue({
    ...common, title: 'What can we make for you?',
    copy: 'We create custom identities, campaign art, illustrations, and original digital designs. Tell us what you have in mind and we can shape a direction together.',
    actionLabel: 'SHOW ME A DESIGN', voice: 'office-girl.mp3', action: () => setStage(5)
  });
  else if (instance.name === 'design store host') showDialogue({
    ...common, title: 'Find something worth taking home.',
    copy: 'Browse original artwork and digital downloads. For a custom design, our team can help you upstairs in the main studio. The checkout is temporarily between floors. It has been there a while.',
    actionLabel: 'KEEP BROWSING', voice: 'store-girl.mp3'
  });
  else if (instance.name === 'Social Commons host') showDialogue({
    ...common, kicker: 'SOCIAL COMMONS', title: 'There is room at the table.',
    copy: 'Meet other visitors, share an idea, or join a live studio event. The commons turns the headquarters into a place to spend time together, not only a place to shop.',
    actionLabel: 'ENTER THE COMMONS', voice: 'social-girl.mp3', action: () => setStage(6)
  });
  else showDialogue({
    ...common, kicker: 'CAMPUS INFORMATION', title: 'Welcome to the plaza.',
    copy: 'The headquarters is straight ahead. The Social Commons and Design Store are nearby if you would like to explore the campus first.',
    actionLabel: 'BACK TO THE PLAZA', voice: 'plaza-girl.mp3'
  });
}
function interact() {
  if (!welcome.classList.contains('dismissed')) return;
  if (!dialogue.hidden) { stopDialogueVoice(); dialogueAction(); return; }
  const interaction = currentInteraction();
  if (interaction) interaction.act(); else showToast('Click a host to talk, or explore the plaza');
}

canvas.addEventListener('pointerdown', event => {
  if (event.button !== 0 || !welcome.classList.contains('dismissed')) return;
  isDragging = true; pointerStart = { x: event.clientX, y: event.clientY }; lastPointer = { ...pointerStart }; canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointerup', event => {
  if (isDragging && pointerStart && Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) < 7) {
    const greeter = greeterAt(event.clientX, event.clientY);
    if (greeter) talkToGreeter(greeter);
  }
  isDragging = false; pointerStart = null;
});
canvas.addEventListener('pointermove', event => {
  if (!isDragging) {
    hoveredGreeter = welcome.classList.contains('dismissed') && dialogue.hidden ? greeterAt(event.clientX, event.clientY) : null;
    canvas.style.cursor = hoveredGreeter ? 'pointer' : '';
    return;
  }
  const dx = event.clientX - lastPointer.x, dy = event.clientY - lastPointer.y;
  cameraYaw -= dx * .0042; cameraPitch = THREE.MathUtils.clamp(cameraPitch + dy * .0032, -.05, .72);
  lastPointer = { x: event.clientX, y: event.clientY };
});
canvas.addEventListener('pointercancel', () => { isDragging = false; pointerStart = null; });
document.querySelector('#enterButton').addEventListener('click', () => {
  stopTitleMusic();
  titleMusicToggle.textContent = '♫ PLAY TITLE MUSIC';
  setAudioEnabled(true);
  welcome.classList.add('dismissed'); showToast('Double-tap a movement key to run');
});
document.addEventListener('keydown', event => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement || event.target instanceof HTMLTextAreaElement) return;
  const key = event.key.toLowerCase();
  if (movementKeys.has(key) || key === ' ') event.preventDefault();
  if (movementKeys.has(key) && !event.repeat) {
    const now = performance.now(), previousTap = lastMovementTap.get(key);
    if (previousTap !== undefined && now - previousTap <= 320) {
      sprintKey = key;
      showToast('Running · keep holding to move faster');
    }
    lastMovementTap.set(key, now);
  }
  keys.add(key);
  if (key === 'v' && !event.repeat) setView(activeView === 'first' ? 'third' : 'first');
  if (key === 'e' && !event.repeat) interact();
  if (key === 'pageup' && !event.repeat) setStage(stageIndex - 1);
  if (key === 'pagedown' && !event.repeat) advanceScene();
});
document.addEventListener('keyup', event => {
  const key = event.key.toLowerCase(); keys.delete(key);
  if (sprintKey === key) sprintKey = null;
});
window.addEventListener('blur', () => { keys.clear(); sprintKey = null; lastMovementTap.clear(); });

function collides(x, z) {
  const info = stageInfo[stageIndex], [minX, maxX, minZ, maxZ] = info.bounds, radius = .36;
  if (x < minX || x > maxX || z < minZ || z > maxZ) return true;
  if ((info.colliders || []).some(c => Math.abs(x - c.x) < c.w / 2 + radius && Math.abs(z - c.z) < c.d / 2 + radius)) return true;
  return greeterInstances.some(instance => instance.stage === info.key && Math.hypot(x - instance.host.position.x, z - instance.host.position.z) < instance.collisionRadius + radius);
}
function movePlayer(dt) {
  if (!welcome.classList.contains('dismissed') || !dialogue.hidden || !designBuilder.hidden || rideStarted) { setAvatarWalking(false); setFootsteps(false); return; }
  let forward = 0, right = 0;
  if (keys.has('w') || keys.has('arrowup')) forward += 1;
  if (keys.has('s') || keys.has('arrowdown')) forward -= 1;
  if (keys.has('d') || keys.has('arrowright')) right += 1;
  if (keys.has('a') || keys.has('arrowleft')) right -= 1;
  if (!forward && !right) { setAvatarWalking(false); setFootsteps(false); return; }
  const length = Math.hypot(forward, right); forward /= length; right /= length;
  const fwd = new THREE.Vector3(-Math.sin(cameraYaw), 0, -Math.cos(cameraYaw));
  const side = new THREE.Vector3(Math.cos(cameraYaw), 0, -Math.sin(cameraYaw));
  const delta = fwd.multiplyScalar(forward).add(side.multiplyScalar(right));
  const speed = (keys.has('shift') || (sprintKey && keys.has(sprintKey)) ? 5.4 : 3.2) * dt;
  const beforeX = player.position.x, beforeZ = player.position.z;
  const nextX = player.position.x + delta.x * speed, nextZ = player.position.z + delta.z * speed;
  if (!collides(nextX, player.position.z)) player.position.x = nextX;
  if (!collides(player.position.x, nextZ)) player.position.z = nextZ;
  const walking = Math.hypot(player.position.x - beforeX, player.position.z - beforeZ) > .001;
  setAvatarWalking(activeView === 'third' && walking); setFootsteps(walking);
  if (activeView === 'third' && walking) {
    const targetYaw = Math.atan2(delta.x, delta.z);
    const turn = 1 - Math.exp(-dt * 10);
    const angle = Math.atan2(Math.sin(targetYaw - avatar.rotation.y), Math.cos(targetYaw - avatar.rotation.y));
    avatar.rotation.y += angle * turn;
  }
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
  const canShowHint = dialogue.hidden && welcome.classList.contains('dismissed') && rideOverlay.hidden;
  interactionHint.hidden = !canShowHint || (!interaction && !hoveredGreeter);
  if (!interactionHint.hidden) {
    interactionHint.querySelector('kbd').textContent = hoveredGreeter ? 'CLICK' : 'E';
    interactionHint.querySelector('span').textContent = hoveredGreeter ? `Talk to ${hoveredGreeter.name}` : interaction.hint;
  }
}
function animate() {
  const dt = Math.min(clock.getDelta(), .04);
  movePlayer(dt); avatarMixer?.update(dt); greeterMixers.forEach(mixer => mixer.update(dt)); updateCamera(); renderer.render(scene, camera);
}
renderer.setAnimationLoop(animate);
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight); renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7));
});

setStage(0, { toast: false });
