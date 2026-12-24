import { legDrop, hipX } from './skin'
import * as T from 'three'
import { v, clamp, smooth, add } from './shapes'

const stretch = `
uniform vec3 grab;
uniform vec3 pull;
vec3 tug(vec3 world){
  vec3 d=world-grab;
  float w=exp(-dot(d,d)*8.5);
  return world+pull*w;
}`

export function softMaterial(uniforms, color, roughness = 0.73, metalness = 0) {
  const m = new T.MeshStandardMaterial({ color, roughness, metalness })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms)
    s.vertexShader =
      stretch +
      '\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        `
      vec4 mvPosition=viewMatrix*vec4(tug((modelMatrix*vec4(transformed,1.)).xyz),1.);
      gl_Position=projectionMatrix*mvPosition;`,
      )
  }
  return m
}

const vertexShader =
  stretch +
  `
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
}`
const fragmentShader = `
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
}`

// Sample triangles proportionally to their real area. The order is random so
// a continuous range of densities is available without rebuilding the coat.
let seed = 86233
function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
const gauss = (x, y, z = 0) => Math.exp(-x * x - y * y - z * z)
function cavity(part, x, y, z) {
  const X = Math.abs(x)
  if (part === 'head') {
    return (
      0.36 * smooth(-0.29, -0.8, y) +
      0.71 * gauss((X - 0.922) * 7, (y + 0.01) * 3.1, (z - 0.199) * 4.1) +
      smooth(0.48, 0.73, z) *
        (0.39 * gauss((X - 0.285) * 11, (y + 0.105) * 10) +
          0.38 * gauss(x * 7, (y + 0.115) * 10) +
          0.34 * gauss((X - 0.155) * 5.6, (y + 0.317) * 12))
    )
  }
  if (part === 'tail') return 0.36 * smooth(-0.2, 0.07, z)
  return 0.61 * smooth(0.54, -0.04, x)
}
function groom(g, part, length, density) {
  const p = g.attributes.position,
    n = g.attributes.normal,
    indices = g.index.array
  const areas = [],
    ao = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    ao[3 * i] = g.headY
      ? y > 1.44
        ? cavity('head', x, y - g.headY, z)
        : 0.27 * smooth(0.87, 1.46, y) +
          0.42 * gauss(x * 5, (y - 0.46) * 5, z * 2) +
          0.38 * gauss((Math.abs(x) - 0.763) * 9, (y - 0.87) * 4, (z - 0.263) * 5)
      : cavity(part, x, y, z)
  }
  g.setAttribute('coat', new T.BufferAttribute(ao, 3))
  const a = v(),
    b = v(),
    c = v(),
    d = v(),
    dir = v(),
    nor = v()
  let total = 0
  for (let i = 0; i < indices.length; i += 3) {
    a.fromBufferAttribute(p, indices[i])
    b.fromBufferAttribute(p, indices[i + 1]).sub(a)
    c.fromBufferAttribute(p, indices[i + 2]).sub(a)
    areas.push((total += b.cross(c).length() * 0.5))
  }
  const count = Math.round(total * density),
    positions = new Float32Array(count * 9)
  // The three corners of a strand share a root. Interpolate weights on its underlying triangle.
  const joints = g.headY && new Uint8Array(count * 12)
  const weights = g.headY && new Float32Array(count * 12)
  const normals = new Int16Array(count * 9),
    strands = new Int16Array(count * 9),
    params = new Int16Array(count * 9)
  for (let i = 0; i < count; i++) {
    let lo = 0,
      hi = areas.length - 1
    const area = total * rand()
    while (lo < hi) {
      let mid = (lo + hi) >> 1
      if (area < areas[mid]) hi = mid
      else lo = mid + 1
    }
    const i0 = indices[lo * 3],
      i1 = indices[lo * 3 + 1],
      i2 = indices[lo * 3 + 2]
    let u = rand(),
      w = rand()
    if (u + w > 1) {
      u = 1 - u
      w = 1 - w
    }
    const h = 1 - u - w
    d.fromBufferAttribute(p, i0)
      .multiplyScalar(h)
      .addScaledVector(a.fromBufferAttribute(p, i1), u)
      .addScaledVector(b.fromBufferAttribute(p, i2), w)
    nor
      .fromBufferAttribute(n, i0)
      .multiplyScalar(h)
      .addScaledVector(a.fromBufferAttribute(n, i1), u)
      .addScaledVector(b.fromBufferAttribute(n, i2), w)
      .normalize()
    const { x, y, z } = d
    let mask = 1,
      lift = 0.73
    if (g.headY) {
      const q = g.attributes.skinWeight.array
      for (let a = 0; a < 4; a++) {
        const weight = q[i0 * 4 + a] * h + q[i1 * 4 + a] * u + q[i2 * 4 + a] * w
        for (let j = i * 12 + a; j < i * 12 + 12; j += 4) {
          weights[j] = weight
          joints[j] = g.attributes.skinIndex.array[(q[i0 * 4 + a] ? i0 : q[i1 * 4 + a] ? i1 : i2) * 4 + a]
        }
      }
      if (y < 0.22 - legDrop)
        mask = 0.04 + 0.96 * smooth(0.192, 0.25, Math.hypot(Math.abs(x) - hipX, z - 0.15))
    }
    if (part === 'head' || (g.headY && y > 1.44)) {
      const face =
        smooth(0.5, 0.76, z) *
        gauss(
          Math.max(0, Math.abs(x) - 0.33) * 6,
          Math.max(0, Math.abs(y - (g.headY || 0) + 0.215) - 0.225) * 6,
        )
      mask -= 0.56 * face
      dir.set(x * 0.87, -0.75 + 0.24 * Math.sin(x * 6 + z * 4), z * 0.46)
      lift += 0.25 * face
    } else if (part === 'tail') {
      dir.set(0, 0.62, -1)
    } else if (part === 'ear') {
      dir.set(0.23, -1, 0.15)
    } else {
      dir.set(x * 0.38, -1, z * 0.14)
    }
    // A low-frequency flow field breaks up the pile into soft tufts.
    const wave = Math.sin(31 * x + 17 * y - 13 * z) * Math.cos(26 * y + 19 * z)
    dir.x += 0.29 * wave + 0.13 * Math.sin(81 * y + 51 * z) + (rand() - 0.5) * 0.68
    dir.y += 0.2 * Math.sin(35 * x - 20 * z) + (rand() - 0.5) * 0.78
    dir.z += 0.27 * Math.cos(28 * y + 31 * x) + (rand() - 0.5) * 0.78
    dir.addScaledVector(nor, lift + 0.45 * rand() - dir.dot(nor))
    dir.setLength(length * mask * (0.64 + 0.52 * rand() + 0.3 * rand() ** 12 + 0.122 * wave))
    const occ = clamp(ao[3 * i0] * h + ao[3 * i1] * u + ao[3 * i2] * w)
    const shade = clamp((rand() + rand() - 1) * 0.96 + 0.12 * wave, -1, 1)
    for (let j = 0; j < 3; j++) {
      const f = i * 9 + 3 * j
      positions[f] = x
      positions[f + 1] = y
      positions[f + 2] = z
      normals[f] = nor.x * 32767
      normals[f + 1] = nor.y * 32767
      normals[f + 2] = nor.z * 32767
      strands[f] = (dir.x / 0.25) * 32767
      strands[f + 1] = (dir.y / 0.25) * 32767
      strands[f + 2] = (dir.z / 0.25) * 32767
      params[f] = occ * 32767
      params[f + 1] = shade * 32767
      params[f + 2] = j === 1 ? 32767 : 0
    }
  }
  const geo = new T.BufferGeometry()
  if (joints) {
    geo.setAttribute('skinIndex', new T.BufferAttribute(joints, 4))
    geo.setAttribute('skinWeight', new T.BufferAttribute(weights, 4))
  }
  geo.setAttribute('position', new T.BufferAttribute(positions, 3))
  geo.setAttribute('normal', new T.BufferAttribute(normals, 3, true))
  geo.setAttribute('comb', new T.BufferAttribute(strands, 3, true))
  geo.setAttribute('coat', new T.BufferAttribute(params, 3, true))
  geo.computeBoundingSphere()
  geo.boundingSphere.radius += 0.6
  return geo
}

export function plush(pet, parent, g, part, length, density = 11400) {
  const fibers = groom(g, part, length, density * (pet.config.density ?? 1))
  function material(isHair) {
    let defines = g.headY ? { CHEEK: 1, HEAD_Y: g.headY.toFixed(5) } : {}
    if (isHair) defines.FIBER = 1
    return new T.ShaderMaterial({
      uniforms: pet.uniforms,
      defines,
      vertexShader,
      fragmentShader,
      side: isHair ? T.DoubleSide : T.FrontSide,
    })
  }
  function make(geometry, hair) {
    if (!g.headY) return new T.Mesh(geometry, material(hair))
    const mesh = new T.SkinnedMesh(geometry, material(hair))
    mesh.bind(pet.skeleton, new T.Matrix4())
    mesh.frustumCulled = false
    mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 1.5, 0), 2.4)
    mesh.raycast = () => {}
    return mesh
  }
  const skin = add(parent, make(g, false))
  const coat = add(skin, make(fibers, true))
  coat.raycast = () => {}
  skin.name = part + 'Fleece'
  coat.name = 'fibers'
  pet.coats.push(coat)
  return skin
}
