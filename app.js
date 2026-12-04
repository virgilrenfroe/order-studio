import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const $ = id => document.getElementById(id);
const defaults = { order: ['T','R','S'], slide: .9, turn: 35, stretch: 1.25, wiggle: true, breathe: true, twist: true, blink: true, sparks: true, compare: false, playing: true };
let state = structuredClone(defaults);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
function restore() {
  try {
    const raw = new URLSearchParams(location.search).get('d');
    if (!raw) return;
    const d = JSON.parse(raw);
    if (Array.isArray(d.order) && d.order.length === 3 && [...d.order].sort().join('') === 'RST') state.order = d.order;
    for (const [k,min,max] of [['slide',-1.5,2],['turn',-150,150],['stretch',.5,1.8]]) {
      if (Number.isFinite(d[k])) state[k] = Math.max(min,Math.min(max,d[k]));
    }
    for (const k of ['wiggle','breathe','twist','blink','sparks','compare','playing']) if (typeof d[k] === 'boolean') state[k] = d[k];
  } catch { $('status').textContent = 'The share settings could not be read. Default settings are loaded.'; }
}
restore();
if (reduced.matches) state.playing = false;
let typeMesh, renderer, scene, camera, controls, rigs = [], t = 0, last = 0, frame = 0, dragKey, lastRead = -1;
const matrix = new THREE.Matrix4(), temp = new THREE.Vector3();
const colors = [0xffad72,0xc5fc56,0xc6b3ff];
const names = {T:'Translate',R:'Rotate',S:'Scale'};
function orders() {
  const a = state.order;
  return [a,[a[1],a[2],a[0]],[a[2],a[0],a[1]]];
}
function drawChips(focus) {
  $('chips').replaceChildren();
  state.order.forEach((key,i) => {
    const el = document.createElement('div');
    el.className = 'chip'; el.draggable = true; el.dataset.key = key;
    const title = document.createElement('strong'); title.textContent = key;
    const label = document.createElement('span'); label.textContent = names[key];
    el.append(title,label);
    [-1,1].forEach(dir => {
      const b = document.createElement('button');
      b.textContent = dir < 0 ? '←' : '→'; b.disabled = i+dir < 0 || i+dir > 2;
      b.setAttribute('aria-label', 'Move '+names[key]+(dir < 0 ? ' left' : ' right'));
      b.onclick = () => { [state.order[i],state.order[i+dir]] = [state.order[i+dir],state.order[i]]; changed(); drawChips(); $('chips').children[i+dir].querySelector(dir < 0 ? 'button:last-child' : 'button').focus(); };
      el.append(b);
    });
    el.ondragstart = e => { dragKey = key; e.dataTransfer.setData('text/plain',key); };
    el.ondragover = e => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; };
    el.ondrop = e => {
      e.preventDefault();
      const from = state.order.indexOf(dragKey);
      if (from < 0 || from === i) return;
      state.order.splice(from,1); state.order.splice(i,0,dragKey); changed(); drawChips();
    };
    $('chips').append(el);
  });
}
function clearTrails() {
  for (const r of rigs) { r.life.fill(0); r.trail.geometry.attributes.position.array.fill(0); r.trail.geometry.attributes.position.needsUpdate = true; }
}
function changed() {
  clearTrails(); lastRead = -1;
  document.body.classList.toggle('comparing',state.compare);
  $('product').textContent = state.order.join(' × ');
  $('applied').textContent = 'Applied: '+[...state.order].reverse().map(k=>names[k].toLowerCase()).join(' → ')+'.';
  $('order-labels').replaceChildren();
  (state.compare ? orders() : [state.order]).forEach((o,i) => {
    const s = document.createElement('span'); s.textContent = o.join(' × '); s.style.color = '#'+colors[i].toString(16); $('order-labels').append(s);
  });
  for (const k of ['slide','turn','stretch']) $(k).value = state[k];
  $('slide-value').textContent = state.slide.toFixed(2)+' m';
  $('turn-value').textContent = state.turn.toFixed(0)+'°';
  $('stretch-value').textContent = state.stretch.toFixed(2)+' ×';
  for (const k of ['wiggle','breathe','twist','blink','sparks','compare']) $(k).checked = state[k];
  $('play').textContent = state.playing ? 'Pause Ⅱ' : 'Play ▷';
  resize(); update(0); requestFrame();
}
for (const k of ['slide','turn','stretch']) $(k).oninput = e => { state[k] = Number(e.target.value); changed(); };
for (const k of ['wiggle','breathe','twist','blink','sparks','compare']) $(k).onchange = e => { state[k] = e.target.checked; changed(); };
$('play').onclick = () => { state.playing = !state.playing; changed(); };
$('reset').onclick = () => { state = structuredClone(defaults); if(reduced.matches) state.playing=false; t=0; changed(); drawChips(); };
$('shuffle').onclick = () => {
  const previous = state.order.join('');
  do { state.order = ['T','R','S'].sort(()=>Math.random()-.5); } while (state.order.join('') === previous);
  state.slide = Math.round((.5+Math.random()*.8)*20)/20;
  state.turn = Math.round(20+Math.random()*55);
  state.stretch = Math.round((.8+Math.random()*.65)*20)/20;
  t = 0; changed(); drawChips();
};
function setPanel(open) {
  document.body.classList.toggle('panel-closed',!open); $('panel-toggle').setAttribute('aria-expanded',String(open)); resize(); requestFrame();
}
$('panel-toggle').onclick = () => setPanel(document.body.classList.contains('panel-closed'));
$('close').onclick = () => { setPanel(false); $('panel-toggle').focus(); };
$('share').onclick = async () => {
  const url = new URL(location.href); url.searchParams.set('d',JSON.stringify(state));
  try { history.replaceState(null,'',url); } catch {}
  try { await navigator.clipboard.writeText(url.href); $('status').textContent = 'The share link was copied. It restores these controls and matrix order.'; }
  catch { $('status').textContent = 'Copy the share link from this field.'; const field=document.createElement('input');field.value=url.href;field.setAttribute('aria-label','Share link');$('status').append(field);field.select(); }
};
$('png').onclick = () => {
  if (!renderer) { $('status').textContent = 'PNG export needs a working WebGL scene.'; return; }
  renderer.render(scene,camera);
  const c=document.createElement('canvas'); c.width=renderer.domElement.width; c.height=renderer.domElement.height;
  const x=c.getContext('2d'); x.drawImage(renderer.domElement,0,0);
  const scale=c.width/innerWidth; x.scale(scale,scale);
  x.fillStyle='#eef1ff'; x.font='bold 26px Arial'; x.fillText('ORDER STUDIO / 03',24,42);
  x.font='14px monospace'; x.fillText('Product: '+state.order.join(' × ')+' / applied right to left',24,68);
  x.fillText('Tip: '+$('position').textContent,24,92);
  x.font='12px Arial'; x.fillText('Blink is colour, not a matrix. Sparks are particles, not a matrix.',24,innerHeight-25);
  if(state.compare) orders().forEach((o,i)=>{x.fillStyle='#'+colors[i].toString(16);x.fillText(o.join(' × '),24,120+i*20);});
  c.toBlob(blob=>{if(!blob){$('status').textContent='PNG export could not be created.';return;} const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='order-studio.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('status').textContent='The PNG includes the scene, product, and tip position.';},'image/png');
};
function material(color,metalness=.25) { return new THREE.MeshStandardMaterial({color,roughness:.32,metalness}); }
function mesh(geo,mat,parent,x=0,y=0,z=0) { const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m; }
function makeRig(index) {
  const holder=new THREE.Group();scene.add(holder);
  const root=new THREE.Group();root.matrixAutoUpdate=false;holder.add(root);
  const joints=[], lights=[];
  let parent=root;
  for(let i=0;i<4;i++){
    const joint=new THREE.Group();joint.rotation.order='ZXY';parent.add(joint);
    if(i)joint.position.x=.82;
    joints.push(joint);
    const shell=material(0xff9456,.55);
    mesh(new THREE.BoxGeometry(.77,.22,.28),shell,joint,.41);
    const ring=mesh(new THREE.CylinderGeometry(.18,.18,.34,24),material(0x252d40,.7),joint);ring.rotation.x=Math.PI/2;
    const lamp=material(colors[index],.15);lamp.emissive.set(colors[index]);lamp.emissiveIntensity=.15;
    mesh(new THREE.SphereGeometry(.065,12,8),lamp,joint,0,0,.21);lights.push(lamp);
    mesh(new THREE.BoxGeometry(.43,.04,.29),material(0xd4deea,.8),joint,.42,.13);
    parent=joint;
  }
  const tip=new THREE.Object3D();tip.position.x=.86;parent.add(tip);
  mesh(new THREE.BoxGeometry(.25,.055,.1),material(0xd9e6f0),parent,.85,.13);
  mesh(new THREE.BoxGeometry(.25,.055,.1),material(0xd9e6f0),parent,.85,-.13);
  const cards=new THREE.Group();cards.position.set(0,-.8,0);root.add(cards);
  for(let i=0;i<5;i++){
    const card=mesh(new THREE.BoxGeometry(.38,.58,.035),material(i%2?0xdee7ff:colors[index]),cards,i*.5,0,0);
    mesh(new THREE.BoxGeometry(.2,.025,.01),material(0x26324c),card,0,.13,.025);
    mesh(new THREE.BoxGeometry(.12,.025,.01),material(0x26324c),card,-.04,.04,.025);
  }
  const pos=new Float32Array(120*3),life=new Float32Array(120),vel=new Float32Array(120*3);
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  const trail=new THREE.Points(geo,new THREE.PointsMaterial({color:colors[index],size:.055,transparent:true,opacity:.8,depthWrite:false}));
  trail.frustumCulled=false;holder.add(trail);
  return {holder,root,joints,lights,tip,trail,life,vel,cursor:0,product:new THREE.Matrix4()};
}
function init(){
  renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setClearColor(0x142dff);
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.4;
  renderer.setSize(innerWidth,innerHeight);
  $('canvas').append(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();$('fallback').hidden=false;state.playing=false;});
  scene=new THREE.Scene();scene.fog=new THREE.Fog(0x142dff,18,45);
  camera=new THREE.PerspectiveCamera(36,1,.1,100);camera.position.set(6,4.5,12);
  controls=new OrbitControls(camera,renderer.domElement);controls.target.set(.8,.2,0);controls.enableDamping=false;controls.minDistance=5;controls.maxDistance=28;controls.maxPolarAngle=Math.PI*.85;controls.addEventListener('change',requestFrame);
  scene.add(new THREE.HemisphereLight(0xe3f2ff,0x202a92,3));
  const key=new THREE.DirectionalLight(0xffffff,5);key.position.set(2,7,5);scene.add(key);
  const rim=new THREE.DirectionalLight(0x7aaaff,5);rim.position.set(-4,3,-5);scene.add(rim);
  const grid=new THREE.GridHelper(40,40,0x6b84ff,0x304dff);grid.position.y=-1.6;scene.add(grid);
  // Lettering is a scene object and follows the orbit camera's perspective.
  const label=document.createElement('canvas');label.width=1024;label.height=256;
  const ctx=label.getContext('2d');ctx.fillStyle='#5067ff';ctx.font='900 180px Arial';ctx.fillText('T × R × S',10,190);
  const tex=new THREE.CanvasTexture(label);tex.colorSpace=THREE.SRGBColorSpace;
  const type=mesh(new THREE.PlaneGeometry(11,2.75),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}),scene,0,1.5,-2.5);
  type.scale.setScalar(.82);typeMesh=type;
  type.rotation.y=.08;
  rigs=[0,1,2].map(makeRig);
}
function resize(){
  if(!renderer)return;
  const w=innerWidth,h=innerHeight;renderer.setSize(w,h);
  camera.aspect=w/h;
  const open=!document.body.classList.contains('panel-closed');
  // Render a full-bleed canvas; use a view offset to leave room for the pendant.
  camera.zoom=w<=700?.62:1;
  camera.setViewOffset(w,h,open&&w>700?290:0,open&&w<=700?h*.07:0,w,h);
  if(typeMesh)typeMesh.position.set(w>700?2.2:.2,w>700?2.25:-.3,-2.5);
  camera.updateProjectionMatrix();
}
function update(dt){
  const all=orders();
  const angle=THREE.MathUtils.degToRad(state.turn)+(state.twist?Math.sin(t*.8)*.32:0);
  const breath=state.breathe?1+Math.sin(t*1.4)*.12:1;
  const mats={T:new THREE.Matrix4().makeTranslation(state.slide,.25,0),R:new THREE.Matrix4().makeRotationZ(angle),S:new THREE.Matrix4().makeScale(state.stretch*breath,.78*breath,1)};
  if(typeMesh)typeMesh.visible=!(state.compare&&innerWidth<=700);
  rigs.forEach((r,index)=>{
    r.holder.visible=state.compare||index===0;
    const small=innerWidth<=700;
    r.holder.position.set(state.compare?(index-1)*(small?2.15:3.2)+(small?-.85:-.8):(small?-1.7:1.0), state.compare?(small?.2:-.3):(small?-.2:-.1),0);
    r.holder.scale.setScalar(state.compare?(small?.42:.56):(small?1.0:1.05));
    const order=all[index];r.product.identity();order.forEach(k=>r.product.multiply(mats[k]));r.root.matrix.copy(r.product);
    r.joints.forEach((j,i)=>{j.rotation.x=state.wiggle?Math.sin(t*1.3-i*.45)*.38:0;j.rotation.z=i===0?.12:(i%2?-.48:.72);});
    const step=Math.floor(t*3)%3, active=order[2-step];
    r.lights.forEach((m,i)=>{m.emissiveIntensity=state.blink&&i%3===step?3:.12;});
    if(index===0)document.querySelectorAll('.chip').forEach(el=>el.classList.toggle('lit',state.blink&&el.dataset.key===active));
    r.holder.updateMatrixWorld(true);
    r.tip.getWorldPosition(temp);r.holder.worldToLocal(temp);
    const attr=r.trail.geometry.attributes.position;
    r.trail.visible=state.sparks&&r.holder.visible;
    for(let i=0;i<120;i++){
      if(r.life[i]>0){r.life[i]-=dt;attr.array[i*3]+=r.vel[i*3]*dt;attr.array[i*3+1]+=r.vel[i*3+1]*dt;r.vel[i*3+1]-=.22*dt;attr.array[i*3+2]+=r.vel[i*3+2]*dt;}
      if(r.life[i]<=0)attr.array.set([0,-100,0],i*3);
    }
    if(dt>0&&state.sparks&&r.holder.visible){
      for(let n=0;n<2;n++){const i=r.cursor++%120;r.life[i]=1.2;temp.toArray(attr.array,i*3);r.vel.set([(Math.random()-.5)*.3,(Math.random()-.5)*.3,(Math.random()-.5)*.3],i*3);}
    }
    attr.needsUpdate=true;
  });
  if(!rigs.length){
    matrix.identity();state.order.forEach(k=>matrix.multiply(mats[k]));
    $('position').textContent='The 3D tip is unavailable.';
  } else {matrix.copy(rigs[0].product);rigs[0].tip.getWorldPosition(temp);$('position').textContent=[temp.x,temp.y,temp.z].map(n=>n.toFixed(2)).join(', ')+' m';}
  const e=matrix.elements;
  $('matrix').textContent=[0,1,2,3].map(row=>'[ '+[0,1,2,3].map(col=>e[col*4+row].toFixed(2).padStart(6)).join(' ')+' ]').join('\n');
}
function tick(now){
  frame=0;
  if(document.hidden){last=0;return;}
  const dt=last?Math.min((now-last)/1000,.04):0;last=now;
  if(state.playing)t+=dt;
  update(state.playing?dt:0);
  if(renderer)renderer.render(scene,camera);
  if(state.playing&&renderer)requestFrame();else last=0;
}
function requestFrame(){if(!frame&&!document.hidden)frame=requestAnimationFrame(tick);}
document.addEventListener('visibilitychange',()=>{last=0;if(document.hidden){cancelAnimationFrame(frame);frame=0;}else requestFrame();});
reduced.addEventListener('change',e=>{if(e.matches){state.playing=false;changed();}});
window.addEventListener('resize',()=>{resize();requestFrame();});
try{init();}catch(error){renderer?.dispose();renderer=null;$('fallback').hidden=false;$('status').textContent='WebGL is unavailable. Matrix products still update in the pendant.';console.warn('Order Studio: 3D initialization failed.',error);}
drawChips();changed();
