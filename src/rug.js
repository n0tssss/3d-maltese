import * as T from 'three'
import { v, add } from './shapes'

// A short, uneven pile. Soft moving contact shadows follow both dogs across it.
export function rug(scene, pets) {
  const A = { value: v() },
    B = { value: v() },
    shade = { value: 1 },
    gift = { value: v(0, 1.03, 1) }
  const uniforms = { A, B, shade, gift }
  const vertexShader = `
 varying vec3 point;
 varying float light;
 uniform vec3 A,B,gift;
 uniform float shade;
 float shadow(vec3 c, vec2 p){
   vec2 d=p-c.xy;
   d.y*=1.32;
   float l=dot(d,d);
   vec2 feet=vec2(abs(d.x)-.44,d.y-.095);
   return (.35*exp(-.58*l)+.18*exp(-2.4*l)+.31*exp(-7.*dot(feet,feet)))*c.z;
 }
 void main(){
   point=position;
   float ao=shadow(A,point.xz)+shadow(B,point.xz);
   vec2 gap=point.xz-gift.xy;
   ao+=gift.z*(.34*exp(-2.1*dot(gap,gap))+.216*exp(-8.*dot(gap,gap)));
   float tuft=sin(position.x*7.4+position.z*5.7)*cos(position.z*11.1)+sin(position.z*23.2+position.x*13.1)*.5;
   light=(.995-.044*length(point.xz)+.087*sin(.93*point.x-.68*point.z)+.045*tuft)*(.94+.44*position.y+.18*uv.y+.153*uv.x)*shade;
   light*=1.-min(.86,ao);
   gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
 }`
  const fragmentShader = `
 varying float light;
 varying vec3 point;
 void main(){
   vec3 p=fract(floor(point*373.)*vec3(.123,.547,.882));
   float k=fract((p.x+p.z)*(p.y+1.7));
   vec3 c=vec3(1.,.804,.571)*light*(.95+.11*k);
   gl_FragColor=sRGBTransferEOTF(vec4(c,1.));
 }`
  const mat = new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader, side: T.DoubleSide })
  const base = new T.PlaneGeometry(10.8, 7.8, 120, 86)
  base.rotateX(-Math.PI / 2)
  base.translate(0, -0.04, 0.45)
  base.attributes.uv.array.fill(0)
  add(scene, new T.Mesh(base, mat))
  let seed = 612
  function r() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const count = 255000
  const data = new Float32Array(count * 9),
    uv = new Float32Array(count * 6)
  for (let i = 0; i < count; i++) {
    const x = (r() - 0.5) * 10.87,
      z = (r() - 0.5) * 7.87 + 0.45
    const a = r() * 6.28,
      w = 0.009 + r() * 0.014,
      wx = Math.cos(a) * w,
      wz = Math.sin(a) * w
    const h = 0.013 + r() * 0.041 + 0.01 * Math.cos(8 * x + 6 * z)
    const dir = (r() - 0.5) * 0.042 + 0.025 * Math.cos(5.14 * x + 3 * z)
    data.set(
      [
        x - wx,
        -0.044,
        z - wz,
        x + wx,
        -0.044,
        z + wz,
        x + dir,
        h,
        z + 0.023 + 0.017 * Math.cos(6 * z - 7 * x),
      ],
      9 * i,
    )
    const val = 2 * r() - 1
    uv.set([val, -0.84, val, -0.84, val, 1], i * 6)
  }
  const fuzz = new T.BufferGeometry()
  fuzz.setAttribute('position', new T.BufferAttribute(data, 3))
  fuzz.setAttribute('uv', new T.BufferAttribute(uv, 2))
  add(scene, new T.Mesh(fuzz, mat))
  return (glow, prop) => {
    shade.value = glow
    gift.value.copy(prop)
    pets.forEach((p, i) => {
      const pos = p.root.position
      const gap = Math.max(0, pos.y - p.groundY)
      ;(i ? B : A).value.set(pos.x, pos.z, 1 / (1 + gap * 1.82))
    })
  }
}
