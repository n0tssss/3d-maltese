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

// src/wardrobe.js
import * as T4 from "three";

// src/skin.js
import * as T2 from "three";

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
var { sin, cos, PI, abs } = Math;
var tau = 2 * PI;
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
      const petal = oval(flower, cream, -sin(a) * 0.11, cos(a) * 0.11, 0, 0.065, 0.105, 0.04);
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
  const top = (a) => 1.354 - 0.561 * smooth(0.67, 0.996, abs(sin(a))) - 0.048 * cos(a) ** 2;
  const hem = (a) => 0.514 + 0.087 * sin(a) ** 2 + 0.28 * smooth(0.82, 1, -cos(a));
  function point(a, y, extra = 0) {
    const h = (y - 0.994) / ry;
    const shape = Math.sqrt(Math.max(0, 1 - abs(h) ** 2.55));
    const margin = pet.config.fur + 0.036 + extra + 35e-4 * cos(36 * a);
    return v(
      (rx * shape * (1 - 0.082 * h) + margin) * sin(a),
      y,
      (rz * shape * (1 - 0.08 * h) + margin) * cos(a)
    );
  }
  function curve(start, end, fn, n = 24) {
    return Array.from({ length: n + 1 }, (_, i) => fn(start + (end - start) * i / n));
  }
  function band(material, start, end, low, high, depth = 0, steps2 = 112, rows = 16) {
    const geometry = new T4.PlaneGeometry(1, 1, steps2, rows);
    const xyz = geometry.attributes.position;
    for (let i = 0; i < xyz.count; i++) {
      const u = geometry.attributes.uv.getX(i), t = geometry.attributes.uv.getY(i);
      const a = start + u * (end - start);
      const y = low(a) * (1 - t) + high(a) * t;
      const p = point(a, y, depth + 9e-3 * sin(PI * t));
      xyz.setXYZ(i, p.x, p.y, p.z);
    }
    geometry.computeVertexNormals();
    material.side = T4.DoubleSide;
    return add(root, new T4.Mesh(geometry, material));
  }
  function piping(y, mat, width, delta = 6e-3) {
    cord(root, mat, curve(-PI, PI, (a) => point(a, y(a), delta), 96).slice(0, -1), width, true);
  }
  band(garden ? ivory : color, -PI, PI, hem, top);
  piping(top, garden ? ivory : color, 0.022);
  if (sailor) {
    const lapel = (a) => top(a) - 0.093 - 0.22 * Math.exp(-abs(a) * 4);
    band(ivory, -PI, PI, lapel, top, 0.025);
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
    const bib = (a) => Math.min(top(a) - 0.047, 0.724 + 0.316 * smooth(0.87, 0.42, abs(sin(a))));
    band(color, -PI, PI, hem, bib, 0.026);
    piping(bib, mint, 0.016, 0.04);
    for (const side of [-1, 1]) {
      const a = 0.456 * side;
      for (const angle of [a, PI - a])
        band(color, angle - 0.093, angle + 0.093, () => 0.979, top, 0.046, 10, 9);
      const p = point(a, 1.017, 0.076);
      const stud = group(root, ...p.toArray());
      stud.rotation.y = a;
      oval(stud, button, 0, 0, 0, 0.064, 0.064, 0.024);
      for (const s of [-1, 1]) oval(stud, mint, s * 0.017, 0, 0.023, 9e-3, 9e-3, 6e-3);
    }
    const pocket = (a) => 0.674 + 1.245 * a * a;
    band(mint, -0.23, 0.23, pocket, () => 0.903, 0.066, 22, 9);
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
        if (cos(a) > 0.945 || y > top(a) - 0.145 || y < hem(a) + 0.122) continue;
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
    const fabric = cloth2(12794188), band = cloth2(9250619);
    root.position.set(-0.158, ry - 9e-3, 0.065);
    root.rotation.z = 0.196;
    root.rotation.x = 0.135;
    oval(base, band, 0, 0, 0, 0.485, 0.105, 0.446);
    const crown = deform((x, y, z) => [0.594 * x - 0.098 * y, 0.209 * y + 0.114, 0.53 * z], 64, 40);
    add(base, new T4.Mesh(crown, fabric));
    cord(base, band, [v(-0.085, 0.287, 0), v(-0.097, 0.368, 0), v(-0.158, 0.408, 0.021)], 0.036);
    oval(base, band, -0.158, 0.408, 0.021, 0.038, 0.038, 0.038);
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
var { sin: sin2, cos: cos2, PI: PI2, exp, min, max } = Math;
var tau2 = PI2 * 2;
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
      a * unit(u / (held ? 0.24 : 0.14)) * unit((1 - u) / (held ? 0.32 : 0.47)) * (0.89 + 0.11 * sin2(u * PI2)),
      held ? 0.84 : unit(1.7 * u - 0.83)
    ];
  }
  return [0, 0];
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

// src/footwork.js
var { PI: PI3, sin: sin3, cos: cos3 } = Math;
function gait(p, time, cadence, length, weight = 1) {
  const phase = time * cadence;
  const shift2 = sin3(phase);
  p.stepPhase = phase;
  p.stepWeight = weight;
  p.stride = length * cos3(phase) * weight;
  p.roll = 0.047 * shift2 * weight;
  p.offset.x -= 0.056 * shift2 * weight;
  p.offset.y += weight * (0.055 + 0.17 * Math.abs(length)) * 0.5 * (1 - cos3(2 * phase));
  p.tilt -= 0.028 * sin3(phase - 0.45) * weight;
  p.nod += 0.034 * sin3(2 * phase - 0.44) * weight;
  p.ear = 0.052 * sin3(2 * phase - 1.1) * weight;
  p.turn += 0.033 * sin3(phase + 0.4) * weight;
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
  const u = ((phase / PI3 + i + 1) % 2 + 2) % 2;
  const swing = smooth(0.035, 0.965, u);
  const arch = u < 1 ? Math.sin(PI3 * swing) : 0;
  const velocity = neutral2.clone().sub(state.last).multiplyScalar(1 / Math.max(dt, 1e-3));
  state.velocity.lerp(velocity, 1 - Math.exp(-dt * 19));
  state.last.copy(neutral2);
  state.phase = phase;
  const reach2 = neutral2.clone().addScaledVector(state.velocity, clamp(1.48 / Math.max(1, speed), 0.05, 0.17));
  if (u < 1) {
    const a = 1 - smooth(0.03, 0.93, u);
    const b = 1 - smooth(0.03, 0.93, u - speed * dt / PI3);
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
  p.stretch = -compress + 0.036 * sin3(2 * PI3 * u) * lift;
  p.offset.y = h * lift + 1.37 * p.stretch;
  p.foot = [0.102 * tuck, 0.12 * tuck];
  p.spread = 0.78 * sin3(PI3 * u) + 0.08 * tuck;
  p.nod = 1.22 * compress - 0.092 * sin3(2 * PI3 * u) * lift;
  p.ear = -0.185 * sin3(2 * PI3 * u) * lift + 0.8 * land * 0.19;
  p.tailLift = 0.19 * tuck;
  p.air = lift;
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
export {
  accessories,
  applyFrame,
  characters,
  contactSolver,
  controls,
  createActor,
  expressions,
  movements,
  neutral,
  outfits,
  perform,
  sampleMotion,
  validateMotion
};
