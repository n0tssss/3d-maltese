/*!
Maltese 3D — unofficial fan project. Original characters by Moonlab Studio (@moonlab_studio).
Source: https://linktr.ee/moonlab_studio — see NOTICE.md for credits and scope.
MIT applies to project code only. Character art, models and recordings are separate.
The MIT License

Copyright (c) 2026 Maltese 3D contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
*/
var __defProp = Object.defineProperty;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

// src/sdk.js
import * as T11 from "three";

// src/shapes.js
import * as T from "three";
var v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
var clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
var smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
var pi = Math.PI;
function add(parent, object, x = 0, y = 0, z = 0) {
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}
var group = (parent, ...p) => add(parent, new T.Group(), ...p);
var ballGeometry = new T.SphereGeometry(1, 36, 24);
function ball(parent, mat, x, y, z, w, h, d) {
  const mesh = add(parent, new T.Mesh(ballGeometry, mat), x, y, z);
  mesh.scale.set(w, h, d);
  return mesh;
}
function deform(fn, w = 72, h = 48) {
  const g = new T.SphereGeometry(1, w, h), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...fn(p.getX(i), p.getY(i), p.getZ(i)));
  g.computeVertexNormals();
  let n = g.attributes.normal;
  for (let j = 0; j <= h; j++) {
    const i = j * (w + 1);
    const normal = v().fromBufferAttribute(n, i).add(v().fromBufferAttribute(n, i + w)).normalize();
    for (let k = 0; k <= w; k++) {
      if (j === 0 || j === h) n.setXYZ(i + k, 0, j === 0 ? 1 : -1, 0);
      else if (k === 0 || k === w) n.setXYZ(i + k, ...normal);
    }
  }
  return g;
}
var pow = (a, p) => Math.sign(a) * Math.pow(Math.abs(a), p);
function line(parent, mat, points, r, ends = true) {
  const curve = new T.CatmullRomCurve3(points.map((p) => v(...p)));
  const g = new T.TubeGeometry(curve, Math.max(16, points.length * 4), r, 12, false);
  const mesh = add(parent, new T.Mesh(g, mat));
  if (ends) {
    for (let p of [points[0], points.at(-1)]) ball(mesh, mat, ...p, r, r, r);
  }
  return mesh;
}

// src/skin.js
import * as T2 from "three";
function surface(field, extent, height, floor = -0.16) {
  const step = 0.04, n = Math.ceil(extent / step) * 2 + 1, m = Math.ceil(height / step) + 1;
  const strides = [1, n, n * m], offsets = [0, 1, n, n + 1, n * m, n * m + 1, n * m + n, n * m + n + 1];
  const d = new Float32Array(n * m * n), ids = new Int32Array(d.length);
  const start = -(n - 1) * step / 2;
  let k = 0;
  for (let z = 0; z < n; z++)
    for (let y = 0; y < m; y++)
      for (let x = 0; x < n; x++) d[k++] = field(start + x * step, y * step + floor, start + z * step);
  const vertices = [], triangles = [];
  for (let z = 0; z < n - 1; z++)
    for (let y = 0; y < m - 1; y++)
      for (let x = 0; x < n - 1; x++) {
        const i = x + n * (y + m * z), inside = d[i] < 0;
        let j = 1;
        while (j < 8 && d[i + offsets[j]] < 0 === inside) j++;
        if (j === 8) continue;
        let a = 0, b = 0, c = 0, count = 0;
        for (let corner = 0; corner < 7; corner++)
          for (let axis = 0; axis < 3; axis++) {
            if (corner & 1 << axis) continue;
            const from = i + offsets[corner], da = d[from], db = d[from + strides[axis]];
            if (da < 0 === db < 0) continue;
            const t = da / (da - db);
            a += (corner & 1) + (axis === 0 ? t : 0);
            b += (corner >> 1 & 1) + (axis === 1 ? t : 0);
            c += (corner >> 2) + (axis === 2 ? t : 0);
            count++;
          }
        ids[i] = vertices.length / 3;
        vertices.push(
          start + (x + a / count) * step,
          (y + b / count) * step + floor,
          start + (z + c / count) * step
        );
        for (let axis = 0; axis < 3; axis++) {
          if (d[i + strides[axis]] < 0 === inside) continue;
          const u = strides[(axis + 1) % 3], v2 = strides[(axis + 2) % 3];
          const A = ids[i], B = ids[i - u], C = ids[i - u - v2], D2 = ids[i - v2];
          if (inside) triangles.push(A, B, C, A, C, D2);
          else triangles.push(A, D2, C, A, C, B);
        }
      }
  const g = new T2.BufferGeometry();
  g.setAttribute("position", new T2.Float32BufferAttribute(vertices, 3));
  g.setIndex(triangles);
  g.computeVertexNormals();
  return g;
}
function union(a, b, r) {
  return Math.min(a, b) - Math.max(0, r - Math.abs(a - b)) ** 2 / (4 * r);
}
function forkedTail() {
  const g = surface(
    (x, y, z) => {
      x *= 0.32;
      y = y * 0.32 - 0.16;
      z = z * 0.32 - 0.18;
      const t = clamp(-z / 0.34);
      const radial = Math.hypot(x / 0.88, (y - 0.125 * t) / (0.87 + 0.36 * t));
      const notch = 0.057 * Math.exp(-(((y - 0.125) / 0.067) ** 2));
      const tip = 0.369 - notch;
      const end = Math.max(0, -z - tip + 0.048);
      const root = Math.max(0, z + 0.026);
      return Math.hypot(radial, end * 2.3, root) - (0.102 + 0.04 * t * t);
    },
    0.91,
    1.86
  );
  return g.scale(0.32, 0.32, 0.32).translate(0, -0.16, -0.18);
}
var shoulderY = 1.022;
var shoulderX = 0.692;
var hipX = 0.458;
var legDrop = 0.135;
var armExtension = 0.148;
var bindAngle = 1.06;
function headProfile(t, white) {
  const cheek = Math.exp(-(((t + 0.478) / 0.39) ** 2));
  return 1 - (white ? 0.066 : 0.105) * t + (white ? 0.225 : 0) * Math.max(0, t) ** 2 + (white ? 0.048 : 0.068) * cheek + (white ? 0.2 : 0.12) * t * t + (white ? 0.544 : 0.295) * Math.max(0, -t) ** 5;
}
function muzzle(t) {
  return 1 - 0.094 * t + 0.047 * Math.exp(-((t + 0.236) ** 2) * 15);
}
function skinRig(pet) {
  const { config: c, white } = pet;
  const [rx, ry, rz] = c.head, [bx, by, bz] = c.body;
  const angle = bindAngle, co = Math.cos(angle), sn = Math.sin(angle);
  const ax = shoulderX, ay = shoulderY, az = 0.145;
  function field(x, y, z) {
    x = Math.abs(x);
    const t = (y - c.headY) / ry;
    const head = t < -1.5 ? 1 : ry * (Math.sqrt((x / (rx * headProfile(t, white))) ** 2 + t * t + (z / (rz * muzzle(t))) ** 2) - 1);
    if (y > 1.94) return head;
    const h = (y - 0.994) / by;
    const body = by * (Math.sqrt(
      (x / bx) ** 2 / (1 - 0.082 * h) ** 2 + Math.abs(h) ** 2.55 + (z / bz) ** 2 / (1 - 0.08 * h) ** 2
    ) - 1);
    const ly = (y - 0.553 + legDrop) / c.feet;
    const leg = 0.32 * (Math.sqrt(
      Math.abs((x - hipX) / (0.312 * c.feet)) ** 2.24 + Math.abs((ly + 0.084) / 0.439) ** 3.15 + Math.abs(((z - 0.084) / c.feet - 0.021 + 0.086 * ly) / 0.339) ** 2.26
    ) - 1);
    const u = ((x - ax - armExtension) * co + (y - ay) * sn) / c.arms;
    const v2 = ((y - ay) * co - (x - ax - armExtension) * sn) / c.arms;
    const along = clamp((0.43 * u - v2) / 0.424, -armExtension / (0.39 * c.arms));
    const arm2 = c.arms * (Math.sqrt(
      (u - 0.191 * along) ** 2 + (v2 + 0.341 * along) ** 2 + ((z - az) / c.arms - 0.037 * along) ** 2
    ) - (0.198 + 0.016 * (1 - smooth(0.25, 1, along))));
    return union(union(union(body, leg, 0.189), arm2, 0.195), head, 0.127);
  }
  const g = surface(
    field,
    Math.max(1.52, 1.1 + rx * 0.5, 1.22 + 0.59 * c.arms, rz + 0.35),
    c.headY + ry + 0.4 + legDrop,
    -0.16 - legDrop
  );
  const indices = [], weights = [], p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(p.getX(i)), y = p.getY(i), side = Number(p.getX(i) > 0);
    const outboard = smooth(0.35, 0.775, x);
    const head = smooth(c.headY - ry - 0.142 + 0.238 * outboard, c.headY - ry + 0.285 + 0.054 * outboard, y);
    const arm2 = smooth(0.661, 0.952, x - 0.37 * (p.getZ(i) - az) ** 2) * smooth(0.612, 0.847, y) * (1 - smooth(1.223, 1.363, y)) * (1 - head);
    const wrist = smooth(1.029, 1.211, x);
    const elbow = smooth(0.832, 1.043, x);
    const leg = smooth(0.762, 0.235, y - 0.173 * p.getZ(i)) * smooth(0.026, 0.146 + 0.25 * smooth(0.024, 0.255, y), x) * (1 - head - arm2);
    const mid = head + leg > 0 ? 0 : arm2 * (1 - wrist) * elbow;
    indices.push(0, mid > 0 ? 8 + side : head > 0 ? 1 : 4 + side, 2 + side, 6 + side);
    weights.push(1 - head - arm2 - leg, head + leg + mid, arm2 * wrist, arm2 * (1 - wrist) - mid);
  }
  g.setAttribute("skinIndex", new T2.Uint16BufferAttribute(indices, 4));
  g.setAttribute("skinWeight", new T2.Float32BufferAttribute(weights, 4));
  g.headY = c.headY;
  const bones = [pet.body, pet.head, ...pet.arms, ...pet.legs, ...pet.shoulders, ...pet.forearms];
  const bind = bones.map((bone, i) => {
    const mat = new T2.Matrix4();
    if (i === 1) mat.makeTranslation(0, c.headY, 0);
    if (i >= 2)
      mat.makeRotationZ(i >= 8 || i === 4 || i === 5 ? 0 : i % 2 ? angle : -angle).setPosition(bone.position);
    if (i === 4 || i === 5) mat.elements[13] -= legDrop;
    if (i === 2 || i === 3) mat.elements[12] += (i === 2 ? -1 : 1) * armExtension;
    return mat.invert();
  });
  pet.skeleton = new T2.Skeleton(bones, bind);
  return g;
}

// src/footwork.js
var { PI, sin, cos } = Math;
function gait(p, time, cadence, length, weight = 1) {
  const phase = time * cadence;
  const shift2 = sin(phase);
  p.stepPhase = phase;
  p.stepWeight = weight;
  p.stride = length * cos(phase) * weight;
  p.roll = 0.047 * shift2 * weight;
  p.offset.x -= 0.056 * shift2 * weight;
  p.offset.y += weight * (0.055 + 0.17 * Math.abs(length)) * 0.5 * (1 - cos(2 * phase));
  p.tilt -= 0.028 * sin(phase - 0.45) * weight;
  p.nod += 0.034 * sin(2 * phase - 0.44) * weight;
  p.ear = 0.052 * sin(2 * phase - 1.1) * weight;
  p.turn += 0.033 * sin(phase + 0.4) * weight;
}
function plant(p, pose, i, dt) {
  const { root, legs, config } = p;
  const leg = legs[i], side = i ? 1 : -1;
  const foot2 = p.steps ?? (p.steps = [null, null]);
  const k = clamp(pose.stepWeight ?? 1);
  const phase = pose.stepPhase;
  const center = v(side * hipX, -1.46 + 0.553, 0.084);
  const neutral2 = center.clone().multiply(root.scale).applyQuaternion(root.quaternion).add(root.position);
  neutral2.y = 0;
  let state = foot2[i];
  if (!state || Math.abs(phase - state.phase) > Math.PI) {
    state = foot2[i] = { anchor: neutral2.clone(), last: neutral2.clone(), velocity: v(), phase };
  }
  const speed = Math.abs(phase - state.phase) / Math.max(dt, 1e-3);
  const u = ((phase / PI + i + 1) % 2 + 2) % 2;
  const swing = smooth(0.035, 0.965, u);
  const arch = u < 1 ? Math.sin(PI * swing) : 0;
  const velocity = neutral2.clone().sub(state.last).multiplyScalar(1 / Math.max(dt, 1e-3));
  state.velocity.lerp(velocity, 1 - Math.exp(-dt * 19));
  state.last.copy(neutral2);
  state.phase = phase;
  const reach2 = neutral2.clone().addScaledVector(state.velocity, clamp(1.48 / Math.max(1, speed), 0.05, 0.17));
  if (u < 1) {
    const a = 1 - smooth(0.03, 0.93, u);
    const b = 1 - smooth(0.03, 0.93, u - speed * dt / PI);
    state.anchor.lerp(reach2, b > 1e-6 ? clamp(1 - a / b) : 0);
  }
  const lead = state.anchor.clone().sub(neutral2).applyQuaternion(root.quaternion.clone().invert());
  const lateral = clamp(lead.x, -0.174, 0.174);
  const advance = clamp(lead.z, -0.321, 0.321);
  const lift = pose.lift ?? 0.132;
  const target = v(side * hipX + lateral, 0.553, 0.084 + advance);
  const q = root.quaternion;
  const normal = v(0, 1, 0).applyQuaternion(q.clone().invert()).multiply(root.scale);
  const sole = v(0, -0.523, 0.066).multiplyScalar(config.feet).applyQuaternion(leg.quaternion);
  const height = target.clone().add(sole);
  height.y -= 1.46;
  target.y += (0.021 + lift * arch - root.position.y - height.dot(normal)) / Math.max(0.5, normal.y);
  target.y = clamp(target.y, 0.33, 0.795);
  leg.position.lerp(target, k);
}
function jump(p, time, period, h, count = 1) {
  const cycle = Math.floor(time / period);
  if (cycle >= count || cycle < 0) return;
  const f = time / period - cycle;
  const u = clamp((f - 0.16) / 0.66);
  const lift = 4 * u * (1 - u);
  const pre = smooth(0, 0.09, f) * smooth(0.18, 0.09, f);
  const land = smooth(0.764, 0.872, f) * smooth(1, 0.872, f);
  const compress = pre * 0.079 + land * 0.092;
  const tuck = smooth(0.09, 0.47, u) * smooth(0.93, 0.47, u);
  p.stretch = -compress + 0.036 * sin(2 * PI * u) * lift;
  p.offset.y = h * lift + 1.37 * p.stretch;
  p.foot = [0.102 * tuck, 0.12 * tuck];
  p.spread = 0.78 * sin(PI * u) + 0.08 * tuck;
  p.nod = 1.22 * compress - 0.092 * sin(2 * PI * u) * lift;
  p.ear = -0.185 * sin(2 * PI * u) * lift + 0.8 * land * 0.19;
  p.tailLift = 0.19 * tuck;
  p.air = lift;
}

// src/wardrobe.js
import * as T4 from "three";

// src/coat.js
import * as T3 from "three";
var stretch = `
uniform vec3 grab;
uniform vec3 pull;
vec3 tug(vec3 world){
  vec3 d=world-grab;
  float w=exp(-dot(d,d)*8.5);
  return world+pull*w;
}`;
function softMaterial(uniforms, color, roughness = 0.73, metalness = 0) {
  const m = new T3.MeshStandardMaterial({ color, roughness, metalness });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = stretch + "\n" + s.vertexShader.replace(
      "#include <project_vertex>",
      `
      vec4 mvPosition=viewMatrix*vec4(tug((modelMatrix*vec4(transformed,1.)).xyz),1.);
      gl_Position=projectionMatrix*mvPosition;`
    );
  };
  return m;
}
var vertexShader = stretch + `
#include <skinning_pars_vertex>
attribute vec3 coat; // cavity, pigmentation, and strand interpolation
varying vec3 tone;
uniform float snow;
uniform vec3 baseTint;
uniform float warmth;
uniform float blush;
uniform vec3 breeze;
uniform float pixels;
#ifdef USE_SKINNING
uniform vec3 headCenter;
uniform vec3 pawCenters[2];
uniform vec3 palmNormals[2];
uniform vec3 footCenters[2];
// Approximate occlusion by the head, belly and paws. The normal rejects
// centres behind the surface so a paw never shadows its own outer face.
float cover(vec3 p,vec3 n,vec3 centre,float radius){
  vec3 d=centre-p;
  float r2=dot(d,d)+.0001;
  float facing=smoothstep(-.42,.64,dot(d,n)*inversesqrt(r2));
  return facing*min(1.,radius*radius/r2);
}
#endif
#ifdef FIBER
attribute vec3 comb;
#else
varying vec3 seed;
#endif

void main(){
  mat4 world=modelMatrix;
  #ifdef USE_SKINNING
    #include <skinbase_vertex>
    world*=bindMatrixInverse*(boneMatX*skinWeight.x+boneMatY*skinWeight.y+boneMatZ*skinWeight.z+boneMatW*skinWeight.w)*bindMatrix;
  #endif
  vec3 P=(world*vec4(position,1.)).xyz;
  vec3 N=normalize(mat3(world)*normal);
  vec3 eye=normalize(cameraPosition-P);
  float ndv=dot(N,eye);
  vec3 root=tug(P);
  float t=coat.z;
  #ifdef FIBER
    // A tapered ribbon is always edge-on to the comb direction, so even a
    // hair seen in profile has a fine tip and the silhouette stays soft.
    if(ndv<-.42){gl_Position=vec4(3.,3.,3.,1.);return;}
    vec3 D=mat3(world)*comb*.25;
    #ifdef USE_SKINNING
      // Trim only the patch under the rotating pad cluster. A mask painted
      // on the bind pose would leave bare fur at the back of a turned wrist.
      vec3 base=(bindMatrixInverse*vec4(P,1.)).xyz;
      for(int i=0;i<2;i++) {
        vec3 off=base-pawCenters[i];
        float along=dot(off,palmNormals[i]);
        float radius=length(off-along*palmNormals[i]);
        D*=1.-.97*smoothstep(.05,.123,along)*(1.-smoothstep(.12,.172,radius))*(1.-smoothstep(.24,.35,along));
      }
    #endif
    D+=breeze*(max(0.,N.y)*.38+.36);
    vec3 axis=cross(eye,D);
    float width=clamp(.0039+coat.y*.0008,.003,.005);
    width=max(width,min(.006, .46*pixels*distance(P,cameraPosition)));
    float side=float(gl_VertexID%3-1);
    vec3 delta=axis*inversesqrt(dot(axis,axis)+1.e-8)*side*width;
    root+=D*t+delta;
  #else
    seed=position;
  #endif
  gl_Position=projectionMatrix*viewMatrix*vec4(root,1.0);

  float key=dot(N,vec3(-.646,.703,.272));
  float glow=pow(1.-clamp(ndv,0.,1.),2.5);
  float top=smoothstep(.02,.98,N.y);
  float edge=glow*(.58+.42*N.y)+pow(max(0.,dot(N,vec3(.62,.58,-.53))),4.)*.65;
  float occ=coat.x;
  #ifdef USE_SKINNING
    vec3 local=(bindMatrixInverse*vec4(P,1.)).xyz;
    vec3 normalLocal=normalize(mat3(bindMatrixInverse)*N);
    float contact=.57*cover(local,normalLocal,headCenter,.84)
                  +.56*cover(local,normalLocal,vec3(0.,.88,0.),.678);
    for(int i=0;i<2;i++){
      contact+=.62*cover(local,normalLocal,pawCenters[i],.231);
      contact+=.69*cover(local,normalLocal,footCenters[i],.353);
    }
    occ+=min(.99,contact);
  #endif
  float ground=1.-smoothstep(-.035,.23,root.y);
  float light=key*.238+.399+.122*top;
  #ifdef FIBER
    light+=coat.y*.112+(t-.54)*.255;
  #else
    light-=.092;
  #endif
  vec3 gold=baseTint+(light-.50)*vec3(.38,.49,.355);
  gold+=vec3(.04,.082,.11)*top+edge*vec3(.165,.211,.24);
  gold-=occ*vec3(.33,.282,.122);
  vec3 white=baseTint+(light-.50)*vec3(.338,.331,.283);
  white+=vec3(.03,.028,.023)*top+edge*vec3(.133,.127,.12);
  white-=occ*vec3(.225,.259,.279);
  // Soft shoulder on the brightest hairs keeps the ivory pile legible.
  white-=max(white-.917,0.)*.46;
  tone=mix(gold,white,snow);
  tone*=mix(vec3(.95,.966,1.),vec3(1.002,.97,.927),warmth);
  tone+=vec3(.185,.102,.048)*max(N.y*.44-N.z*.59-N.x*.29,0.)*warmth;
  tone-=vec3(.047,.058,.072)*max(0.,-N.y);
  tone-=vec3(.192,.168,.134)*ground;
  #ifdef CHEEK
    vec3 off=vec3(abs(position.x)-.454,position.y-HEAD_Y+.269,position.z-.67)*vec3(6.,10.,3.);
    tone=mix(tone, vec3(1.,.535,.5),exp(-dot(off,off))*blush*.54);
  #endif
}`;
var fragmentShader = `
varying vec3 tone;
#ifndef FIBER
varying vec3 seed;
#endif
void main(){
  vec3 c=tone;
  #ifndef FIBER
    vec3 p=fract(floor(seed*733.)*vec3(.1031,.1030,.0973));
    p+=dot(p,p.yzx+33.33);
    c+=(fract((p.x+p.y)*p.z)-.5)*.068;
  #endif
  gl_FragColor=sRGBTransferEOTF(vec4(c,1.));
  #include <colorspace_fragment>
}`;
var seed = 86233;
function rand() {
  seed = Math.imul(seed, 1664525) + 1013904223 >>> 0;
  return seed / 4294967296;
}
var gauss = (x, y, z = 0) => Math.exp(-x * x - y * y - z * z);
function cavity(part, x, y, z) {
  const X = Math.abs(x);
  if (part === "head") {
    return 0.36 * smooth(-0.29, -0.8, y) + 0.71 * gauss((X - 0.922) * 7, (y + 0.01) * 3.1, (z - 0.199) * 4.1) + smooth(0.48, 0.73, z) * (0.39 * gauss((X - 0.285) * 11, (y + 0.105) * 10) + 0.38 * gauss(x * 7, (y + 0.115) * 10) + 0.34 * gauss((X - 0.155) * 5.6, (y + 0.317) * 12));
  }
  if (part === "tail") return 0.36 * smooth(-0.2, 0.07, z);
  return 0.61 * smooth(0.54, -0.04, x);
}
function groom(g, part, length, density) {
  const p = g.attributes.position, n = g.attributes.normal, indices = g.index.array;
  const areas = [], ao = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    ao[3 * i] = g.headY ? y > 1.44 ? cavity("head", x, y - g.headY, z) : 0.27 * smooth(0.87, 1.46, y) + 0.42 * gauss(x * 5, (y - 0.46) * 5, z * 2) + 0.38 * gauss((Math.abs(x) - 0.763) * 9, (y - 0.87) * 4, (z - 0.263) * 5) : cavity(part, x, y, z);
  }
  g.setAttribute("coat", new T3.BufferAttribute(ao, 3));
  const a = v(), b = v(), c = v(), d = v(), dir = v(), nor = v();
  let total = 0;
  for (let i = 0; i < indices.length; i += 3) {
    a.fromBufferAttribute(p, indices[i]);
    b.fromBufferAttribute(p, indices[i + 1]).sub(a);
    c.fromBufferAttribute(p, indices[i + 2]).sub(a);
    areas.push(total += b.cross(c).length() * 0.5);
  }
  const count = Math.round(total * density), positions = new Float32Array(count * 9);
  const joints = g.headY && new Uint8Array(count * 12);
  const weights = g.headY && new Float32Array(count * 12);
  const normals = new Int16Array(count * 9), strands = new Int16Array(count * 9), params = new Int16Array(count * 9);
  for (let i = 0; i < count; i++) {
    let lo = 0, hi = areas.length - 1;
    const area = total * rand();
    while (lo < hi) {
      let mid = lo + hi >> 1;
      if (area < areas[mid]) hi = mid;
      else lo = mid + 1;
    }
    const i0 = indices[lo * 3], i1 = indices[lo * 3 + 1], i2 = indices[lo * 3 + 2];
    let u = rand(), w = rand();
    if (u + w > 1) {
      u = 1 - u;
      w = 1 - w;
    }
    const h = 1 - u - w;
    d.fromBufferAttribute(p, i0).multiplyScalar(h).addScaledVector(a.fromBufferAttribute(p, i1), u).addScaledVector(b.fromBufferAttribute(p, i2), w);
    nor.fromBufferAttribute(n, i0).multiplyScalar(h).addScaledVector(a.fromBufferAttribute(n, i1), u).addScaledVector(b.fromBufferAttribute(n, i2), w).normalize();
    const { x, y, z } = d;
    let mask = 1, lift = 0.73;
    if (g.headY) {
      const q = g.attributes.skinWeight.array;
      for (let a2 = 0; a2 < 4; a2++) {
        const weight = q[i0 * 4 + a2] * h + q[i1 * 4 + a2] * u + q[i2 * 4 + a2] * w;
        for (let j = i * 12 + a2; j < i * 12 + 12; j += 4) {
          weights[j] = weight;
          joints[j] = g.attributes.skinIndex.array[(q[i0 * 4 + a2] ? i0 : q[i1 * 4 + a2] ? i1 : i2) * 4 + a2];
        }
      }
      if (y < 0.22 - legDrop)
        mask = 0.04 + 0.96 * smooth(0.192, 0.25, Math.hypot(Math.abs(x) - hipX, z - 0.15));
    }
    if (part === "head" || g.headY && y > 1.44) {
      const face = smooth(0.5, 0.76, z) * gauss(
        Math.max(0, Math.abs(x) - 0.33) * 6,
        Math.max(0, Math.abs(y - (g.headY || 0) + 0.215) - 0.225) * 6
      );
      mask -= 0.56 * face;
      dir.set(x * 0.87, -0.75 + 0.24 * Math.sin(x * 6 + z * 4), z * 0.46);
      lift += 0.25 * face;
    } else if (part === "tail") {
      dir.set(0, 0.62, -1);
    } else if (part === "ear") {
      dir.set(0.23, -1, 0.15);
    } else {
      dir.set(x * 0.38, -1, z * 0.14);
    }
    const wave = Math.sin(31 * x + 17 * y - 13 * z) * Math.cos(26 * y + 19 * z);
    dir.x += 0.29 * wave + 0.13 * Math.sin(81 * y + 51 * z) + (rand() - 0.5) * 0.68;
    dir.y += 0.2 * Math.sin(35 * x - 20 * z) + (rand() - 0.5) * 0.78;
    dir.z += 0.27 * Math.cos(28 * y + 31 * x) + (rand() - 0.5) * 0.78;
    dir.addScaledVector(nor, lift + 0.45 * rand() - dir.dot(nor));
    dir.setLength(length * mask * (0.64 + 0.52 * rand() + 0.3 * rand() ** 12 + 0.122 * wave));
    const occ = clamp(ao[3 * i0] * h + ao[3 * i1] * u + ao[3 * i2] * w);
    const shade = clamp((rand() + rand() - 1) * 0.96 + 0.12 * wave, -1, 1);
    for (let j = 0; j < 3; j++) {
      const f = i * 9 + 3 * j;
      positions[f] = x;
      positions[f + 1] = y;
      positions[f + 2] = z;
      normals[f] = nor.x * 32767;
      normals[f + 1] = nor.y * 32767;
      normals[f + 2] = nor.z * 32767;
      strands[f] = dir.x / 0.25 * 32767;
      strands[f + 1] = dir.y / 0.25 * 32767;
      strands[f + 2] = dir.z / 0.25 * 32767;
      params[f] = occ * 32767;
      params[f + 1] = shade * 32767;
      params[f + 2] = j === 1 ? 32767 : 0;
    }
  }
  const geo = new T3.BufferGeometry();
  if (joints) {
    geo.setAttribute("skinIndex", new T3.BufferAttribute(joints, 4));
    geo.setAttribute("skinWeight", new T3.BufferAttribute(weights, 4));
  }
  geo.setAttribute("position", new T3.BufferAttribute(positions, 3));
  geo.setAttribute("normal", new T3.BufferAttribute(normals, 3, true));
  geo.setAttribute("comb", new T3.BufferAttribute(strands, 3, true));
  geo.setAttribute("coat", new T3.BufferAttribute(params, 3, true));
  geo.computeBoundingSphere();
  geo.boundingSphere.radius += 0.6;
  return geo;
}
function plush(pet, parent, g, part, length, density = 11400) {
  const fibers = groom(g, part, length, density * (pet.config.density ?? 1));
  function material(isHair) {
    let defines = g.headY ? { CHEEK: 1, HEAD_Y: g.headY.toFixed(5) } : {};
    if (isHair) defines.FIBER = 1;
    return new T3.ShaderMaterial({
      uniforms: pet.uniforms,
      defines,
      vertexShader,
      fragmentShader,
      side: isHair ? T3.DoubleSide : T3.FrontSide
    });
  }
  function make(geometry, hair) {
    if (!g.headY) return new T3.Mesh(geometry, material(hair));
    const mesh = new T3.SkinnedMesh(geometry, material(hair));
    mesh.bind(pet.skeleton, new T3.Matrix4());
    mesh.frustumCulled = false;
    mesh.boundingSphere = new T3.Sphere(new T3.Vector3(0, 1.5, 0), 2.4);
    mesh.raycast = () => {
    };
    return mesh;
  }
  const skin = add(parent, make(g, false));
  const coat = add(skin, make(fibers, true));
  coat.raycast = () => {
  };
  skin.name = part + "Fleece";
  coat.name = "fibers";
  pet.coats.push(coat);
  return skin;
}

// src/wardrobe.js
var outfits = {
  none: "原样",
  sailor: "海风水手服",
  berry: "莓果针织衫",
  garden: "园丁背带裤"
};
var accessories = {
  none: "不佩戴",
  beret: "画家帽",
  bow: "蝴蝶结",
  daisy: "小雏菊",
  sprout: "小嫩芽"
};
var { sin: sin2, cos: cos2, PI: PI2, abs } = Math;
var tau = 2 * PI2;
function piece(pet) {
  const root = new T4.Group();
  const sphere = new T4.SphereGeometry(1, 28, 20);
  function cloth2(color, roughness = 0.85, metal = 0) {
    const m = softMaterial(pet.uniforms, color, roughness, metal);
    m.emissive.copy(m.color).multiplyScalar(0.222);
    return m;
  }
  function oval(parent, mat, x, y, z, w, h, d) {
    const obj = add(parent, new T4.Mesh(sphere, mat), x, y, z);
    obj.scale.set(w, h, d);
    return obj;
  }
  function cord(parent, mat, points, r, closed = false) {
    const path = new T4.CatmullRomCurve3(points, closed);
    const geometry = new T4.TubeGeometry(path, Math.max(20, points.length * 2), r, 8, closed);
    return add(parent, new T4.Mesh(geometry, mat));
  }
  function daisy(parent, scale) {
    const flower = group(parent);
    flower.scale.setScalar(scale);
    const cream = cloth2(16774606), yellow = cloth2(16758057);
    for (let i = 0; i < 7; i++) {
      const a = i * tau / 7;
      const petal = oval(flower, cream, -sin2(a) * 0.11, cos2(a) * 0.11, 0, 0.065, 0.105, 0.04);
      petal.rotation.z = a;
      petal.rotateX(0.18);
    }
    oval(flower, yellow, 0, 0, 0.046, 0.087, 0.087, 0.045);
  }
  return { root, cloth: cloth2, oval, cord, daisy };
}
function textile(mat, motif) {
  if (typeof document === "undefined") return;
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, 1024, 192);
  if (motif === "garden") {
    ctx.fillStyle = "#3364602c";
    for (let x = 0; x < 1024; x += 32) ctx.fillRect(x, 0, 16, 192);
    for (let y = 0; y < 192; y += 32) ctx.fillRect(0, y, 1024, 16);
  }
  ctx.strokeStyle = motif === "berry" ? "#842d4e2b" : "#44292218";
  ctx.lineWidth = 1.45;
  ctx.beginPath();
  for (let y = -3; y < 198; y += 6)
    for (let x = 0; x < 1024; x += 8) {
      ctx.moveTo(x + 1, y);
      ctx.lineTo(x + 4, y + 4);
      ctx.lineTo(x + 7, y);
    }
  ctx.stroke();
  mat.map = new T4.CanvasTexture(canvas);
  mat.map.colorSpace = T4.SRGBColorSpace;
  mat.map.wrapS = T4.RepeatWrapping;
  mat.map.anisotropy = 4;
}
function garment(pet, id) {
  const { root, cloth: cloth2, cord, oval, daisy } = piece(pet);
  const sailor = id === "sailor", garden = id === "garden";
  const [rx, ry, rz] = pet.config.body;
  const color = cloth2(sailor ? 4815548 : garden ? 5615008 : 15300739);
  textile(color, id);
  const ivory = cloth2(16774360), navy = cloth2(2509178), mint = cloth2(4035205);
  const trim = sailor ? ivory : garden ? mint : cloth2(12141658);
  const button = cloth2(16759878, 0.49, 0.15);
  const top = (a) => 1.354 - 0.561 * smooth(0.67, 0.996, abs(sin2(a))) - 0.048 * cos2(a) ** 2;
  const hem = (a) => 0.514 + 0.087 * sin2(a) ** 2 + 0.28 * smooth(0.82, 1, -cos2(a));
  function point(a, y, extra = 0) {
    const h = (y - 0.994) / ry;
    const shape = Math.sqrt(Math.max(0, 1 - abs(h) ** 2.55));
    const margin = pet.config.fur + 0.036 + extra + 35e-4 * cos2(36 * a);
    return v(
      (rx * shape * (1 - 0.082 * h) + margin) * sin2(a),
      y,
      (rz * shape * (1 - 0.08 * h) + margin) * cos2(a)
    );
  }
  function curve(start, end, fn, n = 24) {
    return Array.from({ length: n + 1 }, (_, i) => fn(start + (end - start) * i / n));
  }
  function band2(material, start, end, low, high, depth = 0, steps2 = 112, rows = 16) {
    const geometry = new T4.PlaneGeometry(1, 1, steps2, rows);
    const xyz = geometry.attributes.position;
    for (let i = 0; i < xyz.count; i++) {
      const u = geometry.attributes.uv.getX(i), t = geometry.attributes.uv.getY(i);
      const a = start + u * (end - start);
      const y = low(a) * (1 - t) + high(a) * t;
      const p = point(a, y, depth + 9e-3 * sin2(PI2 * t));
      xyz.setXYZ(i, p.x, p.y, p.z);
    }
    geometry.computeVertexNormals();
    material.side = T4.DoubleSide;
    return add(root, new T4.Mesh(geometry, material));
  }
  function piping(y, mat, width, delta = 6e-3) {
    cord(root, mat, curve(-PI2, PI2, (a) => point(a, y(a), delta), 96).slice(0, -1), width, true);
  }
  band2(garden ? ivory : color, -PI2, PI2, hem, top);
  piping(top, garden ? ivory : color, 0.022);
  if (sailor) {
    const lapel = (a) => top(a) - 0.093 - 0.22 * Math.exp(-abs(a) * 4);
    band2(ivory, -PI2, PI2, lapel, top, 0.025);
    piping((a) => lapel(a) + 0.035, navy, 0.014, 0.042);
    for (const dy of [0.058, 0.113]) piping((a) => hem(a) + dy, ivory, 0.014, 0.016);
    const red = cloth2(14627653);
    for (const s of [-1, 1]) {
      const flap = oval(root, red, s * 0.064, 0.901, rz + 0.151, 0.055, 0.143, 0.039);
      flap.rotation.z = s * 0.45;
      flap.rotation.x = 0.196;
    }
    oval(root, red, 0, 1.017, rz + 0.158, 0.089, 0.078, 0.054);
  } else if (garden) {
    const bib = (a) => Math.min(top(a) - 0.047, 0.724 + 0.316 * smooth(0.87, 0.42, abs(sin2(a))));
    band2(color, -PI2, PI2, hem, bib, 0.026);
    piping(bib, mint, 0.016, 0.04);
    for (const side of [-1, 1]) {
      const a = 0.456 * side;
      for (const angle of [a, PI2 - a])
        band2(color, angle - 0.093, angle + 0.093, () => 0.979, top, 0.046, 10, 9);
      const p = point(a, 1.017, 0.076);
      const stud = group(root, ...p.toArray());
      stud.rotation.y = a;
      oval(stud, button, 0, 0, 0, 0.064, 0.064, 0.024);
      for (const s of [-1, 1]) oval(stud, mint, s * 0.017, 0, 0.023, 9e-3, 9e-3, 6e-3);
    }
    const pocket = (a) => 0.674 + 1.245 * a * a;
    band2(mint, -0.23, 0.23, pocket, () => 0.903, 0.066, 22, 9);
    cord(
      root,
      ivory,
      curve(-0.23, 0.23, (a) => point(a, pocket(a), 0.083)),
      7e-3
    );
    daisy(group(root, 0, 0.813, rz + 0.172), 0.408);
  } else {
    piping((a) => top(a) - 0.065, ivory, 0.026, 0.019);
    piping((a) => hem(a) + 0.088, ivory, 0.018, 0.014);
    const berry = group(root, 0, 0.901, rz + 0.115);
    const fruit = add(
      berry,
      new T4.Mesh(
        deform((x, y, z) => [x * 0.149 * (1 + 0.33 * y), 0.169 * y, z * 0.055], 32, 22),
        cloth2(13114947)
      )
    );
    for (const s of [-1, 0, 1]) {
      oval(fruit, mint, 0.067 * s, 0.141, 0.047, 0.038, 0.083, 0.018).rotation.z = -s * 1.03;
      oval(fruit, ivory, s * 0.074, 0.034, 0.051, 0.012, 0.018, 8e-3);
    }
    for (const s of [-1, 1]) oval(fruit, ivory, s * 0.041, -0.052, 0.053, 0.011, 0.017, 9e-3);
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 24; i++) {
        const a = i * tau / 24 + 0.126 * j;
        const y = 0.783 + j * 0.195;
        if (cos2(a) > 0.945 || y > top(a) - 0.145 || y < hem(a) + 0.122) continue;
        const p = point(a, y, 9e-3);
        oval(root, ivory, ...p.toArray(), 0.024, 0.031, 0.024);
      }
  }
  piping(hem, trim, 0.027, garden ? 0.028 : 0);
  return root;
}
function headpiece(pet, id) {
  const { root, cloth: cloth2, oval, cord, daisy } = piece(pet);
  const [rx, ry, rz] = pet.config.head;
  const base = group(root);
  if (id === "beret") {
    const fabric = cloth2(12794188), band2 = cloth2(9250619);
    root.position.set(-0.158, ry - 9e-3, 0.065);
    root.rotation.z = 0.196;
    root.rotation.x = 0.135;
    oval(base, band2, 0, 0, 0, 0.485, 0.105, 0.446);
    const crown = deform((x, y, z) => [0.594 * x - 0.098 * y, 0.209 * y + 0.114, 0.53 * z], 64, 40);
    add(base, new T4.Mesh(crown, fabric));
    cord(base, band2, [v(-0.085, 0.287, 0), v(-0.097, 0.368, 0), v(-0.158, 0.408, 0.021)], 0.036);
    oval(base, band2, -0.158, 0.408, 0.021, 0.038, 0.038, 0.038);
    daisy(group(base, 0.182, 0.106, 0.508), 0.46);
  } else if (id === "sprout") {
    root.position.set(0, ry + 0.018, 0.032);
    const stem = cloth2(5341255);
    cord(base, stem, [v(0, 0, 0), v(-0.027, 0.134, 0), v(6e-3, 0.25, 0)], 0.025);
    for (const s of [-1, 1]) {
      const leaf = group(base, 0, 0.234, 0);
      leaf.rotation.z = s * (s === 1 ? 0.401 : 0.59);
      leaf.rotation.x = 0.48;
      const shape = deform((x, y, z) => [0.213 * (x + s), 0.108 * y + 0.044 * (1 - x * x), 0.066 * z], 36, 22);
      add(leaf, new T4.Mesh(shape, cloth2(s === 1 ? 10012234 : 7384392)));
      cord(leaf, stem, [v(0, 0, 0.018), v(0.153 * s, 0.046, 0.065), v(0.341 * s, 0.021, 0.05)], 9e-3);
    }
  } else if (id === "bow") {
    root.position.set(0.564 * rx, 0.701 * ry, 0.59 * rz);
    root.rotation.set(-0.67, 0.542, -0.068);
    const satin = cloth2(15286888, 0.62), light = cloth2(16745884);
    for (const s of [-1, 1]) {
      const loop = deform(
        (x, y, z) => [0.147 * x + s * 0.163, y * 0.155 * (1 + 0.385 * x * s), z * 0.092 + 0.014 * x * s],
        36,
        26
      );
      add(base, new T4.Mesh(loop, satin));
      const tie = oval(base, satin, s * 0.124, -0.119, -9e-3, 0.066, 0.139, 0.032);
      tie.rotation.z = s * 0.52;
      cord(
        base,
        light,
        [v(s * 0.051, 0, 0.069), v(s * 0.13, 0.024, 0.092), v(s * 0.192, 0.034, 0.089)],
        0.011
      );
    }
    oval(base, light, 0, 0, 0.064, 0.08, 0.093, 0.066);
  } else {
    root.position.set(-0.598 * rx, 0.598 * ry, 0.641 * rz);
    root.rotation.set(-0.57, -0.55, -0.143);
    const leaf = cloth2(6794082);
    oval(base, leaf, 0.181, 0.135, -0.035, 0.145, 0.067, 0.03).rotation.z = 0.42;
    oval(base, leaf, -0.173, -0.14, -0.068, 0.071, 0.139, 0.031).rotation.z = -0.44;
    daisy(base, 1.08);
    daisy(group(base, 0.239, -0.096, 0.03), 0.604);
  }
  return root;
}
var slots = { outfit: [outfits, garment], accessory: [accessories, headpiece] };
function remove(node) {
  if (!node) return;
  node.removeFromParent();
  const resources = /* @__PURE__ */ new Set();
  node.traverse((o) => {
    if (o.isMesh) {
      resources.add(o.geometry);
      resources.add(o.material);
      if (o.material.map) resources.add(o.material.map);
    }
  });
  for (const r of resources) r.dispose();
}
function wardrobe(pet) {
  const parts = {};
  const parent = { outfit: pet.body, accessory: pet.head };
  const state = { outfit: "none", accessory: "none" };
  pet.wear = (change = {}) => {
    for (const [slot, id] of Object.entries(change)) {
      if (!Object.hasOwn(slots, slot) || !Object.hasOwn(slots[slot][0], id))
        throw Error("Unknown wardrobe item " + slot + " / " + id);
    }
    for (const [slot, id] of Object.entries(change)) {
      if (state[slot] === id) continue;
      remove(parts[slot]);
      parts[slot] = null;
      if (id !== "none") {
        const node = slots[slot][1](pet, id);
        node.name = slot + "_" + id;
        parts[slot] = node;
        parent[slot].add(node);
      }
      state[slot] = id;
    }
    pet.wardrobe = Object.freeze({ ...state });
    return pet;
  };
  pet.wear({ outfit: pet.config.outfit ?? "none", accessory: pet.config.accessory ?? "none" });
}

// src/synthesis.js
var barks = {
  woof: { label: "汪一声", text: "汪！", notes: [[0, 0.248, 1]] },
  hello: {
    label: "打招呼",
    text: "汪汪！",
    notes: [
      [0, 0.176, 1.07],
      [0.217, 0.204, 0.96]
    ]
  },
  ask: {
    label: "好奇",
    text: "呜汪？",
    notes: [
      [0, 0.26, 0.81, "whine"],
      [0.34, 0.175, 1.14]
    ]
  },
  excited: {
    label: "好开心",
    text: "汪汪汪！",
    notes: [
      [0, 0.157, 1],
      [0.182, 0.167, 1.13],
      [0.411, 0.181, 1.22]
    ]
  },
  cuddle: {
    label: "撒娇",
    text: "呜～汪",
    notes: [
      [0, 0.427, 0.96, "whine"],
      [0.49, 0.185, 0.89, "soft"]
    ]
  },
  whim: {
    label: "委屈",
    text: "呜呜…",
    notes: [
      [0, 0.35, 1.08, "whine"],
      [0.376, 0.472, 0.84, "whine"]
    ]
  },
  protest: {
    label: "不服气",
    text: "汪！汪！",
    notes: [
      [0, 0.184, 0.88, "ruff"],
      [0.347, 0.165, 0.93, "ruff"]
    ]
  },
  hushed: { label: "轻轻叫", text: "呜汪…", notes: [[0, 0.261, 0.79, "soft"]] },
  howl: { label: "仰头嗷", text: "嗷呜～", notes: [[0, 0.753, 0.91, "howl"]] }
};
var { sin: sin3, cos: cos3, PI: PI3, exp, min, max } = Math;
var tau2 = PI3 * 2;
var unit = (x) => min(1, max(0, x));
function barkDuration(id) {
  const last = barks[id].notes.at(-1);
  return last[0] + last[1];
}
function jaw(id, t) {
  for (const [at, d, , style] of barks[id].notes) {
    const u = (t - at) / d;
    if (u < 0 || u >= 1) continue;
    const held = style === "whine" || style === "howl";
    const a = held ? style === "howl" ? 0.86 : 0.49 : style === "soft" ? 0.66 : 1;
    return [
      a * unit(u / (held ? 0.24 : 0.14)) * unit((1 - u) / (held ? 0.32 : 0.47)) * (0.89 + 0.11 * sin3(u * PI3)),
      held ? 0.84 : unit(1.7 * u - 0.83)
    ];
  }
  return [0, 0];
}
var sampleRate = 32e3;
function generator(seed2) {
  let n = seed2 | 0;
  return () => {
    n = Math.imul(n, 1664525) + 1013904223 | 0;
    return n / 2147483648;
  };
}
function band(width) {
  const r = exp(-PI3 * width / sampleRate);
  let z = 0, z2 = 0;
  return (x, hz) => {
    const out = (1 - r) * x + 2 * r * cos3(tau2 * hz / sampleRate) * z - r * r * z2;
    z2 = z;
    z = out;
    return out;
  };
}
var taps = [
  [0, 0.106, 213, 89, 0.67],
  [2e-3, 0.081, 875, 395, 0.53, "air"],
  [6e-3, 0.056, 418, 185, 0.21]
];
var swish = [
  [0, 0.235, 880, 2020, 0.57, "air", 0.48, 2],
  [0.061, 0.181, 2300, 825, 0.303, "air", 0.21, 2]
];
var cloth = [
  [0, 0.254, 947, 619, 0.67, "air", 0.32, 2.5],
  [0.04, 0.17, 2411, 1389, 0.22, "air", 0.36, 2]
];
var bellHit = (hz, t = 0, v2 = 1) => [
  [t, 0.48, hz, hz, 0.68 * v2, "mallet"],
  [t, 0.32, hz * 2.72, hz * 2.72, 0.107 * v2]
];
var effectLabels = {
  step: "脚步",
  bounce: "落地",
  slap: "击掌",
  knock: "敲敲",
  pop: "啵",
  press: "软爪",
  fabric: "绒毛摩擦",
  whoosh: "挥动",
  slide: "滑行",
  jingle: "小铃铛",
  shine: "星光",
  twinkle: "叮咚",
  wood: "木马",
  spring: "弹跳",
  sniff: "吸鼻子",
  sigh: "呼气",
  sneeze: "打喷嚏",
  kiss: "亲亲",
  drop: "水滴",
  rustle: "扑簌"
};
var effects = {
  step: taps,
  bounce: [
    [0, 0.19, 201, 58, 0.92],
    [9e-3, 0.116, 630, 186, 0.51, "air"],
    [0.046, 0.141, 192, 69, 0.38]
  ],
  slap: [
    [0, 0.108, 1660, 923, 1.14, "air"],
    [6e-3, 0.054, 3125, 2052, 0.97, "air"],
    [0.014, 0.075, 870, 552, 0.55, "air"],
    [7e-3, 0.098, 523, 290, 0.32],
    [0.015, 0.087, 281, 102, 0.455]
  ],
  knock: [
    [0, 0.11, 741, 679, 0.47, "mallet"],
    [0, 0.119, 370, 296, 0.57, "mallet"],
    [0, 0.026, 1790, 1193, 0.9, "air"]
  ],
  pop: [
    [0, 0.095, 285, 1062, 0.78, "sine", 0.16, 2],
    [6e-3, 0.049, 910, 1810, 0.26, "air"]
  ],
  press: [[0, 0.094, 497, 226, 0.64], [0.016, 0.12, 233, 560, 0.35, "sine", 0.42, 2], ...cloth],
  fabric: cloth,
  whoosh: swish,
  slide: [
    [0, 0.78, 1376, 328, 0.62, "air", 0.34, 1.5],
    [0, 0.67, 891, 293, 0.167, "sine", 0.18, 1.6]
  ],
  jingle: [...bellHit(1568, 0, 0.41), ...bellHit(2093, 0.057, 0.34), ...cloth],
  shine: [...bellHit(988, 0, 0.54), ...bellHit(1319, 0.084, 0.55), ...bellHit(1568, 0.168, 0.44)],
  twinkle: [...bellHit(784, 0, 0.58), ...bellHit(1175, 0.113, 0.48)],
  wood: [[0, 0.16, 565, 409, 0.5, "mallet"], [7e-3, 0.081, 880, 714, 0.18], ...taps],
  spring: [
    [0, 0.184, 225, 592, 0.61, "sine", 0.17, 2],
    [2e-3, 0.086, 168, 146, 0.38, "air"]
  ],
  sniff: [],
  // Played from a recorded breath in audio.js
  sigh: [
    [0, 0.63, 1290, 482, 0.54, "air", 0.13, 3],
    [0.04, 0.46, 670, 272, 0.31, "air", 0.28, 2]
  ],
  sneeze: [
    [0, 0.143, 1690, 2840, 0.95, "air", 0.08, 3],
    [0.067, 0.305, 2413, 640, 0.99, "air", 0.09, 4],
    [0.012, 0.161, 725, 202, 0.49]
  ],
  kiss: [
    [0, 0.089, 1310, 2510, 0.61, "air", 0.82, 5],
    [0.068, 0.097, 722, 1255, 0.5, "sine", 0.16, 3]
  ],
  drop: [
    [0, 0.16, 722, 1607, 0.65, "sine", 0.07, 5],
    [0.018, 0.136, 461, 855, 0.28]
  ],
  rustle: [
    [0, 0.162, 533, 1434, 0.6, "air", 0.15, 3],
    [0.026, 0.148, 2126, 1064, 0.53, "air", 0.12, 3]
  ]
};
function renderEffect(id, white = false) {
  if (!Object.hasOwn(effects, id) || !effects[id].length) throw Error("Unknown sound " + id);
  const seconds = max(...effects[id].map(([at, d]) => at + d));
  const data = new Float32Array(Math.ceil(seconds * sampleRate));
  const random = generator(white ? 39861 : 14629);
  for (const [at, d, f, g, v2, type, attack = 0.035, decay = 5] of effects[id]) {
    const filter = band(1190);
    let phase = 0;
    for (let j = 0; j < d * sampleRate; j++) {
      const u = j / (d * sampleRate), hz = f + (g - f) * (2 - u) * u;
      phase += tau2 * hz / sampleRate;
      const value = type === "air" ? filter(random(), hz) : sin3(phase) + (type === "mallet" ? 0.24 * sin3(phase * 2.04) : 0);
      const fade = min(1, u / attack) * exp(-decay * max(0, u - attack)) * unit((1 - u) * 8);
      data[Math.round(at * sampleRate) + j] += v2 * fade * value;
    }
  }
  let peak = 1e-3;
  for (const x of data) peak = max(peak, Math.abs(x));
  const scale = 0.69 / max(0.84, peak);
  for (let i = 0; i < data.length; i++) data[i] *= scale;
  return data;
}

// src/cues.js
var beats = (name, first, period, count, gain = 0.16, actor = 0) => Array.from({ length: count }, (_, i) => [
  first + i * period,
  name,
  gain * (i % 2 ? 0.84 : 1),
  actor,
  i % 2 ? 1.053 : 0.984
]);
var stride = (speed, count, gain = 0.135) => beats("step", Math.PI / speed + 0.046, Math.PI / speed, count, gain);
var hops = (period, count) => [
  ...beats("spring", period * 0.16, period, count, 0.134),
  ...beats("bounce", period * 0.82 + 0.042, period, count, 0.231)
];
var swish2 = [0.24, "whoosh", 0.124];
var rub = [0.32, "fabric", 0.15];
var peek = [1.6, "pop"];
var pat = beats("press", 2.21, 2 * Math.PI / 7.2, 3, 0.136);
var sneeze = [
  [0.72, "sniff"],
  [1.19, "sneeze", 0.238]
];
var steps = stride(12, 4, 0.104);
var singleCues = {
  wave: [swish2, [0.55, "hello"], [1.72, "rustle", 0.107]],
  hop: hops(0.72, 3),
  sit: [[0.56, "bounce", 0.16]],
  walk: stride(10.49, 16),
  bow: beats("fabric", 0.33, 0.91, 2),
  shake: beats("rustle", 0.27, 0.35, 5, 0.113),
  stretch: [rub, [0.68, "sigh"], [3.34, "fabric"]],
  turn: [swish2, ...stride(12, 9)],
  sleep: [
    [0.56, "bounce", 0.128],
    [1.1, "sigh", 0.13]
  ],
  chinPaws: [
    [0.42, "fabric"],
    [0.966, "ask"]
  ],
  complain: [
    ...beats("step", 1.84, Math.PI / 10.4, 8, 0.214),
    [1.79, "protest"],
    [3.19, "woof"],
    [4.51, "drop", 0.094]
  ],
  slide: [
    [0.61, "slide"],
    [1.29, "whoosh"],
    [2.61, "bounce"]
  ],
  jumpTurn: [...hops(1.56, 2), [0.67, "whoosh"], [2.22, "whoosh"]],
  rocker: beats("wood", 0.245, Math.PI / 7.72, 10, 0.139),
  curious: [
    [0.55, "twinkle", 0.103],
    [2.2, "rustle"]
  ],
  sniff: beats("sniff", 0.453, 2 * Math.PI / 17, 7, 0.159),
  yawn: [
    [0.73, "sniff"],
    [1.28, "howl", 0.19],
    [2.16, "sigh"]
  ],
  scratch: beats("rustle", 0.52, 2 * Math.PI / 17, 7, 0.143),
  groom: beats("fabric", 0.44, Math.PI / 7, 7),
  sneeze,
  shiver: beats("rustle", 0.31, 0.216, 10, 0.091),
  wag: beats("whoosh", 0.5, 2 * Math.PI / 13, 6, 0.092),
  ears: beats("rustle", 0.33, Math.PI / 3, 2, 0.18),
  shakeOff: [
    ...beats("rustle", 0.272, Math.PI / 19, 12, 0.128),
    [0.5, "drop", 0.124],
    [0.98, "drop", 0.088, 0, 1.26]
  ],
  nap: [rub, [0.79, "sigh"]],
  doze: [
    [0.46, "sigh"],
    [1.82, "pop", 0.093],
    [3.05, "sigh"]
  ],
  dream: [rub, [1.52, "hushed", 0.18], [3.11, "twinkle", 0.086]],
  run: stride(14, 15),
  tiptoe: stride(6, 8, 0.078),
  backUp: stride(9.7, 9),
  sideStep: stride(8, 9),
  stomp: stride(10, 7, 0.235),
  leap: [
    [0.25, "spring"],
    [0.54, "whoosh"],
    [1.34, "bounce", 0.27]
  ],
  bounce: hops(0.83, 4),
  chaseTail: [...stride(13, 18), [1.41, "whoosh"], [3.13, "whoosh"]],
  tumble: [
    [0.5, "rustle"],
    [1.08, "whoosh"],
    [1.96, "fabric"],
    [3.14, "bounce"]
  ],
  bellyUp: [
    [0.36, "whoosh"],
    [1.03, "bounce"],
    [2.39, "fabric"],
    [3.81, "rustle"]
  ],
  salute: [swish2, [0.48, "twinkle"]],
  thanks: [rub, [1.03, "jingle", 0.109], [2.26, "fabric"]],
  clap: beats("slap", Math.PI / 12 + 0.197, Math.PI / 6, 6, 0.168),
  heart: [rub, [0.57, "shine"]],
  cheer: [...beats("spring", 0.37, Math.PI / 4, 4, 0.122), [1.52, "excited"]],
  pointLeft: [swish2, [0.421, "pop"]],
  pointRight: [swish2, [0.421, "pop", 0.18, 0, 1.12]],
  pointUp: [swish2, [0.453, "twinkle"]],
  dance: [...stride(6.28, 10), ...beats("wood", 0.296, 1, 5, 0.141)],
  groove: beats("wood", 0.36, Math.PI / 5.24, 8),
  sing: [
    [0.37, "hello"],
    [1.19, "howl"],
    [2.29, "excited"],
    [3.34, "howl", 0.283, 0, 1.12]
  ],
  tap: beats("knock", 0.22, Math.PI / 5, 5, 0.168),
  listen: [rub, [0.62, "jingle", 0.098]],
  bye: [...beats("whoosh", 0.31, Math.PI / 6, 5, 0.095), [0.51, "hello"]],
  hide: [rub, [0.54, "press"]],
  peek: [rub, peek, [1.84, "woof"], [3.51, "fabric"]],
  wipe: [[0.35, "drop"], ...beats("fabric", 0.88, Math.PI / 3.3, 4)],
  flinch: [
    [0.29, "spring"],
    [0.424, "woof"],
    [1.33, "bounce"]
  ],
  blowKiss: [rub, [1.61, "kiss"], [1.78, "shine"]],
  giggles: [
    [0.43, "excited"],
    [1.65, "hello"],
    [2.6, "woof"]
  ],
  beg: [rub, [0.67, "cuddle"], [2.19, "hushed"]],
  sulk: [
    [0.37, "whoosh"],
    [0.81, "step"],
    [3.64, "whoosh"]
  ],
  poutArms: [rub, [0.54, "press"]],
  surpriseSit: [
    [0.34, "bounce"],
    [0.47, "woof"]
  ],
  proud: [rub, [0.59, "jingle"]],
  please: [
    [0.37, "spring"],
    [0.92, "cuddle"],
    [2.54, "ask"]
  ],
  think: [
    [0.51, "press"],
    [1.12, "twinkle", 0.113]
  ],
  nodOff: [
    [0.61, "sigh"],
    [2.38, "spring"],
    [2.5, "woof"],
    [3.29, "bounce"]
  ],
  welcome: [swish2, [0.61, "hello"]],
  present: [[0.45, "rustle"], [1.16, "shine"], ...stride(10.74, 20, 0.092), [5.85, "fabric"]]
};
var pairCues = {
  highFive: [...steps, [1.38, "whoosh"], [1.744, "slap", 0.29], [1.84, "shine"], [2.42, "woof", 0.25, 1]],
  hug: [...steps, [1.39, "fabric"], [1.69, "press"], [2.08, "hushed", 0.24, 1], [3.54, "fabric"]],
  nuzzle: [...steps, [1.44, "fabric"], [2.17, "press"], [2.84, "hushed"], [3.6, "fabric"]],
  nose: [...steps, [1.417, "kiss"], [1.59, "twinkle"]],
  handInHand: [...stride(9.17, 15), [1.37, "press"]],
  comfort: [[0.47, "whim", 0.253, 1], [1.63, "fabric"], ...pat, [3.82, "hushed"], [4.52, "hello", 0.24, 1]],
  lean: [...steps, [1.492, "fabric"], [2.14, "sigh"], [3.718, "sigh", 0.127, 1], [5.91, "fabric"]],
  patHead: [...steps, ...pat, [3.18, "hushed", 0.249, 1]],
  squeezeBy: [
    [0.55, "rustle"],
    [1.41, "press"],
    [2.18, "woof", 0.201, 1],
    [3.47, "rustle"]
  ],
  bump: [...steps, [1.29, "bounce", 0.321], [1.53, "woof"], [1.88, "bounce"], [3.11, "hello", 0.22, 1]],
  chase: [
    ...stride(14, 27, 0.108),
    [0.627, "hello"],
    [2.29, "whoosh"],
    [3.415, "woof", 0.28, 1],
    [4.27, "whoosh"]
  ],
  hideBehind: [
    [0.48, "rustle"],
    [1.21, "step"],
    [2.51, "pop"],
    [2.63, "hello"],
    [4.48, "rustle"]
  ],
  boo: [rub, [2.01, "woof"], [2.45, "spring"], [2.66, "woof", 0.25, 1], [3.51, "bounce"]],
  sneezeTogether: [...sneeze, ...sneeze.map(([t, k, g]) => [t + 2.295, k, g, 1])],
  mirror: [
    swish2,
    [0.843, "whoosh", 0.116, 1],
    [2.91, "pop"],
    [3.5, "pop", 0.18, 1],
    [4.57, "shine"],
    [5.18, "twinkle"]
  ],
  relay: Array.from(
    { length: 7 },
    (_, i) => hops(0.72 / 1.61, 1).map(([t, n, v2]) => [t + i * 0.75, n, v2, i % 2])
  ).flat(),
  duet: [
    [0.37, "hello"],
    [1.35, "howl"],
    [2.851, "excited", 0.29, 1],
    [3.92, "howl", 0.31, 1],
    [5.29, "hello"],
    [5.367, "hello", 0.244, 1],
    [6.072, "woof"],
    [6.113, "woof", 0.244, 1],
    ...beats("slap", 0.529, Math.PI / 6, 4, 0.132, 1),
    ...beats("slap", 3.229, Math.PI / 6, 4, 0.132)
  ],
  together: [...stride(5.88, 10), ...beats("wood", 0.31, 1.07, 5, 0.168, 1), [4.34, "jingle"]],
  celebrate: [...hops(0.83 / 0.824, 4), [0.37, "excited", 0.261, 1], [2.63, "shine"], [3.17, "hello"]],
  greet: [
    [0.47, "hello"],
    [1.16, "fabric"],
    [1.76, "twinkle"],
    [2.34, "woof", 0.243, 1]
  ],
  secret: [...steps, [1.34, "hushed"], [2.042, "cuddle", 0.171], [3.47, "pop"], [4.243, "hello", 0.254, 1]],
  request: [
    ...beats("wood", 0.287, 0.518, 10, 0.117, 1),
    [0.621, "ask"],
    [3.34, "protest"],
    ...beats("step", 3.4, Math.PI / 10.4, 7, 0.163),
    [5.94, "drop"],
    [6.71, "hushed", 0.229, 1]
  ],
  race: [
    [0.61, "slide"],
    [2.02, "slide", 0.18, 1],
    [2.61, "bounce"],
    [4.04, "bounce", 0.2, 1]
  ],
  apology: [
    rub,
    [1.03, "hushed"],
    [2.23, "twinkle"],
    [3.46, "fabric"],
    [4.03, "press"],
    [4.36, "cuddle", 0.221, 1]
  ]
};
function vocalPose(pose, list, t, role = 0) {
  pose.open = pose.round = 0;
  for (const [start, name, , side = 0, rate = 1] of list) {
    if (side !== role || !Object.hasOwn(barks, name)) continue;
    const elapsed = (t - start) * rate;
    if (elapsed >= 0 && elapsed <= barkDuration(name)) {
      ;
      [pose.open, pose.round] = jaw(name, elapsed);
      break;
    }
  }
}
function cueEvents(list, previous, now, lead, partner) {
  if (!list) return;
  for (const [time, name, gain, side, rate] of list)
    if (previous < time && time <= now) (side ? partner : lead).emit("sound", { name, gain, rate, time });
}

// src/repertoire.js
var { sin: sin4, cos: cos4, abs: abs2, PI: PI4 } = Math;
function reach(p, side, x, y, z, mix = 1, palm) {
  ;
  (p.paws ?? (p.paws = []))[side === 1 ? 1 : 0] = { x, y, z, mix, palm };
}
function both(p, x, y, z, mix = 1, palm) {
  for (const s of [-1, 1]) reach(p, s, s * x, y, z, mix, palm);
}
function touchFace(p, side, x, y, padding = 0.184, mix = 1) {
  reach(p, side, x * side, y, padding, mix);
  p.paws[side === 1 ? 1 : 0].face = true;
}
function sit(p) {
  p.sit = 1;
  p.offset.y = -0.246;
  p.reach = 0.79;
}
function crouch(p, k) {
  p.stretch = -k * 0.104;
  p.offset.y = 1.26 * p.stretch;
  p.nod = k * 0.116;
}
function lean(p, f) {
  p.tilt = f;
  p.roll = f * 0.32;
  p.offset.x = -f * 0.49;
}
function rest(p) {
  sit(p);
  p.sit = 0.26;
  p.reach = 1.17;
  p.pitch = 0.23;
  p.nod = 0.112;
  p.offset.y = -0.262;
  p.stretch = -0.16;
}
function cover(p) {
  for (const s of [-1, 1]) touchFace(p, s, 0.31, -0.066, 0.193);
  p.nod = 0.223;
  p.hold = 0.42;
}
function look(p, t) {
  p.turn = 0.49 * sin4(2.46 * t);
  p.nod = -0.085 * cos4(4.92 * t);
}
var repertoire = {
  chinPaws: [
    "托腮惊讶",
    3.8,
    (p, t) => {
      sit(p);
      const u = smooth(0.72, 1.04, t);
      const up = smooth(0.18, 0.64, t) * smooth(3.45, 2.98, t);
      for (const s of [-1, 1])
        touchFace(p, s, 0.532 + 0.074 * u, -0.41 + 0.176 * u + 0.023 * sin4(t * 8), 0.184, up);
      p.tilt = 0.054 * sin4(3.6 * t) * u;
      p.nod = 0.144 - 0.185 * u;
      p.ear = 0.139 * sin4(t * 10) * u;
      p.mouth = t < 0.87 ? "sad" : "oh";
      p.open = u * (0.864 + 0.11 * sin4(6 * t));
      p.round = 1;
    }
  ],
  complain: [
    "跺脚抗议",
    5.85,
    (p, t, s) => {
      const beat = smooth(1.37, 1.76, t) * smooth(4.14, 3.8, t);
      const up = smooth(0.1, 0.51, t) * smooth(3.87, 3.44, t);
      const f = t * 10.4;
      reach(p, s, s * (1.097 - 0.21 * beat), 1.275 + 0.136 * beat * cos4(f), 0.576 + 0.159 * beat, up, "show");
      p.roll = 0.084 * beat * sin4(f);
      p.foot = [0.23 * beat * Math.max(0, sin4(f)), 0.23 * beat * Math.max(0, -sin4(f))];
      p.tilt = s * (0.166 + 0.057 * sin4(f)) * beat;
      p.nod = -0.061 + 0.053 * sin4(f) * beat;
      p.eyes = t < 4.33 ? "angry" : "sparkle";
      p.mouth = beat > 0.26 ? "oh" : "sad";
      if (beat > 0.26) {
        p.open = 0.77 + 0.182 * sin4(2 * f);
        p.round = 1;
      }
      p.pool = smooth(4.3, 4.76, t);
      p.ear = -0.145 * p.pool;
    }
  ],
  slide: [
    "坐姿滑行",
    3.76,
    (p, t) => {
      sit(p);
      p.pitch = -0.182;
      p.hand = [0.87, 0.87];
      p.eyes = t > 2.66 ? "pinch" : "dot";
      p.mouth = "joy";
      p.offset.z = 1.49 * smooth(0.46, 2.67, t);
      p.offset.y += 0.14 * (1 - smooth(1, 2.33, t));
      p.stride = 0.165 * sin4(10 * t);
      p.ear = 0.17 * sin4(9 * t);
    }
  ],
  jumpTurn: [
    "转身起跳",
    3.5,
    (p, t, s) => {
      const a = smooth(0.4, 1.29, t);
      jump(p, t, 1.56, 0.555, 2);
      p.yaw = s * PI4 * (a + smooth(2.06, 2.89, t));
      p.stride = 0.4 * sin4(9 * t);
      p.tail = 0.83 * sin4(13 * t);
      p.ear = 0.46 * cos4(7 * t);
    }
  ],
  rocker: [
    "摇摇马",
    4.45,
    (p, t) => {
      sit(p);
      p.sit = 0.158;
      p.rocker = 1;
      p.rockAngle = sin4(t * 7.72);
      p.pitch = 0.194 * p.rockAngle;
      p.nod = 0.131 * sin4(t * 7.72 - 0.67);
      p.ear = 0.329 * sin4(t * 7.72 - 1.55);
      p.offset.y += 0.724 + 0.033 * cos4(15.44 * t);
      both(p, 0.569, 0.805, 0.838, 1, "down");
      p.eyes = "pinch";
      p.mouth = "joy";
    }
  ],
  // Small habits
  curious: [
    "左顾右盼",
    4.3,
    (p, t) => {
      look(p, t);
      p.tilt = 0.095 * cos4(2.46 * t);
    }
  ],
  sniff: [
    "嗅一嗅",
    3.4,
    (p, t) => {
      p.pitch = 0.186;
      p.turn = 0.32 * sin4(2.8 * t);
      p.nod = 0.18 + 0.06 * sin4(17 * t);
      p.offset.z = 0.22;
      p.ear = 0.09 * sin4(17 * t);
    }
  ],
  yawn: [
    "打哈欠",
    3.9,
    (p, t) => {
      const k = sin4(PI4 * t / 3.9) ** 2;
      p.eyes = "sleep";
      p.open = k;
      p.round = 0.83;
      p.nod = -0.234 * k;
      p.spread = 1.5 * k;
      touchFace(p, 1, 0.184, -0.235, 0.215, k);
    }
  ],
  scratch: [
    "挠耳朵",
    3.42,
    (p, t, s) => {
      sit(p);
      const rub2 = smooth(0.21, 0.45, t) * smooth(3.12, 2.76, t);
      const cycle = (t - 0.435) * 17;
      p.tilt = -s * (0.163 + rub2 * (0.051 + 0.025 * cos4(cycle - 0.76)));
      reach(
        p,
        s,
        s * (1.027 + 0.049 * sin4(cycle) * rub2),
        1.935 + 0.138 * cos4(cycle) * rub2,
        0.303,
        smooth(0.08, 0.43, t) * smooth(3.33, 2.84, t),
        "ear"
      );
      p.ears = [-1, 1].map((side) => side === s ? rub2 * 0.245 * cos4(cycle - 0.95) : 0);
      p.tail = 0.27 * sin4(t * 4.46);
      p.eyes = "sleep";
    }
  ],
  groom: [
    "洗脸",
    3.63,
    (p, t) => {
      sit(p);
      p.eyes = "sleep";
      p.nod = 0.143 + 0.065 * sin4(7 * t - 0.64);
      p.tilt = 0.073 * cos4(3.5 * t);
      for (const s of [-1, 1]) {
        const f = 7 * t + 0.24 * s;
        touchFace(p, s, 0.474 + 0.174 * sin4(f), -0.223 - 0.237 * cos4(f), 0.18 + 0.037 * Math.max(0, -sin4(f)));
      }
    }
  ],
  sneeze: [
    "打喷嚏",
    2.87,
    (p, t) => {
      const k = smooth(1.08, 1.24, t) * smooth(1.69, 1.26, t);
      p.pitch = k * 0.28;
      p.nod = t < 1.18 ? -0.19 : 0.217 * k;
      p.eyes = t < 1.1 ? "sleep" : k > 0.08 ? "pinch" : "dot";
      p.ear = -0.41 * k;
      p.open = t < 1.15 ? 0.34 : k;
      p.round = 1;
      p.spread = 0.56 * k;
    }
  ],
  shiver: [
    "发抖",
    2.8,
    (p, t) => {
      p.roll = 0.053 * sin4(t * 29);
      p.ear = 0.157 * sin4(t * 29);
      p.mouth = "wobble";
      both(p, 0.29, 1, 0.74, 1, "chest");
    }
  ],
  wag: [
    "摇尾巴",
    3.6,
    (p, t, s) => {
      p.yaw = s * 1.15 + 0.24 * sin4(t * 13);
      p.turn = -s * 0.61;
      p.tail = 0.91 * sin4(13 * t);
      p.roll = 0.058 * sin4(t * 13);
    }
  ],
  ears: [
    "抖耳朵",
    2.6,
    (p, t) => {
      p.ear = 0.338 * sin4(t * 19) * (0.54 + 0.46 * cos4(6 * t));
      p.tilt = 0.093 * sin4(6 * t);
    }
  ],
  shakeOff: [
    "甩水",
    2.47,
    (p, t) => {
      p.turn = 0.5 * sin4(19 * t);
      p.yaw = 0.21 * sin4(19 * t - 1);
      p.ear = 0.46 * sin4(19 * t - 2);
      p.eyes = "pinch";
      p.spread = 0.47;
      p.tail = 0.61 * sin4(19 * t - 2.3);
    }
  ],
  nap: [
    "趴着歇",
    Infinity,
    (p, t) => {
      rest(p);
      p.nod += 0.041 * sin4(2.1 * t);
      both(p, 0.455, 0.285, 0.783, 1, "down");
    }
  ],
  doze: [
    "打瞌睡",
    5.2,
    (p, t) => {
      sit(p);
      const u = t % 2.2;
      p.nod = 0.29 * smooth(0.2, 1.68, u) * smooth(1.93, 1.68, u);
      p.eyes = u < 1.7 ? "sleep" : "dot";
      p.alert = u > 1.7 && u < 2;
      p.tilt = 0.1 * sin4(t * 2.86);
    }
  ],
  dream: [
    "做美梦",
    5,
    (p, t) => {
      rest(p);
      p.eyes = "sleep";
      p.tilt = 0.22;
      p.stride = 0.27 * sin4(t * 14);
      p.tail = 0.55 * sin4(t * 11);
      p.open = 0.23 + 0.12 * sin4(3 * t);
    }
  ],
  // Footwork
  run: [
    "小跑",
    3.7,
    (p, t) => {
      gait(p, t, 14, 0.76);
      p.offset.z = 1.37 * sin4(t * PI4 / 3.7) ** 2;
      p.pitch = 0.103;
      p.lift = 0.181;
      p.tailLift = 0.16;
      p.turn = 0.1 * sin4(3 * t);
    }
  ],
  tiptoe: [
    "踮脚偷走",
    4.65,
    (p, t, s) => {
      gait(p, t, 6, 0.44);
      p.yaw = -s * 0.82;
      p.turn = 0.41 * s;
      p.offset.x = -s * 0.34 * sin4(PI4 * t / 4.65);
      p.offset.z = 0.65 * sin4(PI4 * t / 4.65);
      p.lift = 0.161;
      p.reach = 0.82;
      p.nod = 0.08;
    }
  ],
  backUp: [
    "往后退",
    3.18,
    (p, t) => {
      gait(p, t, 9.7, -0.42);
      p.offset.z = -1.04 * sin4(t * PI4 / 3.18);
      p.pitch = -0.08;
      p.hand = [0.42, 0.42];
    }
  ],
  sideStep: [
    "横着挪",
    3.87,
    (p, t) => {
      gait(p, t, 8, 0.29);
      p.offset.x += 0.48 * sin4(2 * PI4 * t / 3.87);
      p.spread = 0.88;
      p.roll += 0.041 * sin4(t * 2.65);
    }
  ],
  stomp: [
    "跺脚",
    2.72,
    (p, t) => {
      const f = 10 * t;
      const beat = sin4(f);
      p.stepPhase = f;
      p.stepWeight = 1;
      p.lift = 0.258;
      p.roll = 0.074 * beat;
      p.offset.x = -0.087 * beat;
      p.stretch = -0.046 * Math.pow(cos4(f - 0.16), 6);
      p.offset.y = p.stretch * 1.38;
      p.nod = 0.094 + 0.052 * cos4(2 * f - 0.2);
      p.ear = 0.142 * sin4(2 * f - 0.71);
    }
  ],
  leap: [
    "扑向镜头",
    2.64,
    (p, t) => {
      jump(p, t, 1.61, 0.61, 1);
      p.offset.z = 1.31 * smooth(0.21, 1.18, t) * smooth(2.57, 1.52, t);
      p.reach = 1.47;
      p.spread = (p.spread || 0) + 0.41;
    }
  ],
  bounce: [
    "连蹦",
    3.64,
    (p, t) => {
      jump(p, t, 0.83, [0.286, 0.389, 0.341, 0.22][Math.floor(t / 0.83)] ?? 0, 4);
      p.tilt = 0.175 * sin4(4 * t);
      p.ear = 0.211 * cos4(7.56 * t);
    }
  ],
  chaseTail: [
    "追尾巴",
    4.9,
    (p, t, s) => {
      gait(p, t, 13, 0.62);
      p.turn = 0.681 * s;
      p.yaw = s * 4 * PI4 * smooth(0.46, 4.1, t);
      p.tail = -s * 0.95;
      p.roll = 0.114 * s;
      p.nod = 0.21;
    }
  ],
  tumble: [
    "侧翻",
    3.86,
    (p, t, s) => {
      p.tumble = true;
      p.roll = -s * PI4 * 2 * smooth(0.61, 3.22, t);
      p.offset.x = s * 0.46 * sin4(1.65 * t);
      p.eyes = "pinch";
      p.stride = 0.42 * sin4(11 * t);
      p.reach = 0.99;
    }
  ],
  bellyUp: [
    "四脚朝天",
    4.77,
    (p, t) => {
      p.tumble = true;
      p.pitch = -1.54 * smooth(0.08, 1.08, t) * smooth(4.58, 3.44, t);
      p.stride = 0.58 * sin4(t * 11);
      p.reach = 1.3;
      p.roll = 0.146 * sin4(t * 6);
      p.tilt = 0.17;
    }
  ],
  // Performing
  salute: [
    "敬礼",
    2.48,
    (p, t) => {
      reach(p, 1, 0.745, 2.073, 0.734, 1, "ear");
      p.tilt = -0.09;
      p.nod = -0.06;
    }
  ],
  thanks: [
    "鞠躬",
    3.1,
    (p, t) => {
      const b = smooth(0.28, 1.1, t) * smooth(2.65, 1.97, t);
      p.pitch = 0.413 * b;
      p.nod = 0.261 * b;
      p.eyes = b > 0.55 ? "sleep" : p.eyes;
      both(p, 0.197, 0.86, 0.847, 1, "together");
    }
  ],
  clap: [
    "鼓掌",
    3.44,
    (p, t) => {
      const f = 12 * (t - 0.138);
      const apart = smooth(-0.76, 0.98, cos4(f));
      both(p, 0.152 + 0.416 * apart, 0.961 + 0.05 * sin4(f - 0.54), 0.876 - 0.109 * apart, 1, "together");
      p.nod = 0.046 * sin4(f - 0.72);
      p.ear = 0.055 * cos4(f - 0.92);
      p.tilt += 0.075 * sin4(2.23 * t);
      p.tailLift = 0.13;
    }
  ],
  heart: [
    "比心",
    3.61,
    (p, t) => {
      const close = smooth(0.176, 0.511, t) * smooth(3.34, 2.93, t);
      const beat = smooth(0.46, 0.82, t) * smooth(1.37, 0.85, t) + 0.65 * smooth(1.44, 1.67, t) * smooth(2.17, 1.71, t);
      both(
        p,
        0.443 - 0.249 * close,
        0.89 + 0.175 * close + 0.088 * beat,
        0.804 + 0.142 * close + 0.105 * beat,
        1,
        "show"
      );
      if (close > 0.81) p.eyes = "heart";
      p.blush = close;
      p.tilt = 0.146 * close;
      p.nod = 0.061 * close - 0.125 * beat;
      p.hold = 0.63;
      p.tailLift = 0.2 * beat;
    }
  ],
  cheer: [
    "加油",
    3.62,
    (p, t) => {
      p.hand = [0.71 + 0.5 * sin4(8 * t), 0.71 - 0.5 * sin4(8 * t)];
      p.spread = 0.61;
      p.roll = 0.123 * sin4(8 * t);
      crouch(p, 0.36 + 0.36 * cos4(16 * t));
    }
  ],
  pointLeft: [
    "向左指",
    2.98,
    (p) => {
      p.turn = -0.33;
      reach(p, -1, -1.453, 1.12, 0.18);
      p.tilt = 0.102;
    }
  ],
  pointRight: [
    "向右指",
    2.98,
    (p) => {
      p.turn = 0.33;
      reach(p, 1, 1.453, 1.12, 0.18);
      p.tilt = -0.102;
    }
  ],
  pointUp: [
    "向上看",
    3.13,
    (p, t, s) => {
      p.nod = -0.28;
      reach(p, s, 1.154 * s, 2.055 + 0.131 * sin4(7 * t), 0.3, 1, "show");
      p.tilt = -0.136 * s;
    }
  ],
  dance: [
    "扭一扭",
    5.7,
    (p, t) => {
      gait(p, t, 6.28, 0.38);
      lean(p, 0.206 * sin4(6.28 * t));
      p.yaw = 0.21 * cos4(6.28 * t);
      p.hand = [0.6 + 0.49 * cos4(t * 6.28), 0.6 - 0.49 * cos4(t * 6.28)];
      p.spread = 0.57;
    }
  ],
  groove: [
    "跟拍摇摆",
    5.2,
    (p, t) => {
      const s = sin4(5.24 * t);
      p.tilt = s * 0.212;
      p.roll = -s * 0.122;
      p.spread = 1.13;
      p.nod = 0.127 * cos4(t * 10.48);
      p.stretch = 0.048 * cos4(10.48 * t);
    }
  ],
  sing: [
    "唱歌",
    4.9,
    (p, t, s) => {
      reach(p, s, 0.35 * s, 1.49, 0.898, 1, "ear");
      vocalPose(p, singleCues.sing, t);
      p.nod = -0.123;
      p.tilt = 0.189 * sin4(4 * t);
      p.hand[s === 1 ? 0 : 1] = 0.48 + 0.39 * sin4(t * 4);
    }
  ],
  tap: [
    "敲屏幕",
    3.54,
    (p, t, s) => {
      p.offset.z = 0.87;
      reach(p, s, s * 0.56, 1.34, 0.91 + 0.23 * sin4(10 * t), 1, "show");
      p.tilt = 0.137 * s;
      p.turn = 0.06 * s;
      p.pitch = 0.1;
    }
  ],
  listen: [
    "侧耳听",
    3.89,
    (p, t, s) => {
      lean(p, -s * 0.227);
      p.turn = -s * 0.371;
      p.ear = 0.291;
      reach(p, s, s * 1.266, 1.626, 0.334, 1, "ear");
    }
  ],
  bye: [
    "双手再见",
    3.28,
    (p, t) => {
      for (const side of [-1, 1]) {
        const f = t * 10.1 + side * 0.36;
        reach(p, side, side * (1.044 + 0.112 * cos4(f)), 1.28 + 0.088 * sin4(f), 0.597, 1, "show");
      }
      p.tilt = 0.185 * sin4(3.5 * t);
      p.nod = 0.081 * sin4(7 * t);
    }
  ],
  // Reactions
  hide: [
    "捂脸",
    3.76,
    (p, t) => {
      cover(p);
      p.blush = 1;
      p.tilt = 0.123 * sin4(3 * t);
      p.eyes = "sleep";
    }
  ],
  peek: [
    "躲猫猫",
    4.16,
    (p, t) => {
      cover(p);
      const k = smooth(1.31, 1.69, t) * smooth(3.79, 3.33, t);
      touchFace(p, 1, 0.31 + 0.421 * k, -0.066 - 0.243 * k, 0.193 + 0.046 * k);
      p.wink = -1;
      p.tilt = 0.149 * k;
    }
  ],
  wipe: [
    "擦眼泪",
    4.28,
    (p, t) => {
      sit(p);
      p.eyes = "sad";
      p.tears = true;
      p.mouth = "sob";
      for (const s of [-1, 1]) {
        const lift = smooth(-0.55, 0.62, s * sin4(t * 3.3));
        touchFace(p, s, 0.41 + 0.123 * sin4(14 * t), -0.143 + 0.046 * cos4(14 * t), 0.197, lift);
      }
      p.nod = 0.12;
    }
  ],
  flinch: [
    "吓一跳",
    2.71,
    (p, t) => {
      jump(p, t, 1.61, 0.263, 1);
      p.offset.z = -0.462 * smooth(0.25, 1.12, t) * smooth(2.6, 1.64, t);
      p.alert = t < 1.5;
      p.mouth = "oh";
      p.hand = [0.63, 0.63];
      p.ear = 0.314;
    }
  ],
  blowKiss: [
    "飞吻",
    3.25,
    (p, t) => {
      const k = smooth(1.21, 1.79, t);
      p.releaseKiss = k;
      reach(p, 1, 0.166 + 0.63 * k, 1.73, 0.981 + 0.132 * k, 1, "kiss");
      p.eyes = k > 0.55 ? "heart" : "sleep";
      p.mouth = k > 0.55 ? "joy" : "pout";
      p.blush = 1;
      p.tilt = 0.151;
    }
  ],
  giggles: [
    "笑弯腰",
    3.83,
    (p, t) => {
      p.pitch = 0.213 + 0.092 * sin4(t * 12);
      p.eyes = "laugh";
      p.mouth = "wide";
      p.open = 0.71 + 0.26 * sin4(t * 12);
      both(p, 0.334, 0.684, 0.708, 1, "chest");
    }
  ],
  beg: [
    "拜托啦",
    3.7,
    (p, t) => {
      sit(p);
      p.eyes = "sparkle";
      const bob = (at) => smooth(at - 0.195, at, t) * smooth(at + 0.357, at + 0.057, t);
      const plea = bob(0.83) + bob(1.53) * 0.61 + bob(2.47);
      both(p, 0.189, 1.164 - 0.22 * plea, 0.939 + 0.097 * plea, 1, "together");
      p.nod = -0.078 + 0.219 * plea;
      p.tilt = 0.131 * sin4(t * 2.49);
      p.ear = -0.127 * plea;
    }
  ],
  sulk: [
    "背过身",
    4.36,
    (p, t, s) => {
      gait(p, t, 12, 0.245, smooth(0.93, 0.77, t) + smooth(3.21, 3.43, t));
      p.yaw = s * 2.79 * smooth(0.09, 0.83, t) * smooth(4.22, 3.35, t);
      p.turn = -s * 0.59;
      p.tail = 0.611 * sin4(10 * t);
      p.tilt = s * 0.094;
      p.mouth = "sad";
    }
  ],
  poutArms: [
    "抱起手",
    3.46,
    (p, t, s) => {
      const fold = smooth(0.137, 0.505, t) * smooth(3.218, 2.888, t);
      const look2 = smooth(0.315, 0.663, t) * smooth(3.05, 2.47, t);
      const bounce = 0.066 * smooth(0.57, 0.697, t) * smooth(1.027, 0.7, t);
      reach(p, -s, s * 0.082, 0.76 + bounce, 0.793, smooth(0.022, 0.326, t), "chest");
      reach(p, s, -s * 0.104, 1.083 + bounce, 0.931, fold, "chest");
      p.hold = 0.48;
      p.nod = -0.139 * look2 + 0.029 * sin4(t * 5);
      p.turn = s * 0.491 * look2;
      p.tilt = s * 0.09 * look2;
      p.ear = -0.117 * look2;
      p.eyes = "bar";
      p.mouth = "sad";
    }
  ],
  surpriseSit: [
    "跌坐",
    3.4,
    (p, t) => {
      sit(p);
      p.mouth = "oh";
      p.pitch = -0.16 - 0.124 * sin4(9 * t) * Math.exp(-t);
      p.spread = 0.92;
      p.ear = -0.241;
    }
  ],
  proud: [
    "挺胸",
    2.98,
    (p, t) => {
      p.pitch = -0.144;
      p.stretch = 0.066;
      p.nod = -0.098;
      p.eyes = "bar";
      p.turn = 0.26 * sin4(3 * t);
      both(p, 0.894, 0.671, 0.475);
    }
  ],
  please: [
    "撒娇",
    4.23,
    (p, t) => {
      lean(p, 0.221 * sin4(4 * t));
      p.eyes = "sparkle";
      p.blush = 1;
      p.reach = 1.131;
      p.spread = 0.36;
      p.offset.z = 0.71;
      p.hand = [0.19 + 0.16 * cos4(9 * t), 0.19 - 0.16 * cos4(9 * t)];
    }
  ],
  think: [
    "思考",
    4.15,
    (p, t, s) => {
      reach(p, s, 0.376 * s, 1.299, 0.857, 1, "ear");
      p.nod = 0.092;
      p.turn = s * 0.27;
      p.tilt = 0.122 * cos4(t * 2);
      p.question = true;
    }
  ],
  nodOff: [
    "惊醒",
    3.57,
    (p, t) => {
      if (t < 2.38) {
        rest(p);
        const doze = smooth(2.38, 2.083, t);
        p.sit *= doze;
        p.reach *= doze;
        p.pitch *= doze;
        p.nod = (0.157 + 0.07 * sin4(t * 3.99)) * doze;
        p.offset.y *= doze;
        p.stretch *= doze;
        p.tilt = 0.133 * doze;
      }
      if (t >= 2.18) {
        const dy = p.offset.y, stretch2 = p.stretch, nod = p.nod;
        jump(p, t - 2.18, 1.31, 0.246);
        p.offset.y += dy;
        p.stretch += stretch2;
        p.nod += nod;
      }
      p.alert = t > 2.26;
      p.eyes = t < 2.18 ? "sleep" : "dot";
      p.mouth = t < 2.18 ? "smile" : "oh";
    }
  ],
  welcome: [
    "张开怀抱",
    3.48,
    (p, t) => {
      p.spread = 1.24;
      p.reach = 0.91;
      p.offset.z = 0.53;
      p.nod = -0.087;
      p.stretch = 0.045 * sin4(5 * t);
    }
  ]
};
function applyMove(p, id, t, s, k) {
  if (k <= 0) return p;
  if (id === "clap") k = smooth(0, 0.222, t) * smooth(3.44, 3.11, t);
  if (["jumpTurn", "leap", "flinch", "bounce"].includes(id))
    k = smooth(0, 0.11, t) * smooth(repertoire[id][1], repertoire[id][1] - 0.29, t);
  const q = { ...p, offset: p.offset.clone(), hand: [...p.hand] };
  repertoire[id][2](q, t, s);
  for (const [key, value] of Object.entries(q)) {
    if (key === "offset") p.offset.lerp(value, k);
    else if ((key === "yaw" || key === "roll") && Math.abs(value) > PI4 && k < 1)
      p[key] = (value - 2 * PI4 * Math.round(value / (2 * PI4))) * k;
    else if (key === "stepPhase") p.stepPhase = value;
    else if (key === "paws") p.paws = value.map((a) => a && { ...a, mix: a.mix * k });
    else if (Array.isArray(value)) p[key] = value.map((a, i) => a * k + (p[key]?.[i] || 0) * (1 - k));
    else if (typeof value === "number" && key !== "wink") p[key] = (p[key] || 0) * (1 - k) + value * k;
    else if (k > 0.19) p[key] = value;
  }
}

// src/characters.js
var characters = {
  white: {
    name: "小白",
    head: [0.946, 0.854, 0.842],
    headY: 2.074,
    earOrigin: [0.733, 0.483, 0.05],
    earSize: [0.353, 0.375, 0.292],
    body: [0.786, 0.749, 0.661],
    arms: 0.98,
    feet: 1.005,
    eyeGap: 0.585,
    eyeSize: 0.072,
    faceY: -0.061,
    mouthScale: 0.982,
    fur: 0.061,
    coat: "#fff9f3",
    ink: 2562066,
    pad: 16761786
  },
  gold: {
    name: "小金毛",
    head: [1.009, 0.854, 0.861],
    headY: 2.16,
    earOrigin: [0.644, 0.436, 0.015],
    earSize: [0.267, 0.25, 0.231],
    body: [0.807, 0.766, 0.681],
    arms: 1.006,
    feet: 1.03,
    eyeGap: 0.593,
    eyeSize: 0.071,
    faceY: -0.112,
    mouthScale: 1.003,
    fur: 0.055,
    coat: "#faca69",
    ink: 2561038,
    pad: 16757394
  }
};
var expressions = {
  smile: { label: "微笑", eyes: "dot", mouth: "smile" },
  happy: { label: "开心", eyes: "dot", mouth: "joy", blush: 0.25 },
  laugh: { label: "大笑", eyes: "laugh", mouth: "wide", blush: 0.6 },
  sparkle: { label: "期待", eyes: "sparkle", mouth: "joy" },
  wink: { label: "眨眼", eyes: "dot", mouth: "smile", wink: 1, tilt: 0.155, blush: 0.55 },
  shy: { label: "害羞", eyes: "sleep", mouth: "smile", nod: 0.115, blush: 1 },
  puzzled: { label: "疑惑", eyes: "dot", mouth: "smile", tilt: -0.26, question: true },
  surprise: { label: "惊讶", eyes: "dot", mouth: "oh" },
  sad: { label: "委屈", eyes: "sad", mouth: "sad", nod: 0.084 },
  cry: { label: "哭泣", eyes: "sad", mouth: "sob", tears: true },
  angry: { label: "生气", eyes: "angry", mouth: "sad", blush: 0.64 },
  snooze: { label: "困了", eyes: "sleep", mouth: "smile", nod: 0.16, tilt: 0.133 },
  watery: { label: "含泪", eyes: "sparkle", mouth: "sad", pool: 1, nod: -0.089 },
  protest: { label: "抗议", eyes: "angry", mouth: "oh", open: 0.95, tilt: 0.171 },
  worried: { label: "担心", eyes: "dot", mouth: "sad", nod: 0.096 },
  fond: { label: "心动", eyes: "heart", mouth: "joy", blush: 1, tilt: 0.09 },
  stunned: { label: "愣住", eyes: "tiny", mouth: "flat", nod: -0.05 },
  pout: { label: "闹脾气", eyes: "angry", mouth: "pout", blush: 0.94, nod: 0.13 },
  tongue: { label: "吐舌", eyes: "dot", mouth: "tongue", wink: -1, tilt: -0.126 },
  nervous: { label: "紧张", eyes: "dot", mouth: "wobble", sweat: true },
  smug: { label: "得意", eyes: "bar", mouth: "smile", nod: -0.14, tilt: 0.09 },
  skeptical: { label: "怀疑", eyes: "side", mouth: "flat", tilt: 0.153 },
  longing: { label: "想要", eyes: "sparkle", mouth: "oh", open: 0.42, nod: -0.124, blush: 0.73 },
  tearsOfJoy: { label: "感动", eyes: "laugh", mouth: "smile", blush: 1, tears: true },
  grumpy: { label: "不高兴", eyes: "bar", mouth: "sad", nod: 0.074 },
  dizzy: { label: "晕乎乎", eyes: "spiral", mouth: "oh", open: 0.42, tilt: 0.13 },
  guilty: { label: "心虚", eyes: "side", mouth: "smile", sweat: true, nod: 0.11, tilt: -0.08 },
  shocked: { label: "吓一跳", eyes: "tiny", mouth: "oh", open: 1, alert: true },
  sleepy: { label: "犯困", eyes: "bar", mouth: "oh", open: 0.44, tilt: -0.14, nod: 0.134 },
  brave: { label: "认真", eyes: "angry", mouth: "smile", nod: 0.075, alert: true },
  kiss: { label: "亲亲", eyes: "sleep", mouth: "pout", blush: 1, tilt: 0.12 },
  giggle: { label: "偷笑", eyes: "laugh", mouth: "tongue", tilt: -0.155, blush: 0.84 },
  squeeze: { label: "眯眼", eyes: "pinch", mouth: "joy", blush: 0.45 }
};
var movements = {
  idle: ["站好", 0],
  wave: ["挥爪", 2.9],
  hop: ["蹦跳", 2.42],
  sit: ["坐下", Infinity],
  walk: ["走一走", 5.2],
  bow: ["点头", 2.3],
  shake: ["摇头", 2.24],
  stretch: ["伸懒腰", 3.83],
  turn: ["转一圈", 2.95],
  sleep: ["打盹", Infinity],
  ...Object.fromEntries(Object.entries(repertoire).map(([id, [label, duration]]) => [id, [label, duration]])),
  present: ["抱礼物", 6.4]
};

// src/tracks.js
var controls = {
  headTilt: ["歪头", -40, 40],
  nod: ["点头", -35, 35],
  look: ["转头", -58, 58],
  leftArm: ["左爪", -25, 95],
  rightArm: ["右爪", -25, 95],
  spread: ["展开", -15, 90],
  leftEar: ["左耳", -38, 38],
  rightEar: ["右耳", -38, 38],
  tail: ["摆尾", -66, 66],
  yaw: ["转身", -360, 360],
  roll: ["倾斜", -30, 30],
  pitch: ["俯身", -38, 38],
  stride: ["迈步", -40, 40],
  sit: ["坐下", 0, 100],
  jump: ["跳高", 0, 110],
  x: ["左右", -210, 210],
  z: ["前后", -160, 160],
  open: ["开口", 0, 100],
  round: ["圆唇", 0, 100],
  blush: ["腮红", 0, 100]
};
var D = Math.PI / 180;
function validateMotion(input) {
  if (!input || typeof input !== "object") throw Error("动作需要 JSON 对象");
  const { version = 1, name, duration, keyframes, loop = false, base } = input;
  if (base !== void 0 && (typeof base !== "string" || !Object.hasOwn(movements, base)))
    throw Error("基础动作不存在");
  if (version !== 1 || typeof name !== "string" || !name.trim() || name.length > 80 || typeof loop !== "boolean")
    throw Error("请检查版本、名称或循环选项");
  if (!Number.isFinite(duration) || duration < 0.1 || duration > 180)
    throw Error("时长应在 0.1 到 180 秒之间");
  if (!Array.isArray(keyframes) || !keyframes.length || keyframes.length > 2e3)
    throw Error("需要 1 到 2000 个关键帧");
  let last = -1;
  const keys = keyframes.map((f) => {
    if (!f || !Number.isFinite(f.time) || f.time < 0 || f.time <= last || f.time > duration)
      throw Error("关键帧时间应递增且在时长内");
    last = f.time;
    const out = { time: f.time };
    for (const [key, value] of Object.entries(f)) {
      if (key === "time") continue;
      if (key === "expression" && typeof value === "string" && Object.hasOwn(expressions, value) || key === "ease" && ["smooth", "linear", "hold"].includes(value) || key === "sound" && typeof value === "string" && (Object.hasOwn(barks, value) || Object.hasOwn(effects, value)) || key === "event" && typeof value === "string" && value.length <= 120 || Object.hasOwn(controls, key) && Number.isFinite(value) && value >= controls[key][1] && value <= controls[key][2])
        out[key] = value;
      else throw Error("无效的关键帧字段 " + key);
    }
    return out;
  });
  return { version, name, duration, loop, base, keyframes: keys };
}
function sampleMotion(motion, t) {
  const result = {};
  for (const key of [...Object.keys(controls), "expression"]) {
    let prev, next;
    for (const f of motion.keyframes) {
      if (f[key] === void 0) continue;
      if (f.time <= t) prev = f;
      else {
        next = f;
        break;
      }
    }
    if (!prev && !next) continue;
    if (key === "expression") {
      if (prev) result.expression = prev.expression;
      continue;
    }
    if (!prev) prev = { time: 0, [key]: 0 };
    if (!next || prev.ease === "hold") {
      result[key] = prev[key];
      continue;
    }
    let a = clamp((t - prev.time) / (next.time - prev.time));
    if (prev.ease !== "linear") a = a * a * (3 - 2 * a);
    result[key] = prev[key] + a * (next[key] - prev[key]);
  }
  return result;
}
function applyFrame(p, f) {
  p.action = true;
  if (f.expression) Object.assign(p, expressions[f.expression]);
  for (const [src, to] of Object.entries({
    headTilt: "tilt",
    nod: "nod",
    look: "turn",
    yaw: "yaw",
    roll: "roll",
    pitch: "pitch",
    spread: "spread",
    tail: "tail",
    stride: "stride"
  })) {
    if (src in f) p[to] = f[src] * D;
  }
  if ("leftEar" in f || "rightEar" in f) p.ears = [(f.leftEar || 0) * D, (f.rightEar || 0) * D];
  for (const [i, key] of ["leftArm", "rightArm"].entries())
    if (key in f) {
      p.hand[i] = f[key] / 76;
      if (p.paws) p.paws[i] = null;
    }
  if ("sit" in f) {
    p.sit = f.sit / 100;
    p.offset.y = -0.246 * p.sit;
  }
  if ("x" in f) p.offset.x = f.x / 100;
  if ("z" in f) p.offset.z = f.z / 100;
  if ("jump" in f) p.offset.y += f.jump / 100;
  for (const key of ["open", "round", "blush"]) if (key in f) p[key] = f[key] / 100;
  return p;
}
function events(p) {
  const listeners = /* @__PURE__ */ new Map();
  p.on = (name, fn) => {
    if (!listeners.has(name)) listeners.set(name, /* @__PURE__ */ new Set());
    listeners.get(name).add(fn);
    return () => listeners.get(name)?.delete(fn);
  };
  p.emit = (type, detail = {}) => {
    for (const fn of [...listeners.get(type) || []]) fn({ actor: p, type, ...detail });
  };
  const dispose = p.dispose;
  p.dispose = () => {
    listeners.clear();
    dispose();
  };
}

// src/physics.js
import * as T5 from "three";
function colliders(p) {
  const balls = [];
  const add2 = (part, node, x, y, z, r, solid = false) => balls.push({ part, node, local: v(x, y, z), center: v(), base: r, radius: r, solid });
  const c = p.config;
  add2("head", p.head, 0, 0, 0, c.head[1] * 1.012, true);
  add2("torso", p.body, 0, 1.01, 0, c.body[2] * 1.035, true);
  add2("nose", p.head, 0, c.faceY, c.head[2] + 0.091, 0.087);
  for (const [i, s] of [-1, 1].entries()) {
    const side = s < 0 ? "left" : "right";
    add2(side + "Cheek", p.head, 0.491 * s, -0.153, 0.011, c.head[0] * 0.536, true);
    add2(side + "Hip", p.body, 0.31 * s, 0.635, 0, c.body[0] * 0.56, true);
    add2(
      side + "Ear",
      p.ears[i],
      s * (p.white ? 0.23 : 0.365),
      p.white ? 0.033 : -0.306,
      p.white ? 0.026 : 0.14,
      c.earSize[0]
    );
    add2(side + "Paw", p.arms[i], s * 0.191 * c.arms, -0.341 * c.arms, 0.037 * c.arms, 0.203 * c.arms);
    add2(side + "Foot", p.legs[i], 0, -0.136, 0.037, 0.327 * c.feet);
  }
  add2("tail", p.tail, 0, p.white ? 0.035 : 0.084, p.white ? -0.167 : -0.214, p.white ? 0.179 : 0.178);
  const scale = v();
  function update() {
    p.root.updateWorldMatrix(true, true);
    for (const b of balls) {
      b.center.copy(b.local).applyMatrix4(b.node.matrixWorld);
      scale.setFromMatrixScale(b.node.matrixWorld);
      b.radius = b.base * Math.cbrt(Math.abs(scale.x * scale.y * scale.z));
    }
  }
  update();
  return { balls, update };
}
function shift(p, delta) {
  const parent = p.root.parent;
  if (parent) {
    const target = p.root.getWorldPosition(v()).add(delta);
    p.root.position.copy(parent.worldToLocal(target));
  } else p.root.position.add(delta);
  for (const b of p.colliders.balls) b.center.add(delta);
  p.root.updateMatrixWorld();
}
function contactSolver() {
  let active = /* @__PURE__ */ new Map();
  return function solve(pets, { soft = false } = {}) {
    const contacts = /* @__PURE__ */ new Map();
    for (let i = 0; i < pets.length; i++)
      for (let j = i + 1; j < pets.length; j++) {
        const a = pets[i], b = pets[j];
        const key = a.root.uuid + b.root.uuid;
        const allow = typeof soft === "function" ? soft(a, b) : soft;
        let record = null;
        for (let pass = 0; pass < 4; pass++) {
          let depth = 0, normal = null;
          for (const u of a.colliders.balls)
            for (const w of b.colliders.balls) {
              const d = u.center.distanceTo(w.center);
              const overlap = u.radius + w.radius - d;
              if (pass === 0 && overlap > -5e-3 && (!record || record.depth < overlap))
                record = { part: u.part, otherPart: w.part, depth: overlap };
              if (!u.solid || !w.solid) continue;
              const pen = overlap - (allow ? 0.115 : 0.013);
              if (pen <= depth) continue;
              const dir = w.center.clone().sub(u.center);
              if (!a.grab?.carry && !b.grab?.carry) dir.y = 0;
              if (dir.lengthSq() < 1e-8) dir.x = 1;
              normal = dir.normalize();
              depth = pen;
            }
          if (!normal) break;
          const wa = a.grab?.carry ? 0.12 : b.grab?.carry ? 0.88 : 0.5;
          if (!pass) {
            const speed = normal.dot(a.velocity.clone().sub(b.velocity));
            if (speed > 0) {
              a.velocity.addScaledVector(normal, -speed * wa * 1.17);
              b.velocity.addScaledVector(normal, speed * (1 - wa) * 1.17);
            }
            if (!active.has(key) && !allow) {
              const impact = clamp(speed * 0.14, 0.12, 1);
              for (const p of [a, b]) {
                p.wobble -= impact * 1.08;
                p.reaction = impact > 0.37 ? "oh" : "wink";
                p.which = p === a ? 1 : -1;
                p.touched = p.now ?? 0;
              }
            }
          }
          const diff = normal.multiplyScalar(depth);
          shift(a, diff.clone().multiplyScalar(-wa));
          shift(b, diff.multiplyScalar(1 - wa));
        }
        if (record) {
          contacts.set(key, [a, b]);
          if (!active.has(key)) {
            a.emit("collision", { other: b, ...record });
            b.emit("collision", {
              other: a,
              part: record.otherPart,
              otherPart: record.part,
              depth: record.depth
            });
          }
        }
      }
    for (const [key, [a, b]] of active)
      if (!contacts.has(key)) {
        a.emit("separate", { other: b });
        b.emit("separate", { other: a });
      }
    active = contacts;
    return contacts.size;
  };
}
function debugBalls(scene) {
  const geo = new T5.SphereGeometry(1, 12, 9);
  const mats = [695450, 16139129].map(
    (color) => new T5.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.49, wireframe: true })
  );
  const group2 = new T5.Group();
  group2.visible = false;
  scene.add(group2);
  return {
    group: group2,
    update(pets) {
      if (!group2.visible) return;
      let i = 0;
      for (const p of pets)
        for (const b of p.colliders.balls) {
          let m = group2.children[i++];
          if (!m) {
            m = new T5.Mesh(geo, mats[Number(b.solid)]);
            m.renderOrder = 300;
            group2.add(m);
          }
          m.visible = true;
          m.position.copy(b.center);
          m.scale.setScalar(b.radius);
        }
      for (; i < group2.children.length; i++) group2.children[i].visible = false;
    },
    dispose() {
      group2.removeFromParent();
      geo.dispose();
      mats.forEach((m) => m.dispose());
    }
  };
}

// src/puppy.js
import * as T7 from "three";

// src/face.js
import * as T6 from "three";
function buildFace(pet, depth) {
  const face = pet.face = group(pet.head), c = pet.config, ink = pet.ink, k = c.mouthScale;
  face.name = "face";
  const fy = c.faceY;
  const z = (x, y) => depth(x, fy + y);
  const draw = (parent, path2, r, at = 0.038, mat = ink) => line(
    parent,
    mat,
    path2.map(([x, y]) => [x, fy + y, z(x, y) + at]),
    r
  );
  const highlight = new T6.MeshBasicMaterial({ color: 16776164 });
  const nose = ball(face, ink, 0, fy, z(0, 0) + 0.05, 0.093 * k, 0.073 * k, 0.064);
  nose.name = "nose";
  nose.geometry = deform((x, y, z2) => [x * (1 + 0.197 * y), y, z2], 44, 26);
  pet.stem = draw(
    face,
    [
      [0, 6e-3],
      [0, -0.08],
      [0, -0.171 * k]
    ],
    0.046 * k
  );
  pet.stem.name = "philtrum";
  pet.smile = group(face);
  pet.smile.name = "smile";
  const path = [
    [0, -0.146],
    [0.04, -0.188],
    [0.104, -0.213],
    [0.166, -0.218],
    [0.228, -0.206],
    [0.28, -0.164]
  ];
  draw(
    pet.smile,
    [
      ...path.slice(1).reverse().map(([x, y]) => [-x, y]),
      ...path
    ].map(([x, y]) => [x * k, y * k]),
    0.046 * k,
    0.046
  );
  pet.sad = group(face);
  pet.sad.name = "frown";
  draw(
    pet.sad,
    [
      [-0.263, -0.234],
      [-0.13, -0.193],
      [0, -0.162],
      [0.13, -0.193],
      [0.263, -0.234]
    ],
    0.05
  );
  pet.lips = { smile: pet.smile, sad: pet.sad };
  for (const [key, path2] of Object.entries({
    flat: [
      [-0.124, -0.183],
      [0, -0.18],
      [0.124, -0.183]
    ],
    pout: [
      [-0.06, -0.123],
      [0.036, -0.151],
      [-0.023, -0.185],
      [0.048, -0.221],
      [-0.06, -0.26]
    ],
    wobble: [
      [-0.212, -0.213],
      [-0.14, -0.176],
      [-0.068, -0.212],
      [0, -0.164],
      [0.078, -0.213],
      [0.146, -0.173],
      [0.213, -0.208]
    ]
  })) {
    const o = pet.lips[key] = group(face);
    o.name = "lip_" + key;
    draw(o, path2, 0.033);
  }
  const lick = pet.lick = group(face);
  lick.name = "lick";
  ball(lick, ink, 0.098, fy - 0.292, z(0.098, -0.292) + 0.032, 0.107, 0.13, 0.039);
  ball(lick, pet.tongue, 0.098, fy - 0.292, z(0.098, -0.292) + 0.061, 0.079, 0.102, 0.031);
  lick.rotation.x = -0.025;
  const rose = softMaterial(pet.uniforms, 14239569);
  const opening = pet.opening = group(face);
  opening.name = "jaw";
  const patch = deform((x, y, z2) => [x, y + 0.184 * x * x, z2], 44, 26);
  ball(opening, ink, 0, 0, 0, 1, 1, 0.036).geometry = patch;
  ball(opening, pet.inner, 0, 0.022, 0.024, 0.692, 0.666, 0.022).geometry = patch;
  ball(opening, pet.tongue, 0, -0.144, 0.043, 0.548, 0.375, 9e-3);
  pet.depth = z;
  pet.eyes = [];
  pet.tears = [];
  const water = softMaterial(pet.uniforms, 10017261, 0.26);
  water.emissive.set(5151930);
  for (const s of [-1, 1]) {
    const x = c.eyeGap * 0.5 * s, r = c.eyeSize;
    const eye = {};
    for (let type of [
      "dot",
      "sleep",
      "laugh",
      "pinch",
      "sad",
      "angry",
      "sparkle",
      "tiny",
      "heart",
      "bar",
      "spiral",
      "side"
    ]) {
      eye[type] = group(face);
      eye[type].name = (s > 0 ? "R_" : "L_") + type;
    }
    const dot = (node, scale = 1) => {
      const m2 = ball(
        node,
        pet.eyeMat,
        x,
        fy + 0.016,
        z(x, 0.016) + 0.034,
        r * scale,
        r * scale * 1.025,
        0.041
      );
      m2.rotation.y = s * 0.33;
      return m2;
    };
    dot(eye.dot);
    dot(eye.tiny, 0.61);
    dot(eye.side, 0.91).position.x = -0.043;
    draw(
      eye.side,
      [
        [x - 0.081, 0.144 + s * 0.046],
        [x + 0.064, 0.137 + s * 0.046]
      ],
      0.021
    );
    draw(
      eye.bar,
      [
        [x - 0.063, 9e-3],
        [x + 0.063, 0.012]
      ],
      0.032
    );
    draw(
      eye.spiral,
      Array.from({ length: 28 }, (_, i) => [
        x + 35e-4 * i * Math.cos(0.436 * i),
        0.016 + 35e-4 * i * Math.sin(0.436 * i)
      ]),
      0.016
    );
    const heart = group(eye.heart, x, fy + 0.013, z(x, 0.013) + 0.048);
    heart.rotation.y = s * 0.35;
    for (const dir of [-1, 1])
      ball(heart, rose, dir * 0.034, 0, 0, 0.059, 0.094, 0.033).rotation.z = -dir * 0.68;
    dot(eye.angry, 0.98);
    draw(
      eye.angry,
      [
        [0.092 * s, 0.113],
        [0.119 * s, 0.173]
      ],
      0.028
    );
    dot(eye.sparkle, 1.087);
    for (let [a, b, w] of [
      [0.022, 0.028, 0.028],
      [-0.032, -0.018, 0.014],
      [5e-3, -0.046, 9e-3]
    ]) {
      ball(eye.sparkle, highlight, x + a, fy + 0.016 + b, z(x + a, 0.016 + b) + 0.074, w, w, 7e-3);
    }
    draw(
      eye.pinch,
      [
        [x + 0.037 * s, 0.066],
        [x - 0.032 * s, 0.013],
        [x + 0.035 * s, -0.041]
      ],
      0.034
    );
    ball(eye.sleep, pet.eyeMat, x, fy + 0.016, z(x, 0.016) + 0.035, r * 1.02, r * 0.58, 0.041).rotation.y = s * 0.32;
    draw(
      eye.laugh,
      [
        [x - 0.061, 6e-3],
        [x - 0.031, 0.026],
        [x, 0.031],
        [x + 0.031, 0.026],
        [x + 0.061, 6e-3]
      ],
      0.032
    );
    draw(
      eye.sad,
      [
        [x - 0.048 * s, 0.037],
        [x - 0.016 * s, 2e-3],
        [x + 0.042 * s, -0.01]
      ],
      0.034
    );
    draw(
      eye.sad,
      [
        [x - 0.089 * s, 0.165],
        [x - 0.04 * s, 0.137],
        [x + 0.036 * s, 0.12]
      ],
      0.021
    );
    pet.eyes.push(eye);
    const tear = group(face);
    tear.name = s > 0 ? "R_tear" : "L_tear";
    ball(tear, water, 0, 0, 0, 0.046, 0.079, 0.034).geometry = deform(
      (x2, y, z2) => [x2 * (1 - 0.43 * y), y, z2],
      24,
      18
    );
    ball(tear, highlight, -0.016, -0.011, 0.031, 0.011, 0.019, 8e-3);
    pet.tears.push(tear);
  }
  const query = pet.query = group(face, pet.white ? 0.89 : 0.923, 0.718, pet.white ? 0.45 : 0.26);
  const m = softMaterial(pet.uniforms, 16764213);
  m.emissive.set(12943378);
  query.name = "question";
  line(
    query,
    m,
    [
      [-0.12, 0.143, 0],
      [-0.069, 0.213, 0],
      [0.034, 0.229, 0],
      [0.127, 0.167, 0],
      [0.137, 0.076, 0],
      [0.028, -0.012, 0],
      [0, -0.096, 0]
    ],
    0.042
  );
  ball(query, m, 0, -0.227, 0, 0.054, 0.054, 0.054);
  const alert = pet.alert = group(face, 0.67, 0.99, 0.46);
  alert.name = "alert";
  for (const s of [-1, 0, 1])
    line(
      alert,
      m,
      [
        [s * 0.094, 0.04, 0],
        [s * 0.174, 0.205 - 0.049 * Math.abs(s), 0]
      ],
      0.034
    );
  const drop = pet.drop = group(face, 0.62, 0, 0.74);
  drop.name = "sweat";
  ball(drop, water, 0, 0, 0, 0.054, 0.102, 0.042).geometry = deform(
    (x, y, z2) => [x * (1 - 0.5 * y), y, z2],
    24,
    18
  );
  ball(drop, highlight, -0.018, -0.03, 0.045, 0.014, 0.019, 0.01);
  pet.extras = [alert, drop, lick, ...Object.values(pet.lips)];
  pet.hit(face, "face");
}
function expression(p, eyes = "dot", mouth = "smile", wink = 0, blink = 0, extra = {}) {
  const t = extra.time || 0, fy = p.config.faceY;
  for (const [i, eye] of p.eyes.entries()) {
    const s = i ? 1 : -1;
    for (const key in eye) eye[key].visible = key === (wink === s ? "sleep" : eyes);
    for (const key of ["dot", "sparkle", "angry", "tiny", "side", "heart"]) {
      eye[key].scale.y = 1 - clamp(blink) * 0.88;
      eye[key].position.y = (fy + 0.016) * (1 - eye[key].scale.y);
    }
    const tear = p.tears[i], u = (t * 1.38 + i * 0.44) % 1;
    tear.visible = !!extra.tears || !!extra.pool;
    if (extra.pool) {
      const x = s * (p.config.eyeGap * 0.5 + 0.083), y = -0.039;
      tear.position.set(x, fy + y, p.depth(x, y) + 0.043);
      const k = extra.pool * (1 + 0.065 * Math.sin(6 * t));
      tear.scale.set(k * 1.12, k * 0.707, k);
    } else if (tear.visible) {
      const x = s * (p.config.eyeGap / 2 + 0.035 + u * 0.116), y = -0.058 - 0.371 * u * u;
      tear.position.set(x, fy + y, p.depth(x, y) + 0.058);
      tear.scale.setScalar(Math.sin(Math.PI * u) ** 0.46);
    }
  }
  p.query.visible = !!extra.question;
  p.query.rotation.z = -0.27 + 0.138 * Math.cos(6 * t);
  p.query.position.y = (p.white ? 1.107 : 0.738) + 0.059 * Math.cos(5 * t);
  const open = clamp(extra.open ?? ({ joy: 0.73, wide: 1, oh: 0.86, sob: 0.81 }[mouth] || 0));
  const round = clamp(extra.round ?? (mouth === "oh" || mouth === "sob" ? 1 : 0));
  p.alert.visible = !!extra.alert;
  p.alert.position.y = 1 + 0.055 * Math.sin(t * 9);
  p.drop.visible = !!extra.sweat;
  p.drop.position.y = 0.192 - 0.25 * (t * 0.9 % 1);
  p.drop.scale.setScalar(0.9 + 0.14 * Math.cos(6 * t));
  p.lick.visible = mouth === "tongue" && open < 0.035;
  p.lick.position.y = 0.016 * Math.sin(t * 7.3);
  const style = Object.hasOwn(p.lips, mouth) ? mouth : "smile";
  for (const [key, mesh] of Object.entries(p.lips)) mesh.visible = key === style && round < 0.54;
  p.opening.visible = open > 0.035;
  if (p.opening.visible) {
    const k = p.config.mouthScale;
    const h = (0.032 + open * 0.127 + round * 0.035) * k;
    const y = (-0.178 - h * 0.79 + round * 0.012) * k;
    p.opening.position.set(0, fy + y, p.depth(0, y) + 0.031);
    p.opening.rotation.x = -Math.atan((p.depth(0, y - 0.02) - p.depth(0, y + 0.02)) / 0.04);
    p.opening.scale.set((0.143 + 0.077 * open - 0.061 * round) * k, h, 1);
  }
}

// src/puppy.js
function proxy(parent, g) {
  const mesh = add(parent, new T7.Mesh(g, new T7.MeshBasicMaterial({ visible: false })));
  mesh.proxy = true;
  return mesh;
}
function collar(pet) {
  const mesh = group(pet.body, 0, 1.386, 0);
  const mat = softMaterial(pet.uniforms, 13243940, 0.87);
  if (typeof document !== "undefined") {
    const tex = document.createElement("canvas");
    tex.width = 1024;
    tex.height = 128;
    const ctx = tex.getContext("2d");
    const grd = ctx.createLinearGradient(0, 0, 0, 128);
    for (let [a, c] of [
      [0, "#911622"],
      [0.06, "#c62032"],
      [0.16, "#d72a3a"],
      [0.49, "#d52534"],
      [0.89, "#c31726"],
      [1, "#8c1119"]
    ])
      grd.addColorStop(a, c);
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, 1024, 128);
    for (let y = 0; y < 128; y += 4)
      for (let x = 0; x < 1024; x += 4) {
        ctx.fillStyle = (x + y) % 8 ? "#ffb9a316" : "#6610111f";
        ctx.fillRect(x, y, 2, 3);
      }
    for (let y of [13, 115]) {
      ctx.lineCap = "round";
      ctx.setLineDash([9, 7]);
      ctx.lineWidth = 3.2;
      for (let k of [1, 0]) {
        ctx.beginPath();
        ctx.moveTo(0, y + k * 2);
        ctx.lineTo(1024, y + k * 2);
        ctx.strokeStyle = k ? "#860d2288" : "#ff968478";
        ctx.stroke();
      }
    }
    const map = new T7.CanvasTexture(tex);
    map.wrapS = T7.RepeatWrapping;
    map.repeat.x = 3;
    map.colorSpace = T7.SRGBColorSpace;
    map.anisotropy = 4;
    mat.color.set(16777215);
    mat.map = map;
  }
  const pos = [], uv = [], ind = [];
  const section = [
    [0.71, -0.072, 0],
    [0.737, -0.088, 0],
    [0.76, -0.082, 0.035],
    [0.766, -0.064, 0.12],
    [0.766, 0.065, 0.88],
    [0.76, 0.082, 0.965],
    [0.747, 0.088, 1],
    [0.707, 0.076, 1],
    [0.69, 0, 1],
    [0.71, -0.072, 0]
  ];
  const m = section.length;
  for (let i = 0; i <= 144; i++) {
    const a = i * pi / 72;
    for (let j = 0; j < m; j++) {
      const [r, y, t] = section[j], idx = i * m + j;
      pos.push(r * 1.048 * Math.sin(a), y * 0.688 + 0.021 * Math.sin(a) ** 2, r * 0.927 * Math.cos(a));
      uv.push(i / 144, t);
      if (i * j > 0) ind.push(idx - m - 1, idx - 1, idx, idx - m - 1, idx, idx - m);
    }
  }
  const g = new T7.BufferGeometry();
  g.setAttribute("position", new T7.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new T7.Float32BufferAttribute(uv, 2));
  g.setIndex(ind);
  g.computeVertexNormals();
  pet.hit(add(mesh, new T7.Mesh(g, mat)), "collar");
  return mesh;
}
function palmPads(pet, joint, side) {
  const size = pet.config.arms;
  const hand = group(joint, side * 0.191 * size, -0.341 * size, 0.037 * size);
  hand.rotation.x = 1.71;
  hand.scale.setScalar(size);
  function cushion(u, v2, rx, ry, rz, roll = 0) {
    const dir = new T7.Vector3(u, v2, Math.sqrt(0.198 ** 2 - u * u - v2 * v2)).normalize();
    const pad = ball(hand, pet.pad, 0, 0, 0, rx, ry, rz);
    pad.position.copy(dir).multiplyScalar(0.191);
    pad.quaternion.setFromUnitVectors(new T7.Vector3(0, 0, 1), dir);
    pad.rotateZ(roll);
  }
  for (const s of [-1, 0, 1]) cushion(0.078 * s, 0.079 - 0.028 * s * s, 0.032, 0.04, 0.024, -s * 0.36);
  cushion(0, -0.039, 0.08, 0.061, 0.027);
  for (const s of [-1, 1]) cushion(0.036 * s, -0.058, 0.049, 0.037, 0.019);
  return hand;
}
function solePads(pet, parent, scale, x, y, z) {
  const hand = group(parent, x, y, z);
  hand.rotation.x = pi * 0.5;
  hand.scale.setScalar(scale);
  const material = pet.pad;
  for (let s of [-1, 0, 1]) {
    const toe = ball(
      hand,
      material,
      s * 0.122,
      0.129 - 0.048 * s * s,
      -0.01 - 7e-3 * Math.abs(s),
      0.051,
      0.064,
      0.037
    );
    toe.rotation.z = -s * 0.36;
  }
  ball(hand, material, 0, -0.054, 0, 0.132, 0.101, 0.039);
  for (let s of [-1, 1]) ball(hand, material, s * 0.061, -0.077, 2e-3, 0.075, 0.061, 0.025);
}
function sculptHead(pet) {
  const { white, config: c, head } = pet;
  const [rx, ry, rz] = c.head;
  const f = (t) => headProfile(t, white);
  const surface2 = deform(
    (x, y, z) => {
      return [x * rx * f(y), y * ry, z * rz * muzzle(y)];
    },
    56,
    40
  );
  const depth = (x, y) => {
    const t = y / ry;
    return rz * muzzle(t) * Math.sqrt(Math.max(3e-3, 1 - t * t - (x / (f(t) * rx)) ** 2));
  };
  pet.hit(proxy(head, surface2), "head");
  buildFace(pet, depth);
}
function ear(pet, s) {
  const c = pet.config;
  const [x0, y0, z0] = c.earOrigin;
  const [w, h, d] = c.earSize;
  const joint = group(pet.head, s * x0, y0, z0);
  const mirror = group(joint);
  mirror.scale.x = s;
  const shape = pet.white ? deform((x, y, z) => [
    0.223 + w * pow(x, 0.88) * (1 + 0.054 * y) + 0.077 * y,
    0.034 + h * pow(y, 0.875) + 0.022 * x,
    d * z - 0.052 * x + 0.027 * y - 0.067 * Math.max(z, 0) * Math.exp(-5 * (x * x + y * y))
  ]) : deform((x, y, z) => {
    const k = (1 - y) * 0.5;
    return [
      0.018 + 0.398 * Math.sin(k * 1.93) + x * w * (0.97 + 0.17 * k),
      0.113 - 0.876 * k + 0.028 * x + (h - 0.256) * y,
      d * z * (0.9 + 0.13 * k) + 0.225 * k
    ];
  });
  pet.hit(plush(pet, mirror, shape, "ear", c.fur * 0.94, 14e3), "ear", s);
  return joint;
}
function arm(pet, s) {
  const joint = group(pet.body, shoulderX * s, shoulderY, 0.145);
  const hand = group(joint);
  hand.scale.set(s, 1, 1).multiplyScalar(pet.config.arms);
  const shape = deform((x, y, z) => [
    0.136 - 0.083 * y + 0.224 * x * (1 - 0.095 * y),
    0.352 * pow(y, 0.82) - 0.194,
    0.236 * z - 0.062 * y
  ]);
  proxy(hand, shape);
  pet.palms.push(palmPads(pet, joint, s));
  pet.hit(joint, "arm", s);
  return joint;
}
function shoulder(pet, side) {
  const bone = group(pet.body, shoulderX * side, shoulderY, 0.145);
  bone.rotation.z = side * bindAngle * 0.5;
  return bone;
}
function foot(pet, s) {
  const hip = group(pet.body, hipX * s, 0.553, 0.084);
  const shape = deform((x, y, z) => [
    0.308 * pow(x, 0.921) * (1 - 0.08 * y),
    0.396 * pow(y, 0.81) - 0.123,
    0.361 * pow(z, 0.91) + 0.05 - 0.062 * y
  ]);
  const leg = group(hip);
  proxy(leg, shape);
  leg.scale.setScalar(pet.config.feet);
  solePads(pet, leg, 1.025, 0, -0.509, 0.066);
  pet.hit(leg, "foot", s);
  return hip;
}
function createPuppy(kind = "white", overrides = {}) {
  if (!Object.hasOwn(characters, kind)) throw Error("Unknown character " + kind);
  const white = kind === "white";
  const config = { ...characters[kind], ...overrides };
  const pet = {
    kind,
    white,
    config,
    targets: [],
    palms: [],
    coats: [],
    uniforms: {
      grab: { value: v() },
      pull: { value: v() },
      breeze: { value: v() },
      headCenter: { value: v(0, config.headY, 0) },
      palmNormals: { value: [v(0, -1, 0), v(0, -1, 0)] },
      pawCenters: { value: [v(-0.88, 0.71, 0.19), v(0.88, 0.71, 0.19)] },
      footCenters: { value: [v(-hipX, 0.32, 0.13), v(hipX, 0.32, 0.13)] },
      pixels: { value: 2e-3 },
      snow: { value: white ? 1 : 0 },
      blush: { value: 0 },
      baseTint: { value: new T7.Color(config.coat).convertLinearToSRGB() },
      warmth: { value: 1 }
    },
    hit(obj, part, side = 0) {
      obj.traverse((m) => {
        if (!m.isMesh || m.material.defines?.FIBER) return;
        m.userData = { part, side };
        m.ownerPuppy = this;
        this.targets.push(m);
      });
    }
  };
  const mat = (...args) => softMaterial(pet.uniforms, ...args);
  pet.ink = mat(config.ink, 0.95);
  pet.eyeMat = mat(config.ink, 0.81);
  pet.inner = mat(5707817);
  pet.tongue = mat(14903157);
  pet.pad = mat(config.pad, 0.84);
  pet.pad.emissive.set(14046083).multiplyScalar(0.095);
  pet.root = new T7.Group();
  pet.root.position.y = 1.46;
  pet.body = group(pet.root, 0, -1.46, 0);
  const [rx, ry, rz] = config.body;
  const core = proxy(
    pet.body,
    deform((x, y, z) => [x * rx, 1.01 + y * ry, z * rz])
  );
  pet.hit(core, "body");
  pet.neck = group(pet.body, 0, 1.43, 0);
  pet.head = group(pet.neck, 0, config.headY - 1.43, 0);
  sculptHead(pet);
  pet.ears = [ear(pet, -1), ear(pet, 1)];
  pet.arms = [arm(pet, -1), arm(pet, 1)];
  pet.legs = [foot(pet, -1), foot(pet, 1)];
  pet.shoulders = [-1, 1].map((side) => shoulder(pet, side));
  pet.forearms = [-1, 1].map((side) => group(pet.body, side * 1.033, shoulderY, 0.164));
  pet.thighs = [-1, 1].map((side) => group(pet.body, 0.351 * side, 0.69, 0.061));
  pet.skin = plush(pet, pet.body, skinRig(pet), "skin", config.fur, 14500);
  if (!white) pet.collar = collar(pet);
  const tail = pet.tail = group(pet.body, 0, 0.61, white ? -0.566 : -0.606);
  const geometry = white ? deform((x, y, z) => [0.164 * x, 0.153 * y + 0.035, 0.183 * z - 0.167], 40, 30) : forkedTail();
  pet.hit(plush(pet, tail, geometry, "tail", config.fur * (white ? 1 : 0.77), 15300), "tail");
  pet.joints = {
    root: pet.root,
    body: pet.body,
    head: pet.head,
    neck: pet.neck,
    tail,
    leftEar: pet.ears[0],
    rightEar: pet.ears[1],
    leftPalm: pet.palms[0],
    rightPalm: pet.palms[1],
    leftArm: pet.arms[0],
    rightArm: pet.arms[1],
    leftShoulder: pet.shoulders[0],
    rightShoulder: pet.shoulders[1],
    leftForearm: pet.forearms[0],
    rightForearm: pet.forearms[1],
    leftThigh: pet.thighs[0],
    rightThigh: pet.thighs[1],
    leftLeg: pet.legs[0],
    rightLeg: pet.legs[1]
  };
  for (const [name, node] of Object.entries(pet.joints)) node.name = name;
  pet.root.name = kind;
  if (pet.collar) pet.collar.name = "collar";
  expression(pet);
  pet.dispose = () => {
    pet.skeleton.dispose();
    pet.root.removeFromParent();
    const resources = /* @__PURE__ */ new Set();
    pet.root.traverse((o) => {
      if (o.isMesh) {
        resources.add(o.geometry);
        resources.add(o.material);
        if (o.material.map) resources.add(o.material.map);
      }
    });
    resources.forEach((resource) => resource.dispose());
  };
  return pet;
}

// src/palms.js
import { Euler, Quaternion, Vector3 as Vector34 } from "three";
var half = Math.PI / 2;
var frame = (yaw, pitch = 0, roll = 0) => new Quaternion().setFromEuler(new Euler(pitch, yaw, roll, "YXZ"));
function contact(p, pose, side, aim, other, center) {
  if (aim.face) {
    return frame(-side * (Math.PI - 0.34), 0.025, -side * 0.12).premultiply(p.neck.quaternion);
  }
  switch (aim.palm) {
    case "meet":
      return frame(side * half).premultiply(p.root.quaternion.clone().invert());
    case "hold":
      return frame(side * half, 0, side * 0.76).premultiply(p.root.quaternion.clone().invert());
    case "together":
      return frame(-side * half);
    case "hug":
    case "pat": {
      const head = aim.palm === "pat";
      if (!other?.root) return frame(head ? side * half : -side * half);
      const target = (head ? other.uniforms.headCenter.value.clone() : new Vector34(0, 1, 0)).add(other.body.position).multiply(other.root.scale).applyQuaternion(other.root.quaternion).add(other.root.position).sub(p.root.position).applyQuaternion(p.root.quaternion.clone().invert()).divide(p.root.scale).sub(p.body.position).sub(center).normalize();
      return frame(
        Math.atan2(target.x, target.z),
        -Math.asin(clamp(target.y, -1, 1)),
        head ? 0 : -side * 0.27
      );
    }
    case "chest":
      return frame(-side * 2.96, 0.015, -side * 0.86);
    case "ear":
      return frame(-side * 1.81, 0.125);
    case "cuddle":
      return frame(-side * 1.78, 0.08, -side * 0.39);
    case "kiss":
      return frame(-side * (2.8 - 2.64 * pose.releaseKiss), -0.68 * pose.releaseKiss);
    case "show":
      return frame(side * 0.072, -0.02, -side * clamp((Math.abs(aim.x) - 0.78) * 0.73, -0.39, 0.38));
    case "down":
      return frame(0, 1.47);
    default:
      if (aim.y > 1.57) return frame(-side * 1.71, -0.09);
      if (Math.abs(aim.x) < 0.61) return frame(-side * 2.4, 0.35);
      return frame(side * 1.08, 1.27);
  }
}
function orientPalm(p, pose, i, side, previousArm, aim, raised, knee, dt, other, center) {
  const node = p.palms[i];
  const bodyFrame = previousArm.clone().multiply(node.quaternion);
  const idle = frame(-side * 0.29, 1.71);
  const lift = smooth(0.25, 0.96, raised + (pose.reach || 0) * 0.46);
  idle.slerp(frame(0.102 * side, 0, -side * 0.22), lift);
  if (pose.gift) idle.slerp(frame(-side * half), clamp(pose.gift));
  if (knee > 0) idle.slerp(frame(-side * 0.73, 1.27), clamp(knee));
  if (aim?.mix) idle.slerp(contact(p, pose, side, aim, other, center), clamp(aim.mix));
  const angle = bodyFrame.angleTo(idle);
  bodyFrame.rotateTowards(idle, Math.min(11.5 * dt, angle * (1 - Math.exp(-18 * dt))));
  p.uniforms.palmNormals.value[i].set(0, 0, 1).applyQuaternion(bodyFrame);
  node.quaternion.copy(p.arms[i].quaternion).invert().multiply(bodyFrame).normalize();
}

// src/motion.js
import * as T8 from "three";
function foley(p, name, gain, rate = 1) {
  p.emit?.("sound", { name, gain, rate });
}
var Q = T8.Quaternion;
var Y = v(0, 1, 0);
var tmp = v();
var rot = new Q();
var eased = (f, dt) => 1 - Math.exp(-f * dt);
var sin5 = Math.sin;
function prepare(p) {
  const s = Math.sign(p.root.position.x) || 1;
  Object.assign(p, {
    s,
    home: p.root.position.clone(),
    velocity: v(),
    spin: v(),
    phase: p.white ? 2.3 : 0.1,
    rest: new Q().setFromAxisAngle(Y, -Math.sign(p.root.position.x) * 0.144),
    goal: new Q(),
    hitTime: -10,
    reaction: "",
    touched: -10,
    freeAt: -10,
    lastNoise: -10,
    squash: 0,
    wobble: 0,
    impact: 0,
    lastLook: 0
  });
  p.root.quaternion.copy(p.rest);
  p.groundY = 1.46;
}
function support(p) {
  const n = tmp.copy(Y).applyQuaternion(rot.copy(p.root.quaternion).invert());
  const x = Math.abs(n.x), y = n.y, z = n.z;
  const skull = 0.948 - 0.69 * y;
  const feet = 0.336 + 1.1 * y + 0.422 * x - 0.064 * z;
  const ears = p.white ? 0.386 - 1.26 * y + 0.991 * x : 0.25 - 1 * y + 1.136 * x;
  const arm2 = 0.232 + 0.733 * y + 0.97 * x - 0.048 * z;
  const tail = p.white ? 0.176 + 0.84 * y + 0.66 * z : 0.165 + 0.61 * y + 0.932 * z;
  return Math.max(feet, skull, ears, arm2, tail, 0.735 + 0.47 * y) + 0.024;
}
function spring(p, to, dt, k, drag) {
  const pos = p.root.position;
  p.velocity.addScaledVector(tmp.subVectors(to, pos), dt * k);
  p.velocity.multiplyScalar(Math.exp(-drag * dt));
  pos.addScaledVector(p.velocity, dt);
}
function beginGrab(hit, point, now) {
  const p = hit.object.ownerPuppy;
  const { part, side } = hit.object.userData;
  let anchor = p.root.worldToLocal(hit.point.clone());
  let area = part;
  if (part === "body" && anchor.y < -0.87) area = "foot";
  const s = side || Math.sign(anchor.x) || 1;
  const g = p.grab = {
    area,
    side: s,
    anchor,
    point: point.clone(),
    start: point.clone(),
    startTime: now,
    delta: v(),
    velocity: v(),
    last: now,
    travel: 0,
    carry: false,
    hang: 0,
    base: p.root.position.clone(),
    facing: p.root.quaternion.clone(),
    swipe: 0
  };
  p.velocity.setScalar(0);
  p.spin.setScalar(0);
  p.reaction = area === "collar" || area === "tail" || area === "foot" ? "oh" : area === "ear" ? "wink" : area === "face" && Math.abs(anchor.x) < 0.13 ? "oh" : area === "arm" ? "wave" : area === "body" ? "joy" : "pinch";
  p.touched = now;
  p.which = s;
  foley(p, area === "collar" ? "jingle" : "press", 0.165);
  p.emit?.("grab", { part: g.area, side: s });
  return g;
}
function moveGrab(p, point, now) {
  const g = p.grab;
  const dt = clamp(now - g.last, 9e-3, 0.12);
  const step = point.clone().sub(g.point);
  g.velocity.lerp(step.clone().divideScalar(dt).clampLength(0, 10), 0.49);
  g.point.copy(point);
  g.last = now;
  g.delta.subVectors(point, g.start);
  g.travel += step.length();
  p.touched = now;
  const face = g.area === "head" || g.area === "face";
  const distance = g.delta.length();
  if (!g.carry && (distance > (face ? 0.53 : g.area === "collar" ? 0.135 : 0.235) || g.delta.y > (face ? 0.31 : 0.155))) {
    g.carry = true;
    foley(p, g.area === "arm" ? "woof" : "hushed", 0.24);
  }
  if (g.carry) return;
  g.swipe += step.length();
  if (g.swipe > 0.15 && now - p.lastNoise > 0.182) {
    g.swipe = 0;
    p.lastNoise = now;
    foley(p, g.area === "collar" ? "fabric" : "press", 0.09, p.white ? 1.38 : 1.08);
    if (g.area === "head" || g.area === "face")
      p.reaction = g.travel > 0.7 ? "laugh" : Math.abs(g.anchor.x) > 0.36 ? "wink" : "pinch";
  }
}
function release(p, now) {
  const g = p.grab;
  if (!g) return;
  p.freeAt = now;
  p.touched = now;
  if (g.carry) {
    const speed = g.velocity.multiplyScalar(clamp(1 - (now - g.last) * 9)).clampLength(0, 6);
    p.velocity.copy(speed).multiplyScalar(0.58);
    p.spin.crossVectors(g.anchor.clone().applyQuaternion(p.root.quaternion), speed).multiplyScalar(0.84).clampLength(0, 5.5);
    p.reaction = "oh";
    foley(p, "whoosh", 0.17, p.white ? 1.15 : 0.95);
  } else {
    p.spin.setScalar(0);
    p.velocity.setScalar(0);
    p.freeAt = -10;
    p.wobble = -0.45;
    if (g.travel < 0.12) {
      foley(p, g.area === "face" || g.area === "tail" ? "woof" : "pop", 0.217);
      if (g.area === "head") p.reaction = Math.abs(g.anchor.x) < 0.235 ? "laugh" : "wink";
      if (g.area === "body") p.reaction = "joy";
    } else foley(p, "whoosh", 0.118, 1.1);
  }
  p.grab = null;
  p.emit?.("release", { part: g.area, carried: g.carry });
  if (g.travel < 0.12) {
    p.emit?.("click", { part: g.area });
    p.emit?.("pet:" + g.area, { side: g.side });
  }
}
function hold(p, g, dt, now) {
  const root = p.root;
  const height = g.delta.y;
  const sidePull = Math.hypot(g.delta.x, g.delta.z);
  const sway = g.velocity.clone().multiplyScalar(clamp(1 - (now - g.last) * 6));
  const hang = clamp(Math.max(height, sidePull * 0.72) * 1.9);
  g.hang += (hang - g.hang) * eased(10, dt);
  let lever = g.anchor.clone();
  if (g.area === "collar") lever.set(lever.x * 0.52, 1, 0.074 * lever.z);
  if (g.area === "head" || g.area === "face") {
    lever.z *= 0.36;
    lever.y = Math.max(0.73, lever.y);
  }
  if (g.area === "body") lever.set(lever.x * 0.56, 0.62, lever.z * 0.23);
  if (g.area === "arm") lever.y *= 0.23;
  lever.normalize().applyQuaternion(g.facing);
  const up = v(0.094 * sway.x, 1, 0.094 * sway.z).normalize();
  const q = new Q().setFromUnitVectors(lever, up).multiply(g.facing);
  p.goal.copy(g.facing).slerp(q, g.hang);
  root.quaternion.slerp(p.goal, eased(9, dt));
  const offset = g.anchor.clone().applyQuaternion(root.quaternion);
  const goal = g.point.clone().sub(offset);
  const stretch2 = g.area === "collar" ? 0.206 : g.area === "ear" ? 0.18 : 0.107;
  goal.y -= stretch2 * g.hang;
  goal.x = clamp(goal.x, -4, 4);
  goal.z = clamp(goal.z, -3, 3);
  goal.y = clamp(goal.y, support(p), 5);
  spring(p, goal, dt, 440, 29);
  root.position.y = Math.max(root.position.y, support(p) - 0.023);
}
function physics(p, dt, t, pose) {
  const root = p.root, pos = root.position;
  const g = p.grab;
  const age = t - p.freeAt;
  const loose = !g && age < 0.54;
  if (g?.carry) {
    hold(p, g, dt, t);
  } else if (loose) {
    p.spin.multiplyScalar(Math.exp(-1.65 * dt));
    if (p.spin.length() > 0.01)
      root.quaternion.premultiply(rot.setFromAxisAngle(tmp.copy(p.spin).normalize(), dt * p.spin.length()));
    p.velocity.y -= 16.5 * dt;
    pos.addScaledVector(p.velocity, dt);
    const ground = support(p);
    if (pos.y < ground) {
      pos.y = ground;
      if (p.velocity.y < -0.97) {
        p.impact = clamp(-p.velocity.y * 0.21);
        if (t - p.hitTime > 0.17) {
          foley(p, "bounce", 0.195 * p.impact, p.white ? 1.15 : 0.94);
          p.emit?.("land", { speed: -p.velocity.y });
          p.hitTime = t;
          p.wobble = -1.25 * p.impact;
        }
      }
      p.velocity.y = Math.max(0, -p.velocity.y * 0.286);
      p.velocity.x *= 0.86;
      p.velocity.z *= 0.86;
      p.spin.multiplyScalar(0.88);
    }
    pos.x = clamp(pos.x, -4, 4);
    pos.z = clamp(pos.z, -3, 3);
  } else {
    const home = p.home.clone().add(pose.offset);
    const q = new Q().setFromEuler(new T8.Euler(pose.pitch, pose.yaw, pose.roll)).multiply(p.rest);
    if (g) {
      home.addScaledVector(g.delta, 0.105);
      const delta = g.delta.clone().applyQuaternion(rot.copy(p.rest).invert());
      q.premultiply(new Q().setFromEuler(new T8.Euler(-delta.y * 0.22, delta.x * 0.37, -delta.x * 0.29)));
    }
    root.quaternion.slerp(q, eased(age < 1 ? 6.8 : 18, dt));
    spring(p, home, dt, age < 1.54 ? 107 : 433, age < 1.54 ? 14.9 : 32);
    if (age < 1.5 || pose.tumble) pos.y = Math.max(pos.y, support(p) - 0.022);
  }
  if (pose.tumble) pos.y = support(p);
  p.groundY = support(p);
  p.wobble += (-p.squash * 228 - p.wobble * 14) * dt;
  p.squash += p.wobble * dt;
  const k = p.squash + pose.stretch;
  root.scale.set(1 - k * 0.55, 1 + k, 1 - k * 0.55);
}
function connect(node, start, end) {
  const axis = end.clone().sub(start);
  node.position.lerpVectors(start, end, 0.5);
  node.scale.y = (axis.length() + 0.282) / 0.64;
  node.quaternion.setFromUnitVectors(Y, axis.normalize());
}
function animate(p, other, pose, t, dt, pointer) {
  const g = p.grab, s = p.s;
  const age = t - p.touched, free = t - p.freeAt;
  const busy = g?.carry || free < 0.86;
  const drive = busy ? 1 : 0;
  const phase = p.phase;
  const idle = sin5(t * 2.54 + phase);
  const tick = t + phase;
  const blink = Math.max(0, 1 - Math.abs((tick + Math.sin(t * 0.38) * 0.38) % 4.18 - 3.52) / 0.107);
  const gaze = pointer?.gaze?.get(p);
  const focus = gaze ? 1 : pointer ? clamp(1 - (t - pointer.time) * 0.26) : 0;
  const interest = other.grab?.carry ? 1 : 0;
  const ease = eased(6, dt);
  let eyes = pose.eyes, mouth = pose.mouth, wink = pose.wink || 0;
  let turn = -s * interest * 0.35 + (gaze?.turn ?? focus * (pointer?.x || 0) * 0.13);
  let tilt = gaze?.nod ?? focus * (pointer?.y || 0) * -0.1;
  let roll = s * 0.031 + sin5(t * 1.37 + phase) * 0.019 + interest * s * 0.123;
  let joy = pose.blush, wave = 0;
  if (interest > 0.2 && t - other.grab.startTime < 0.64) mouth = "oh";
  if (g || !pose.action && age < 0.71) {
    joy = 1;
    const r = p.reaction;
    if (r === "joy") {
      mouth = "joy";
      eyes = "laugh";
    }
    if (r === "laugh") {
      mouth = "joy";
      eyes = "pinch";
    }
    if (r === "pinch") eyes = "pinch";
    if (r === "wink") wink = p.which;
    if (r === "oh") mouth = "oh";
    if (r === "wave") {
      wave = 1;
      mouth = "joy";
    }
    if (g && !g.carry) {
      const delta = g.delta.clone().applyQuaternion(rot.copy(p.rest).invert());
      const face = g.area === "head" || g.area === "face" || g.area === "ear";
      if (face) {
        roll += p.which * 0.112 - delta.x * 0.39;
        tilt -= delta.y * 0.32;
        turn += delta.x * 0.29;
      }
    }
  }
  if (busy) {
    joy = 0.19;
    mouth = g?.area === "arm" ? "joy" : "oh";
    eyes = t - p.hitTime < 0.21 ? "pinch" : "dot";
    turn = 0;
    tilt = 0;
    roll = 0;
  } else if (free < 1.37) {
    eyes = "sad";
    mouth = "sad";
  } else if (free < 1.92) {
    eyes = "laugh";
    mouth = "joy";
  } else if (!g && !pose.action && p.emotion === "smile" && t - Math.max(p.touched, p.lastLook) > 30) {
    eyes = "sleep";
    tilt = 0.16;
    roll = s * 0.13;
  }
  if (focus > 0.05 || pose.action || interest) p.lastLook = t;
  if (pose.action && !g) {
    turn = tilt = 0;
    roll = 0;
  }
  expression(p, eyes, mouth, wink, blink, { ...pose, time: t });
  const steps2 = Math.max(1, Math.ceil(dt * 110));
  for (let i = 0; i < steps2; i++) physics(p, dt / steps2, t, pose);
  const spring2 = eased(13, dt);
  if (busy || pose.stepPhase == null || pose.sit) p.steps = null;
  const blend = (x, y) => x + (y - x) * spring2;
  p.neck.position.y = 1.43 + idle * 0.014;
  p.neck.rotation.set(
    blend(
      p.neck.rotation.x,
      tilt + pose.nod + 0.015 * sin5(2 * t + phase) + clamp(p.velocity.y * 0.028, -0.12, 0.12)
    ),
    blend(p.neck.rotation.y, turn + pose.turn),
    blend(p.neck.rotation.z, roll + pose.tilt)
  );
  p.wagPhase = (p.wagPhase ?? phase) + dt * (5.6 + 8.4 * smooth(0.16, 0.58, joy));
  const wag = sin5(p.wagPhase) * (0.31 + joy * 0.32) * (1 - drive * 0.83);
  p.tail.rotation.y = blend(p.tail.rotation.y, pose.tail ?? wag);
  p.tail.rotation.x = 0.09 * sin5(4.1 * t) + joy * 0.21 + (pose.tailLift || 0);
  if (!p.white) {
    const sweep = p.tail.rotation.y * 0.577;
    p.tail.position.set(-0.72 * sin5(sweep), 0.65, -0.606 * Math.cos(sweep));
  }
  for (let [i, side] of [
    [0, -1],
    [1, 1]
  ]) {
    const sit2 = pose.sit || 0, stride2 = pose.stride || 0, leg = p.legs[i];
    const planted = pose.stepPhase != null && !sit2 && !busy;
    const swing = planted ? Math.max(0, side * Math.cos(pose.stepPhase)) * pose.stepWeight : 0;
    leg.rotation.order = "YXZ";
    leg.rotation.y = blend(leg.rotation.y, side * sit2 * 0.322 + (pose.footYaw?.[i] || 0));
    leg.rotation.x = blend(leg.rotation.x, -sit2 * 1.505 + side * stride2 * (planted ? 0.31 : 1));
    leg.rotation.z = blend(leg.rotation.z, side * (sit2 * 0.048 + Math.abs(stride2) * 0.06));
    leg.position.z = blend(
      leg.position.z,
      0.084 + (planted ? -0.393 * side * stride2 : 0) + sit2 * 0.44 + (pose.footSlide?.[i] || 0) + (pose.rocker || 0) * 0.229
    );
    leg.position.x = blend(leg.position.x, side * (hipX + sit2 * 0.071));
    leg.position.y = blend(
      leg.position.y,
      0.553 + sit2 * 0.064 + (planted ? 0.108 * swing - clamp(pose.offset.y, 0, 0.112) - side * hipX * pose.roll + pose.pitch * 0.115 : Math.max(0, side * stride2) * 0.19) + (pose.foot?.[i] || 0)
    );
    if (planted) plant(p, pose, i, dt);
    if (pose.rocker) {
      const k = pose.rocker;
      leg.position.x += side * k * 0.354 * spring2;
    }
    const ear2 = p.ears[i], arm2 = p.arms[i];
    const hold2 = pose.hold || 0;
    const anchor = v(side * (shoulderX - 0.1 * hold2), shoulderY + 0.085 * hold2, 0.207 + 0.073 * hold2);
    const lift = side === p.which ? wave : 0;
    let raised = pose.hand[i] + lift * 0.93;
    if (g?.area === "arm" && g.side === side && g.carry) raised = 0.34;
    const flap = sin5(t * 4 + phase + side * 0.06) * 0.02 + sin5(t * 13 + phase) * joy * 0.073;
    const drag = clamp(p.neck.rotation.y - (p.lastTurn ?? p.neck.rotation.y), -dt * 4, dt * 4);
    const jiggle = clamp(p.velocity.y * 0.081 + p.wobble * 0.28, -0.47, 0.45);
    ear2.rotation.z = blend(
      ear2.rotation.z,
      side * ((pose.ear || 0) + (pose.ears?.[i] || 0) + flap - jiggle * (p.white ? 0.44 : 0.67) + (g?.area === "ear" && g.side === side ? 0.245 : 0))
    );
    ear2.rotation.x = blend(
      ear2.rotation.x,
      jiggle * 0.38 + idle * 0.028 + side * drag / Math.max(1e-3, dt) * (p.white ? 0.048 : 0.086)
    );
    const spread = (pose.spread || 0) + raised * (0.29 + 0.285 * sin5(12 * t + phase)) + drive * 0.49;
    const old = arm2.quaternion.clone();
    arm2.quaternion.setFromEuler(
      new T8.Euler(
        -0.09 - side * stride2 * 0.77 - raised * 1.53 - drive * 0.62 - (pose.reach || 0) + clamp(p.velocity.y * 0.069, -0.37, 0.37),
        side * (raised * 0.193 - hold2 * 0.624),
        side * (0.024 + idle * 0.023 + spread),
        "YXZ"
      )
    );
    const aim = pose.paws?.[i];
    const knee = sit2 * (1 - clamp(Math.abs(raised))) * (1 - (aim?.mix || 0));
    const size = p.config.arms;
    const local = v(0.191 * side, -0.341, 0.037).multiplyScalar(size);
    const rest2 = local.clone().applyQuaternion(arm2.quaternion);
    const goal = anchor.clone().addScaledVector(rest2, 1 + (hold2 * 0.145 + raised * 0.062) / local.length());
    if (knee) goal.lerp(v(side * 0.602, 0.977, 0.631), knee);
    let mix = knee;
    if (aim?.mix) {
      const target2 = v(aim.x, aim.y, aim.z);
      if (aim.face) {
        target2.y += p.config.faceY;
        target2.z += p.depth(aim.x, aim.y);
        target2.add(p.head.position).applyQuaternion(p.neck.quaternion).add(p.neck.position);
      }
      if (p.wardrobe?.outfit && p.wardrobe.outfit !== "none") {
        const front = smooth(0.721, 0.22, Math.abs(target2.x)) * smooth(0.41, 0.65, target2.y) * smooth(1.51, 1.21, target2.y);
        target2.z += front * Math.max(0, p.config.body[2] + 0.304 - target2.z);
      }
      goal.lerp(target2, aim.mix);
      mix += aim.mix;
    }
    if (raised > 0 && !aim) {
      const amount = clamp(raised);
      goal.y += amount * (0.178 + 0.063 * sin5(12 * t + phase));
      goal.x += side * 0.064 * amount;
    }
    const socket = v(side * shoulderX, shoulderY, 0.145);
    const bind = new Q().setFromAxisAngle(tmp.set(0, 0, 1), side * bindAngle);
    if (mix) {
      const delta = goal.clone().sub(socket);
      const lift2 = smooth(0.37, 0.96, delta.y);
      const inward = smooth(0.12, 0.58, -side * delta.x);
      socket.z += mix * (0.24 * lift2 + 0.119 * inward);
      socket.y += mix * 0.12 * lift2;
      goal.sub(socket).clampLength(0, 1.045).add(socket);
      const dir = goal.clone().sub(socket);
      dir.x -= side * 0.16 * mix;
      dir.y += 0.079 * mix - 0.489 * knee - 0.219 * inward * (1 - lift2);
      if (sit2 > 0 && aim?.mix && !aim.face && aim.y < 1.05) dir.y -= 0.57 * sit2 * aim.mix;
      const q = new Q().setFromUnitVectors(local.clone().normalize().applyQuaternion(bind), dir.normalize()).multiply(bind);
      arm2.quaternion.slerp(q, clamp(mix));
    }
    const prev = local.clone().applyQuaternion(old).add(arm2.position);
    const axis = v(side, 0, 0), inverse = bind.clone().invert();
    const facing = axis.clone().applyQuaternion(inverse).applyQuaternion(arm2.quaternion);
    const target = new Q().setFromUnitVectors(axis, facing).multiply(bind);
    arm2.quaternion.copy(old).rotateTowards(target, Math.min(old.angleTo(target) * spring2, dt * 9));
    const palm = prev.add(
      goal.sub(prev).multiplyScalar(spring2).clampLength(0, dt * 3.9)
    );
    orientPalm(p, pose, i, side, old, aim, raised, knee, dt, other, palm);
    arm2.position.copy(palm).sub(local.clone().applyQuaternion(arm2.quaternion));
    const shoulder2 = p.shoulders[i];
    const line2 = palm.clone().sub(socket);
    const extension = smooth(0.39, 1.02, line2.length());
    const forearm = p.forearms[i];
    const length = line2.length();
    const control = socket.clone().addScaledVector(line2, 0.34);
    control.x += side * (0.035 + 0.061 * extension);
    control.y -= 0.049 * extension;
    control.z += 0.047 * extension;
    const distal = palm.clone().sub(control).normalize();
    const middle = new Q().setFromUnitVectors(axis, distal);
    const upper = new Q().setFromUnitVectors(axis, control.clone().sub(socket).normalize());
    shoulder2.quaternion.identity().slerp(upper, 0.61 + 0.32 * extension);
    const deflection = shoulder2.quaternion.angleTo(middle);
    if (deflection > 0.68) shoulder2.quaternion.slerp(middle, 1 - 0.68 / deflection);
    shoulder2.quaternion.multiply(bind);
    const pivot = v(side * 0.18, 0, 0).applyQuaternion(inverse).applyQuaternion(shoulder2.quaternion);
    shoulder2.position.copy(control).sub(pivot);
    shoulder2.position.y = Math.min(1.098, shoulder2.position.y);
    forearm.quaternion.copy(middle);
    const wristFrame = arm2.quaternion.clone().multiply(inverse);
    const bend = middle.angleTo(wristFrame);
    if (bend > 0.47) forearm.quaternion.slerp(wristFrame, Math.min(0.46, (bend - 0.47) / bend));
    forearm.position.copy(control).lerp(palm, 0.398);
    forearm.position.z += 0.017 * extension;
    const width = 1 + 0.114 * smooth(0.81, 1.89, bend) + 0.057 * extension;
    forearm.scale.set(clamp(length / 0.538, 0.74, 1.47), width, width);
    p.uniforms.pawCenters.value[i].copy(palm);
    p.uniforms.footCenters.value[i].set(0, -0.235, 0.045).applyQuaternion(leg.quaternion).add(leg.position);
    connect(p.thighs[i], v(side * 0.338, 0.713, 0.045), leg.position);
  }
  p.lastTurn = p.neck.rotation.y;
  const u = p.uniforms;
  u.headCenter.value.copy(p.head.position).applyQuaternion(p.neck.quaternion).add(p.neck.position);
  u.blush.value += (joy - u.blush.value) * ease;
  u.breeze.value.lerp(tmp.copy(p.velocity).multiplyScalar(-9e-3).clampLength(0, 0.056), ease);
  if (g) {
    const contact2 = p.root.localToWorld(g.anchor.clone());
    u.grab.value.copy(contact2);
    const offset = g.point.clone().sub(contact2);
    if (!g.carry) {
      offset.multiplyScalar(0.55);
      if (g.area === "head" || g.area === "face")
        offset.add(v(0, 0, -0.073).applyQuaternion(p.root.quaternion));
    }
    offset.clampLength(0, g.area === "collar" ? 0.29 : g.area === "ear" ? 0.237 : 0.157);
    u.pull.value.lerp(offset, eased(22, dt));
  } else if (pose.pull) {
    u.grab.value.copy(p.root.localToWorld(v(0, -0.137, 0.704)));
    u.pull.value.set(0, pose.pull, 0);
  } else u.pull.value.multiplyScalar(Math.exp(-dt * 17));
}

// src/actor.js
function neutral() {
  return {
    action: false,
    hand: [0, 0],
    roll: 0,
    pitch: 0,
    yaw: 0,
    turn: 0,
    tilt: 0,
    nod: 0,
    stretch: 0,
    offset: v(),
    eyes: "dot",
    mouth: "smile",
    blush: 0
  };
}
var { sin: sin6, cos: cos5, PI: PI5 } = Math;
function perform(pose, clip, t, side = 1) {
  const p = pose;
  if (!clip || clip === "idle") return p;
  const end = movements[clip][1];
  const k = smooth(0, 0.38, t) * (Number.isFinite(end) ? smooth(end, end - 0.44, t) : 1);
  p.action = true;
  if (Object.hasOwn(repertoire, clip)) return applyMove(p, clip, t, side, k);
  switch (clip) {
    case "wave": {
      const lift = smooth(0.09, 0.49, t) * smooth(2.64, 2.04, t);
      const beat = smooth(0.35, 0.62, t) * smooth(2.2, 1.94, t);
      const f = (t - 0.52) * 10.2 + 0.14 * sin6(t * 5);
      reach(
        p,
        side,
        side * (1.08 + 0.141 * cos5(f) * beat),
        1.285 + 0.095 * sin6(f) * beat,
        0.575 + 0.058 * cos5(f) * beat,
        lift,
        "show"
      );
      p.turn += side * k * (0.09 + 0.034 * sin6(4.2 * t));
      p.tilt -= side * k * (0.11 + 0.053 * sin6(4.7 * t - 0.67));
      p.ear = 0.067 * sin6(f - 0.68) * beat;
      p.offset.x = -0.062 * side * lift;
      p.nod = 0.062 * sin6(f * 0.5) * beat;
      break;
    }
    case "hop": {
      jump(p, t, 0.72, [0.33, 0.447, 0.306][Math.floor(t / 0.72)] ?? 0, 3);
      p.tilt += side * 0.066 * sin6(4.35 * t) * (p.air || 0);
      break;
    }
    case "walk": {
      gait(p, t, 10.49, 0.425, k);
      const u = t * 2 * PI5 / end;
      p.offset.x += 0.15 * sin6(u) * k;
      p.offset.z = 0.59 * (1 - cos5(u));
      p.yaw = 0.21 * sin6(u + 0.57) * k;
      break;
    }
    case "bow": {
      const beat = (at, depth) => depth * smooth(at - 0.27, at, t) * smooth(at + 0.53, at + 0.1, t);
      const bow = beat(0.39, 0.283) + beat(1.29, 0.214);
      p.nod += bow - 0.057 * k;
      p.pitch = 0.142 * bow;
      p.ear = -0.052 * cos5(7 * t) * k;
      break;
    }
    case "shake": {
      const strength = smooth(0.03, 0.34, t) * smooth(2.14, 1.37, t);
      p.turn = 0.354 * sin6(9 * t - 0.56) * strength;
      p.tilt = 0.073 * sin6(9 * t - 1.19) * strength;
      p.ears = [-1, 1].map((s) => s * 0.212 * sin6(9 * t - 1.92) * strength);
      break;
    }
    case "stretch": {
      const long = smooth(0.36, 1.47, t) * smooth(3.6, 2.38, t);
      const curl = smooth(0, 0.4, t) * smooth(1.08, 0.43, t);
      p.spread = 1.51 * long;
      p.reach = 0.36 * long + 0.42 * curl;
      p.nod += 0.118 * curl - 0.206 * long;
      p.stretch = 0.085 * long - 0.054 * curl;
      p.offset.y = 1.38 * p.stretch;
      p.tilt += side * 0.067 * long * sin6(2.5 * t);
      if (long > 0.67) p.eyes = "sleep";
      break;
    }
    case "turn":
      gait(p, t, 12, 0.338, k);
      p.yaw = side * 2 * PI5 * smooth(0.18, 2.74, t);
      p.turn += side * 0.244 * k * cos5(t * PI5 / end);
      p.spread = 0.43 * k;
      break;
    case "sit":
    case "sleep":
      p.sit = smooth(0.08, 0.724, t);
      p.offset.y = -0.246 * p.sit - 0.027 * smooth(0.55, 0.69, t) * smooth(0.98, 0.72, t);
      p.nod += 0.098 * sin6(PI5 * p.sit);
      p.nod += 0.063 * p.sit;
      p.reach = p.sit * 0.78;
      if (clip === "sleep") {
        p.eyes = "sleep";
        p.nod += 0.13 + 0.047 * sin6(t * 1.96);
        p.tilt += side * 0.146;
        p.mouth = "smile";
      }
      break;
    case "present":
      p.gift = smooth(0.12, 1.17, t) * smooth(end, end - 1.09, t);
      p.reach = 1.366 * k;
      p.hold = k;
      p.nod += 0.321 * (k - p.gift);
      p.stepPhase = 10.74 * t;
      p.stepWeight = p.gift;
      p.stride = 0.4 * sin6(p.stepPhase) * p.gift;
      p.offset.z = 0.61 * sin6(t * PI5 / end) ** 2;
      p.roll = 0.064 * sin6(10.74 * t) * p.gift;
      p.offset.y = 0.056 * Math.abs(p.stride);
      break;
  }
  return p;
}
function createActor(kind, options = {}) {
  const p = createPuppy(kind, options);
  wardrobe(p);
  p.root.position.x = options.x ?? 0;
  p.root.position.z = options.z ?? 0;
  prepare(p);
  events(p);
  p.colliders = colliders(p);
  const library = /* @__PURE__ */ new Map();
  p.loadMotion = async (data) => {
    if (typeof data === "string") {
      const response = await fetch(data);
      if (!response.ok) throw Error("Failed to load motion " + response.status);
      data = await response.json();
    }
    const motion = validateMotion(data);
    const key = Object.hasOwn(movements, motion.name) || motion.name === "custom" ? "user/" + motion.name : motion.name;
    library.set(key, motion);
    return key;
  };
  p.overlay = null;
  p.layer = (frame2) => {
    p.overlay = frame2 && validateMotion({ name: "layer", duration: 1, keyframes: [{ ...frame2, time: 0 }] }).keyframes[0];
    return p;
  };
  let current = null, prevTime = -1, rate = 1;
  if (options.yaw !== void 0) p.rest.setFromAxisAngle(v(0, 1, 0), options.yaw);
  p.root.quaternion.copy(p.rest);
  let clock = 0, started = 0, custom = null;
  p.emotion = "smile";
  p.clip = "idle";
  p.voice = null;
  p.setExpression = (name) => {
    if (!Object.hasOwn(expressions, name)) throw Error("Unknown expression " + name);
    p.emotion = name;
    p.emit("expression", { name });
    p.touched = -10;
    p.freeAt = -10;
    p.lastLook = clock;
    const e = expressions[name];
    expression(p, e.eyes, e.mouth, e.wink, 0, e);
    return p;
  };
  p.play = (clip, options2 = {}) => {
    if (typeof clip !== "function" && !Object.hasOwn(movements, clip) && !library.has(clip))
      throw Error("Unknown movement " + clip);
    if (p.clip !== "idle") p.emit("interrupt", { name: p.clip });
    p.steps = null;
    rate = clamp(Number(options2.speed) || 1, 0.1, 4);
    prevTime = -1;
    current = library.get(clip);
    custom = typeof clip === "function" ? clip : null;
    p.clip = custom ? "custom" : clip;
    started = clock;
    p.emit("start", { name: p.clip });
    p.freeAt = -10;
    p.lastLook = clock;
    return p;
  };
  p.setMouth = (open, round = 0) => {
    p.voice = open == null ? null : { open: clamp(open), round: clamp(round) };
    return p;
  };
  function applyMotion(pose, motion, t) {
    const base = motion.base;
    if (base) {
      const end = movements[base][1];
      perform(pose, base, Number.isFinite(end) ? end * t / motion.duration : t, p.s);
    }
    return applyFrame(pose, sampleMotion(motion, t));
  }
  function score(name, start, end, length) {
    if (!Object.hasOwn(singleCues, name)) return;
    const d = movements[name][1];
    const k = length && Number.isFinite(d) ? d / length : 1;
    cueEvents(singleCues[name], start * k, end * k, p);
  }
  function keyedSounds(motion, from, to) {
    for (const key of motion.keyframes) {
      if (key.time <= from || key.time > to) continue;
      if (key.event) p.emit("keyframe", { name: key.event, time: key.time });
      if (key.sound) p.emit("sound", { name: key.sound, time: key.time });
    }
  }
  p.preview = (motion, t = 0, audible = false) => {
    if (audible && motion) {
      const from = p.scrub && t >= p.scrub.t && (p.scrub.t > 0 || p.scrub.audible) ? p.scrub.t : -1;
      score(motion.base, from, t, motion.duration);
      keyedSounds(motion, from, t);
    }
    p.scrub = motion ? { motion, t, audible } : null;
    return p;
  };
  p.poseAt = (state, clip, seconds) => {
    const pose = Object.assign(neutral(), expressions[state]);
    if (state === "cry") {
      pose.tilt = 0.043 * sin6(9 * seconds);
      pose.nod = 0.094 + 0.036 * sin6(15 * seconds);
      pose.open = 0.56 + 0.32 * sin6(12 * seconds);
      pose.round = 1;
    }
    if (state === "puzzled") pose.tilt += 0.036 * sin6(3.1 * seconds);
    if (state === "laugh") pose.nod = 0.043 * sin6(11 * seconds);
    if (clip === "custom") custom(pose, seconds, p);
    else if (library.has(clip)) applyMotion(pose, library.get(clip), seconds);
    else perform(pose, clip, seconds, p.s);
    return pose;
  };
  p.update = (dt, { pose, other = {}, pointer = null, time = clock + dt } = {}) => {
    dt = clamp(dt, 0, 0.08);
    clock = time;
    p.now = time;
    const elapsed = (clock - started) * rate;
    const local = current?.loop ? elapsed % current.duration : elapsed;
    if (local < prevTime) {
      if (current) {
        score(current.base, prevTime, current.duration, current.duration);
        keyedSounds(current, prevTime, current.duration);
      }
      prevTime = -1;
    }
    if (!pose?.action && !p.scrub) score(current ? current.base : p.clip, prevTime, local, current?.duration);
    if (current) keyedSounds(current, prevTime, local);
    prevTime = local;
    if (!custom && p.clip !== "idle" && !current?.loop && local > (current?.duration ?? movements[p.clip][1])) {
      const name = p.clip;
      p.clip = "idle";
      current = null;
      p.emit("finish", { name });
    }
    const live = pose?.action ? pose : p.poseAt(p.emotion, p.clip, local);
    if (p.scrub) applyMotion(live, p.scrub.motion, p.scrub.t);
    if (p.overlay) applyFrame(live, p.overlay);
    if (p.voice) {
      live.open = p.voice.open;
      live.round = p.voice.round;
      live.mouth = "smile";
      live.nod += 0.069 * p.voice.open;
      live.turn += 0.04 * sin6(6 * clock);
      live.action = true;
    }
    animate(p, other, live, clock, dt, pointer);
    p.colliders.update();
    return live;
  };
  return p;
}

// src/pairs.js
var pairs = {
  highFive: ["击掌", 3.9],
  hug: ["抱一抱", 5.6],
  nuzzle: ["蹭脸", 5.3],
  nose: ["碰鼻尖", 4.25],
  handInHand: ["牵爪散步", 5.7],
  comfort: ["哄一哄", 6.8],
  lean: ["靠着睡", 7],
  patHead: ["摸摸头", 5.6],
  squeezeBy: ["挤一挤", 4.4],
  bump: ["撞个满怀", 4.42],
  chase: ["追逐", 6.6],
  hideBehind: ["躲到背后", 5.9],
  boo: ["吓一跳", 4.6],
  sneezeTogether: ["喷嚏传染", 5.65],
  mirror: ["有样学样", 6.64],
  relay: ["轮流蹦", 5.3],
  duet: ["对唱", 7],
  together: ["双人舞", 6.1],
  celebrate: ["一起庆祝", 4.51],
  greet: ["迎宾", 4.34],
  secret: ["悄悄话", 5.91],
  request: ["也想玩", 8.39],
  race: ["滑梯接力", 6.09],
  apology: ["和好啦", 6.15]
};
var { sin: sin7, abs: abs3, PI: PI6, cos: cos6 } = Math;
function duo(id, a, b, t) {
  const end = pairs[id][1];
  const side = a.home.x < b.home.x ? 1 : -1;
  const cx = (a.home.x + b.home.x) * 0.5, cz = (a.home.z + b.home.z) * 0.5;
  const range = (lo, hi, inTime = 0.45, outTime = inTime) => smooth(lo, lo + inTime, t) * smooth(hi, hi - outTime, t);
  const together = range(0.13, end - 0.08, 1.06);
  const beat = range(1.12, end - 0.62, 0.54);
  const result = /* @__PURE__ */ new Map();
  for (const pet of [a, b]) {
    let cheek = function(resting) {
      place(resting ? 1.964 : 2.135, 0.055, resting ? pet.white ? 0.133 : -0.133 : first ? 0.13 : -0.13);
      p.tilt = -s * (0.138 + 0.054 * sin7(5 * t)) * beat;
      p.turn = 0;
      p.ear = (resting ? pet.white ? 0.08 : 0.047 : -0.166) * beat;
      p.blush = resting ? 0 : 0.8 * beat;
      if (beat > 0.4) p.eyes = resting ? "sleep" : "laugh";
      if (resting) {
        p.sit = beat;
        p.offset.y -= 0.246 * beat;
        p.reach = 0.854 * beat;
        if (!pet.white) {
          const cuddle = range(1.56, end - 0.74, 0.79);
          p.yaw += 0.798 * s * cuddle;
          p.footYaw = [-1, 1].map((side2) => -s * (side2 === s ? 0.817 : -0.156) * cuddle);
          p.footSlide = [-1, 1].map((side2) => (side2 === s ? 0.068 : 0.047) * cuddle);
          p.turn -= 0.189 * s * cuddle;
          reach(p, -s, -s * 0.247, 1.128 + 0.022 * sin7(3 * t), 0.882, cuddle, "cuddle");
          reach(p, s, s * 0.887, 0.945, 0.31, cuddle);
          p.tail = 1.09 * s * cuddle + 0.085 * sin7(t * 5);
          p.tailLift = 0.18 * cuddle;
          if (t < 3.38) p.eyes = "dot";
        }
        p.nod = beat * ((pet.white ? 0.36 : 0.117) + 0.032 * sin7(t * 2.3));
        const asleep = range(3.29, end - 0.69, 0.85);
        p.tilt = s * (pet.white ? -0.083 : 0.108) * beat - s * asleep * 0.175;
        p.nod += asleep * 0.103;
        if (pet.white) {
          p.yaw -= 0.205 * s * beat;
          p.turn = 0.289 * s * beat;
          reach(p, s, s * 0.865, 0.978, 0.492, beat);
          p.stretch = -9e-3 * beat;
          p.offset.y -= 0.064 * beat;
        }
      } else if (first) p.mouth = "joy";
    };
    const first = pet === a, s = first ? side : -side, p = neutral();
    result.set(pet, p);
    p.action = true;
    const face = (name) => Object.assign(p, expressions[name]);
    const move = (name, time) => perform(p, name, Math.max(time, 0), s);
    const rest2 = 2 * Math.atan2(pet.rest.y, pet.rest.w);
    const place = (gap, angle = 0.22, z = 0, k = together) => {
      p.offset.x = (cx - s * gap * 0.5 - pet.home.x) * k;
      p.offset.z = (cz + z - pet.home.z) * k;
      p.yaw = (angle * s - rest2) * k;
      const walk = 4 * k * (1 - k);
      if (walk > 1e-3) {
        p.stepPhase = t * 12;
        p.stepWeight = walk;
        p.stride = 0.305 * cos6(12 * t) * walk;
        p.offset.y += 0.068 * sin7(t * 12) ** 2 * walk;
        p.roll += 0.05 * sin7(t * 12) * walk;
      }
      p.turn = s * 0.127 * k;
    };
    switch (id) {
      case "highFive":
      case "handInHand": {
        const five = id === "highFive", tap = five ? range(1.38, 2.15, 0.258, 0.342) : beat;
        place(2.51, 0, five ? 0 : sin7(t * PI6 / end) * 0.96);
        if (!five) {
          p.stepPhase = t * 9.17;
          p.stepWeight = together;
          p.stride = 0.397 * cos6(t * 9.17) * together;
          p.offset.y = 0.128 * abs3(p.stride);
        }
        if (five) {
          const up = range(first ? 0.66 : 0.855, 2.966, 0.501, 0.55);
          const recoil = range(1.79, 2.45, 0.215, 0.318);
          const windup = range(1.07, 1.57, 0.249, 0.166);
          reach(
            p,
            s,
            s * (0.879 + 0.2 * tap - 0.098 * windup - 0.095 * recoil),
            1.122 + 0.227 * tap + 0.194 * recoil,
            0.399,
            up,
            "meet"
          );
          p.turn = s * 0.345 * together;
          p.tilt = s * (0.094 * windup - 0.106 * recoil);
          p.ear = 0.191 * sin7(17 * (t - 1.772)) * recoil;
          p.nod = 0.075 * windup - 0.126 * recoil;
          if (t > 1.77 && t < 2.93) face("laugh");
        } else {
          reach(p, s, s * (1.018 + 0.046 * tap), 0.753, 0.332, tap, "hold");
          p.turn = s * 0.136 * together;
        }
        if (!five) {
          p.tilt = -0.09 * sin7(4.58 * t);
          face("happy");
        }
        break;
      }
      case "hug": {
        const hold2 = range(first ? 0.84 : 1.075, end - (first ? 0.74 : 0.97), 0.628, 0.54);
        const squeeze = range(1.66, 3.98, 0.62, 0.72);
        const stroke = first ? range(2.73, 3.79, 0.454, 0.53) : 0;
        place(1.942 - 0.096 * squeeze, 1.512, first ? 0.046 : -0.046);
        p.turn = -s * (0.693 + 0.056 * squeeze) * beat;
        p.tilt = -s * (0.09 * hold2 + 0.068 * squeeze);
        p.blush = beat;
        p.eyes = squeeze > 0.16 ? "sleep" : "dot";
        p.nod = (0.043 + 0.036 * sin7(t * 3.22)) * hold2;
        const y = 0.928 + (first ? 0.176 : -0.157) + 0.023 * sin7(4 * t);
        reach(
          p,
          -s,
          -s * (0.69 - 0.119 * squeeze - (first ? 0.095 : -0.084)),
          y + stroke * 0.138,
          1.165 + 0.128 * squeeze,
          hold2,
          "hug"
        );
        reach(
          p,
          s,
          s * (0.888 - 0.116 * squeeze + (first ? 0.095 : -0.084)),
          y - 0.025,
          1.158 + 0.121 * squeeze,
          hold2,
          "hug"
        );
        p.tail = 0.42 * sin7(8 * t) * hold2;
        break;
      }
      case "nuzzle":
        cheek(false);
        break;
      case "lean":
        cheek(true);
        break;
      case "nose":
        place(2.41 - 0.475 * beat, 1.564);
        p.turn = 0;
        p.nod = 0.025 * sin7(6 * t);
        if (beat > 0.81) {
          p.eyes = "sleep";
          p.blush = 0.94;
        }
        break;
      case "patHead":
      case "comfort": {
        const pat2 = id === "patHead";
        place(pat2 ? 2.14 : 2.084, first ? 0.52 : 0, first ? 0.539 : 0);
        if (first) {
          p.turn = s * 0.238 * beat;
          p.nod = 0.29 * beat;
          const pulse = (1 + cos6(7.2 * t)) * 0.5;
          reach(p, s, s * (pat2 ? 1.102 : 1.117), (pat2 ? 1.912 : 1.364) + 0.147 * pulse, 0.456, beat, "pat");
          if (beat > 0.4) face("happy");
        } else {
          p.sit = beat;
          p.reach = beat;
          p.offset.y -= 0.245 * beat;
          if (!pat2 && t < 3.19) face(t < 2.06 ? "cry" : "watery");
          else if (beat > 0.4) face(pat2 ? "shy" : "laugh");
          p.tilt = beat * s * 0.135;
          p.nod = beat * (pat2 ? 0.219 + 0.046 * sin7(7.2 * t) : 0.094);
        }
        break;
      }
      case "bump": {
        const collide = range(0.44, 2.03, 0.86, 0.67);
        place(3.22 - 1.44 * collide, 0.79 * collide);
        if (t > 1.41) {
          face(t < 2.912 ? "surprise" : "laugh");
          move("surpriseSit", t - 1.41);
          if (t > 2.912) p.mouth = "joy";
        } else p.stride = sin7(t * 13) * 0.57;
        break;
      }
      case "squeezeBy": {
        const k = range(0.51, 3.81, 0.94);
        place(2.81 - 0.83 * k, first ? -0.79 : 0.15);
        p.offset.x += side * 0.387 * range(1.29, 3.96, 0.6);
        p.roll = -side * 0.148 * k;
        if (beat > 0.23) face(first ? "giggle" : "stunned");
        break;
      }
      case "chase": {
        const angle = 2 * PI6 * smooth(0.24, end - 0.28, t);
        place(2.968 * cos6(angle), 0, s * 1.338 * sin7(angle));
        p.yaw = (s > 0 ? angle : angle - PI6) * together - rest2 * together;
        p.stepPhase = t * 14;
        p.stepWeight = together;
        p.stride = 0.669 * sin7(p.stepPhase) * together;
        p.offset.y = abs3(p.stride) * 0.167;
        p.pitch = 0.1 * together;
        face(first ? "giggle" : "happy");
        break;
      }
      case "hideBehind": {
        const k = range(0.18, 5.72, 1.24);
        const peek2 = range(2.06, 4.71, 0.65);
        place(2.86 - 0.64 * k, 0, first ? -1.37 : 0.753);
        p.offset.x += (first ? side : side) * k * (first ? 1.73 - 1.124 * peek2 : 0.603);
        if (first) {
          p.tilt = s * 0.26 * peek2;
          p.offset.y += 0.392 * peek2;
          p.eyes = "laugh";
        } else {
          p.turn = s * 0.536 * sin7(t * 2) * beat;
          if (beat > 0.26) face("puzzled");
        }
        break;
      }
      case "boo":
        place(2.615, 0.39);
        if (first) {
          if (t < 1.91) move("hide", t * 1.59);
          else {
            move("welcome", t - 1.91);
            face("laugh");
          }
        } else if (t > 2.15) {
          move("flinch", t - 2.15);
          face("shocked");
        }
        break;
      case "sneezeTogether":
        place(2.957, 0.55);
        if (first || t > 2.295) move("sneeze", first ? t : t - 2.295);
        if (!first && t > 1.32 && t < 2.21) face("shocked");
        if (first && t > 3.61) face("giggle");
        break;
      case "mirror": {
        const u = t - (first ? 0 : 0.594);
        place(2.88, 0.24);
        if (u > 0 && u < 2.1) move("salute", u * 1.21);
        else if (u > 2.1 && u < 4.13) move("peek", (u - 2.1) * 2.04);
        else if (u > 4.13) move("heart", (u - 4.13) * 1.84);
        break;
      }
      case "relay": {
        const u = t - (first ? 0 : 0.75);
        if (u > 0) move("hop", u % 1.5 * 1.61);
        p.turn = s * 0.287;
        if (p.offset.y > 0.16) face("laugh");
        break;
      }
      case "duet": {
        const sing = t > 5.17 || t < 2.74 === first;
        if (sing) {
          move("sing", 0.42 + t % 2.67);
          vocalPose(p, pairCues.duet, t, first ? 0 : 1);
          p.eyes = t > 5.17 ? "laugh" : "dot";
        } else {
          p.turn = s * 0.265;
          p.nod = 0.162 * sin7(t * 5.19);
          move("clap", t % 2.7 + 0.31);
        }
        break;
      }
      case "together":
        move(first ? "dance" : "groove", t * (first ? 0.936 : 0.852));
        face("laugh");
        break;
      case "celebrate":
        move(first ? "bounce" : "cheer", 0.824 * t);
        face(first ? "laugh" : "sparkle");
        break;
      case "greet":
        move(first ? "bye" : "thanks", t - (first ? 0 : 0.61));
        face("happy");
        break;
      case "secret":
        place(2.227, first ? 0.96 : 0, first ? 0.223 : 0);
        if (first) {
          reach(p, s, 0.389 * s, 1.464, 0.83, beat, "ear");
          vocalPose(p, pairCues.secret, t);
          p.tilt = -s * 0.14 * beat;
        } else {
          p.ear = 0.312 * beat;
          p.tilt = -s * 0.193 * beat;
          if (t > 3.33) face(t < 4.16 ? "shocked" : "giggle");
        }
        break;
      case "request":
        if (first) {
          p.turn = 0.14 * s;
          if (t < 1.56) face("sparkle");
          else if (t < 6.911) move("complain", t - 1.56);
          else face("watery");
        } else if (t < 5.66) move("rocker", t * 0.786);
        else {
          place(2.361, 0.57, 0, range(5.61, 8.34, 0.764));
          p.turn = s * 0.456;
          face("worried");
          reach(p, s, s * 1.176, 1.059, 0.493, range(6.2, 8.38));
        }
        break;
      case "race":
        move("slide", t - (first ? 0 : 1.41));
        p.ear = 0.173 * cos6(7 * t);
        break;
      case "apology":
        if (t < 3.015) {
          if (first) move("thanks", t);
          else face(t < 1.82 ? "angry" : "shy");
        } else {
          cheek(false);
          p.offset.multiplyScalar(smooth(3.012, 3.931, t));
        }
        break;
    }
  }
  return result;
}

// src/ensemble.js
var personalities = {
  white: {
    energy: 0.86,
    social: 0.61,
    favourites: ["peek", "tiptoe", "ears", "curious", "sniff", "bounce", "scratch", "think", "please"]
  },
  gold: {
    energy: 0.56,
    social: 0.72,
    favourites: ["wag", "nodOff", "listen", "curious", "yawn", "groom", "shiver", "bow", "groove"]
  }
};
var pick = (list) => list[Math.floor(Math.random() * list.length)];
function ensemble(pets, { physics: physics2 = true, autonomous = false } = {}) {
  const solve = contactSolver();
  let job = null, quiet = 0, next = 5, autoplay = autonomous;
  function stop(status = "interrupted") {
    const old = job;
    if (!old) return;
    job = null;
    for (const p of old.members) p.emit("pairend", { name: old.name, status });
    old.resolve(status);
  }
  function touch() {
    quiet = 0;
    next = 4 + Math.random() * 4;
  }
  function pair(name, a = pets[0], b = pets.find((p) => p !== a)) {
    if (!Object.hasOwn(pairs, name) || a === b || ![a, b].every((p) => pets.includes(p)))
      throw Error("选择一个双人动作和两只不同的小狗");
    stop();
    touch();
    for (const p of [a, b]) {
      p.play("idle");
      p.emit("pairstart", { name, other: p === a ? b : a });
    }
    return new Promise((resolve) => {
      job = { members: [a, b], name, resolve, elapsed: 0 };
    });
  }
  function auto(dt) {
    if (!autoplay || !pets.length || job || pets.some((p2) => p2.grab || p2.voice || p2.clip !== "idle")) return;
    quiet += dt;
    if (quiet < next) return;
    const p = pick(pets), c = { ...personalities[p.kind], ...p.config.personality };
    touch();
    next += 4 * (1 - c.energy);
    if (pets.length > 1 && Math.random() < c.social * 0.62)
      pair(pick(["mirror", "greet", "secret", "nuzzle", "sneezeTogether", "relay", "highFive", "request"]), p);
    else p.play(pick(c.favourites), { speed: 0.81 + c.energy * 0.35 });
  }
  return {
    pair,
    stop,
    touch,
    get current() {
      return job?.name;
    },
    set auto(value) {
      autoplay = !!value;
      touch();
    },
    get auto() {
      return autoplay;
    },
    update(dt, time, override, pointer) {
      if (override) {
        stop();
        touch();
      } else auto(dt);
      let duoPoses;
      if (job) {
        const previous = job.elapsed;
        job.elapsed += dt;
        cueEvents(pairCues[job.name], previous, job.elapsed, ...job.members);
        if (job.elapsed >= pairs[job.name][1]) stop("finished");
        else duoPoses = duo(job.name, ...job.members, job.elapsed);
      }
      const results = pets.map((p, i) => {
        let pose = override?.[i] ?? duoPoses?.get(p);
        const other = pets.find((o) => o !== p);
        if (!pose && p.clip === "idle" && !p.voice && other?.voice && !p.grab) {
          pose = p.poseAt(p.emotion, "idle", time);
          pose.action = true;
          pose.turn = 0.326 * Math.sign(other.root.position.x - p.root.position.x);
          pose.nod = 0.034 + 0.052 * Math.sin(time * 4);
        }
        return p.update(dt, { pose, other, time, pointer });
      });
      if (physics2)
        solve(pets, {
          soft: (a, b) => !!override || !!(job && job.name !== "bump" && job.members.includes(a) && job.members.includes(b))
        });
      return results;
    }
  };
}

// src/bank.js
var bank = { "boof": "AAAAAAAA//////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//////////////////8AAAAAAAD//wAA//////////////7//v/+//7//v/+//7///////////8AAAAAAAAAAAEAAQABAAEAAgACAAIAAgABAAEAAQAAAAAAAAD///7//f/+//7//f/9//7//v/9//3//f/7//r/+v/6//r/+v/7//z//f8AAAIAAwAFAAYABgAHAAcABgAFAAUABQAEAAMAAgABAAAA//////7//v///////////////////wAAAAAAAAEAAAD+//3/+//6//n/+P/4//f/9//4//n/+//+/wEABAAHAAkACwALAAsACwAIAAUAAwABAP///P/7//v/+//6//v//P/+//7//v////7//f/9//z/+v/6//z//f/7//v/+//7//v/+//9////AQADAAMABAAHAAsADQAOAA8AEQASABEADgAKAAYAAwD///z/+P/1//T/8//z//L/8//1//f/+P/4//j/+f/5//j/+P/4//j/+P/5//n/+v/9/wAAAgAEAAcACwANAA0ADwATABUAFQAUABMAEQAPAAsABwADAAAA/f/6//f/8//w//D/8f/x//L/8//0//b/9//3//b/9v/1//b/9v/2//X/9f/3//r//f8AAAQABgAIAAoADQAOAA8ADwAPAA8ADgANAAwADAAMAAwACgAIAAcABQACAP7/+//5//j/9f/y//D/8P/w/+//7//v//H/8f/x//L/8//0//X/9//5//z///8CAAQABgAJAAsADAAOAA8ADwAPABAAEAAQAA8ADwAOAA0ACgAHAAQAAgAAAPz/+f/2//T/8v/w/+//7//w//H/8v/z//X/+f/8//3///8BAAIAAwADAAMABAAEAAQAAwADAAQABAAEAAUABgAGAAcACQAJAAkACAAIAAcABQADAAEAAAD+//v/+f/4//b/9f/0//T/9f/2//f/+P/4//n/+//8//3//f/+//7//v/+////AQADAAQABQAGAAYABgAGAAcABwAGAAUABQAFAAMAAgABAAAA///9//7//v/9//z//P/8//v/+//6//r/+//7//v/+v/7//3//v//////AAABAAMABAAEAAUABgAHAAgACAAHAAcABwAGAAQAAwADAAIAAQD///3//f/9//z/+//6//r/+//7//r/+v/6//v/+//7//r/+v/6//r/+v/7//z//v/+//3//f/9//7/AQAEAAQAAgAAAAAAAgAEAAcACQAKAAcABAADAAMABAAEAAMA///8//v/+//7//3/////////AAACAAEA/////////v/+////////////AAAAAAEAAgADAAMAAgABAAIAAgACAAEAAAAAAAAAAAD///7//v/+//7//P/7//r/+f/5//n/+f/6//r/+//+/wAAAgADAAQABQAFAAQABAADAAMAAQD//////////wAA/////wEAAwADAAIAAQAAAP///v/9//3//v/+//7//f/9//z//P/8//z//P/8//z//f/+/wAAAQADAAQABAAEAAQABQAGAAcABgAEAAIAAAD+//7//f/8//v/+//7//z//P/9//7//////wAAAAAAAAAAAAD//////v/8//z//P/7//r/+//8//7///8AAAIAAwAEAAYABwAIAAgACAAGAAQAAwABAP///f/7//r/+f/4//j/+P/5//n/+f/6//v/+//8//z//P/8//z//f/9//3//v8AAAEAAgAEAAUABgAIAAgACQAKAAoACQAJAAgABwAFAAQAAwABAAEAAgACAAIAAQAAAP///v/7//b/8v/y//L/8//0//b/+f/7//z//f/+////AQAEAAUABQAFAAYABwAIAAgACQAJAAgACQAJAAgABgADAAAA/f/7//n/+P/4//j/+P/4//f/9v/2//f/+P/4//j/+f/6//v//P/8//z//P/9/wAABAAHAAoADQAQABMAFAATABEAEAAPAA0ADQAMAAsACgAIAAYAAwACAAAA/v/8//n/9//1//P/8v/y//P/8//0//X/9v/3//j/+f/7//z//f/+////AQACAAMABAAFAAcACAAJAAkACQAJAAgABgAFAAIA///9//v/+P/2//T/8//x/+7/7P/r/+r/6P/o/+f/5v/l/+X/5v/o/+n/6//t/+7/7//x//P/9P/0//T/9P/z//P/8v/x//H/8v/x//D/7//u/+7/7//u/+3/6//q/+n/5//m/+b/5v/n/+f/6P/p/+v/6//s//D/8//1//f/9//6/wEAAAD6/wQACAD9/04ANQHrAeAB4wGgAi0DoQLIAcEBAQJ6AZsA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//8EAAgACQAOABsAIAAYABgAJAAqACMAHQAbABUADAAAAPH/6//t/+r/6P/y//b/8v/6/wQA+P/v//z/BAD3/+v/4//S/8T/wv+9/7z/0P/j/+X/6P/2/wIACAASACEAMwBCAEcAQAA3ADIAMgArACIAJwAzADQAKAAbABIACgABAPv/+f/5//f/8f/j/9L/yP/D/77/uP+6/8L/zP/U/9X/2v/s/wAACAAMABUAHQAhAB0AFQASABUAFgAUABIADQAFAAIA/v/z/+z/9v8EAAMAAQAMABcAHAAgACYAKQAxADMAHwAKAAYA///u/+X/4v/d/9//4//a/9T/3P/h/9//4f/k/+T/6v/x//L/9f8AAA4AFwAZABwAIgAkACAAGgATABIAEwAMAAEA//////P/5f/g/+L/5v/u//j/AwAQABoAHgAfACMAJwAmACQAIAAVAAUA+v/u/9v/z//P/83/yf/M/9f/5f/z//z/BAAQABsAHgAaABYAEwAOAAYA/v/4//P/7//s/+b/4v/j/+r/8P/1/wEAEwAhACYAKAAsAC0ALgAtACcAIAAaABAAAwD1/+f/3P/Z/9j/1v/Z/+P/6v/r/+7/9f/7//z///8FAAQAAAABAAQA/v/7/wAABQAGAAkACQAHAAgACAACAAAABQAHAAQAAwADAAMACQAPABAAEgAZABkAEAAGAPz/8v/r/+j/5//q/+7/7//x//b/+P/2//v/AQAAAPr/9//1//L/7v/u//X//v8DAAYACwALAAYAAwAFAAUAAgACAAkADgAOABAAFAAaACAAHwAbAB0AHQASAAQA+v/z/+z/5v/h/+H/5v/p/+n/6v/r/+7/8v/2//X/9//9/wEAAAAAAAQACAALAAsACgAIAAYAAgD8//b/9//7//z//f8EAAoADQANAA0ADgAQAA8ACwAHAAMAAAD8//j/+f/+/wEAAwAEAAIA/v/7//j/9v/0//T/+P/6//j/+P/+/wIAAgADAAQAAgAAAP7/+v/4//z//v/9//7/AAD///v/+v/7//v//f8AAAAAAAADAAYABgAIAAwADQALAAoACAAFAAEA///9//z//v8AAAAAAQACAAIAAAAAAAAA/v/8//z/+v/3//r//P/7//v//v/+//z//P/7//j/+P/6//n/+f/9/wEAAQACAAMAAgABAAIAAQAAAAIABgAHAAcABwAHAAUABAADAAIAAQACAAEAAAAAAAAA/////wEAAgABAAAAAAD+//v/+P/4//f/9//4//n/+v/7//3//f/+/////v/+//7//v/9//7///8BAAMABQAHAAgABgAFAAQAAgABAAEAAAAAAAEAAQABAAEAAQAAAP//AAD///////////7///////////8AAAEAAAAAAP7//f/7//r/+v/7//z//f///wAAAQABAAEAAQABAAAAAAD///7//v////////8AAAEAAgACAAIAAQABAAEAAAAAAAEAAQAAAAAAAAD///////////////////7//v/+//7//////wAAAAABAAEAAQAAAAAA//////7//v/+//7//v/+/////////wAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAAAEAAQABAAAAAAAAAAAA//////////////////8AAAAAAAD/////////////////////AAD/////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAP////////////8AAAAAAAAAAP////////////////////////////8AAAAAAAAAAAAA/////////////////////////////wAAAAAAAAAAAAA=", "bop": "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////////////////////AAAAAAEAAQABAAAAAAAAAAAA/////////////////////wAAAQAAAAAA////////AAAAAAEAAAAAAAAAAAD+//3//f/8//v/+//8//3/AAACAAMAAwADAAIAAAD////////9//z//P/8//3//v8AAAEAAwAFAAUAAwAAAPz/+//7//z//v///wAA///+//3//f/8//7/AgAEAAQABAAEAAIA///9//3//P/8//z/+//7//3///8BAAIAAgABAP7//v8BAAQAAwAAAP7//f/7//z//f/8//v//f8CAAUABQAEAAUABwAIAAUAAQD9//r/+f/6//v//P/9////AQAEAAcACAAEAAAA/v////7//f/8//v/+//7//v//P/9//7/AQAEAAUABwAJAAoABwAEAAEA///+//7//v/9//7/AAABAAEAAAD///3//P/7//r/+v/7//z//f///wAA///+////AgADAAUABgAGAAMAAQAAAP7//P/6//r/+v/9/wIABQAEAAMAAgAAAP3//P/+/////v/8//z//f8AAAEAAAD+//z//P/+/wAAAQABAAIAAgAAAP7//v8BAAEA/v/8//3//f/9//3/AQAFAAcABQACAAAA//8AAAAAAAD/////AAAEAAcABgAEAAMAAgD///v/+f/6//z//f/7//r//P8AAAIAAwADAAMAAQD///7///8AAP///P/6//v//f8AAAEAAQABAP///f/7//z//////wAAAQADAAEA/v/+/////v///wAAAAD+//7/AAABAAAA//8AAAEAAgAEAAQAAQD///3/+//7//7/AAABAAEAAgACAAIAAgABAAAA/v/8//r/+f/6//v//f8AAAUACAAHAAQAAwACAAAA/v///wIABQAFAAQAAQD8//n/+f/6//z//v8BAAEAAQABAAIAAwACAAEAAAAAAAAA/////wAA//////7//P/7//z//f/+////AQACAAEA/////wAAAAABAAAA///+///////////////+//3//f/9//z//P/9//7//f/9//7/AQACAAMABAADAAIAAQACAAEAAAAAAAAAAAABAAMABQAGAAUAAwADAAMAAgABAAAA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sv+v/63/r/+0/7n/v//H/9D/2v/l/+7/8f/y//T/9//5//r/+/8AAAkAFQAiAC0AOQBIAFUAXABgAGQAZABeAFcAUABFADUAJAARAP//7//e/8//w/+8/7n/t/+1/7L/sv+1/73/xP/J/9H/3f/o/+3/7v/w//T/+P/4//j/+//+/wAAAQAHABEAHQAmAC8ANwA/AEMARQBHAEkARgBAADsANwAvACMAFwAPAAgA/f/v/+T/3P/U/8n/vf+0/7L/sv+1/7v/xP/M/9T/3f/m/+z/7//z//f/+P/3//f/+v/+/wEABgAUACcANwBBAEkAUgBWAFQAUABLAEEAMwAiABEAAADx/+X/3f/Z/9X/0P/L/8b/wf+9/7v/vf/A/8P/xv/N/9b/4f/w/wIAFAAgACkAMAA2ADkAOAA2ADYANgA0ADAAKwAnACQAIwAiAB8AGAASAA0ABwAAAPf/7v/n/+D/2f/S/8z/yP/G/8X/x//J/83/0P/U/9r/5f/w//r/AgAKABEAFQAYABkAGgAaABgAFQASAA8ADQAPABIAFgAZAB0AIAAgAB4AHAAdAB0AGgAVAA4ABwD+//X/7P/l/9//2f/U/9D/zv/N/87/0f/V/9v/4v/q//L/+f8BAAsAEgAWABcAFwAWABUAEgAPAAsACQAHAAgACgAOABEAFQAZAB0AHwAeABoAFAANAAcAAAD3/+7/5//i/97/3f/f/+P/5v/q/+7/9P/4//r//P/+/wAA///+//7/AAADAAYACQANABEAEwASABIAEQAQAA4ACwAIAAQAAQD+//z/+v/6//v//P/8//v/+v/6//v/+//8//z//v/+//3//f/9//z/+//7//v/+f/4//b/9//6//3/AQAEAAcACgANABAAEgARAA4ACwAIAAMA/P/1//D/7f/s/+v/7P/v//L/9//8/wEABQAHAAkACQAJAAcABQAEAAMAAwADAAMAAwAEAAUABgAGAAYABgAFAAUABAAEAAMAAgACAAIAAAD+//z/+f/3//T/8f/w/+//7v/v//H/9f/3//r//f8BAAQABgAHAAgACAAHAAcABwAGAAUABAAFAAQAAwACAAAA///+//3/+//6//n/+P/5//r//P/+/wAAAwAFAAUABQAFAAUABAADAAIAAQAAAAEAAgADAAMABQAGAAcACAAIAAcABQAEAAMAAgD///z/+f/3//T/8v/x//H/8P/w//D/8f/z//T/9//7//7/AQAEAAcACQAKAAsADAAMAAsACwAKAAkACAAHAAcACAAIAAgABwAFAAMAAQD+//z/+f/3//X/9P/y//H/8f/y//T/9f/3//n/+v/6//r/+//9//7///8AAAEAAwADAAQABgAHAAkACQAJAAkACAAHAAYABgAGAAYABgAGAAUABAADAAIAAAD///3//P/6//j/9//1//X/9v/3//j/+f/7//z//f/9//7////+//7//v/9//v/+//7//3//v8AAAEABAAGAAgACQAKAAsACwAKAAkABwAFAAIAAAD+//3//f/9//z//f/9//7//v//////AAD////////+//3//f/8//z//P/8//v/+//6//r/+//7//3//v///wEAAgADAAQABQAFAAYABgAFAAMAAgABAP///v/+//3//f/9//3//v/+////AAABAAEAAgACAAIAAQABAAAAAAAAAP////////7//v/+//7//v/+//////8AAAAAAAAAAAEAAQABAAEAAQAAAAAA/////////v/+//7//v/+//7//v//////AAAAAAAAAAD//////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAEAAQAAAAAAAAD//////v/+//7//v/+//7//v/+//7///////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAQAAAAAAAAAAAAAAAAAAAAAA//////////////////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///////////////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///////////////////////////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=", "howl": "AAD////////////////////////////////////////////////////////////////+//7//v/+//7//////////////////v/+//7//f/8//r/+P/3//b/9v/1//T/8v/w/+//7f/s/+z/7P/s/+z/7f/t/+3/7v/w//L/9P/1//b/+P/7/wEACAAQABcAHgAkACkALQAzADoARABPAFkAYgBpAG0AbQBrAGcAYQBZAFIASwBHAEMAPwA7ADcAMgAsACYAHgATAAUA+P/t/+P/1//L/73/sP+k/5j/jf+E/33/ef92/3T/c/90/3X/d/96/4D/if+T/5z/pP+q/6//tf+9/8j/1P/g/+r/8f/2//v/AAAGAA0AFwAkADQARQBWAGgAeQCGAI0AigB8AGYATgA5ACwAJwAqAC4AMQAwACoAIAAUAAgA/f/1//H/8P/x//X/9//2//H/5f/U/7z/ov+K/3n/cv91/3//jf+Y/6H/pf+o/6r/rf+0/8T/4P8CACcASQBlAHgAgQB+AHAAXgBPAEsAVgBtAIsAqgDHAN0A6wDwAO0A4wDUAMAAqwCYAIgAeQBoAFQAPAAiAAcA6v/N/7P/m/+G/3P/Yv9U/07/T/9V/1v/XP9V/0X/L/8V//7+7P7i/uH+6f73/gv/I/88/1T/a/+A/5L/p//F//D/KABlAJ4AyQDhAOMA0wC4AJwAiQCGAJUAswDYAPwAFgEhARsBCQHuANEAuQCrAKoAswDCAM4AzgC7AJMAWQAYANb/mv9p/0X/L/8h/xr/F/8Y/xv/If8m/yv/MP80/zn/Pf9B/0P/QP80/yH/Cv/z/t7+zv7I/s7+4f4A/yn/XP+c/+n/OwCLAM0A/AAXASQBKAEoAScBJwEoASsBMQE1ATMBJwERAfMA0gC1AKIAoACwAM0A7gAGAQ0B/gDYAKQAaQAyAAQA5v/W/87/xv+2/5j/b/9C/xj/+P7l/t/+6P78/hX/K/83/zf/Lf8f/xL/Ef8g/z7/Zv+P/7P/z//k//D/9P/w/+j/5f/r//v/FAA3AGMAlQDHAPMAEAEZAQcB3QCkAGgANAAPAP//BwAjAEYAZwB+AIUAfQBnAEsAMAAbAA8ADQAQABMAEAAAAOP/vP+T/23/S/8q/wb/4/7F/rD+pv6n/rL+yf7o/gz/LP9F/1X/XP9e/2D/av9//5z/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GAAJAPv/7f/h/9f/z//K/8v/0v/f//D/BAAYACkANgA8ADwANgArAB4AEAABAPP/5P/X/8z/wv+8/7v/vv/G/9P/5P/4/w0AIAAwADoAPgA8ADQAKAAbAA0AAAD1/+v/5P/e/9r/2P/Y/9z/4//u//z/DQAdACsANQA5ADkAMwAqAB8AEgAFAPj/6//e/9L/x//B/7//w//M/9v/7v8CABUAJAAuADIAMQAqACEAFgAKAP//9f/t/+X/4P/b/9n/2f/d/+X/7//9/w0AHAApADMAOAA4ADMAKgAfABMABwD7//D/5f/b/9P/zP/I/8j/zv/Y/+b/+P8KABoAJgAtAC4AKwAjABoADwAFAPv/8v/q/+P/3v/c/9z/4P/n//L//v8MABgAIgApACwAKwAnAB8AFwANAAMA+P/u/+T/3P/V/9H/0f/V/93/6P/1/wMAEAAaACIAJQAkAB8AGAAPAAYA/f/2//D/6//o/+j/6P/r/+//9f/9/wUADgAWABwAIAAhAB8AGwAVAA8ABwAAAPj/8f/q/+P/3//c/9z/3v/k/+v/9P///wkAEQAXABoAGgAYABQADwAJAAIA/P/1//D/7P/q/+n/7P/w//b//v8GAA4AFAAZABwAHQAbABcAEwANAAcAAQD7//T/7v/o/+P/4P/g/+L/5//v//j/AQAJABAAFQAWABUAEwAOAAkABAD///v/9v/z//D/7//u//D/8//3//z/AwAJAA4AEgAVABUAEwAQAA0ACAADAP//+v/2//L/7v/s/+r/6//t//H/9v/8/wMACAANABAAEAAPAA0ACgAHAAMAAAD9//r/9//1//P/8//z//X/+P/8/wEABQAJAAwADgAOAA0ACwAIAAUAAwAAAP3/+v/3//T/8v/x//D/8f/z//f/+/8AAAUACQALAA0ADQALAAkABwAEAAEA///9//z/+v/5//n/+f/5//r//P///wEABAAGAAgACAAIAAcABgAEAAIAAAD+//z/+//5//j/9//2//b/9//5//z//v8BAAQABgAHAAgABwAGAAUAAwACAAAA///9//z/+//7//r/+v/7//z//f///wEAAwAEAAUABQAEAAQAAwACAAEAAAD///7//f/8//v/+//6//v/+//8//7/AAABAAIAAwAEAAQAAwADAAIAAQAAAP/////+//7//f/9//3//f/9//7//////wAAAQABAAIAAgABAAEAAQAAAAAAAAD//////v/+//3//f/9//3//v/+//////8AAAEAAQABAAEAAQABAAAAAAAAAP////////////////7//////////////wAAAAAAAAAAAAAAAAAAAAAAAAAA/////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", "huff": "AAAAAAAAAAAAAP///v/8//n/9v/z//D/7v/u//H/9v/8/wEAAwAEAAIA/f/3//H/7v/v//H/8v/1//r//f/8//f/8f/v/+7/7f/p/+n/8f///w0AHAAsADsARQBGADwAJwANAPT/4f/Y/9f/2P/U/87/yP/F/8f/0v/q/w4AOQBfAHUAdgBkAEAABwDE/4n/Yv9J/zn/Of9W/4v/yP8BAD4AjADiACUBQwFBATABFAHmAKoAcwBGAAgAn/8R/3f+4v1b/fn85fw+/Qb+F/83ACQBuQH1AfEBxgGMAU4BEwHdAKsAeABBABEA/P8FAAwA5/+L/yH/2v7J/ub+Ov/Y/7IAkAE/ArMC/QIhAwMDhgK+Ad8ABwAs/0n+jP04/Wr9Bv7O/of/GQB7AJcAYADx/3H/+/6Z/j7+4f2j/b/9Tf4u/0IAeAGwAqYDFATXAwsD/wEAATkAyv/J/yUArwAsAWkBPgGyAPT/L/90/tH9Xv0r/Tr9hP0K/tz+AgBUAX0CPgOEA1MDvQLpAREBXADF/y7/iP7y/Y/9af17/cP9Pv7W/m7/8/9WAIcAggBhAEoAPgAuACgASwCLAK8AlgBWABMA0P97//7+Yf7Q/YH9fv2n/eT9Lv6A/sb+8/4Q/0n/0f+mAIwBSQLPAhgDAANwApYBwQAdAKT/Sv8T/xD/SP+o/w4AYQCgANQA9wDuAKEAHACK/wT/lP5e/pf+Wv+DAMQBwAI+AzQDqQKcASQAo/6b/U39l/04/gT/2P+LAP0AHAHjAGIAxv87/9L+lP6q/jr/JAAHAYIBgwFIAQ4B1QB7AP//gv8K/4X+Bf7R/TH+L/+GAL0BbwKHAiwCdwF7AIH//v41/wIACgEDAr8CEAO/Ar0BTwD4/i/+G/6P/kL/8v9XACAANv/n/bD8+Pv+++L8hP5sAPUBrgKFAq0BcgAz/2n+ev5u/+IAVgJmA74DHwOeAaf/xv1x/N376vtD/Lj8Tv34/Yf+/P6o/7sA8QHnAn4DswNmA4sCdwGlAFMAdwD8AK0BNwJmAkUC6wFCAUUALv9A/oj9Cv3W/Or8Kv2J/fv9S/5I/jH+h/6B/9oAGgLVAsgC3AE/AGr+7/xG/Kb8BP4LADEC7APeBPEEQwQLA4QB/v/X/jr++v3f/fH9X/44/1wAkAGBAtwCegJzAQUAdP4M/Sn8KvwN/Uf+OP+z/+n/8P++/2j/JP8F/wj/Mv9p/4P/lf///+UA+AHiAogD7QMABMQDZgMeA/YCzgJ7AtYByQBt/xL+7fz3+yL7ffoS+u75WfqT+3r9o/+sATYD5AOjA6cCMgGf/3P+Ef53/nf/7QCKArAD4QMjA9sBegBJ/2D+uf1u/bP9h/6O/3UAUQFhApgDpARBBVYFxgRfAxEBMv5Y+xD5vve09xj5s/vq/gYCegT+BWsGnQWtAzQBBv+S/az8FvwA/Mf8Vv4aAJsB1ALZA3oEaQSTAzIClgAB/5D9SfxE+836M/to/AX+qP8sAWsCIQMSA0YCBAG3/73+PP4Z/jn+of5W/zQACwHFAWACzgLgAl8CPQG4/yX+svxt+5b6nPqy+4z9pP+cAUwDngRpBX4FywRqA5IBev9L/Uj72fl0+Un6GfxU/ncAMAJUA7kDQwMdAsIAqf/i/iz+e/0u/aD9vv4jAH0BpAJzA7sDZAOEAkcB0/9i/lr9Gf2T/Wj+X/+FALsBjwK2AmACyQHhAKL/ev76/UD+7f6c/ygAmgD4AC0BMAEXAfQA1QDHAMEAlwA2AM7/lv+N/5D/sf80ABoB7AEcAngBQADt/uX9S/0Z/WL9Rv6W/80AggG9AcgBzgHHAaIBVwHxAIAAAgB8/xX/+/4j/1r/jv/L/w8ATwCMANAABQH6AJ0AEQCV/0z/M/9P/5//CABlALcAGgGEAb4BmAEeAYAA5f82/1D+cv00/dT92/60/00A6QCKAfUBEALvAawBWQH6AHoAvf/V/vb9Tf3n/Mz8JP0J/jv/RADdAAsB4wB1ANH/F/90/h3+K/54/sT+Av9H/4T/hf85/9z+t/7R/vb+EP88/5v/LQDWAG0BywHwAQICAQLCAUQBvwBPAMr/Fv9W/rb9M/2+/GP8Lvws/HH8EP3u/eT+4//eAKIB8gHGAUgBsAAyAAEAOgDQAJUBXAIDA3gDwAPfA6UDzAJmAe3/1P42/gL+Q/4M/zYAXgElAlsC7wEHAfz/DP8n/kT9lfxK/Ff8oPw0/T/+yP+IAQwD9AMeBJ4DpQJHAY7/2f3Q/ML8Zv1g/q7/SwHLAqEDpAMgA2ACTwHV/1H+ev3F/Qf/sQBVAtID4QTzBOIDUgL+AB8Apf+a//b/WQBOANf/bv9Z/3T/o/8EAJkAMAGiAe8BHwJAAk0CFgJrAYEA3P+9//n/VQCuANIAiwDa/+/+Ff62/U7++P8JAmwDlgPLAnUB1/9t/ub9fP7S/4YBUAOaBKkEdAPCAUQA9f6a/YX8Y/xU/ZX+QP9K/1P/if9N/y7+tvze+/v7mvxA/dz9iv4l/1H/8f5k/jT+kP43/9H/NABUABYAXP8x/u38C/ze+1v8QP1L/kD/yf+W/5n+Kf3Y+x37H/vI+9v8+/3Y/mX/t//I/5v/dP+m/ywApgDIAMMA/wB7AacBEQH3//z+aP4p/lz+Wf8TAeUCEQRPBMsD1AKWASUArf6J/QX9CP0c/eb8cfz5+5j7RPsP+zD70/vu/EP+gf9pAO4AMgFkAboBXQJaA6kEGwYdBwYH1wVOBAMD2QGQAH3/Nv+w/z8AhwDhAJQBLAL5AfoA5P9K/yf/Vv/+/zUBgAIQA5ACeAFhAHj/uf5d/or++v49/zD///7f/vb+Xv8SAPcA6AG9AlkDvgP1A+wDmQMgA8gCsgKpAlQCywGpAUACBANAAwcD4QK2AscB3//h/eL87/wW/an8IfxW/B/9kP2K/RH+6v+qAnIFEAjgCugNhhD7EeMRLRABDbYIpAMi/hL53vUk9Sb25PcU+qn8X/8IAqUEKAd6CZgLRw0TDvQNpA3YDT8Ouw2PC9YH2AJt/Gr0Tev84TzZz9GpzKLKKsxO0dLZCOWd8eb9jQjsEAQXHhuMHbQeAx+xHrkdMBxVGoAYFxdOFuQVbhXJFNkTJRIjD7AK9AQP/kX2d+7m52Tj3eC7357faODA4d3iAuMh4t7g6d9d3+3et96F3yji1+ZQ7WT17v4+CSATxBstI1YpbS1zLkcs2SdTIj4ctxU0D4IJ4AS0AEf8m/c882Dvleti5+Tiod732vDXmdVh1PfUutdi3G/irOnW8Sb61QG6COgOLRQ2GNsaNhymHM8cMx3sHc4ekR/lH9YfzB/DH+QeUhz5F1ASnQsSBGT8gvXM7/7qB+dk5Jrji+Rq5njo+Orm7l30HvoF//UCMQbxCLIL0Q77Eb8UShf2GZYczR6DIIghXyG5H8Yc9xiwFDYQqwsTB6IC2v4u/I36bvky+H32TPTp8ZHvN+3R6sHonue65wnpZOuq7tLyzvdd/QYDSwi5DNgPWBFzEcgQuw84DiIMngntBiMERgF+/gX88PkU+B320vNJ8cPufeyq6ovpVOkS6rDrFe4s8bz0Zvja+wP/4gFlBGIGpwcOCKkHwwacBS0ESgILAOX9SvxP+8D6bPpI+lr6q/pM+zr8Tf1f/nT/uABJAhEExAX/BoYHZwfTBu8FxARZA7MB6P8l/qT8gPun+v/5hflH+VT5q/kq+o/6sfqu+sD6/vpe++L7oPyi/cr+7f/wANABhgL4AhwDFAMOAxgDIAMNA8cCNwJQAS0AA/8G/lf9B/0O/U/9tv1E/gD/4//TAKIBJgJsArUCKwO5AzIEmAQEBWQFhgVXBQgF1ATEBLEEaQTTA/MC4gGzAH//hv4b/mT+Uv/OAL4C3wTIBg8IbQjXB3sGrwTLAg4Bp//F/mr+T/4v/iX+bP4K/9T/rwCUAWQC6gIKA9wCjAJBAh4CDgK2AfgAPwDv/9//v/+g/7r/1f9o/3X+v/2s/a79Xf1p/ZL+dQARAh8DSgQGBt8HIAmdCaIJcwkQCYIILAhgCNgI/AicCPMHPweOBqoFSAS7ArsBOAEuAOn90vrG9wr1bvJF8ELvU++372nw7vH58+z15Pfl+VX7N/xh/Sz/JgH+AvwEWQewCWsLVAx/DOMLUwrxB2UFFQOEAE39C/pa9wD1yfIb8U/wWPAa8XHyFfS49QL3nffE90/4i/nK+sT7Cv1x/tf+9f3f/HP8b/xJ/DX8uvyb/ST+W/4R/64AkQLSA2AE+wTlBRMGWwT/AE395/mX9rjzZPLh8g30mPRq9IH0f/Wz9hT3yvbq9tn35viC+SD6ifvg/ZYA+AKxBCwGLwiwCsUMIA5nD7EQ5RAuD0AMpAkcCFUH0QZuBv0F7gTQAhYA7P1F/VX+ygD1A+gG7ggECp0KBAslC/AKjgohCooJrAjBB0AHXgfFB+sHsweBB8YHogjvCYULSQ3kDowPkw46DHwJBge+BHYCggBe/wz/I/9Y/5n/2P/e/1r/KP6h/HX7AvsD+/T6o/o/+g36NfrF+r37AP06/vf+AP+H/vD9i/2F/eT9cP7O/s7+cf6j/TT8Mfrh92P1ivIz76zrnOiV5tblZeYs6PfqXO7j8U/1ofjK+6b+EQH3AkgEGAWgBRAGagaYBo0GSwbpBZsFlAXZBTEGQQbKBdIEigMhAtIA7/+q/97/OQCIAL8A4wARAXoBTwKoA1sFDAdvCHoJUgoRC6ELyAtgC38KYgkqCNAGUwXQA3MCSgE/ADP/Hv4W/T38s/uW++X7avzg/BH92Pwu/D37OPol+fr3yfak9ZL0pPPn8lPy+PEe8vvybvQv9iT4S/ps/Df+pf8WAdICnQTsBYkGrwaQBhYGVQW0BIkEwAQLBUEFdwXMBQwGpQU+BDYCRgDJ/qf91vyY/CL9Qf50/3cAfwHYAnEEAwaEBwoJZwpCC4oLkAucC5QLEwvTCdwHZgW5AkkApP78/en92/2W/Sj9rPws/Lz7ifu++zX8ZPzK+4X6OPk9+GP3iPb09eX1M/aM9uP2bfc9+Pj4J/nZ+KX46fh9+UD6aPsJ/a7+zP8xAAMAk/9F/1X/k/+o/47/ff9g//j+cP4//ob+9P5G/3//sf/K/6v/U//k/pr+yv6x/ykB7gLoBBAHKAnyCm0MsA2fDtsOMA7bDGoLYwo7Cl0L2g1TEUYVJRk9HD0euR+bITEkAyc8KeAppCf0II4UkwIS7X/XR8UQuJ6vQ6ucqmatRrP9u7LHeNZE5yj40QcAFoAijSx4M0o3nTj/N6I15jEALo4rUSu/LLIuBDChL4Es1iViG/kNe//J8Qbmztw+1rjRNs76ytDH0sQVws2/cb5svqu/v8FUxGnHRste0DjXjuA97Y/9VBAqI+IzT0ETS0VRPlR8VHRSZU5BSOw/tTVeKoweYxLiBYL59+16483Z7tBdyY3DZ798vIu6u7lMukC8dL8pxA3Lq9TV4LnuZ/0LDKAZ+SRsLT8zKDeUOZM6SjoaOV83JTUxMkUuVil7I8ccVBVZDSAF3Pyi9JTs+eT83Y7Xr9G1zCjJbcejx7nJmM0w03raaOO67eX4MwQCD+gYrSEhKRovhzN/NiA4eTiJN1g1CjLLLbYo3yKAHPwVrA+5CUkEjf9++7P3tPNP76nqGeYB4rremdwC3Frd6uCv5kju/Pbe/xoIOA8dFdYZXB2SH1Mgjx9THcQZHhW1D+YJCgRv/mb5JvWb8XrufOuN6M/lbeOO4WTgPeBb4cPjNudq6ynwQ/Vq+j//hgMkBwUKEAw6DYkNCQ3GC9MJTwdJBM0AF/2w+RP3KfVd8/HwQu2r6D3lReW36PrsoO+e8IXxovMz96P7FgDNA1oGvQdkCN8ITAkZCaoHLgWMAooAVP+7/oz+sv4o/9v/lwATATEBEAHZAJMAPQDJ/wX/0/2h/Dn8/Pxm/nD/hv8M/9r+Wv9WAGwBXwLlApoCdgEXAEn/T//z/xwB+gKeBZYIKwsBDVkOng/REIERWBFoEMkOQAyrCIQEpQCK/RP72fiU9kr0T/IM8dnw2/HD87r19faT94r4nfqm/RkBxQS9CNMMlhCxExYW6RdKGR8aFRrgGHEW9RLBDmwKoAawA2IBa//o/UL9qf3k/oQAMgKrA7YEPgV4BZ4FmAXyBD8DegAp/Rn64feu9mj27fYJ+GL5pvqn+2D8/fzf/WP/igHtAw0GlQdqCKEIgQhOCBAIiweLBh4FiwMRArwAWP+p/Z/7U/n/9vX0bPNS8lHxGfCd7hTtzOvg6ijqdOne6Nzo1+m/6xTuW/Bz8oH0rfb++Ev7Q/2i/nf/DQCkAG0BuwLKBHIHRwrZDNAOAhBnEP8P1A4NDdkKUAiJBbwCJgDP/ab7u/kv+Br3nvbf9rz37fhF+or7Xvym/KH8XPyQ+yv6i/ge9yz2x/Xc9Uz2DfdG+D36Gf3EAAIFiQkADvUR/xTpFrAXQRdtFVESdg5yCpkGBgPa/zr9Ivtg+eH3wfYI9nL1t/Tq80rzxPL68frwffA/8VTzHvbZ+Dz7Uf0M/2QApgEmA/UEGAeGCQUMYA6fEMASgRSnFTcWThYQFskVxBXbFYgVcRSOEuQPkQztCF0FIQJU/wL9Hft6+fr3m/ZI9cXzAPKB8BrwBfGl8mT0cfYw+XH8nf9dAsYEJwfYCfAMMhAuE38V1hbdFk4VWhKnDs4KBQdnAyoAgP1g+3/5avfc9Ajyeu+V7WjsBey07JDuK/HH89b1Nff790b4TvhU+F/4QfgP+CX4s/h9+S/6rfoH+zn7KPvf+q769vrJ+9786/3s/vT/0AAUAZ0Avf/s/kv+sf0c/cH8wvz4/Cf9R/1z/a/90f2X/en8BPxl+3D7OPyV/U7/IAG6AuQDxwTbBXEHawlwCz8NsA6ND44PfA5wDOgJhAenBUgEIwP5AbcAbP8z/ir9W/y2+zv7F/t8+1P8Rv0c/uv+1v/SALABTQKcAp0CZgIqAjACngI/A40DHwMIArgAjP+l/gv+xv2r/Vz9jPxI+975kviI9/P2I/dO+F/6Bv3f/50CKgV+B10Jawp0CoAJwAd1Bf0C0gBF/0j+fv2C/Cn7k/kX+Bf32PZV9z74Mvn0+Xz64Po6+6f7VPx9/UD/fQHyA1EGTgi/CcEKlQtZDPAMIQ3ADMkLbAreCEYHzgWtBAMErQNaA9oCNQJ2AZIAmf+8/ir+2f2K/fj8EfwS+1v6Jvpn+vb6wPvA/Or9K/92AMMBDQNVBIgFbwa8BkAGHgXLA8ECMAL1AeUB+AEgAi8C9AFtAcgALQCO/7X+gP34+zv6c/jd9r/1QPVN9b/1gfab9/f4WPqC+238Mv3W/Tb+Iv6L/Yn8Rvvs+ab4ofcN9wX3gvd6+P/5JPy5/j0BMgN6BFQF/QV/BtcGJAeFB+kHGAjxB4QH8AY6BlwFXgRYA1kCTwEcALb+PP3X+5b6efmQ+P333/dG+DL5hvoI/Ij9/f5wANcBKwOMBCQG6AeGCZoK5QpkCjQJcwdCBd0CmADD/n/9v/xe/Cz8+vup+zv70vqQ+oH6n/rk+j77jPup+4b7M/vN+oD6dPrB+lz7LPwk/Uz+mP/SAMcBcgLuAlUDuQMjBJgEFAV7BZAFGgUOBKoCSwExAGP/z/5w/kL+LP4F/sL9gf1T/ST95Pyx/M38Xf1Y/p7/IgHtAgYFSQdnCS0LsAwPDiYPmg8oD9UN5guvCWcHHgXdAsUA/P6N/Xn8zvua+8L7//sY/Az8C/w0/Hj8uPzg/OL8zfzS/CL9tv1g/gb/r/9hAAgBigHbAQkCLAJGAj8CAQJ9Aa0Amf9m/kr9XvyS+9H6Ivqp+Zv5D/rl+tL7qfx1/Vr+Y/9/AJoBowKFAzQEwwRgBSUG+gaaB7QHGQfhBVwE1wJlAeX/PP6D/Pv60/kN+ZT4Z/iO+Pz4mflo+o/7K/0g/xgBywIwBGkFfgZPB78H3Ae0BzUHTgYbBdEDgwIXAXT/p/3d+0r6D/kw+KP3XvdU92f3fveR96j3zPcA+Er4vvhg+Rn6tvoR+yf7Evv2+vD6HfuP+zr8Bv3Y/aj+cf8oALoAHQFRAVwBRwEoASQBWwHMAVYC1wJHA6kD9QMsBGcEzARcBeUFLwYjBs0FOwVrBFcDEQLHAKf/w/4b/rX9lv27/RH+dv7I/vn+Gf9K/6b/MgDYAHsBFwLCAo4DcwRbBSoGxwYtB2UHfwd8B1UH/gZvBp8FgQQWA5UBUgCD/xz/8P7d/tD+uP5x/ur9Lf1W/IP71Ppv+nP68frn+z392f6sALYC5QQGB9cIKQr0CkYLIgt0CjIJbgdQBRsDGgGH/23+pf0H/X78EPzC+4j7SPvu+nz6Dfq4+YL5bPmF+dz5c/o++zL8Tf2I/tP/EQErAhkD1QNJBFcE+QNTA5cC3gElAWcAuf86//n+5v7i/sf+ef73/Vv9x/xM/Ob7i/s7+/362vrR+tf66voV+2/7/fu2/I/9jv6y/+AA4wGRAt8C3gK1ApQCkgKfApMCVALjAVABqwD3/y7/V/6N/e38hfxQ/D/8O/wi/N37bfvx+oP6L/r3+ef5D/py+g370fuv/Jv9kv6e/7YAswFnAskC+AIUAyEDFwP9AukC6gIDAyQDSgN1A6ADuQO0A5YDbgNAA+8CUgJQAQQArP6F/aP8C/zP+w/8zfzd/f3+BgD0ANIBqwKFA2IEOAXnBUcGPgbJBfsE+AP3AigCmgE9AfMAswB/AGAAWwByAJoAuACzAIkAUAAmAB4APQCAAN8AUgHVAWIC8wJ9A/UDSQRpBFAECASrA0wD7QKFAhsCvAFoAQgBggDY/x7/Z/67/Sb9uPx3/Fz8YPyD/L388vwL/Q/9If1h/db9c/4g/8j/YADnAFoBtwEJAmECyQJAA7kDIgRhBF8EDgR5A70C8gEjAVIAjv/q/m/+B/6S/QH9ZPze+4v7bvt5+5b7sPu1+6H7gPtq+3f7r/sD/Gv87vyd/X7+h/+ZAI0BRgK8Au0CzAJPAn4BeQBo/23+lv3b/CT8cfvk+q766/qN+1/8LP3T/VP+sP7l/un+w/6L/l/+V/5+/tH+Ov+o/x0AqQBJAdkBMgJFAh0CyAFQAbQA+v80/3r+8f25/eL9Vv7z/qH/XgArAfcBoQIOAzsDOQMpAxoDCQPuAtQCzALeAgkDVAO9AywEeQR9BCYEeQOSApMBggBS/wL+tPyN+6X6BvrE+ev5fPps+7L8Mf65/xoBMALuAlQDeAN5A3UDfwOdA9ADGgRzBLkEvQRzBPgDcAPbAiACNwEzAC3/Lf4q/SL8JftS+sP5ifms+S76AvsJ/CL9Of5I/0UAFgGjAfUBMAJxArYC7AIPAykDRQNlA4gDrgPVA/QD9wPJA14DtALUAdIAzP/c/hD+Zv3o/LD80/xF/ej9n/5h/ywA8ACVAQgCSwJsAnwCfgJzAlkCMgICAtEBpgF8AU4BHQHuALoAbQD7/2P/rP7s/Ub90PyF/FD8KPwa/Dv8kPwQ/aj9U/4V//H/4ADRAa0CWwPKA/sD/APNA1kDlgKcAZUAoP/P/iH+jf0O/bD8gvxz/Fz8IvzM+3j7Qvs4+1z7nfvl+y78fvzk/Gz9G/7v/tb/rwBkAfMBYgKrAsQCswKHAkEC1QFKAcQAYwArAAoA8//o/+j/6v/k/9P/rP9i//P+dP4D/rf9jv15/XP9iP3K/T/+4f6e/2cAMgHyAZAC7QL9AtACgQIgArsBagE5ASYBGgEFAeUAxgCrAJAAawA6AAQAyf+E/zL/1f57/jL+Bv7//S/+pP5K//P/gAD3AGoB1QEtAnYCuQLxAgwD/gLNApICYwI9Ag0CwQFXAdgATgDB/yz/hP7P/S39x/y0/PH8bv0X/tX+kf82ALYACwE2AUEBOgExAS0BKQEWAecAmAA3ANz/nv+B/3H/Wv84/xP/7P62/mv+F/7P/Zv9df1i/Xj9zf1j/h7/2v+HACUBqwEJAjoCSgJMAkcCOgIgAvoBzQGfAW8BOgECAc8AqACPAIQAiQCgAMAA2gDlAOcA6gDrANQAngBeAC8AEADv/8L/kf9o/1D/Tv9g/3//oP+8/8v/0v/a/+//DgAvAFEAcQCMAJ4AowCSAG8ARwAsAB8AGAANAAEAAAAJAA4AAADc/6P/W/8P/9X+v/7H/tH+wv6V/lj+H/7+/QL+L/50/rn+6P73/uz+2v7Y/vH+H/9P/3r/p//k/zQAiQDVABIBQAFiAXsBhQFzAUQBAQGzAFcA7P+C/zD/Bf/5/vX+5v7O/rv+uf7E/sz+yP61/pr+fP5b/jv+Jf4h/jP+XP6g/v3+aP/X/0UAsQAQAVgBhgGZAZYBhQF1AWkBWgE9ARsBAgH6APkA7wDPAJ4AagA/ABwA+P/S/7X/r//F/+//IwBfAKMA7QA3AXUBlQGKAVgBEgHIAHYAEgCb/yH/wf6W/qT+3/46/63/KwCnABcBewHXASYCWQJnAlkCRAIzAiAC/wHPAZcBYAEwAQUB1wCXAEQA6/+c/1b/Ef/I/n/+Pf4G/t79w/2t/Z/9pf3L/Qj+S/6H/rP+2P4O/2b/2/9SALUACAFVAaIB6wEqAlsCdwJ6AmoCTgIeAscBSAG2AC0Auf9Z/wj/yf6b/n3+af5g/mX+d/6S/rL+3P4W/2L/tf8EAEkAhACwAMEAsgCIAFQAJQAFAPf/+P/+/wQABwAHAP7/7P/c/9X/0//L/7D/hf9Y/y3/+P6t/lb+B/7O/af9if1u/Vf9Tf1U/Wv9jv2+/f39Sv6e/vT+Tf+r/w0AcADPACkBgAHSARUCNAIjAuYBjgEoAbUAOQC7/0r/8f64/p3+l/6f/rT+2/4X/2H/sP8GAGoA0QAmAVwBfQGkAeABKAJjAoUCkwKYApYCgwJRAvoBiwEcAcAAcwAsAOj/qv93/1P/Pv80/y//Mv9D/2j/o//0/0sAkQC2AMEAzADjAAEBHgE3AUkBTQFAASUB/ADIAIsASwALANX/rf+X/4r/ff9r/1j/Tf9L/0j/PP8q/yL/Jv8s/yr/Lv9J/3v/tf/v/ywAbwC2APcAKQFAATMBBwHQAKEAfABVABwA1/+f/4j/i/+U/5P/iP97/3v/jP+o/8L/0f/R/8P/s/+x/8L/2P/f/8//sf+S/3n/Yv9N/0P/Rv9P/1L/T/9I/0D/Nf8w/zf/UP94/6f/z//k/+L/2P/h/wYANQBZAGwAcgBrAFcANgALAN7/uv+h/4z/dv9l/2P/d/+g/9P/AAASAAcA7v/a/8//yP/E/8j/1f/o//7/FgA1AGQApQDnABIBGwEKAecAuAB4ACkA1v+P/2T/V/9l/4r/w/8LAFcAlwDCANgA3gDZAM0AuACaAHQASQAiAAIA5v/D/5v/df9Z/0n/Q/9C/zv/KP8N//H+2f7F/r3+yv7x/iz/bf+j/87/+/88AJMA7gA9AXMBjQGRAYoBhAF8AWsBSgEcAeIAogBfACAA6f+3/4T/SP/9/qr+Xf4h/vn95f3n/f39Iv5R/oj+yP4U/2X/tv8HAGAAxgAwAZIB4wEjAlACZAJdAkgCLgIIAsoBdgEdAdIAkwBTAAoAxP+P/3L/Z/9v/4r/sf/V/+n/8P/6/xEALQBCAFIAagCNALAA0ADxABQBMAE4ASUB9gC1AG4ALwD5/8j/mv92/2T/Yf9p/3v/lf+///n/NwBjAG8AXQA5AA0A3v+u/3z/Rf8N/+X+2v7v/hf/R/98/7T/6v8TAC8ARgBdAG4AbgBhAFQATQBFADMAFQDr/7j/eP8u/+b+rv6Q/oX+gf5//oP+kf6p/sP+3f73/hH/Jv80/0P/W/9+/5z/qf+k/5L/ef9c/0L/K/8a/w3/Bv8N/yj/Wv+U/8f/6/8BAA8AGwAsAEIAVABcAFkAVABOAEMAMgAeAAwA/v/6/wUAHQA3AE8AYABwAIIAnADEAPgAKgFFAUIBLwEiASABIAEUAf8A7ADiAN8A2gDPAL4AsACpAKoApgCTAHcAXwBLAC8ACgDo/9z/6f8AABMAJAA6AFgAeACVAK4AxQDPAMEAngB1AFMAPwA3ADMALAAjABwAGAAWABAABwD3/+H/y/+8/7j/uP+z/6P/jP92/2r/bf98/5D/ov+z/8b/2//w/wQAFgApAEIAXwB8AJcAtADTAPAA/wD0AM0AlgBeACsA+f/F/5H/av9Z/2P/e/+T/6b/vv/g/wIAEwAHAOP/u/+d/4j/cf9T/zL/Gf8S/xv/Mf9Q/3H/jP+b/5//of+l/6j/ov+O/3H/Wv9R/1r/bP98/4n/m/+1/83/1v/N/7v/qv+Y/4b/e/9+/4z/m/+p/7z/2v8FADAAUwBrAH8AkQCZAI8AcwBNACEA8//I/6j/lf+G/3b/aP9k/2v/ff+h/9z/IABbAIcAqQDGAN4A7wD4APoA9wDzAO8A5wDXAMgAwgDDALsAnQBpACgA5/+p/27/O/8T//X+4P7U/tT+3P7m/vf+F/9M/4n/v//n/woAOABxAKoA1QDpAO4A8wD7AP4A+ADuAOsA6QDhANEAugCaAHIASQAkAAgA9f/o/+D/2f/V/9L/0P/N/8z/zv/R/8//zP/J/8z/1v/q/wIAFwAmAC8ANwA8AEMASgBIADQADwDo/8j/rP+M/2r/UP9B/zH/Hf8M/wj/Ev8e/yX/LP86/1P/df+Z/7n/0v/h/+n/9v8PADMAVQBrAHUAfAB+AHUAYABGACoABADU/67/o/+0/9H/7f8FABwAMwBFAFAAVQBYAF8AcACOALIA1ADrAPkA/QD4AOsA1gC6AJgAeABmAGMAXwBPADoALAAjABMA/f/w//f/DQAlADkATgBhAG8AdQBuAFkANgAQAPH/3v/T/87/1f/p/wQAGQAfABcADAAEAAAA+//0//L/+f////j/3f+5/53/iv95/2r/YP9f/2L/Yv9c/1P/UP9X/2X/d/+M/57/pv+j/5v/l/+a/6H/pf+i/5z/lv+S/43/h/+F/47/pf/H/+z/EQAzAFAAYABeAE0ANgAhABUADAD9/+P/xf+t/5v/kf+P/5T/n/+u/7//z//e/+v/9P/1//D/8v///wwADQD9/+T/y/+1/6X/nP+c/5z/lv+P/5P/ov+0/8f/3P/2/w8AKwBLAGwAgACDAIEAiwCmAMMA0QDPAMUAvQC6AL0AwQDFAMYAxADBALoArACVAHgAWQA6ACEADQD4/9z/vP+i/5H/jP+U/6T/tf/D/8//3v/u//v/BQASACYAPgBTAGYAeACEAIMAegBwAGkAYwBbAFEARQA1ACYAGgARAAUA9f/f/8T/pP+G/23/WP9F/zT/Lf83/0z/Zf99/5b/rv/H/+T/BAAiADoAUABoAHsAgwCBAH0AfwCEAIoAjwCTAJYAmwCbAJIAfwBnAFUARgAwAAwA3/+1/5f/gf9v/2T/Yf9o/3f/i/+g/7L/v//N/93/7f/4//3//v/+//r/7v/Y/77/qv+m/6//uv/C/8n/1P/e/+T/5f/o//H/+v/8//r/+P/2//D/6P/e/9L/xP+6/7b/tf+x/6r/pP+g/5//o/+2/9P/8f8JABsAKgAyADQANQA7AEMARwBEADwANAAuAC0ALwAyADUANAAsACIAHQAkADMAQgBLAFEAUwBOAD8AJgALAPL/2//F/7D/mP+A/2//bf97/4//nf+g/6D/qP+8/9z/AgAkADgANwAoAB4AIwAwADgANgAxACsAJAAdABcAEQAMAAIA8P/X/73/p/+c/57/rP+9/8v/0//b/+r/AQAXACQAKAAqADIAPwBKAE0ATABNAE8AUQBSAFYAXgBnAHIAegB7AHIAYwBaAFkAWABOAD8AMgArACoAKAAiABsAGAAeACkANAA7ADsAMQAeAAcA8//j/9T/wf+t/57/m/+g/6v/u//R/+n//P8HAAoACgAMABEAEgAMAAEA+v/5//v/+v/3//f/+/////z/8f/l/97/4v/q//D/8f/x//D/7f/m/9//2f/W/9X/1//e/+r/+v8JABIAEwAMAP7/6v/X/9D/1v/i//D//f8KABMAEQAJAAMAAQD///T/4v/Q/8P/t/+p/5v/lf+Y/6D/pf+r/7b/yf/e//P/CQAhADUAPgA5ACkAFwAIAP///v8GAA8AFAAXAB0AKgA6AEcASQA5ABkA9v/c/9H/0v/Y/9z/3f/e/+H/6f/z//3/CAATAB8AKAArACkAIwAaABEACgAFAAEA/v///wMACwAWACAAJwAoACQAHwAdAB4AGwASAAQA+P/1//3/CAANAAoAAgD6//D/5v/f/93/4P/h/+D/4//x/wYAFwAfAB0AGAAVABQAFgAUAA4ABwAEAAcABgD9/+3/4v/i/+r/9P/2//L/7P/r/+7/7P/k/97/4f/t//r/AQAEAAQAAwD8//L/6f/k/+P/5P/p//L///8KAA8ADwANAAwADwAWAB0AIAAeABkAFAAOAAoACAAIAAgABQD+//b/7v/n/9z/zP+4/6j/pf+y/8r/5P/1//7/BQASACMANwBMAF8AbQBwAGoAYABSAEQAOgA1ADcAOwA+ADkALAAaAA4ABwAEAP///f8BAAsAFQAZABkAFgASAAkA+//s/+H/3//l/+j/4P/P/8z/4/8GABcADAAAABYAUQCIAJMAbwA4AP//yv+c/33/bP9m/23/gv+h/8P/5v8QAD4AXgBeAEMAIwAGAN3/n/9d/zX/Lv80/zf/Of9L/3f/uf8BAD0AZAB7AIkAkwCTAIkAegBzAHMAbgBeAEsAPQA0ACcAFQADAPT/5f/V/8v/yv/Q/9P/0f/W/+n/BgAjADkARwBMAD8AHwD1/8z/pv+E/2b/Uv9G/0D/RP9X/33/s//s/xsAPABQAFwAYQBeAE4AMwAVAPv/6v/f/9r/3v/v/wcAHAAmACUAIwAmACoAKgAjABoAFAARABAADQAKAAkACwAPABEAEAARABQAGQAcABkAEgALAAgABwAHAAUACAAUACUAMwA3ADUANAAzADEAKgAjAB0AGAATAA4ACQAFAAEAAAAAAP7/+f/1//T/9P/y/+v/5P/k/+r/8//4//n/+f/6//3////9//X/6f/g/+D/5v/t//T//P8IABgAJwAyADcAOAA5ADoAOQAyACUAFQAFAPX/4//S/8T/u/+4/7f/uf+7/8D/x//P/9b/2v/b/9z/3v/g/+P/5f/m/+f/6P/q/+7/8v/2//r///8CAAMAAwACAAUACwASABUAEwANAAYAAwACAAQABwAMABMAGgAgACQAKAAqACgAJAAiACUAKwAxADEAKwAhABYADgAIAAIA/v/6//j/+P/4//j/+P/4//f/8//s/+P/3f/b/9v/3P/b/9r/2v/c/+D/5f/n/+f/5//o/+v/7f/v//D/8//4//v//P/7//r/+v/8/wAABAAGAAUABAAEAAQABQAGAAgACAAHAAUABQAHAAsAEQAVABkAHAAeAB8AHQAaABcAFQAVABcAGAAYABYAEgANAAkABwAJAAwADQALAAcABQAEAAEA/P/3//T/8//z//H/7//v//P/+P/9/wEABAAFAAQAAgD///7/AAACAAIAAQAAAP3/+v/2//L/8P/x//P/9v/3//f/9//5//z///8CAAMAAwADAAEA///7//b/8v/v/+3/7f/w//T/9//5//v//f8AAAMABgAHAAcABwAGAAYABQAEAAQABAAFAAUAAwD///3//f8AAAMAAwABAP///////////P/6//n/+P/4//j/+P/5//r/+//6//n/+P/4//v//v8BAAMABAAFAAUABAACAP///v/9//z//P/9//7/AAACAAQABQAFAAQAAgAAAP//AAAAAP7/+//5//n/+v/9////AQADAAYACAAJAAkACQAIAAYABAACAAEAAAD+//3/+//7//z//f8AAAMABQAHAAgACQAKAAkACAAIAAcABgAFAAMAAQAAAAEAAgADAAQABAADAAIAAQABAAIAAwADAAMAAwADAAMAAgACAAEAAQABAAAA/v/9//z/+//7//z//P/7//v/+v/7//z//f/+//7//v/+//7//f/7//j/9//2//f/+P/4//j/+P/5//v//f/+//7//v/+////AAABAAAAAAD///7//f/9//3//f/+//////8AAAAAAAABAAIAAgACAAIAAQD//////v/+////////////AAAAAAAAAAAAAP///////wAAAAABAAEAAQABAAEAAQAAAAAAAAAAAAAAAAAAAP////////////////////8AAAAAAQABAAIAAgACAAIAAQAAAAAAAAAAAAAAAAABAAEAAgACAAIAAgACAAIAAQABAAEAAAAAAAAA/////////////////////////////////////////v/+//7//v//////////////AAD/////AAAAAAAA/////////v/+//7/////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//////////////////////////////////////////////////////////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//////////AAAAAA==", "pant": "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+v/5//v///8BAAMAAwAAAPj/7//r/+r/6//z/wUAGAAiACQAJgArAC0AJwAhAB0AEAD7/+v/5P/g/+D/6f/8/w0AEgAPAAkAAgD3/+//7f/x//P/8f/u/+v/6P/n/+///P8JABMAFwARAAMA+f/1//P/8v/z//T/8P/o/+P/6P/1/wIADQAYACAAIgAeABwAHQAcABgAFwAYABUACwAAAPz/+//5//b/9//2/+3/3v/U/9P/1//e/+r/+P////z/9v/0//j//v8EAA0AGQAhACEAHwAjACYAIAAUAAoABAD9//j/9v/3//n/+//7//r/+//9//3/+//6//b/7//p/+X/4//l/+n/7f/y//n//f/9//n/9v/4////CAAUAB8AJAAhABoAFAAQABAAEgAUABIACwABAPf/7//s/+3/8v/5/wAABAAGAAYABQAGAAcABgAEAAIA/v/2/+//6//o/+T/5P/r//b//v8DAAcACQAGAAAA/P/6//n/+/8BAAcABwAFAAYACAAGAAEAAAAAAAAAAQAGAAwADgAMAAcAAAD4//P/8f/1//v/AgAFAAUAAQD8//r/+v/+/wEAAwACAP3/+f/3//b/9//7/wAABgAJAAgACAAIAAgABgADAAMAAwAEAAYACwAPAA4ACAABAPr/9P/x//T/+f/8//v/+P/1//L/8f/y//j//v8AAP7//P/7//r/+//9/wIABQAGAAYABgAHAAcABgAGAAYABgAGAAUABAACAAAA///8//r/+f/6//v/+//7//3/AAAAAAEAAwAEAAQAAgAAAP7/+//6//r/+//9//7///8AAAAAAQABAAIAAwAEAAQAAwABAP///f/9//7//v///wEAAQABAAEAAQAAAAAAAAAAAAAAAAABAAEAAAD///7//v/9//3//f/+//////////////////////////////////////8AAAAAAQABAAEAAgABAAEAAQABAAEAAAD//////v//////AAAAAAAA//////7//v/+/////////////////////////wAAAAAAAAAAAAAAAAAA////////////////AAAAAAAAAAD//////////wAAAAAAAP////////////8AAAAAAAD//////////////////////////wAA", "peep": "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0P/S/9n/4//t//T/+f/9/wEAAwAFAAkAEQAYABsAHQAfAB0AGAAQAAgA///2/+//6v/p/+z/8P/z//n/AAAGAAoACgAIAAUAAAD4//D/7P/t//H/9//9/wIABQAGAAQAAQD9//v/+//9/wAAAwAKABQAHQAiACEAHAAUAAkA/P/u/+P/3f/b/9z/4P/o//T///8HAAsADgATABYAFQAQAAsACAAJAAwADwAQABAADgAGAPn/6//f/9b/0f/O/9H/2//r//z/CgAWACAAKAArACoAJAAcABMACgABAPv/9v/z//H/7//s/+b/4P/b/9n/2f/c/+T/7v/7/woAGgApADUAOwA8ADgALwAjABUABwD6/+7/5f/g/9z/2v/Y/9j/2P/Z/9v/4f/p//L//P8HABQAIAApAC8AMQAxAC0AJQAbAA8AAQD1/+v/5P/g/9//4P/i/+T/6f/w//n/AQAJABAAFgAcACAAIgAiAB4AFwAPAAYA/P/x/+X/2//S/87/zP/O/9L/2P/g/+n/9v8FABMAHgAnAC4AMgAzADEALQAmAB4AEwAIAP3/8v/n/97/2f/X/9j/3P/j/+v/9P///wkAEwAbACAAJAAlACQAIAAaABIACAD9//H/5f/Z/9D/yP/F/8b/y//S/9v/5v/z/wIAEgAhAC0ANwA+AEMARQBCADsAMgAnABwAEAADAPb/6P/b/9D/yP/D/8H/wP/E/8v/1//k//L///8LABUAHQAkACgAKgApACUAIAAZABEACQAAAPf/7//o/+T/4v/g/+D/4v/m/+z/9P/8/wUADQAVABsAIQAkACQAIQAcABYADwAIAAAA+f/z/+7/6f/m/+X/5f/m/+f/6//w//X/+f/9/wEABgAMABAAEQARABAADwAMAAkABAAAAP3//P/8//z/+//7//r/+//9////AQACAAMABQAHAAgABwAFAAIAAAD9//r/+P/2//T/8v/x//H/8v/z//X/+f/9/wIABwAKAAwADQAOAA8ADwAOAAwACgAIAAQA///7//j/9f/z//H/8P/y//T/9//6//3/AAADAAYACAAJAAoACgALAAoACAAFAAEA/f/6//f/9f/z//L/8f/x//T/9//6//3/AQAHAAwAEAASABMAFAATABAADQAJAAQA///6//X/8v/u/+r/5//m/+f/6f/t//H/9f/7/wIACAAOABIAFQAXABkAGgAYABUAEAALAAYAAQD7//b/8f/u/+z/6//r/+z/7v/x//b/+/8AAAQACAALAA0ADwAOAA0ACwAJAAcABAAAAPz/+P/1//L/8P/v//D/8f/0//j//P8AAAMABgAJAA0ADwAQABAAEAAPAA0ACgAHAAIA/f/5//b/8//w/+7/7f/v//L/9f/4//v//v8CAAUACAAKAAoACgAKAAoACAAGAAMAAAD9//r/+P/2//b/9v/3//n/+v/8//7/AAAEAAcACQAJAAoACwAMAAsACQAHAAUAAgD///3/+//4//X/8//z//P/8//0//T/9v/4//v///8CAAUABwAJAAoACgAJAAgABQADAAIAAQD//////v/+//7//v/+//7//v/+//7///8AAAEAAgADAAMAAwACAAEAAAD///3//P/7//r/+//7//v/+//8//3//v///wAAAQABAAIAAwAEAAQABAAEAAMAAwACAAEAAAD//////v/9//3//f/9//3//f/+//7///8AAAEAAgACAAIAAgACAAIAAQABAAAA/////////v/9//3//f/9//3//f/9//3//v///wAAAQACAAIAAgABAAEAAQABAAEAAAAAAAAAAAAAAAAAAAAAAP//////////////////////////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=", "pff": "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+P/3//z/BgATACEALAAwACQAEAAAAP7/AQAAAPj/7f/l/+b/7//4//z/+//+/wQACgALAAUA/v/7//z//f/+/wMADQAaACEAGwAOAAMAAwALABIAEQALAAYABwALAAsABQD7//X/8//3//3/AQD9//T/7f/r/+7/8P/w/+7/7P/t//H/8//1//r/BAAPABQAFAASAA4ACAAAAP3/BwAXACIAHwAUAAYA+//2//T/8//w/+3/8f/+/w4AFAAPAAgABQAIAAkABwADAP//+//6//z/AQAHAAwADQAKAAUAAAD5//T/8f/x//P/+P8DAA8AGAAaABUADAABAPj/8v/s/+P/2v/Z/+T/8v/5//v/+//8//r/9P/t/+n/5//j/+D/4v/o//L///8LABEADwAMAA0AEQAPAAQA9P/t//H/+/8DAAUABAAFAAgADQAQAA4ACAABAP7/AAAAAP3/+/8AAAkADwAPAAwADAALAAUA/P/z//D/8v/2//v/AQAHAAwADwAQAA8ADAAHAAIA///8//r/+P/3//j/+/8AAAYABgACAP3//v8EAAoACQADAP7//f8AAAEA/P/z/+v/5//r//T//f////z/+v/9/wMABwAGAAIAAAABAAEAAQAAAAAAAQADAAYACQANAA8AEAAPAA4ADAAJAAcABwAIAAkABwAFAAIAAAAAAP/////9//r/+P/4//z/AQADAAMAAwADAAIA///6//f/9f/z//P/9//8/wAAAAD///7//v/+//3//P/6//r//f8BAAUABgADAP7/+v/4//f/+P/5//r/+//+/wIABAAFAAUABQAEAAIA///+///////+//z/+f/4//f/9//4//r/+v/5//f/+P/8/wEABAAFAAMAAQD+//z/+f/1//P/8//3//v//f/9//3/AAADAAMAAQD/////AQADAAQABQAFAAYACAAKAAoACAAFAAMAAwAEAAQAAwAAAP3//P/8//7/AAABAAEAAQABAAEAAQAAAAAA///9//z/+//9////AAACAAIAAgABAAEAAQABAAAA////////AAABAAIAAQABAAEAAgACAAEA///+//7//v///wAAAQABAAEAAQABAAIAAgACAAIAAgACAAIAAgACAAEAAAD///7//v///wAAAQACAAEAAQD///7//v/9//3//f/9//7//v/////////////////+//7//v/+//7///////////////7//v/+////////////////////AAABAAIAAQABAAAA/////wAAAAAAAAAA/////////////////v/+//7//v///////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP////////////8AAAAAAAD//////////////////////////wAAAAAAAP//////////////////////////AAAAAAAAAAAAAAAAAAAAAA==", "pip": "AAD//////////////////////////////////wAAAAD///////8AAAAA/////wAAAgAEAAMAAgABAAIAAwAEAAMAAgADAAUABQAEAAQABQADAP//+v/6////AwABAPz/+P/4//j/9P/u/+//9v/8//z/+P/0//L/8f/w//H/9v/6//3/AAACAAIA///7//r//v8EAAYABwAKABEAFwAaABsAGAAOAP//+P///xAAIAAoACoAIwAUAP//8P/w//v/BgALAA8AEwAQAAMA9v/x/+//4v/M/73/w//a/+7/8f/p/+P/4//e/8//vv+4/8f/4v/9/xAAHQAmACkAHwAHAPL/9P8KACEAMABAAFgAbQBoAEQAFwD+//7/BAAJABoAPABYAFEAJQDx/9b/2v/m/+b/4P/i/+n/6P/c/87/yv/T/93/0/+3/6j/uf/d//X/9//w/+//+f8BAP3/+/8HABQACADu/+//FwA9AD4AKAAgAC8ANAAaAPb/7/8IABwAGAAPABcAIwAcAAAA5//b/9X/0//f//3/HQAoABUA+f/v//r/CQAMAAUAAAACAAcACAAHAAkADQAKAP3/7//q/+n/4P/K/7r/xP/k//7//f/s/+j/8v/u/8//tP/E//r/JwArABYAFQAzAFEASAAdAPv/+f8NACIAOQBWAGwAYQAzAPz/3//n/wQAGwAaAAkA+v/3//X/6f/Y/8//1P/a/87/t/+w/8v/8v/8/9z/uf+5/9z///8LAAgABQABAPP/4P/g//3/JgA8ADwANAAzADIAJwAWAA8AFwAeABkAEAATACAAIQANAPT/5//k/+D/2v/Y/9//6//4/wIACAAHAP//8//l/9z/3P/q/woAMgBLAD0AFQD1//D/+P/7//j/9//4//n/AAASACYAJQADANP/tf+7/97/CAAhACAAEAD5/+L/1v/f//f/CQASABcAGQAQAAAA+/8FAAYA7f/H/8L//f9VAIQAaQAkAO3/2v/h//H/AAANABgAIgAoACcAHgAKAOr/zf/E/9L/6P/2//v//f/y/9D/pP+F/4T/pf/g/yMASQA0APj/zf/b/w8ANAA4ADYARgBTAEEAEADp/+v/EgA4AEcAOwAfAAQA+f/9//T/zv+h/6L/5f9CAHsAbgAzAPn/3f/W/83/w//H/93/8//0/+H/z//R/+H/6P/i/9z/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7f/p/+f/5//q/+3/8f/2//v/AQAHAAwAEAATABUAFgAXABYAFAARAA8ADAAIAAQA///7//f/9f/z//H/8P/w//D/8f/y//T/9v/6//3///8CAAQABgAIAAkACAAHAAUAAwAAAP7//P/7//v//P/+//////8AAAIAAwAEAAUABAAEAAQAAwADAAIAAQABAAEAAAD////////+//3//P/7//v/+//7//z//f/+////AAAAAAEAAQAAAAAA/////////v/+//7//v//////AAAAAAAAAAAAAAEAAQABAAIAAgACAAEAAQAAAAAA//////////////7//v/+//////////////////////8AAAAAAQABAAEAAAAAAAAAAAD//////////////v///////////wAAAAAAAAAAAQABAAEAAQABAAEAAQAAAAAAAAAAAP////////7//v/+//7//v/+//////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//////////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", "puff": "AAD////////////////////////////////////////+//7//v/9//7//v///////f/7//v//v8CAAUABwALAAwACwAHAAQAAwAEAAcACAAFAAAA/f/+/wAAAAD8//H/4//Z/9n/3//q//b///8AAPv/+v8EABQAIgAqACwAJwAdABAAAQD1//L/9//7//X/6v/h/9r/2P/i//X/BAAHAAgAEQAdACEAHQAaABkAFgAQAAwADgASABAAAwDr/9L/w//C/8j/zv/b//v/JQBDAEkAOgAkABUAFAAdACIAFwAEAPb/7f/j/9v/2v/f/+X/9f8WADYAQwA8AB4A7//a/wEASQB6AIYAgwB9AGkARQArADAAQAA5AB4A+P+7/2P/B/+//pT+iP6g/tn+K/+P//b/TQCKALYA2wDzAPYA7QDhAMMAigBJABgA8v/L/6//r//B/8r/yv/O/9D/wP+n/5r/l/+L/3D/Tv82/zP/TP95/6b/0v8QAGoAxwAGASIBJgEbAQIB4QDAAKMAgwBdADEA+/+8/43/gP+H/4z/hv92/2X/Yv91/5X/s//J/9b/4P/o//L/CAArAEYARQAqAAsA9v/w//v/EwAwAEwAaQCEAJUAmQChAL0A4wDsAMcAewAbALP/Tv/u/pb+Uv46/k7+ef6p/tz+Gf9i/7b/FwCDAPEAVAGiAdIB1wGxAXIBMQH1AL8AkABfACMA1f92/xb/yP6c/pr+wv4J/1n/nP/C/8j/uP+p/7H/2f8bAGUAoQC8ALQAkABiADoAJgArAEIAXQBpAF0APgAaAP//8f/t/+j/2f+//6P/j/+I/43/lf+Z/5f/kv+Q/5f/qP/A/9z/9v8NACMAOQBQAGsAiwCuAMsA2QDTALsAmwCBAHMAbABhAEcAGgDc/5j/VP8T/9f+pf6H/or+tf4D/2D/uP/9/y8AVwCAAKcAxADMAMAArQCjAKgAsgCsAIcAQwD1/7n/nv+g/6r/rf+h/5L/j/+h/8T/5//7//////8NAC4AWQB8AIkAgQBtAFsAVABWAFUARwAsAA0A8v/f/9T/zf/I/8b/xP/C/7r/q/+W/4D/bv9i/1z/Xf9n/33/of/S/wgANQBPAFcAVwBcAGcAbwBpAFAAKAABAOr/6P/0/wEABAD9//T/9f8DABoALgA6ADwAPgBFAFIAXABWADoACQDQ/6L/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CwACAPj/8P/q/+X/4v/g/9//3//h/+X/7f/4/wMADgAWABkAGAASAAoAAgD8//j/9v/3//r//v8DAAcACwANAA8ADwANAAkABAD+//v//P8BAAcADQAPAA0ABwD+//T/6v/i/97/3f/h/+j/8P/7/wUADwAWABoAGQAVAA8ABwABAPz/+v/7//3/AQADAAIA///6//T/7//r/+j/6f/s//P/+/8CAAgADQARABMAEwARAA0ACQAHAAUABgAHAAkACgAKAAgABAD///r/9P/v/+r/5v/j/+P/5v/q//D/9////wcADQARABEADwAMAAkABwAHAAgACwAPABEAEwASABAADAAHAAEA+//0/+//7P/p/+n/6f/r/+7/8f/1//n//f8BAAQABgAHAAcABwAGAAUABgAHAAkACgALAAoACQAGAAMAAAD8//r/+P/3//f/+P/5//v//P/9//7//////wAAAQACAAMABAAEAAQAAwABAP///f/8//3//v8AAAEAAgACAAAA/f/5//X/8f/w/+//8P/z//b/+/8AAAUACQAMAA0ADgANAAwACwALAAsADQAOAA4ADgAMAAkABQACAP7/+//5//f/9f/z//H/8P/u/+3/7f/t/+3/7v/x//P/9//7/wAABgALAA8AEQARABEAEAAPAA4ADgAOAA4ADQALAAcAAwD9//j/8//v/+v/6f/p/+r/7f/w//T/+P/8////AgAFAAcACQALAA0AEAARABIAEgARAA8ADAAIAAMA///7//f/8//x//D/8P/x//H/8v/z//T/9f/2//f/+f/8////AwAHAAsADgAPABAADwANAAsACQAGAAQAAgAAAP7//f/7//r/+P/3//b/9f/1//b/9//4//r//P/9////AAAAAAEAAgADAAQABgAHAAgACQAJAAkACAAHAAUAAwABAAAA///+//3//P/8//v/+v/4//f/9v/1//X/9f/2//j/+v/9////AQAEAAYABwAIAAgACAAIAAcABwAGAAYABQAEAAMAAQAAAP7//P/7//r/+v/6//v/+//7//z//P/9//3//v/+//7//////////////wAAAAABAAEAAQABAAEAAQAAAAAAAAABAAEAAQABAAEAAAAAAAAA//////////////////8AAAAAAAAAAAAAAAAAAP////////////////7//v////////8AAAAAAAAAAAAAAAD//////v/+//7//////wAAAAABAAEAAQAAAAAAAAD///////8AAAAAAQABAAEAAQABAAEAAAD///7//v/+//7//v/+//////////////////////////////8AAAAAAAABAAEAAQABAAEAAQABAAAAAAAAAP///////////v/+//7//v////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///////////////////////wAAAAAAAAAAAAAAAAAA/////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///////////////////v/+//7///////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///////////////////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///////wAAAAAAAAAAAAAAAP////////////////////////////8AAA==", "pup": "AAD/////AAAAAAAAAAD//////////wAA//////////////////8AAAAAAAD///////////////////////////////8AAAAAAAAAAAAAAQABAAEAAQACAAIAAQAAAP//AAABAAIAAgACAAIAAwADAAIAAAAAAAAAAQABAAEAAAD+//7//v///wAAAQAAAP3//P/8//z/+//6//r/+//8//7//v/+//3//f8BAAQABQACAAAA/v///wAAAgACAAAA/v/9//z//P/+/wAAAQABAAEAAgACAAAA+//2//X/+f/9//z/+v/7/wAABQAFAAEA/f/7//3/AgAHAAcAAwD/////AAABAP7//P/9////AQAAAAEAAgAEAAUACQAPABMAEwANAAIA+f/3//r/+v/4//r//v8AAAAAAAACAAMAAgD9//f/8//y//j/AwAIAAMA/f/5//T/8v/3//7//f/y/+3/8//+/wUAAgD7//b/9//5//v/AQAHAAgABQACAAMABAAFAAQA/v/3//P/9f/9/wMABgAHAAkADQANAAwADQAQAA8ADAAPABkAIAAdABMACwAHAAUAAQD9//n/8v/p/+P/4v/k/+j/7f/w//D/8//+/woAEgAPAAcAAQABAAEA///8//z//f/+//3//f///wIABAAFAAUABQAGAAgACwAKAAUAAgABAAEA/v/5//X/8v/u/+z/7f/0//3/BQAFAP7/9v/1//f/+v/8////AgAEAAUAAwD+//f/8//0//X/9f/5//3//P/3//j///8GAAoADwAWABcADwAFAAIACAAMAAoAAgD7//j/+//6//T/7//z//7/BgAIAAcABQAIABEAHAAhAB8AGQAUAA0ABgADAAYACwAQABAACQD7/+3/5P/c/9P/z//a/+r/8//x/+z/6v/s/+//9f///wQAAgD8//X/8//3////BAAIAAwAEAAOAAYA///7//r//P8BAAgADwARAA0ACQAIAAwAEAANAAIA9f/y//v/CAAKAAQA/v/9//v/9f/v/+//9v/9/wIACAAOABAACwAEAAAAAwAJAA8AEAANAAkABQD+//r//f8AAP///f8DAA4ADgD7/+X/4f/v////CgAPABEADAABAPj/+f8BAAoADwAMAAIA+v/6/wEABAD8//D/7v/4/wcADgALAAcABwANABAACAD4/+v/5v/p/+7/8v/0//P/8v/z//T/9f/1//b/9v/z/+v/4v/i/+3/+/8EAAcACQAKAAcA/v/z/+7/8//+/wYADQAYACMAHwALAPr/+P/+/wEA/f/8/wUAFAAdAB8AHwAdABYADQAHAAcADAAOAAYA9v/p/+f/7f/w/+z/5v/l/+r/9P8AAAkABwD+//n/AgAQABoAGAAIAPX/7P/x//n/+f/1//T/9f/1//b/+P/8//7/AgAOAB4AIgAWAAYAAAD///3//f8DAAoACAD6/+f/2//d/+v/+v8BAAUADAAUABcAFgAVABQADgAGAAUABwAHAAcADwAcACUAIwAWAAAA5f/T/9b/5v/v/+3/6P/p/+3/8v/2//z/BgAOAA8ACAABAP///v/1/+X/3//m/+//8//1//r//f/+/wMACAALAAoACQALAA0ADgANAAsABgD+//X/8v/5/wIABgACAPX/5P/Y/9n/6P/6/wYADQAVABwAGwAVABMAFwAcACQALAAsACIAFgAPABAAFwAYAAoA8v/g/97/5v/t/+v/5//p//X/CQAdACcAIwAZABEABwD3/+X/1f/E/7X/rf+u/7L/t//B/9T/7f8BAAsAFAAkADgAPwA1ACIAEwAJAAcAEgAiACcAGgAHAPj/5//M/7H/q//D/+X/AgAbADQAQwA9ACkAHwAqADkAOwAsABQAAQD1/+v/3f/W/9j/2//Y/9v/6P/y/+7/5P/o/wsATQCOAKkAkgBaABcA4f/L/9H/0v+3/43/ev+R/8H/7/8OAB0AIwAjACcANAA7ACYA+//b/9r/7P8DABUAEQDs/7r/oP+s/8z/6v/6//v/+f8HACwAVQBjAFAAMwAlACoAMAAmABAA9f/Z/7z/q/+2/9H/3//R/77/yP/7/zwAZABgADsADwD4//n//v/5//H/7//x//r/EgAuADYAJAAIAO7/3v/c/97/0f+y/6D/t//x/yYANAAeAAMA+P/7/wMACgAKAP//8//2/wYAFAAWAAwA+v/t//P/CgAfABwAAgDp/+X/9f8FAAwADwASABYAHQAqADYAMAAVAPL/2P/J/8T/yv/a/+z//P8JABYAJAA3AEkATgBDADUALQAnACEAFgAEAPD/5//k/9z/z//E/7r/sf+0/8n/6f8GABcAGwAVAA8AFAAhAC8ANgA2AC8AIgAUAAkA+//m/9T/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LwA+AEAAOQAtAB4ADwAIAAwAGgAlACUAGgANAAQA///6//j//f8IABIADwD//+n/1//K/8T/w//G/8v/z//U/9v/4v/k/+P/4//r//r/CwAcACsAOQA+ADkAKgAVAAAA7v/j/97/4P/n//L//v8GAAcAAgD+////BAAIAAsADgANAAkAAwD///v/+f/3//r/AQAIAA4AFAAcACMAIwAbAA4ABgAGAA8AHAApACsAHwAGAOz/3P/Z/+L/7v/z//H/7P/p/+n/6P/k/97/2v/b/9//5P/r//T//f8BAAIABAAKABUAHQAeABcACwD///b/8f/u/+r/5v/k/+b/6f/u//X//v8JABQAIAAtAD0ASwBSAE4AQwA1ACcAGQANAAQA/f/1/+v/3v/S/8n/yP/N/9f/4f/o/+7/9v8AAAkADAAKAAgABgAEAAEA+v/y/+z/5//l/+b/6v/w//b/+/8BAAgADwAUABgAGgAZABUADgAFAPz/9f/v/+r/5v/j/+L/4v/j/+X/6v/x//z/BwARABgAHQAfAB4AGgAXABYAFwAZABsAHAAbABgAFAASABEADwALAAYAAAD7//X/7//q/+X/4P/c/9j/2f/c/+L/6f/w//j/AgALABQAGwAhACQAIgAdABUADQAEAPr/8v/q/+X/4P/e/97/4f/n/+3/8P/w/+//8P/1//3/CAARABkAHAAcABgAEAAJAAMAAQACAAQABwAKAAsACAADAP7/+//8/wAABgALAAoABAD8//b/9f/4//v//v8DAAYACAAJAAoACQAGAAIAAQACAAMAAgD///n/9P/v/+3/7v/y//f/+//+//7//////wAAAAACAAMABAADAAAA/f/6//n/+f/2//P/8P/v//H/9v/6//3/AAADAAcACwAPABQAFwAWABMADgAJAAUAAgD///3/+f/1//P/8//1//n//v8EAAoADwASABMAEwAQAA0ACQAFAP//+v/1//L/8f/x//L/8//1//b/9//4//n/+v/7//3//f/+////AAAAAP///v/9//3//v8AAAMABAAFAAUABQAEAAQABAADAAIAAQD///7//P/8//z/+//6//r/+v/6//v//P/9////AAABAAIAAwADAAMAAwAEAAYACAAJAAkACQAHAAQAAgD///3//P/8//3//v8AAAAA///+//z/+//6//r/+//7//z//f/+//7//f/8//v//P/+/wAAAQACAAIAAgACAAMABQAFAAUABAAEAAMAAgABAAAA/v/8//v/+v/6//r/+v/6//r/+v/7//3///8BAAMABAAFAAUABAAEAAQABAAEAAQAAwADAAIAAQAAAP7//P/7//v/+//7//z//f/+//7//v/+//3//v/+////AQACAAIAAgACAAEAAQAAAP//////////AAABAAEAAAAAAP/////+//7//v/+//7//////////////////////wAAAAAAAAEAAAAAAAAA//////////8AAAAAAAAAAAAAAAAAAAAA//8AAAAAAAAAAAAAAAAAAAAA////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//AAD///////////////////////////////////////////////////////////////8AAAAAAAA=", "ruff": "AAD//wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//////v/9//3//f/+//7//////wAAAQACAAQABAAFAAUABQAFAAQAAwACAP///f/8//3//v8AAAEAAQAAAP7//f/7//n/9//1//T/9v/3//j/+f/8//3//v/+//7///8BAAIAAAD7//T/8f/x//H/8v/1//v/AQAGAAkACwANAA0ACwAHAAEA+//3//X/9v/7/wQADAARABMAFwAaABoAEwAFAPP/4f/V/9L/2//s////DwAZAB8AJAAqAC4ALQAmABsADwAFAAAAAQAGAAwADwAPAA4AEwAcACMAIgAZAA0ABgAEAAUABAD///r/+v/8//3/+//2//L/7P/m/+P/5f/r//P/+P/7//r/9//w/+b/3P/X/9j/3P/e/97/3//j/+T/3v/V/9D/0f/V/93/6f/3/wQADwAZAB8AIwAlACUAHwAQAPn/5v/f/+X/7P/v/+3/6v/o/+b/6P/x////DQAYACAAKQA0AD0AQQA8ADEAKgArAC4AKwAeAAwA+v/q/9//3P/g/+T/5//q//H/+/8HABQAHgAkACgALAAtACMAEQACAPz/+f/w/+P/2f/a/+H/5P/f/9r/2//l//D/8//0//j/AgAJAAkABAABAAYADgAWABsAIgAtADgAPwA+ADQAIgAMAPr/7f/j/9T/xf+8/77/yv/b/+n/8/8BABMAJQAuACkAGwAPAA0AEQASAAkA9//p/+f/7f/w/+z/5f/d/9r/2//f/9//2f/P/83/2P/t/wIADwAVABkAHgAjACUAIAAYABMAEQANAAQA+v/x/+z/6//t//P//P8BAAAA/P/5//f/+P/8/wMADAAUABgAGAAYABkAGwAeACEAIAAWAAgA///5//L/5v/b/9b/2//j/+z/9P/8/wYAEAAaAB8AGgAQAAkABgAFAAEA+//2//T/7v/h/9X/0//b/+b/7//z//n/AgARAB8AJgAkAB8AHgAkACgAJgAdAA8AAwD8//f/8P/l/9v/2f/i//L/AAAJAA8AGQAkAC0ALgAnABsADgACAPn/8f/r/+b/4f/f/+D/5P/o/+3/9P/6//7//f/4//D/6v/n/+f/6f/u//b///8KABUAHAAgACAAHgAYAAsA/P/z//D/8f/v/+r/5f/l/+v/8//9/wYADAAQABIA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NwAZAPv/5P/W/9H/1P/c/+P/5P/d/8//vv+s/53/lP+Y/6v/x//h//H/9v/4//r//v8BAAQADAAbADMATgBlAHIAdABrAFwASgA4ACoAHwAWAA0AAgD3//D/8P/z//H/6P/Z/8v/w//A/77/uv+3/7j/u/+//8L/x//R/+P/+v8RACEAKgAuAC8AKgAhABgAFAAXABwAJAAvADgAOQAzACcAFQD5/9j/uv+p/6T/pf+s/7n/yv/Y/9//4f/h/+X/7P/1/wMAFwAtAD8ASwBSAFUAVwBWAFAASABBADcAKAATAAEA+f/0/+3/4//f/+b/8//9/wAA/v/6//H/5P/V/8n/w//A/8L/y//c//L/CwAiADEANgAxACQAEwADAPX/6f/g/9z/3f/d/9n/0P/G/7//v//F/9H/4//9/xoAMQA+AEIAQQA8ADIAIwAVABAAFgAjADIAPQBCAEEAPQA2ACsAHAAGAOz/1v/K/8f/yf/P/9f/4//u//T/9//4//b/8P/h/83/uv+0/7//2f/5/xQAKQA3AEAARABCADwANQAvACoAKAAsADIAMgApABwACwDz/9X/uf+l/5j/kf+R/5j/p/+7/9H/4//q/+b/2//T/9X/4P/w/wIAFwAxAE4AaQB9AIYAhQB7AGsAVwA8ABwA+//c/8L/rf+d/5X/mP+n/8L/4v/9/w8AHAAnACsAJAAZABEADwANAAkACAANABgAIgAqAC0ALgApAB0ADQD7/+f/0//D/73/v//E/8f/yv/N/9L/1v/b/9//5v/v//r/BQARAB0AKQAyADkAOwA4ADIAKQAiAB4AGAAOAAAA8v/l/9r/1P/X/+H/7f/z//T/9P/7/wYADAAMAAgACAALAAwADAAKAAoACgANAA8ADwAOAAwACwAKAAYAAAD9//3////+//v/+f/5//r/+v/4//T/8P/u/+//9P/6/wAABgAMABMAGgAbABUACgABAPj/7v/h/9f/1//g/+n/7//w//H/8v/1//z/BQALAA0ADQAQABUAFwATAAwABAD9//f/9P/z//X/9f/z//H/8f/0//r/AwAMABMAGAAZABkAFgAOAAQA9//s/+P/4P/h/+j/8v/+/wgAEAAXAB0AIAAeABcADAAAAPL/5v/g/+D/5v/r//D/9v/+/wkAEwAaABoAFAAMAAYABQAHAAYABAADAAQABwAKAAwADgANAAgAAAD7//r/+//9//3/+//4//f/9v/0/+7/5v/e/9n/1f/W/93/7P/+/w8AHgApADAANQA3ADQALgAlABsAEQAJAAQAAQD///r/8v/r/+b/4P/b/9b/1f/W/9f/2//i/+v/8//4//z/AAAFAAsAEgAcACMAJQAjACAAHgAZABAACQAGAAMA/f/1/+//7f/r/+f/4f/b/9f/1P/T/9b/3v/p//L/+v8CAAwAFwAhACgAKwArACkAJgAiAB4AGQAVABAACAAAAPn/9f/w/+z/6f/m/+T/4//m/+z/9P/6////BAAJAAwADgAMAAoACQAJAAoADAAPABIAFgAXABQADgAIAAQAAAD5//L/7v/u/+z/6v/p/+z/8P/y//L/9f/7/wEABAAGAAYABgAFAAUABQAFAAQAAgD/////AQAEAAYABgAEAAMAAQD///z/+v/4//b/9P/y//P/9f/2//X/8//y//L/9P/3//z/AQAFAAcACQANABAAEgASABAADQAKAAcABQADAAIABAAHAAgABwAGAAUABQADAP7/+P/y/+7/6//r/+3/8f/0//j/+//+/wIABQAGAAQAAQD+//v/+//8/wAABAAIAAwAEAASABEADgALAAgABAAAAPz/+v/6//n/+P/3//b/9v/2//b/9//4//r//P///wIABAAFAAYABgAFAAQAAgACAAEAAAD////////+//3//f/+//7//v///wAAAgACAAEAAAAAAAAAAAD///7//v/+//3//f/+/wAAAgACAAEA///+//7//f/9//z//P/9//3//v//////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQABAAIAAwADAAQABAADAAIAAQABAAAA///+//z//P/8//z//P/8//3//v///wAAAAD/////AAD///////////////8AAAEAAQABAAEAAQABAAEAAQACAAEAAQABAAAAAAAAAP///v/9//3//P/8//z//f/+/////////////////////v/+//////8AAAAAAQABAAEAAQABAAAAAAAAAAAAAAAAAAAAAQABAAEAAQABAAAAAAAAAAAA/////////////////v///////////////////////////wAAAAAAAAAAAAAAAAAAAQABAAEAAQAAAAAAAAAAAAAAAAD/////////////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/////////////////////////////////////////////////////wAA", "sniff": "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+/8FABsAKAAbAAAA8P/3/wMABAD7//T/9f/7//n/+f8KACAAJwAeAAwA9//x/wAADwATABwAJwAfAA4ACgALAP3/4v/R/9b/4P/i/97/4v/w//z/AAABAAMAAgD7//L/6//n/+j/7v/2//v/+f/5/wgAGAASAP7/7f/m/+//BQATAA4AAQD6/wAAEAAaABMAAwD5//v/AgAHAAwAEwAXABIACgAJAA4AEAALAAQA+//0//b/+v/4//L/6//o//D/AgANAAYA+P/2/wQAEAANAAIA/v8FAAsADQAPAA8ACwAGAAcACwAMAAIA8P/k/+n/+v8JAA0ACgAFAP7/9f/z//j/+//2//H/8v/v/+j/6P/u/+//7v/x//z/BgAGAP//AQAJAAUA+f/2//3/BAAKAA4ADAAHAAYACQAIAAEA9//v/+z/8/8CAA8AEQALAAEA/P///wEA9//s//D/AQAKAAUAAgAIAAwACgAGAAEA//8FAAgABQAAAAEAAwAEAAYABwACAPr/+v8AAAMA/////wcADAAGAPz/+/8CAAYAAwD9//n/+P/8/////v/9/wAAAAD2/+z/6//x//f//P/9//v/+/8BAAQAAQD+/wAABAAFAAcACwALAAYAAgAAAAIABAAAAPj/9v/8/wAAAAAAAAQABwAFAAMAAwACAP3/9P/y//z/BwAKAAcABgADAPz/+f/7//3//P/9/wEAAwAEAAQAAwABAAIABAAEAP//+f/3//n//P///wIABAAFAAYACAAJAAUA/v/3//P/9f/6//7////+//3//P/6//n/+v/8//7////+//7/AAACAAEAAAD///7//f/9//z//P/+////AAAAAAAAAAAAAAIAAgABAAEAAgACAAIAAgAEAAYABgADAP///v///wEAAwAEAAMAAgACAAIAAQD//wEAAgABAP7//v/////////+//7//v/+//////////7//v/9//7//////////v/9//z//f/+//7///8AAAEA///9//7//v///wAAAAAAAP//////////AAAAAP/////+//7//v//////AAAAAAAAAAAAAAAAAAABAAEAAQABAAAAAAAAAAEAAQABAAAAAAD//////////wAAAAD/////AAAAAAAAAAAAAAAAAAD//////////////////////////wAAAAD//wAAAAAAAP////////////////////////////8AAAAAAAD///////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAP//AAAAAAAAAAAAAP////8AAAAA/////wAA/////wAAAAAAAAAA//////////8AAA==", "whine": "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8//v/+v/7f/3/wMACQAIAAYAAwD9//T/7//0//z/AAD+//3//v/+//n/8//z//n/AQADAAIAAwAFAAYABAADAAQABQACAPv/9v/5/wIACQAIAAAA+f/5//z//f/6//n/+v/+/wMACAAPABQAFwAWABQAEwASAA0ABQD9//7/BQAKAAYA/P/0//b/+//+//v/9v/x/+3/6//u//P/9P/x/+//8P/y//T/9P/x//H/9////wMAAQD9//7/AwAJAA4AEgAVABUAEQAOABAAFQAYABUAEQAPAA4ACgAEAP7//P8AAAUABQD///b/7//s/+z/6v/o/+f/5f/j/+D/4f/l/+r/7//y//T/9v/5//7/AgAFAAcACwAPABAADgANABEAGAAdACAAHwAbABYAEgARABIAEQAOAAkABgAGAAYABAD9//f/9f/0//D/6v/l/+L/4v/j/+P/4v/i/+T/5v/n/+j/6//x//j//v8DAAgADQASABQAEwATABQAFQAXABoAHQAcABgAFQAVABYAFgATAA8ADAAMAAsABwABAPv/9v/1//T/8v/v/+3/6//n/+P/4v/i/+H/4v/m/+v/8P/0//X/9v/4//v//v8AAAIABAAIAA8AFAAWABQAEwATABMAEwATABQAFAATABIADgAJAAUABAADAAIAAQAAAP3/+f/0//L/8P/u/+//8P/v/+7/7v/u/+3/7P/s/+//8v/2//v/AQAFAAQAAQAAAAEAAwAGAAcACQANABEAEwARAA8ADQANAA0ACwAIAAYABAADAAIAAgACAAEA/v/7//n/+f/7//v/+//7//z/+//2//L/8//2//j/+P/3//b/9//4//j/+f/6//3///8BAAEAAwAFAAcABwAHAAoADgAQAA4ACgAFAAQAAwADAAEAAQACAAMAAAD9//r/+v/7//v//f8BAAQAAwAAAPv/+f/6//v/+//7//v//f/+//z/+v/4//f/9//4//v/AAACAAIAAQAAAAIABQAFAAQAAwADAAMAAgAAAP//AAACAAQABAADAAEA///+////AQADAAUABgAEAAIAAQAAAP///f/9//7////+//3/+//6//r/+f/5//r/+//8//z/+//7//z//f/9////AQACAAIAAgABAAIAAgABAP////8BAAQABgAHAAYABQAFAAUABAADAAIAAgADAAMAAwACAAAA///+////AAD///3/+//7//z//f/8//r/+f/5//n/+P/5//r/+v/6//r//P/9/////////wAAAgAEAAUABQAEAAQABQAFAAUABAAEAAUABgAFAAQAAQD///7//v///wEAAQABAP///v/+//7//f/8//z//P/8//z/+//5//n/+f/7//z//f/9//3//f/+////AAABAAEAAgAEAAYABwAFAAMAAgADAAQABAAEAAQABAADAAIAAAD//////////wAAAQAAAP///v/9//3//v/9//z//P/8//z//P/7//v/+//8//3//v/+//////8AAAEAAQABAAIAAgACAAIAAgADAAMAAwADAAIAAgABAAAAAAAAAAAAAAD///////////7//v/+//7//v/+//7//f/9//3//f/9//3//v/+//7//v/+//7//////wAAAAABAAEAAQABAAEAAQABAAEAAQACAAIAAgABAAEAAQABAAAAAAAAAAAAAAAAAP////////7//v/+//7//v/+//7/////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///////////////////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP////////////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///////////////8AAP//////////////////////////////////////////////////AAAAAAAAAAA=", "woof": "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////////////////////////////////////////////////////////////////////////AAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAP///////////////////////wAAAQAAAAAAAQABAAEAAAAAAAAAAAD/////AAAAAP//////////AAD///////8AAAAAAAAAAAAAAAAAAP//AAABAAEAAQAAAAAAAQABAP///v///////v///wAAAAD/////AAABAP///v/9//3//P/8//z/+v/5//v//P/9//3//f/9//7//v/+////AQABAAAAAAABAAEAAAAAAAEAAgADAAMABAAEAAQABAAEAAQABAAFAAMAAQACAAMAAQABAAEAAQAAAAAA/////////v/+//7//v/+//3//f/8//z//P/9//z//P/9///////+///////+//7//v/9//3///8AAP7//P/+/wAA/////wAA/////wEAAgABAAEAAwAEAAIAAgADAAEA/v///wMAAwADAAQABQAEAAQABQADAP7/AAAEAPz/7P/k/+j/7v/y//b//v8HAAkAAwD8//j/9//6/wAAAwACAAQACwARABAADQALAAwACwAJAAcABAAAAP///f/5//b/+f8AAAUABgAEAAEA///+//v/9f/y//X/9//2//j/+//8//v/+f/6//7/AAD9//r//v8GAAwACwAIAAUAAwACAAMAAwADAAQABAADAAIAAAD8//r/+//9//7//v///wIABQAHAAcABgAEAAQAAwACAAIAAgACAAIAAgAAAP/////+//7///8BAAAA///+//3//P/7//r/+v/5//v//v8AAAAAAQABAAEAAAD+//3//v///////v/8//3//f/8//v//P/9//7//v/+////AAD+//v/+f/4//f/9//1//X/9//6//r/+//9///////+////AAAAAP//AAACAAMAAgABAAQABwAHAAYABwAIAAgACAAIAAkACQAIAAcABgAEAAMAAwAFAAYABgAEAAMAAwADAAMABAADAAEA///9//v//P/9//7///8AAAEAAAD///7//P/6//n/+f/5//r/+//8//z//P/7//n/+f/8/////v/+////AAD///7//f/9//v/+v/6//v/+//8//3///8AAAEAAAD//wAAAAD+//3//f/+//7//v/9//3//v///wAAAQADAAMAAwAEAAUABQAEAAQABAADAAEAAAABAAEAAgACAAIAAgABAAEAAAAAAAEAAAAAAAEAAgADAAMAAwADAAMAAgACAAIAAwADAAMAAgABAP///v/+//7//f/9//7//v/+//////8AAAAA///8//r/+//8//z/+v/5//r/+f/4//r//f/+/wAAAgAEAAUABAACAAEAAAD///3//P/+//7//f/+////AAAAAP//AAABAAIAAAD+//3//v/+//7//v8AAAEAAgADAAMAAQD/////AAABAAAAAAABAAEAAAD9//3//v////7//f/9//3//P/9//7///8AAP///v/9//7///////3//f/9//3//f/+/////////wAAAQADAAQABgAIAAgABgAEAAQABQAFAAQABQAHAAgACgAKAAoACQAHAAYABgAGAAUABQAFAAUAAgAAAAEABAAFAAUABAAEAAYABgAFAAMAAQD///3//f/+//7//P/7//r/+v/5//j/9//3//j/+f/6//r/+//7//v/+v/4//b/9v/2//X/8//1//j/+f/3//X/8//x/+//7//v/+//8P/x//H/8P/w//H/8P/u/+7/7f/q/+n/6v/r/+z/6//q/+n/6P/q/+z/6//p/+r/7f/t/+3/7v/w/+//7f/s/+z/7f/t/+z/6//s/+7/8P/w//H/8v/z//T/9v/2//T/9v/7//b/+v8yAJQA7gAzAXUBvwEVAlACQgIRAv4B4AF1AfAAiAAFAD//fP4G/s/9qP2G/Yn9wP3g/dX9IP7Q/kz/ev+z/+L/0P+I/yn/yf5U/rv9b/3m/ZX+7/6P/94ALAIjAxwEDAXCBUMGZAYwBggGtAXNBLwD3QLWAZUAV//m/S/8uvrm+W758fiO+L74k/l9+kX7XPyy/bn+kf+FACkBPgEYAbYAAgBf//v+of55/rn+Kv/O/+UAGAIXA0gEtgXcBr0HhAjOCIoIDQg0B+sFewTMArAAfP55/Jb6z/g09+X1LfUU9U713/X39lr4xPlR+/78n/4dAFUBLwLTAlEDhQN0AzMDywKAAoICkwKFAo8CzwIrA6cDNgS0BFYFKgagBqAGywbbBusFbwREA/YBFQA6/pH8r/rn+L/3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BQACAAAA/v/9//r/9P/q/+T/4//m/+r/7v/z//f/+f/7//z//v8EAAkACQAJAAkACAAHAAgACgALAAsADQAOAAkAAQD///3/+f/4//n/+v/9/wMACQALAAwADgASABMAEgATABIADQAJAAQA/f/0/+7/7P/m/9v/1P/W/9n/2P/d/+f/7//2////CAAMAA8AFQAbAB8AIgAjACIAHwAaABUADgAEAP7/+f/1//L/8v/w//D/8//5/wEACwASABYAFgATAA4ABwD///X/7P/j/9v/0//L/8b/xv/N/9b/3v/p//f/AgAKABIAGwAkACsAMQA1ADYAMwAtACUAHgAaABUADAABAPj/8f/s/+r/6f/o/+r/7v/w//H/9f/6//v/+v/8//3/+P/y//H/8v/x//D/8f/0//f/+/8CAAkADAALAAwADgAQAA8ADQAMAA0ADgAMAAkABwAJAAoACgAKAAgABQABAP7/+//4//X/8f/x//L/8f/w//D/8f/z//P/9P/0//X/9v/3//n/+v/9/wIACQAMAA4AEQATABQAEgASABIADwAKAAUAAgD///3/+v/4//j/+f/4//b/+P/6//v/+f/6//3//f/6//n/+v/8//3//v/9//3//v/+//7//v8AAAAAAAACAAUABgAGAAcACQAKAAoACQAKAAkACAAGAAMA///9//r/+f/4//b/9f/z//L/8f/z//T/8//y//L/8//0//X/+P/7//7/AgAGAAsADgARABQAFQAVABQAFAATABAADQAJAAYAAwABAAAAAAABAAEA///8//r/+P/2//T/8//y//L/8f/w//D/8f/y//P/9f/3//n/+f/6//z//f///wIABQAIAAsADQANAAwACwALAAwADQAMAAsACgAJAAcABAACAAEAAAD+//v/+f/3//b/9f/1//b/9//4//n/+v/7//z//f/+/wAAAQAAAP7//P/7//r/+f/6//r//P/9////AAACAAQABQAGAAgACQAKAAkACQAKAAoACAAHAAYABAACAAAA///+//z/+//7//r/+v/6//r/+v/7//v//P/8//3//f/9//3//f/9//z//f/9//7//v/+////AAAAAAAAAAAAAAAAAQABAAEAAQABAAIAAgADAAMABAADAAMABAADAAIAAQAAAP///v/+//7//v/+/////////wAAAAABAAEAAQAAAP////////7//v/9//3//f/9//3//f/9//3//v/+//7//v/+//7//////wAAAQABAAIAAwADAAMAAwACAAIAAgABAAEAAQABAAEAAAAAAAAAAAAAAAAAAAD//////v/+//3//f/9//3//f/9//3//v/+//7//v////////////////8AAAAAAAAAAAEAAQABAAEAAQABAAEAAQABAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//////////////v/+//7//v/+//7/////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////////AAAAAAAAAAAAAAAAAAD///////////////////////////////////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//wAAAAAAAAAAAAAAAAAAAAAAAAAA", "yap": "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//////////////////////////////////AAAAAAAA/////wAAAAAAAAAA////////////////////////AAAAAAAAAAAAAAAAAAAAAP/////////////+//7//v///wAAAAABAAEAAQABAAEAAQAAAP///v/+//7//v/9//3//P/8//3//v/+/////////////////wEAAgACAAEAAQACAAMABAAEAAQAAwACAP///v/+////AAD///7//f/9/wAAAgACAAAA/////wAAAAD///7//f///wEAAgACAAAA/f/7//v//f8AAAIAAwACAP///f/9//3//f/+////AAD//////v/+//3//v8AAAEAAAD///7//////wAAAAAAAP//AAACAAUABQADAAEA///+//7//v//////AAACAAUABwAFAAIA/v/8//v//P/9//7///8BAAQABAADAAIAAQACAAEA///9//3//v////////8AAAEAAAD+//3//v////7/+//5//f/9//5//z///8BAAEAAAD+//3//P/9/////////wAAAAABAAEAAAD+//7//v8AAAIAAwADAAIAAgACAAEA/v/8//v//f8BAAMABAACAAAAAQAFAAgACAAFAAIAAgACAAMAAwADAAIAAAAAAAEAAwADAAMAAgD+//v/+//8//7//v/8//v/+//7//v/+v/6//v//f/+/wAAAAAAAP7//P/8////AAD+//v//P8CAAYABQACAP3/+//6//r/+//8////AQABAP///v/+//3/+f/2//j//P////7//v///wEABAAHAAgABwAFAAQABQAJAAsACgAFAAEAAQAEAAcABwAEAAIAAQAAAP7/+//7//7/AQADAAUABQAGAAYABgAEAAQABAAEAAIA///6//f/+P/5//z//f////7/+//3//T/8v/z//f/+//8//n/9v/1//X/9//6//7/AQABAP7/+//6//z///////3///8GAA4ADgAJAAcACAAGAP//+P/1//f/+v/6//j/9//5//v//P/8//7/AwAIAAoACAAGAAUABwAIAAYAAwACAAYACgALAAsACgALAA0ADgAMAAYA///5//b/9v/3//f/+v/+/wAA/v/6//j/+f/9///////+//z/+v/7//7/AgAFAAYABQADAAIAAgABAAAA//8AAAQABQACAP///v8AAAIAAwACAAEAAgAEAAQAAwABAP3/+f/2//f/+v/8//v/+v/4//j/+v///wAA/v/7//n/+v/7//v/9//w/+z/7P/x//b/+v/8//v/+P/0//T/+P/+/wIABAAFAAcACAAJAA4AEgAVABUAFQAVABIACgACAP//AQACAP///f/9/wAAAwAEAAMAAwAEAAMAAAD+//3//f/7//r/+v/8////AQABAAEAAAABAAMABgAKAAwACwAKAAkACAAEAP3/+v/+/wUACgAJAAIA/P/4//b/9P/2//r/+//2//D/8f/6/wMABQACAP3/+v/4//r/+//5//H/6f/p//D/9//3//T/8//1//j/+v/9/wAAAwAFAAcACAAHAAcACAAKAA4AEQASABAADgALAAkACAAIAAoACgAKAAsACwAJAAYAAQD9//j/9P/x//H/9P/3//X/8f/u/+7/8f/x//D/7v/w//j/AAABAPz/9//6/wEACQAQABYAGQAZABUADwAKAAgABgACAPz/+//9//7/+v/1//f/AAAJAAsABgD9//j/+P/9/wAAAQABAAQACQALAAsACgAIAAQAAQABAAEAAAD9//r/9v/0//T/9f/z//L/9f/7//3//P/3//T/8//2//v/AAADAAYABwAGAAMAAQACAAQABQABAP7///8CAAUABQACAP7//v8AAAAA+v/z//H/9P/4//z//v/7//f/9f/3//r///8EAAgACQAKAAoACwALAAwADgARABMAEgAQAA8ADgAKAAMA/f/8/wAABQAGAAEA+v/1//T/9f/2//X/9P/1//n//v8AAP//+//2//T/+P/9/////v/+/wAAAAD+//n/9v/1//b/+/8BAAUABwAGAAEA+f/y//L/9//9///////+//7///8BAAUABwAIAAgACgAOABEAEQANAAcAAwABAAEAAAD+//r/9f/y//L/9v/8/////P/1//H/9f/+/wUABwAFAAQABQAJAA4ADQAIAAEA/v/+//3///8CAAQAAgD/////AAD///3/+//7//v/+//6//r/+//6//n/+P/5//z//f/6//f/9v/5//v//P8AAAYACwAKAAcACAANAA8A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DAASAAoA/f/2//3/EAAqAEYAXgBqAGgAWABEADQAKQAjAB8AIAAoADQAPwBAADEAEQDl/7j/k/96/2z/aP9r/3H/fP+Q/6//0//0/xEALgBPAGsAegB6AHQAbQBfAEQAJAANAAUABAAFAAQABAAAAPL/3v/K/8H/wf/F/8b/w/+//7z/wP/M/+L/+v8PAB0AKQAzADsAPQA7ADUALgAnACUAKwA2AD8APAApAAwA8P/f/9j/1P/N/8T/vf+4/7X/s/+0/7v/yf/d//b/EgArAD0ASwBaAGkAawBaADkAGwAGAPf/5v/S/8b/xP/G/8T/vP+6/8X/2//y/wIACwATABsAIAAdABcAFQAZACIAKQArACkAJgAiAB4AGQAQAAEA8f/n/+j/7//0//P/7f/l/9r/zv/F/8X/zv/W/9b/0v/V/+X//f8WAC0AQgBTAF0AWwBQAEEAMwAlABQA///q/9z/2P/a/93/2v/T/8z/yv/S/97/6f/w//X/+P/7//z/+//+/woAGwAqADAALQApACgAJgAfABIABAD6//X/8//y//b//P8DAAUA///2//D/7//x//P/8f/u/+v/6v/p/+v/7//4/wQADQARABAADQALAA0ADgANAAkABgACAP3/9//y//D/8v/1//X/8v/u/+3/8f/5/wIACQANABEAFAAXABcAFAARAA8ADwANAAkABQAEAAYACQAIAAMA/f/4//L/7f/q/+v/8P/0//T/8f/v//L/+f8AAAEA/P/1//P/9P/5//7/AgAHAAwAEAATABUAFQATABAADQAIAAIA/P/3//X/9f/z//L/8//2//r/+//4//X/9P/1//f/+P/6//7/AgAHAAwADwASABMAFAAVABQAEgAPAAwACAAEAP7/+f/0//D/7f/s/+3/7//x//H/8P/w//D/8//4//7/AwAFAAcACgAOABEAEQAPAAwACgAJAAcABwAGAAUAAwAAAP3/+v/4//b/9f/1//X/9v/3//j/+v/8//3//v///wEAAgAEAAUABQAFAAUAAwACAAAA//////////8AAAAAAAABAAEAAQAAAP///v/9//3//f/9//7//v//////AAABAAEAAgABAAEAAAD///////8AAAAAAAAAAP////////7//v/+//7/////////AAAAAAEAAQAAAAAA/////wAAAAAAAAEAAQABAAEAAAAAAAAA//////7//v/+//7//v///////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//////////wAAAAAAAAAAAAAAAP//////////////////////////////////////////AAA=", "yip": "AAAAAAAA//////////////////////////////////////////////////////////8AAAAAAAAAAAAA//////////////7///8CAAQAAwAAAP//AAABAAAA/v/8//3/AgAHAAgABAABAAAAAAD+//3//v////7///8BAAEA/v/9////AAAAAAEABgANABAACwD+//L/7f/r/+v/8P/7/wYACwAGAP///f8DAAcABgADAP7/9//v/+z/8f/6/wEA/v/z/+3/+P8OABsAFgAGAPf/8v/5/wQADAALAAIA9//y//n/BQAMAAkABAADAAUABAACAAUADwAWAAwA8v/h/+n/AAAUACAAJQAdAAoA+//+/wkACQD+//P/8//7/wUABAD6//r/CwAUAAMA8f/4/wYAAwD0/+j/5v/1/xEAJAAbAPz/2//N/9z/+v8OAAsA9P/a/9r///8qACsABADn//j/HQAoABcACQACAPP/6v/2/wIA9P/a/87/1v/j/+//+f8DAAwAFQAXAAoA8//u/w8ANwA7AB0A/v/q/97/3P/o//L/7v/g/9j/4////xUAGgAUAAoA/P/6/wkAIgAyADEAHwAGAPv//v/8//D/3//W/93/9P8MABkAFgAJAPn/+P8NACYALQAfAA8ABgD6/+3/8P8AAAoABgD4/+P/0//f/wkANQBCAC8AEgAHABIAIwAhAP3/zf+z/7b/xv/Z/+r/8f/x//L/9f/0//b///8RABoADwD5/+f/3//g/+z/+f/4/+//9P8PACUAIwAYABUAEQAQAB4AMwAzACMAIAAsACgAAQDQ/77/zf/e/+T/6v/r/93/0//g//L/9v/5/woAGwAeABQACwAPACMANAAoAO//pP+D/6v/+P8yAEcAQgApAAgA//8aADUAJgD8/+T/7v8AAAgAEgAhABwA+v/Y/9P/5P/8/xIAEQDq/7n/r//X/xEAMQAoAAwA9f/w/wcANgBVAD8AAgDO/8P/3v8FABwAGQD+/9v/x//Q//D/DwAbAA0A+v8BACkARwAyAPv/1//c//n/HAA0ACcA9P/J/8z/7v8DAAMAAQAKABcAHwAZAP7/2v/J/9r/9//7/+L/wv+9/9z/BAARAAAA6v/h/+r/CwA+AF8AVAAtAA0AAAD3/+v/6P/2/wcACAD9//n//v/z/9f/yv/d////GgAjABIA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lf/t/0oAmADNAN8AzACZAFYAFwDo/8n/tv+y/8b/8v8pAFoAdQB4AGkASQAZAN3/nv9m/zz/Jf8k/zv/af+m/+z/MgBzAKkAzgDcAM4ApwBvADEA9v/F/6H/jf+I/5D/ov++/+X/EQAzAD8AMgAUAPD/0f+9/7P/s/+7/8f/1f/i//L/CwAvAFoAhgCpALoAuACiAH8AVgAsAAAA0v+g/3H/TP86/z7/U/92/6b/3/8YAEcAYQBkAFEAMwAQAO7/0P+8/7X/vP/O/+v/DwA6AGUAhwCYAJQAewBVACkA/P/V/7v/sv+7/9b/9/8VACQAIgASAP3/6f/X/8b/sv+d/4j/e/97/4n/pv/U/xAAUQCKALEAwAC3AJgAaQA0AAYA5//X/83/x//D/8H/v/+8/7z/wv/P/9//7v/9/wwAIAA1AEgAVwBdAFoASwAxAA4A5v+9/5v/hP99/4T/mf+3/9j/9P8KABsAKQA2AEIASQBKAEMANwApAB8AHQAiACsANAA5ADcAKgATAPX/1P+2/5//lP+W/6T/u//T/+v///8RAB0AIwAkACAAGAAMAP3/7v/j/93/3P/i/+//AgAXACoAOAA/ADwAMAAbAAEA5//Q/8L/vv/F/9f/8P8OACwARABRAFEARQAyABoAAADo/9b/y//J/8//3P/u////DAARABAACgAAAPP/5//g/9//4//r//b/AgAPABsAJwAwADUANAAsAB8ADgD7/+b/1f/L/8j/zf/X/+L/7v/4//3//f/5//P/7//v//X/AQAPABoAHwAeABoAFgATAA8ADAAJAAgACQAKAAsACgAHAAQAAgACAAQABwAIAAQA/P/w/+P/2f/T/9P/2f/l//T/AwAPABcAGwAaABYAEQANAAsACwALAAoACAAEAP//+v/1//P/8//1//n//P/+//7//P/4//P/7v/s/+//9f/8/wIABwAKAAwACwAJAAoADAAOABAADwAMAAcAAAD5//T/8v/0//f/+v/9//7//v/+//3//f/9//7///8AAP///v/8//z//f///wEAAwAGAAgACQAIAAUAAgAAAAAAAAAAAP///v/8//v/+P/3//b/9f/2//f/+P/7//3///8BAAIAAwAFAAcACAAJAAkABwAFAAEA/v/7//r/+//8////AgAEAAYABgAEAAEAAAAAAAEAAgADAAIAAQD///7//f/9//3//v/+/////v/9//z/+//7//z//v8AAAMABQAFAAMAAAD9//n/9v/0//T/9v/4//v//v8BAAQABwAKAAwADAAMAAsACQAGAAQAAQD///3/+//5//n/+f/6//v/+//7//r/+v/7//v//f///wEAAgAEAAUABQAFAAUABAADAAIAAgACAAEAAAD+//3/+//7//v/+//8//3//f/+//7//////wAAAQACAAQABQAFAAQAAgAAAP7//P/7//v/+//9////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//////7//////wAAAQABAAIAAgABAAAA///+//3//f/9//3//v/+////AAAAAAAAAAABAAAAAAAAAAAAAAAAAAAA////////AAAAAAAAAAAAAAAAAAD///////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//////////////////8AAAAAAAAAAAAAAAAAAAAAAAD//////////////////////////wAAAAAAAAAA/////////////////////////////////////wAAAAA=", "zip": "AAD/////////////////////////////////////////////////////AAAAAP//////////AAAAAAAAAAD//wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/////////////////////AAAAAAAA///////////+//7//v/+//7//v///wAAAAAAAP///////wAAAAD//////////wAA/////////////wAAAAD///7//v///wAAAAD/////AAABAAIAAgACAAEAAAD///7//v/+/////v/9//3///8AAAEAAQABAAEAAAD///7//v/+////AAACAAIAAgACAAMAAwADAAMAAgABAAAAAAAAAAAAAAAAAAAAAQACAAEAAQAAAAAAAAABAAIAAwADAAMAAQAAAP///////////v/8//r/+v/7//z//f/9//3//f/8//z//P/9//7///8AAP///f/7//r/+//8//3//f/9//z/+//7//z//v8AAAEAAgACAAEAAQADAAUABQADAAAAAAABAAMABAADAAIAAwAEAAUABAACAP///f/9//3//v//////AQADAAQABAAEAAQABQAEAAEA///+//7//////////////////////wAAAQABAAEA/v/7//r/+v/7//r/+v/8////AQAAAP7//P/7//v//P/7//v/+//8//z/+//6//r/+//9/wAAAwAGAAgACAAGAAQABAAGAAgACQAJAAcABAAAAP7//f/9////AAACAAIAAQABAAIAAgABAAAA///+//z/+v/6//v//P/8//z//v8BAAQABAACAP///P/6//j/9//2//X/9f/4//v/AAACAAEAAAAAAAAAAQACAAMAAwADAAIAAQD///z/+//+/wMABgAGAAUABQAGAAcABwAFAAIAAQACAAMAAwACAAAA/P/5//v///8CAAMAAwACAAEAAAD///z/+//7//3//f/7//r//P///wAA/v/8//z///8CAAIA///7//n/+//+/wAAAAD+//z/+//6//z///8DAAUABAAEAAQABQAFAAQABQAGAAMAAAD9//v/+v/6//v//v8BAAEAAAABAAMABQAFAAMAAQABAAEAAgAEAAQAAwABAAEAAgACAAEA/v/7//v//v8AAP///f/8//z//f/+//7//f/8//v//P/7//j/9//4//v//P/+/wIAAwABAP7/+//8//7/AAAAAP7//f/+////AgAEAAUABgAFAAQABAADAAEA///+//7/AAAAAP///f/6//n/+//+/wAAAAD+//z/+//6//j/+f/7//7/AAABAAEAAgADAAEA/////wQACQAMAAwACgAGAAEA//8AAAIAAwACAP7/+//5//z/AAADAAMAAgAEAAcACQAGAAMAAQADAAQABAADAAIAAgABAAAA///9//v/+//9/wEAAgACAAAA/v/9//7///8BAAAA/f/8//7////9//r/9//3//j/+P/2//b/+P/6//v/+v/6//v///8BAAAA/f/9//7/AAABAAMABAAFAAYABgAEAAAA/v/+////AAABAAMABAAEAAQAAwAAAP3/+f/2//b/+P/8//7//v/9//z//f///wEAAQABAAAAAAACAAMABAAFAAUABAADAAMAAwAEAAUABAADAAAA//8AAAEAAQABAAAAAQABAAAA/v/8//n/+P/5//v/+//7//z///8DAAQABAAGAAkACwALAAkABgAEAAIAAgADAAcACgAKAAcAAwD///z/+//8//3/+//4//f/+P/7//3//f/8//r/+v/6//v/+//6//n/+v/+/wAAAAD+//v/9//2//b/+f/6//r/+v/8////AQABAAAAAAAAAP///v/+/wAAAAAAAP///v///wIABAABAP3//P///wQABwAJAAkABgAEAAIAAAAAAAEABAAGAAUAAgACAAIAAwADAAMAAgACAAMAAwADAAEAAAAAAAAAAQACAAMABAADAAIAAAD+//3//v8AAAAA///+//7//v/+//7//v/+//7///////7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//f/9//7//v/+//7//v/9//3//v/+//////////////////////8AAAAAAAAAAAAAAAABAAEAAQAAAAAAAAAAAP/////////////+//3//f/9//3//f/9//z//P/8//z//P/8//3//f/+//7//v/+////AAABAAIAAgADAAMABAAEAAUABQAGAAYABgAGAAYABgAGAAcABgAGAAUABAAEAAMAAgACAAEAAAAAAP/////+//7//f/8//v/+v/5//n/+f/5//r/+v/7//z//P/9//3//f/8//v/+//7//z//f/+/wAAAQACAAMAAwADAAMAAgAAAP///v/+//3//v///wEAAQACAAIAAgACAAEAAAD+//z/+//7//v//P/9////AQACAAIAAgACAAEAAAD+//3//P/8//3//v///wEAAwAEAAQABAACAAEAAAD///7//f/9//7///8BAAMABAAFAAUABAACAAEA///+//3//P/8//z//f///wAAAgACAAIAAgABAAAA/v/9//3//f/9//7///8AAAIAAwAEAAQAAwACAAAA//////7//////wAAAQADAAQABQAFAAUABAAEAAMAAgADAAMABAAEAAMAAgABAAEAAQABAAEAAAD+//z/+v/5//j/9//2//X/9P/y//H/8P/x//L/8//0//P/8//0//X/9//6//z//f/+//7///8BAAMABgAIAAgABAD///z//v8DAAcACAAGAAQAAwABAP///f/7//j/9f/y/+//7f/u//b/AwAQABkAHAAbABoAGQAXABUAFAAVABQAEgAPAAwACAAIAA4AGgAiAB8AFAAKAAcACgANAA0ACwAIAAYACAALAA8AFAAXABcAFAAKAP3/+v8IABkAHwAbABUADQAGAAMAAwAAAPP/3P/G/7//yv/f/+3/7P/j/93/4//2/w4AIAAjACEAJAAoACAADQD2/97/w/+n/4r/Z/8+/x3/Df8S/yj/Ov8e/73+G/47/Qj8nfqH+ZD5MPtC/hcCqwUDCMAIYginB9sG6AW2BCEDBgGc/mf8sfpy+cP47vgB+rz7C/76ABIEYgZwB6cHjgcnB18GnAVPBUcF0QRgA9QAgf39+d724/Tp9CX3kPq+/dn/oQBdABAAtgARAiYDwgNXBLIEPAT7AlMBUf8N/SL7H/oC+or6eftu/PL8Af0Y/YD9DP6j/oz/9QCfAhUE4ASkBHYD8gGrAMH/Mf8d/2b/iP8p/3H+uP1A/Tz9w/22/tL/0QCJAQACMgLEAU0APv7a/Pn8gv4AAcQDsAUlBsIFTwWsBIQDIwLUAHb/G/4N/ST8+fqS+Vn4zPd0+IT6dv16ABsDPAXaBv8HqwjOCHoI4QcTB+oFUQRaAhQAf/3l+v74UvjK+BT6Gvy8/m0BnwNTBaQGVAc1B2MG2QSSAgEAnf1R+/X41vZz9Ur1sfZC+df7qP0V/6YAGwIaA9ADSwRxBJoEvASAA2YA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uP+I/1H/H//7/ur+8v4T/0v/kf/c/yUAYwCUALYAzQDeAOgA6wDiAMwAqQB9AEsAGgDv/8//v//A/9D/5v/7/wcABQD0/9X/rf+D/1//R/8//0b/Xf+A/6r/0//1/w4AHgAqADgATABmAIIAnACwALoAtQCeAHkASwAaAPD/1P/H/8r/1v/m//H/8//o/9P/uf+e/4j/ef9z/3j/h/+g/77/3P/5/xIAKAA8AE4AXABnAG8AcQBtAGEATgA3AB4ABQDw/+H/2f/Z/+L/8P/+/wcACgAFAPr/6v/Z/8n/vf+3/7n/wf/O/9z/6v/1////CQAVACAAKgAyADgAOwA7ADgAMgAnABoADAABAPr/+f/7/wEABgAIAAYAAAD3/+3/4f/X/83/xv/D/8X/y//T/93/6P/1/wEADQAWAB4AIwAoACsALAArACYAHgAVAA0ACAAGAAYACgAOABMAFgAWABIACQD7/+z/3f/Q/8f/wf/A/8P/yf/S/97/6//5/wcAFAAeACQAJQAjAB8AGwAWABEADQAMAAwADgASABcAGwAdABsAFwAQAAYA+//x/+f/3v/W/8//yv/J/8z/0//d/+j/9f8BAAwAFgAdACAAHwAbABYAEQANAAwADQAQABMAFwAaABoAFwAQAAcA/P/y/+n/4v/d/9r/2f/Z/9z/3//l/+v/9P/+/woAFQAeACQAJwAkAB0AEwAHAPz/8//t/+v/7f/y//n/AQAJAA4AEQARAA8ADAAHAAIA/f/6//f/9f/y//H/8P/x//P/9v/6//7/AAABAAAA/v/9//3//v///wEABAAHAAoADgAQABEAEAANAAoABQAAAPv/9//0//L/8v/z//X/9//6//z///8AAAEAAQABAAAA///+//3//P/8//3//v///wAAAQADAAQABQAGAAcACAAJAAgABgAEAAAA/v/8//v/+//7//z//f/9//3//P/8//v/+v/5//n/+f/6//v//v8BAAQACAAKAAsACwAKAAgABgAEAAIAAAD+//z/+//5//j/+P/4//n/+//9////AQACAAMAAwACAAIAAQABAAAAAAAAAAAAAAAAAAAAAAD//////v/9//z//P/8//z//f/+/////////wAAAAAAAAEAAQABAAIAAgACAAIAAgACAAEAAQAAAP/////+//7//v/9//3//f/9//7//v/+//7//v/+//////8AAAAAAQABAAEAAgACAAIAAgABAAEAAQAAAAAAAAAAAAAA/////////////////////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA////////////////////////////////////////////////////////////////////////AAAAAAAAAAAAAAAA" };

// src/audio.js
var voices = {
  white: {
    pitch: 0.993,
    short: ["pip", "peep", "peep", "pip"],
    breath: ["puff", "boof", "zip", "pup"],
    ruff: ["yap", "zip", "yip", "pip"]
  },
  gold: {
    pitch: 0.804,
    short: ["peep", "pip", "peep", "pip"],
    breath: ["boof", "bop", "woof", "ruff"],
    ruff: ["ruff", "yip", "bop", "yap"]
  }
};
var samples = /* @__PURE__ */ new Map();
function mouthEnvelope(data) {
  const hop = sampleRate / 100;
  const levels = new Float32Array(Math.ceil(data.length / hop));
  for (let i = 0; i < levels.length; i++) {
    const from = Math.max(0, i * hop - 2 * hop), to = Math.min(data.length, i * hop + 2 * hop);
    let power = 0;
    for (let j = from; j < to; j++) power += data[j] * data[j];
    levels[i] = Math.min(1, Math.sqrt(power / (to - from)) / 0.13);
  }
  return (time) => levels[Math.floor(time * 100)] ?? 0;
}
function pcm(key) {
  if (!samples.has(key)) {
    const raw = atob(bank[key]);
    const floats = new Float32Array(raw.length / 2);
    for (let i = 0; i < floats.length; i++) {
      const value = raw.charCodeAt(2 * i) + 256 * raw.charCodeAt(2 * i + 1);
      floats[i] = (value >= 32768 ? value - 65536 : value) / 32768;
    }
    samples.set(key, floats);
  }
  return samples.get(key);
}
function layer(data, key, at, duration, speed, volume, skip = 0, fade = 0.046, attack = 4e-3, bend = 0) {
  const sound = pcm(key);
  const start = Math.round(at * sampleRate);
  const n = Math.min(
    data.length - start,
    Math.round(duration * sampleRate),
    Math.floor((sound.length - 1 - skip * sampleRate) / speed)
  );
  for (let i = 0; i < n; i++) {
    const pos = skip * sampleRate + i * speed * (1 - bend * (1 - i / n)), j = Math.floor(pos);
    const value = sound[j] + (sound[j + 1] - sound[j]) * (pos - j);
    const edge = Math.min(1, i / (sampleRate * attack), (n - 1 - i) / (sampleRate * fade));
    data[start + i] += value * volume * edge * edge * (3 - 2 * edge);
  }
}
function voiceNote(output, note, white, take, index, id) {
  const [at, d, pitch, style] = note, group2 = voices[white ? "white" : "gold"];
  const inflection = [1, 1.034, 0.964, 1.015][take];
  if (style === "whine" || style === "howl") {
    const long = style === "howl";
    const skip = index ? 0.163 : [0, 0.052, 0.018, 0.107][take];
    const speed2 = long ? 0.87 * (white ? 1 : 0.928) * inflection : (white ? 1.061 : 0.898) * inflection * (1 + 0.51 * (pitch - 1));
    layer(output, "whine", at, d, speed2, 0.88, skip, 0.095, 0.021, id === "ask" ? 0.115 : -0.046);
    if (long && take === 2) layer(output, "howl", at, d, speed2, 0.18, 0, 0.17, 0.096);
    return;
  }
  if (id === "hushed") {
    layer(
      output,
      "whine",
      at,
      d,
      (white ? 1.1 : 0.88) * inflection,
      0.606,
      [0.034, 0.173, 0.106, 0.01][take],
      0.106,
      0.028,
      -0.12
    );
    layer(output, take % 2 ? "pant" : "huff", at + 0.047, d - 0.047, 1, 0.29);
    return;
  }
  if (style === "ruff") {
    const key2 = group2.ruff[(take + index) % 4];
    layer(output, key2, at, d, pitch * inflection, 0.9, 0, 0.057, 0.019, -0.084);
    return;
  }
  const first = group2.short[take];
  const key = index === 1 ? first === "pip" ? "peep" : "pip" : first;
  const speed = group2.pitch * (1 + 0.56 * (pitch - 1)) * inflection;
  const soft = style === "soft";
  const gain = (soft ? 0.58 : 1) * [1, 0.88, 0.76][index];
  const bend = id === "ask" ? 0.162 : id === "hello" && !index ? 0.094 : -0.15;
  layer(output, key, at, d, speed, gain * (white ? 0.806 : 0.756), 0, 0.066, soft ? 0.043 : 0.027, bend);
  const breath = group2.breath[(take + index) % 4];
  layer(
    output,
    breath,
    at,
    d,
    speed * (white ? 1.04 : 1.48),
    gain * (white ? 0.24 : 0.42),
    0,
    0.08,
    0.016,
    bend
  );
}
function soften(data, white) {
  const k = 1 - Math.exp(-2 * Math.PI * (white ? 2370 : 1990) / sampleRate);
  let a = 0, b = 0;
  for (let i = 0; i < data.length; i++) {
    const x = data[i];
    a += k * (x - a);
    b += k * (a - b);
    data[i] = 1.19 * b + 0.09 * x;
  }
  for (let i = data.length - 1; i >= 1863; i--) {
    const fade = Math.min(1, (data.length - 1 - i) / (0.032 * sampleRate));
    data[i] += fade * ((i >= 3011 ? 0.068 * data[i - 3011] : 0) + 0.043 * data[i - 1863]);
  }
  return data;
}
function synthesize(id, white = false, variant = 0) {
  const take = (variant >>> 0) % 4;
  if (id === "sniff") {
    const data2 = new Float32Array(Math.round(0.224 * sampleRate));
    layer(data2, "sniff", 0, 0.224, (white ? 1.18 : 1.05) * [1, 0.97, 1.06, 1.03][take], 0.84, 0, 0.06, 0.021);
    return data2;
  }
  if (!Object.hasOwn(barks, id)) return renderEffect(id, white);
  const data = new Float32Array(Math.ceil(barkDuration(id) * sampleRate));
  barks[id].notes.forEach((note, i) => voiceNote(data, note, white, take, i, id));
  if (id === "protest") layer(data, "pff", 0.185, 0.153, white ? 1.25 : 1.04, 0.514, 0.015, 0.049, 0.016);
  if (id === "excited") layer(data, "pant", 0.327, 0.084, white ? 1.14 : 1, 0.28, 0.028, 0.023, 0.016);
  return soften(data, white);
}

// src/sound.js
var context;
var master;
var buffers = /* @__PURE__ */ new Map();
var enabled = true;
function unlock() {
  if (!context && globalThis.AudioContext) {
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = Number(enabled);
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -8;
    limiter.knee.value = 5;
    limiter.ratio.value = 6;
    master.connect(limiter).connect(context.destination);
  }
  if (context?.state === "suspended") context.resume().catch(() => {
  });
  return context;
}
function createMix() {
  let vocals, foley2, bus;
  const takes = /* @__PURE__ */ new Map();
  function nextTake(id) {
    let state = takes.get(id);
    if (!state) {
      state = { last: null, queue: [] };
      takes.set(id, state);
    }
    if (!state.queue.length) {
      const pool = [0, 1, 2, 3];
      if (state.last === null) state.queue.push(pool.shift());
      while (pool.length) state.queue.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
      if (state.queue[0] === state.last) state.queue.push(state.queue.shift());
    }
    state.last = state.queue.shift();
    return state.last;
  }
  function prepare2() {
    if (!context || bus) return;
    bus = context.createGain();
    vocals = context.createGain();
    foley2 = context.createGain();
    vocals.connect(bus);
    foley2.connect(bus);
    bus.connect(master);
  }
  return {
    play(key, volume, rate, white) {
      prepare2();
      const call = Object.hasOwn(barks, key);
      const id = key + (white ? "W" : "G");
      const take = (call || key === "sniff") && context && enabled && volume !== 0 ? nextTake(id) : 0;
      return play(key, volume, rate, white, call ? vocals : foley2, take);
    },
    levels(voice, effect) {
      unlock();
      prepare2();
      if (!bus) return;
      for (const [node, value] of [
        [vocals, voice],
        [foley2, effect]
      ])
        node.gain.setTargetAtTime(Math.max(0, Math.min(1, value)), context.currentTime, 0.012);
    },
    capture() {
      unlock();
      prepare2();
      if (!bus || !context.createMediaStreamDestination) return null;
      const dest = context.createMediaStreamDestination();
      bus.connect(dest);
      return {
        stream: dest.stream,
        dispose() {
          bus.disconnect(dest);
          for (const track of dest.stream.getTracks()) track.stop();
        }
      };
    },
    dispose() {
      bus?.disconnect();
    }
  };
}
function play(key, volume, rate = 1, white = false, destination, take) {
  if (!context || !enabled || context.state === "closed" || volume === 0) return;
  const cacheKey = key + (white ? "W" : "G") + take;
  let clip = buffers.get(cacheKey);
  if (!clip) {
    const data = synthesize(key, white, take);
    const buffer = context.createBuffer(1, data.length, sampleRate);
    buffer.copyToChannel(data, 0);
    clip = { buffer, level: Object.hasOwn(barks, key) ? mouthEnvelope(data) : null };
    buffers.set(cacheKey, clip);
  }
  const node = context.createBufferSource(), amp = context.createGain();
  node.buffer = clip.buffer;
  node.playbackRate.value = rate;
  amp.gain.value = volume ?? (Object.hasOwn(barks, key) ? 0.327 : 0.168);
  node.connect(amp).connect(destination);
  const start = context.currentTime;
  node.start(start);
  return {
    level: clip.level,
    get elapsed() {
      return (context.currentTime - start) * rate;
    },
    stop() {
      const now = context.currentTime;
      amp.gain.setTargetAtTime(0, now, 4e-3);
      node.stop(now + 0.025);
    }
  };
}

// src/voice.js
function voicePlayer(notify = () => {
}) {
  const calls = /* @__PURE__ */ new Map(), sounds = /* @__PURE__ */ new Map();
  const mix = createMix();
  let muted = false;
  function caption() {
    notify(
      [...calls.values()].filter((c) => c.manual).map((c) => c.actor.config.name + "　" + barks[c.id].text).join("　")
    );
  }
  function end(actor, status = "interrupted") {
    const c = calls.get(actor);
    if (!c) return;
    calls.delete(actor);
    if (status === "interrupted") c.source?.stop();
    actor.setMouth(null);
    if (c.manual) {
      caption();
      actor.emit("barkend", { name: c.id, status });
      actor.emit("speechend", { status });
      c.resolve(status);
    }
  }
  function clear(actor) {
    for (const s of sounds.get(actor) || []) s.stop();
    sounds.delete(actor);
  }
  function stop() {
    for (const actor of [...calls.keys()]) end(actor);
    for (const actor of sounds.keys()) clear(actor);
  }
  function bark(actor, id = "woof", manual = true, gain = 0.326, rate = 1) {
    if (!Object.hasOwn(barks, id)) throw Error("Unknown bark " + id);
    if (!manual && (calls.get(actor)?.manual || actor.voice && !calls.has(actor))) return;
    if (manual) unlock();
    end(actor);
    const source = muted ? null : mix.play(id, gain, rate, actor.white);
    const c = { actor, id, manual, source, t: 0, rate };
    calls.set(actor, c);
    actor.setMouth(0);
    if (manual) {
      const result = new Promise((resolve) => c.resolve = resolve);
      actor.emit("barkstart", { name: id });
      actor.emit("speechstart", { text: barks[id].text });
      caption();
      return result;
    }
  }
  function watch(p) {
    function interrupt() {
      clear(p);
      if (!calls.get(p)?.manual) end(p);
    }
    p.on("start", interrupt);
    p.on("pairend", interrupt);
    p.on("sound", ({ name, gain, rate = 1, scripted = false }) => {
      const call = Object.hasOwn(barks, name);
      if (call && !scripted) {
        return bark(p, name, false, gain, rate);
      }
      if (muted || !call && !Object.hasOwn(effects, name)) return;
      const src = mix.play(
        name,
        gain ?? (call ? 0.326 : 0.174),
        rate * (call ? 1 : p.white ? 1.073 : 0.972),
        p.white
      );
      if (!src) return;
      if (!sounds.has(p)) sounds.set(p, []);
      const live = sounds.get(p);
      if (live.length >= 7) live.shift().stop();
      live.push(src);
    });
  }
  function step(dt) {
    for (const [actor, c] of calls) {
      c.t += dt * c.rate;
      const time = c.source?.elapsed ?? c.t;
      if (time >= barkDuration(c.id) || c.t > barkDuration(c.id) + 0.6) end(actor, "finished");
      else {
        const [open, round] = jaw(c.id, time);
        const level = c.source?.level(time) ?? 1;
        actor.setMouth(open * (0.28 + 0.72 * level), round);
      }
    }
    for (const [actor, list] of sounds) {
      if (list.every((s) => s.elapsed > 1)) sounds.delete(actor);
    }
  }
  return {
    stop,
    bark,
    step,
    watch,
    end,
    endManual(actor) {
      if (calls.get(actor)?.manual) end(actor);
    },
    get active() {
      return !!calls.size;
    },
    get muted() {
      return muted;
    },
    set muted(value) {
      muted = !!value;
      if (muted) stop();
    },
    mix: mix.levels,
    capture: mix.capture,
    dispose() {
      stop();
      mix.dispose();
    }
  };
}

// src/live.js
async function listen(p, stream) {
  const ctx = unlock();
  if (!ctx) throw Error("Web Audio 不可用");
  const owned = !stream;
  stream ?? (stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false }));
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  const input = ctx.createMediaStreamSource(stream);
  input.connect(analyser);
  const samples2 = new Float32Array(analyser.fftSize);
  let active = true, amount = 0;
  function stop() {
    if (!active) return;
    active = false;
    input.disconnect();
    analyser.disconnect();
    if (owned) stream.getTracks().forEach((t) => t.stop());
    p.setMouth(null);
    p.emit("micend");
  }
  stream.getAudioTracks()[0]?.addEventListener("ended", stop, { once: true });
  p.emit("micstart");
  return {
    stop,
    step(dt) {
      if (!active) return;
      analyser.getFloatTimeDomainData(samples2);
      let power = 0, bright = 0;
      for (let i = 1; i < samples2.length; i++) {
        power += samples2[i] ** 2;
        bright += (samples2[i] - samples2[i - 1]) ** 2;
      }
      const rms = Math.sqrt(power / samples2.length);
      const target = clamp((rms - 6e-3) * 9) ** 0.71;
      amount += (target - amount) * (1 - Math.exp(-dt * (target > amount ? 39 : 19)));
      p.setMouth(amount, clamp(1.19 - 5 * Math.sqrt(bright / (power + 1e-5))));
      p.emit("volume", { rms, open: amount });
    }
  };
}

// src/rocker.js
import * as T9 from "three";
function duck(parent) {
  const main = group(parent);
  const mat = (color) => new T9.MeshStandardMaterial({ color, roughness: 0.58 });
  const mint = mat(5617320), aqua = mat(10020033), maple = mat(14920041), cream = mat(16773066);
  const yellow = mat(16761673), red = mat(15756872), black = mat(3745056);
  ball(main, mint, 0, -0.339, 0.049, 0.785, 0.198, 0.922);
  ball(main, cream, 0, -0.255, 0.012, 0.744, 0.166, 0.861);
  ball(main, mint, 0, 0.051, 0.832, 0.29, 0.465, 0.237);
  ball(main, yellow, 0, 0.493, 0.951, 0.398, 0.365, 0.327);
  ball(main, red, 0, 0.405, 1.248, 0.205, 0.085, 0.172);
  for (const s of [-1, 1]) {
    ball(main, black, 0.211 * s, 0.521, 1.217, 0.034, 0.039, 0.026);
    ball(main, red, 0.283 * s, 0.456, 1.174, 0.043, 0.025, 0.029);
    line(
      main,
      maple,
      [
        [s * 0.24, 0.463, 0.836],
        [s * 0.699, 0.463, 0.836]
      ],
      0.076
    );
    ball(main, mint, s * 0.725, 0.463, 0.836, 0.102, 0.109, 0.106);
    for (const z of [-0.46, 0.43])
      line(
        main,
        mint,
        [
          [s * 0.625, -0.48, z],
          [s * 0.625, -0.61, z]
        ],
        0.062
      );
    const rail = Array.from({ length: 13 }, (_, i) => {
      const z = (i - 6) * 0.21;
      return [s * 0.625, -0.684 + 0.188 * z * z, z];
    });
    line(main, maple, rail, 0.087);
    for (const z of [-1.232, 1.232]) ball(main, red, 0.625 * s, -0.403, z, 0.103, 0.103, 0.103);
    ball(main, aqua, s * 0.704, -0.3, 0.054, 0.102, 0.139, 0.45);
    ball(main, cream, s * 0.796, -0.3, 0.054, 0.022, 0.064, 0.064);
  }
  return main;
}
function rockers(scene) {
  const toys = /* @__PURE__ */ new Map();
  return {
    step(pets, poses) {
      for (const [pet, toy] of toys) toy.visible = false;
      for (const [i, p] of pets.entries()) {
        const amount = poses[i].rocker;
        if (!amount || p.grab) continue;
        if (!toys.has(p)) toys.set(p, duck(scene));
        const toy = toys.get(p);
        toy.visible = true;
        toy.scale.setScalar(amount);
        toy.position.copy(p.root.position);
        toy.position.y = 0.785 * amount;
        toy.position.z -= 0.146 * poses[i].rockAngle;
        toy.quaternion.setFromEuler(new T9.Euler(p.root.rotation.x, p.root.rotation.y, 0, "YXZ"));
      }
    },
    dispose() {
      for (const toy of toys.values()) {
        toy.removeFromParent();
        toy.traverse((o) => {
          o.material?.dispose();
          o.geometry?.dispose();
        });
      }
      toys.clear();
    }
  };
}

// src/gift.js
import * as T10 from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
function gift(scene) {
  const wrap = new T10.MeshStandardMaterial({ color: 16739201, emissive: 7606309, roughness: 0.78 });
  const ribbon = new T10.MeshStandardMaterial({ color: 10220527, emissive: 1590595, roughness: 0.45 });
  const dots = new T10.MeshStandardMaterial({ color: 16771775, emissive: 7816491 });
  const box = group(scene);
  box.name = "present";
  const base = add(box, new T10.Mesh(new RoundedBoxGeometry(0.774, 0.622, 0.774, 3, 0.032), wrap), 0, 0.313, 0);
  const lid = add(box, new T10.Mesh(new RoundedBoxGeometry(0.812, 0.14, 0.812, 3, 0.032), wrap), 0, 0.65, 0);
  for (let i = 0; i < 4; i++) {
    const face = group(box);
    face.rotation.y = Math.PI * 0.5 * i;
    for (let x of [-1, 1])
      for (let y of [-1, 1]) ball(face, dots, x * 0.206, 0.302 + 0.149 * y, 0.386, 0.085, 0.085, 6e-3);
    add(face, new T10.Mesh(new RoundedBoxGeometry(0.086, 0.637, 0.014, 1, 6e-3), ribbon), 0, 0.319, 0.388);
    add(face, new T10.Mesh(new RoundedBoxGeometry(0.084, 0.144, 0.014, 1, 5e-3), ribbon), 0, 0.65, 0.407);
  }
  for (let s of [-1, 1]) {
    const k = group(box);
    k.rotation.y = s === 1 ? Math.PI / 2 : 0;
    add(k, new T10.Mesh(new RoundedBoxGeometry(0.087, 0.013, 0.818, 1, 5e-3), ribbon), 0, 0.722, 0);
    line(
      box,
      ribbon,
      [
        [0, 0.758, 0],
        [s * 0.125, 0.896, 0],
        [s * 0.254, 0.874, -0.027],
        [s * 0.233, 0.799, -0.066],
        [0, 0.746, 0]
      ],
      0.028
    );
    line(
      box,
      ribbon,
      [
        [0, 0.769, 0],
        [s * 0.095, 0.759, 0.097],
        [s * 0.238, 0.749, 0.179]
      ],
      0.024
    );
  }
  ball(box, ribbon, 0, 0.78, 0, 0.073, 0.057, 0.063);
  box.position.set(0, 0.01, 1.015);
  const prop = v(0, 1.01, 1);
  return {
    box,
    targets: [base, lid],
    prop,
    step(dt, poses, pets, hide) {
      const index = poses.findIndex((p) => p.gift > 0), amount = index < 0 ? 0 : poses[index].gift;
      const to = v(0, 0.01, 1.015);
      if (index !== -1) to.lerp(pets[index].root.localToWorld(v(0, -1.132, 0.851)), amount);
      box.position.lerp(to, 1 - Math.exp(-16 * dt));
      box.rotation.y = -0.234 * (1 - amount) + (index < 0 ? 0 : pets[index].root.rotation.y) * amount;
      box.rotation.z = (index < 0 ? 0 : pets[index].root.rotation.z) * amount;
      box.scale.setScalar(hide ? 0 : 0.94);
      box.visible = !hide;
      prop.set(box.position.x, box.position.z, hide ? 0 : 1 - amount * 0.73);
    }
  };
}

// src/sdk.js
function shadow() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const g = canvas.getContext("2d"), grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(77,39,21,.43)");
  grad.addColorStop(0.55, "rgba(89,47,26,.18)");
  grad.addColorStop(1, "rgba(86,42,20,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const mesh = new T11.Mesh(
    new T11.PlaneGeometry(3.29, 2.17),
    new T11.MeshBasicMaterial({ map: new T11.CanvasTexture(canvas), depthWrite: false, transparent: true })
  );
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}
function createWorld(target, options = {}) {
  const host = typeof target === "string" ? document.querySelector(target) : target;
  if (!host) throw Error("找不到容器");
  const renderer = new T11.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: !!options.capture
  });
  const canvas = renderer.domElement;
  canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:none";
  host.append(canvas);
  const scene = new T11.Scene(), camera = new T11.PerspectiveCamera(24, 1, 0.1, 100);
  if (options.transparent === false) scene.background = new T11.Color(options.background ?? 16772055);
  const sun = new T11.DirectionalLight(16773088, 1.97);
  sun.position.set(-4, 6, 4);
  scene.add(new T11.HemisphereLight(16774630, 16762296, 2.02), sun);
  const pets = [], ground = /* @__PURE__ */ new Map(), debug = debugBalls(scene), cast = ensemble(pets, options);
  const parcel = gift(scene), toys = rockers(scene);
  parcel.box.visible = false;
  const sound = voicePlayer((text) => options.onCaption?.(text));
  const ray = new T11.Raycaster(), plane = new T11.Plane();
  const abort = new AbortController();
  let mic, micId = 0, held, clock = 0, last, raf, disposed = false, pointer, angle = 0, zoom = 1, focus = 0;
  const world = {
    get muted() {
      return sound.muted;
    },
    set muted(v2) {
      sound.muted = v2;
    },
    unlockAudio: unlock,
    captureAudio: sound.capture,
    setAudioLevels: sound.mix,
    stopAudio: sound.stop,
    scene,
    camera,
    canvas,
    pets,
    cast,
    add: add2,
    remove: remove2,
    step,
    dispose,
    resize,
    set debug(b) {
      debug.group.visible = !!b;
    },
    get debug() {
      return debug.group.visible;
    },
    set autonomous(b) {
      cast.auto = b;
    },
    get autonomous() {
      return cast.auto;
    },
    view(a = 0, z = 1, x = 0) {
      angle = a;
      zoom = clamp(z, 0.45, 2.4);
      focus = x;
      resize();
    },
    async playTracks(project) {
      unlock();
      const rows = pets.map((p) => validateMotion(project.tracks[p.kind]));
      if (!rows.length || rows.some((m) => m.duration !== rows[0].duration))
        throw Error("缺少轨道或时长不匹配");
      const names = await Promise.all(pets.map((p, i) => p.loadMotion(rows[i])));
      world.stop();
      pets.forEach((p, i) => p.play(names[i]));
    },
    play(id, order = pets) {
      return cast.pair(id, order[0], order[1]);
    },
    stop() {
      cast.stop();
      cast.touch();
      sound.stop();
      world.stopMic();
      for (const p of pets) p.play("idle").layer(null).preview(null);
    },
    async microphone(p, stream) {
      world.stopMic();
      sound.stop();
      const id = micId, task = await listen(p, stream);
      if (micId !== id || disposed) {
        task.stop();
        return;
      }
      mic = task;
    },
    stopMic() {
      micId++;
      mic?.stop();
      mic = null;
    },
    hit(e) {
      const rect = canvas.getBoundingClientRect();
      const pos = new T11.Vector2(
        (e.clientX - rect.left) * 2 / rect.width - 1,
        1 - (e.clientY - rect.top) * 2 / rect.height
      );
      ray.setFromCamera(pos, camera);
      pointer = { ...pos, time: clock };
      return ray.intersectObjects(
        pets.flatMap((p) => p.targets),
        false
      ).find((h) => {
        for (let o = h.object; o; o = o.parent) if (!o.visible) return false;
        return true;
      });
    },
    frame: () => renderer.render(scene, camera),
    snapshot() {
      world.frame();
      return canvas.toDataURL("image/png");
    }
  };
  function resize() {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, options.pixelRatio ?? 1.75));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const wide = pets.length < 2 ? 3.47 : 6.51;
    const height = Math.max(4.08, wide / camera.aspect) / zoom;
    const dist = height / (2 * Math.tan(Math.PI / 15));
    camera.position.set(focus + dist * Math.sin(angle), 1.498 + dist * 0.133, dist * Math.cos(angle));
    camera.lookAt(focus, 1.429, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    for (const p of pets) p.uniforms.pixels.value = 0.425 / canvas.height;
  }
  function add2(kind, config = {}) {
    const p = createActor(kind, { density: options.density ?? 0.65, ...config });
    if (config.x == null && pets.length === 1 && pets[0].home.x === 0) {
      const a = pets[0];
      a.s = -1;
      a.home.x = a.root.position.x = -1.482;
      p.home.x = p.root.position.x = 1.482;
      p.s = 1;
    }
    sound.watch(p);
    p.lookAt = (other) => {
      const d = other.root.position.clone().sub(p.root.position);
      return p.layer({ look: clamp(Math.atan2(d.x, d.z) * 180 / Math.PI, -52, 52) });
    };
    p.walkTo = async (target2, { gap = 2.58, speed = 1.6 } = {}) => {
      const from = p.home.clone();
      const to = target2.root ? target2.home.clone() : v(target2.x, from.y, target2.z);
      if (target2.root) {
        const dir = from.clone().sub(to);
        if (dir.lengthSq() < 1e-3) dir.x = p.s;
        to.addScaledVector(dir.normalize(), gap);
      }
      const d = to.clone().sub(from);
      if (d.length() < 0.01) return "finished";
      const length = Math.max(0.51, d.length() / Math.max(0.1, speed));
      cast.stop();
      return new Promise((resolve) => {
        let off;
        p.play((pose, t) => {
          const f = clamp(t / length);
          const k = Math.sin(Math.PI * f) ** 0.58;
          p.home.lerpVectors(from, to, f * f * (3 - 2 * f));
          pose.yaw = Math.atan2(d.x, d.z) * k * 0.88;
          gait(pose, t, 12, 0.48, k);
          pose.action = true;
          if (t >= length) {
            off();
            p.play("idle");
            resolve("finished");
          }
        });
        off = p.on("interrupt", () => {
          off();
          resolve("interrupted");
        });
      });
    };
    p.on("start", () => {
      if (globalThis.navigator?.userActivation?.isActive) unlock();
    });
    p.expression = p.setExpression;
    p.act = (name, opts = {}) => {
      cast.stop();
      cast.touch();
      p.play(name, opts);
      if (movements[name] && !Number.isFinite(movements[name][1]) || name === "idle")
        return Promise.resolve("holding");
      return new Promise((resolve) => {
        const done = (status) => {
          off();
          cancel();
          resolve(status);
        };
        const off = p.on("finish", () => done("finished")), cancel = p.on("interrupt", () => done("interrupted"));
      });
    };
    p.bark = (id = "woof") => {
      world.stopMic();
      return sound.bark(p, id);
    };
    p.say = (text) => text.trim() ? p.bark(/[？?]/.test(text) ? "ask" : /[！!]/.test(text) ? "excited" : "hello") : Promise.resolve("finished");
    for (const name in pairs) p[name] = (other) => cast.pair(name, p, other);
    p.interact = (name, other) => cast.pair(name, p, other);
    p.mount = (name, node) => {
      if (!Object.hasOwn(p.joints, name)) throw Error("Unknown joint");
      p.joints[name].add(node);
      return () => node.removeFromParent();
    };
    p.on("grab", () => {
      sound.end(p);
      cast.stop();
      cast.touch();
      p.play("idle");
    });
    scene.add(p.root);
    const shade = shadow();
    scene.add(shade);
    ground.set(p, shade);
    pets.push(p);
    resize();
    return p;
  }
  function remove2(p) {
    if (!pets.includes(p)) return;
    world.stop();
    if (held === p) held = null;
    pets.splice(pets.indexOf(p), 1);
    const m = ground.get(p);
    m.removeFromParent();
    m.material.map.dispose();
    m.material.dispose();
    m.geometry.dispose();
    ground.delete(p);
    p.dispose();
    resize();
  }
  function step(dt) {
    if (disposed) return;
    dt = clamp(dt, 0, 0.08);
    clock += dt;
    sound.step(dt);
    mic?.step(dt);
    options.beforeStep?.(dt, world);
    const poses = cast.update(dt, clock, null, pointer);
    parcel.step(dt, poses, pets, !poses.some((p) => p.gift > 0));
    debug.update(pets);
    toys.step(pets, poses);
    for (const p of pets) {
      const g = ground.get(p), pos = p.root.position;
      g.position.set(pos.x, 4e-3, pos.z);
      g.material.opacity = clamp(1.1 - (pos.y - 1.41) * 1.1, 0.14, 1);
    }
    renderer.render(scene, camera);
  }
  function tick(now) {
    step(last == null ? 1 / 60 : (now - last) * 1e-3);
    last = now;
    if (!disposed) raf = requestAnimationFrame(tick);
  }
  function on(type, handler) {
    canvas.addEventListener(type, handler, { signal: abort.signal });
  }
  if (options.interactive !== false) {
    on("pointerdown", (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      const hit = world.hit(e);
      if (!hit) return;
      unlock();
      canvas.setPointerCapture(e.pointerId);
      held = hit.object.ownerPuppy;
      plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(v()), hit.point);
      beginGrab(hit, hit.point, clock);
    });
    on("pointermove", (e) => {
      if (!e.isPrimary) return;
      const hit = world.hit(e);
      canvas.style.cursor = held ? "grabbing" : hit ? "grab" : "default";
      if (held) {
        const at = ray.ray.intersectPlane(plane, v());
        if (at) moveGrab(held, at, clock);
      }
    });
    for (const name of ["pointerup", "pointercancel", "lostpointercapture"])
      on(name, (e) => {
        if (!held || !e.isPrimary) return;
        release(held, clock);
        held = null;
      });
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  if (options.manual !== true) raf = requestAnimationFrame(tick);
  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(raf);
    abort.abort();
    observer.disconnect();
    world.stop();
    for (const p of [...pets]) remove2(p);
    sound.dispose();
    debug.dispose();
    toys.dispose();
    parcel.box.traverse((m) => {
      m.geometry?.dispose();
      m.material?.dispose();
    });
    canvas.remove();
    renderer.dispose();
  }
  return world;
}
function definePet(tag = "maltese-pet") {
  var _a;
  if (customElements.get(tag)) return;
  customElements.define(
    tag,
    (_a = class extends HTMLElement {
      attributeChangedCallback(name, old, value) {
        if (!this.world || old === value) return;
        for (const p of this.world.pets) p.wear({ [name]: value || "none" });
      }
      connectedCallback() {
        if (this.world) return;
        if (!this.style.display) this.style.display = "block";
        if (!this.clientHeight) this.style.height = "300px";
        const kind = this.getAttribute("character") || "both";
        this.world = createWorld(this, {
          interactive: !this.hasAttribute("passive"),
          autonomous: this.hasAttribute("autonomous") || this.hasAttribute("autoplay"),
          physics: this.getAttribute("physics") !== "false",
          transparent: this.getAttribute("transparent") !== "false"
        });
        for (const id of kind === "both" ? ["gold", "white"] : [kind]) {
          const p = this.world.add(id, {
            outfit: this.getAttribute("outfit") || "none",
            accessory: this.getAttribute("accessory") || "none"
          });
          if (this.hasAttribute("expression")) p.setExpression(this.getAttribute("expression"));
          if (this.hasAttribute("motion")) p.play(this.getAttribute("motion"));
        }
        this.dispatchEvent(new CustomEvent("ready", { detail: this.world }));
      }
      disconnectedCallback() {
        this.world?.dispose();
        this.world = null;
      }
    }, __publicField(_a, "observedAttributes", ["outfit", "accessory"]), _a)
  );
}
export {
  accessories,
  applyFrame,
  barks,
  characters,
  contactSolver,
  controls,
  createActor,
  createWorld,
  definePet,
  effectLabels,
  effects,
  ensemble,
  expressions,
  listen,
  movements,
  neutral,
  outfits,
  pairs,
  perform,
  sampleMotion,
  sampleRate,
  synthesize,
  validateMotion
};
