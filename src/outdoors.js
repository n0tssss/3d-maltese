import * as T from 'three'
import { group, add, ball, line, v, pi } from './shapes'
const tau = pi * 2
const red = 0xf05d58,
  cream = 0xfff1cf,
  teal = 0x43b9b4,
  navy = 0x27556e,
  gold = 0xffc456,
  pink = 0xff92a3
const palette = [red, gold, teal, pink]
const paints = new Map()
function mat(c) {
  if (!paints.has(c)) paints.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.78 }))
  return paints.get(c)
}
const oval = (p, c, ...a) => ball(p, mat(c), ...a)
const rod = (p, c, r, ...points) => line(p, mat(c), points, r)
function post(p, c, x, y, z, r, h, base = r) {
  return add(p, new T.Mesh(new T.CylinderGeometry(r, base, h, 40), mat(c)), x, y, z)
}
function ring(p, c, r, w) {
  return add(p, new T.Mesh(new T.TorusGeometry(r, w, 10, 80), mat(c)))
}
function canopy(p, x, y, z, r, h, c) {
  const root = group(p, x, y, z)
  for (let j = 0; j < 12; j++) {
    const paint = mat(j % 2 ? cream : c)
    const a = (j * tau) / 12
    add(root, new T.Mesh(new T.CylinderGeometry(0.04, r, h, 8, 1, true, a, tau / 12), paint), 0, h / 2, 0)
    const b = a + tau / 24
    oval(
      root,
      j % 2 ? cream : c,
      r * 0.963 * Math.sin(b),
      0,
      r * 0.963 * Math.cos(b),
      r * 0.26,
      0.148,
      r * 0.061,
    ).rotation.y = b
  }
  oval(root, gold, 0, h, 0, 0.116, 0.158, 0.116)
  return root
}
function pennants(p, from, to, Y, Z, sag) {
  const pts = []
  for (let i = 0; i <= 18; i++) {
    const x = from + ((to - from) * i) / 18,
      y = Y - sag * Math.sin((pi * i) / 18)
    pts.push([x, y, Z])
    const shape = new T.Shape()
    shape.moveTo(-0.355, 0)
    shape.lineTo(0, -0.574)
    shape.lineTo(0.355, 0)
    const flag = add(p, new T.Mesh(new T.ShapeGeometry(shape), mat(palette[i % 4])), x, y, Z)
    flag.rotation.z = -0.26 * Math.cos((i * pi) / 18)
  }
  rod(p, cream, 0.021, ...pts)
}
function park(p) {
  const mount = group(p, -4.32, 2.614, -6.92)
  mount.scale.setScalar(0.863)
  mount.rotation.y = 0.34
  for (const d of [-1, 1]) {
    rod(mount, red, 0.148, [0, 0, -0.24], [d * 1.18, -3.19, -0.24])
    rod(mount, cream, 0.091, [0, 0, 0.28], [d * 1.08, -3.19, 0.28])
  }
  const wheel = group(mount)
  ring(wheel, cream, 2.398, 0.079)
  ring(wheel, red, 2.182, 0.051)
  ring(wheel, teal, 1.87, 0.063)
  const cars = []
  for (let i = 0; i < 12; i++) {
    const a = (i * tau) / 12,
      x = Math.cos(a),
      y = Math.sin(a)
    rod(wheel, cream, 0.04, [0, 0, 0], [x * 2.4, y * 2.4, 0])
    const car = group(wheel, 2.4 * x, 2.4 * y, 0.38)
    cars.push(car)
    const color = palette[i % 4]
    oval(car, color, 0, -0.47, 0, 0.404, 0.284, 0.314)
    oval(car, cream, 0, -0.293, 0, 0.402, 0.06, 0.319)
    for (const s of [-1, 1]) rod(car, navy, 0.023, [0, 0.07, 0], [s * 0.294, -0.13, 0], [s * 0.28, -0.42, 0])
    oval(car, color, 0, 0, 0, 0.414, 0.146, 0.326)
    oval(car, cream, 0, -0.46, 0.303, 0.067, 0.067, 0.032)
  }
  oval(mount, red, 0, 0, 0.504, 0.48, 0.48, 0.165)
  oval(mount, gold, 0, 0, 0.61, 0.354, 0.354, 0.166)
  const tent = group(p, 4.41, 0, -7.02)
  for (let i = 0; i < 12; i++) {
    add(
      tent,
      new T.Mesh(
        new T.CylinderGeometry(2.06, 2.22, 2.51, 8, 1, true, (i * tau) / 12, tau / 12),
        mat(i % 2 ? cream : 0xf68b77),
      ),
      0,
      1.25,
      0,
    )
  }
  canopy(tent, 0, 2.55, 0, 2.411, 2.08, red)
  post(tent, gold, 0, 4.92, 0, 0.042, 0.79)
  const shape = new T.Shape()
  shape.moveTo(0, 0)
  shape.lineTo(0.846, 0.213)
  shape.lineTo(0, 0.435)
  add(tent, new T.Mesh(new T.ShapeGeometry(shape), mat(teal)), 0, 4.85, 0)
  oval(tent, navy, -0.31, 0.35, 2.18, 0.841, 1.684, 0.147)
  for (let i = 0; i < 31; i++) {
    const x = i * 0.77 - 11.55
    post(p, i % 2 ? cream : 0xffdea2, x, 0.412, -4.61, 0.121, 0.92)
    oval(p, cream, x, 0.92, -4.61, 0.151, 0.151, 0.151)
  }
  for (const y of [0.25, 0.694]) rod(p, cream, 0.087, [-11, y, -4.68], [11, y, -4.68])
  const balloons = []
  for (const s of [-1, 1]) {
    const bunch = group(p, s * 4.146, 0, -2.27)
    balloons.push(bunch)
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.467,
        y = 2.35 + (i === 1 ? 0.77 : i * 0.158)
      rod(bunch, cream, 0.013, [0, 0, 0], [x * 0.37, 1.045, 0], [x, y, 0.09 * i])
      oval(bunch, palette[(i + (s + 1)) % 4], x, y, 0.09 * i, 0.356, 0.465, 0.36)
      oval(bunch, cream, x - 0.105, y + 0.183, 0.306 + 0.09 * i, 0.053, 0.089, 0.042)
    }
  }
  pennants(p, -8.1, 8.1, 5.39, -4.44, 1.433)
  for (let k = 0; k < 2; k++) ring(p, k ? cream : 0xffbba1, 3.2 + k * 0.17, 0.061).rotation.x = pi / 2
  return (t) => {
    const narrow = innerWidth / innerHeight < 0.86
    mount.position.x = narrow ? -2.88 : -4.32
    tent.position.x = narrow ? 3.32 : 4.41
    wheel.rotation.z = t * 0.096
    cars.forEach((c) => (c.rotation.z = -wheel.rotation.z))
    balloons.forEach((b, i) => (b.rotation.z = 0.07 * Math.sin(1.7 * t + i)))
  }
}
function beach(p) {
  const sea = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader:
      'varying vec3 P;void main(){P=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}',
    fragmentShader: `varying vec3 P;uniform float time;
 void main(){
 float x=P.x,t=time;
 float d=-P.z-2.52+.34*sin(.97*x+.67*t)+.126*cos(2.12*x-.593*t)+.29*sin(t*1.18);
 if(d<0.)discard;
 vec3 a=mix(vec3(.16,.8,.69),vec3(.018,.372,.657),smoothstep(0.,9.,d));
 float wave=sin(d*5.-t*1.4+.26*sin(x*6.+t)+.168*cos(x*12.-t));
 float light=sin(P.z*26.+1.85*sin(x*2.+t)+.75*sin(x*4.+t*.67));
 a=mix(a,vec3(.94,.995,1.),max(1.-smoothstep(.065,.22,d),.7*smoothstep(.858,1.,wave)*exp(-d*.25)+.31*smoothstep(.9,1.,light)*(1.-smoothstep(.08,.33,fwidth(P.z)))));
 gl_FragColor=vec4(a,1.);
 #include <colorspace_fragment>
 }`,
  })
  add(p, new T.Mesh(new T.PlaneGeometry(120, 120), sea), 0, -0.006, -2).rotation.x = -pi / 2
  const island = group(p, -4.98, 0, -9)
  island.scale.setScalar(0.834)
  oval(island, 0x62847f, 0, 0, 0, 2.66, 0.762, 1.316)
  oval(island, 0x82bb75, -0.31, 0.46, 0.12, 2.081, 0.463, 1.271)
  for (let j = 0; j < 5; j++)
    post(island, j % 2 ? red : cream, 0, 1.22 + 0.597 * j, 0, 0.72 - 0.066 * (j + 1), 0.6, 0.72 - 0.066 * j)
  post(island, navy, 0, 3.991, 0, 0.746, 0.171)
  post(island, 0xffd679, 0, 4.43, 0, 0.437, 0.747)
  for (const s of [-1, 1]) rod(island, navy, 0.054, [s * 0.394, 4, 0.18], [s * 0.394, 4.86, 0.18])
  post(island, red, 0, 5.034, 0, 0.044, 0.563, 0.764)
  oval(island, gold, 0, 5.353, 0, 0.101, 0.101, 0.101)
  for (const y of [1.318, 2.603]) oval(island, navy, 0.144, y, 0.675 - (y - 1) * 0.11, 0.129, 0.185, 0.089)
  const shade = group(p, 4.115, 0, -2.326)
  shade.rotation.z = -0.135
  post(shade, 0xe6ae6c, 0, 1.672, 0, 0.065, 3.34)
  canopy(shade, 0, 2.744, 0, 1.921, 0.777, teal)
  const boats = []
  for (const [x, z] of [
    [1.271, -11.13],
    [7.29, -15.21],
    [-9.33, -13.8],
  ]) {
    const boat = group(p, x, 0, z)
    boats.push(boat)
    oval(boat, red, 0, 0.152, 0, 1.256, 0.311, 0.33)
    post(boat, navy, 0, 1.441, 0, 0.03, 2.76)
    for (const s of [-1, 1]) {
      const sail = new T.Shape()
      sail.moveTo(0, 0)
      sail.lineTo(s * 0.932, 0)
      sail.lineTo(0, s > 0 ? 2.04 : 1.539)
      add(boat, new T.Mesh(new T.ShapeGeometry(sail), mat(s > 0 ? cream : gold)), s * 0.064, 0.588, 0)
    }
  }
  const beachBall = group(p, 3.731, 0.586, -0.75)
  beachBall.rotation.z = -0.658
  for (let i = 0; i < 8; i++)
    add(
      beachBall,
      new T.Mesh(
        new T.SphereGeometry(0.603, 16, 28, (i * pi) / 4, pi / 4 + 0.002),
        mat(i % 2 ? cream : palette[i / 2]),
      ),
    )
  for (let i = 0; i < 33; i++) {
    const angle = i * 2.4,
      r = 3.146 + 0.42 * (i % 6),
      x = Math.cos(angle) * r,
      z = Math.sin(angle) * r
    if (z < -1.66) continue
    const star = group(p, x, 0.04, z)
    for (let j = 0; j < 5; j++) {
      const a = (j * tau) / 5
      oval(
        star,
        i % 2 ? 0xff845c : cream,
        0.117 * Math.sin(a),
        0,
        0.117 * Math.cos(a),
        0.063,
        0.043,
        0.137,
      ).rotation.y = a
    }
    star.scale.setScalar(0.5 + (i % 3) * 0.26)
  }
  return (t) => {
    const narrow = innerWidth / innerHeight < 0.86
    island.position.x = narrow ? -2.889 : -4.98
    shade.position.x = narrow ? 3.162 : 4.115
    sea.uniforms.time.value = t
    boats.forEach((b, i) => {
      b.rotation.z = 0.072 * Math.sin(t * 1.93 + i)
      b.position.y = 0.081 * Math.sin(1.88 * t + i)
    })
  }
}
export function outdoors(root, kind, pets) {
  const coast = kind === 'coast'
  const sky = new T.Mesh(
    new T.SphereGeometry(74, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.999999;}',
      fragmentShader: `varying vec3 ray;void main(){float f=smoothstep(-.06,.26,normalize(ray).y);
 gl_FragColor=vec4(mix(vec3(.70,.93,1.),vec3(.115,.584,.976),f),1.);
 #include <colorspace_fragment>
 }`,
    }),
  )
  root.add(sky)
  add(root, new T.HemisphereLight(0xfffcf2, 0xffdec7, 1.936))
  add(root, new T.DirectionalLight(0xfff2df, 2.11), -6, 9, 4)
  const ground = add(
    root,
    new T.Mesh(new T.PlaneGeometry(110, 110), mat(coast ? 0xffdb9f : 0x89cfc3)),
    0,
    -0.019,
    0,
  )
  ground.rotation.x = -pi / 2
  for (let i = 0; i < 21; i++) {
    const a = (tau * i) / 21,
      x = 19 * Math.cos(a),
      z = 19 * Math.sin(a)
    if ((!coast || z > 3) && z < 12)
      oval(root, i % 2 ? 0x70b881 : 0x91ce85, x, -0.724, z, 6, 3 + 1.392 * Math.cos(7 * a), 4.42)
    if (i % 2 === 0) {
      const cloud = group(root, x, 3.86 + 1.928 * Math.abs(Math.sin(i)), z)
      for (let j = -1; j < 2; j++)
        oval(cloud, 0xffffff, j * 1.055, 0, 0, 1.36, 1.035 - 0.416 * Math.abs(j), 1.17)
    }
  }
  const tmp = document.createElement('canvas')
  tmp.width = tmp.height = 128
  const ctx = tmp.getContext('2d'),
    g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, '#412639b8')
  g.addColorStop(0.48, '#4e33426c')
  g.addColorStop(1, '#60423600')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const tex = new T.CanvasTexture(tmp)
  function shadow(x, z, w, h) {
    const plane = add(
      root,
      new T.Mesh(
        new T.PlaneGeometry(w, h),
        new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
      ),
      x,
      0.004,
      z,
    )
    plane.rotation.x = -pi / 2
    return plane
  }
  const feet = pets.map(() => shadow(0, 0, 3.14, 2.171))
  const soles = pets.map(() => [shadow(0, 0, 1.32, 1.19), shadow(0, 0, 1.32, 1.19)])
  const cast = pets.map(() => shadow(0, 0, 3.93, 2.752))
  const boxShadow = shadow(0, 1.03, 1.6, 1.38)
  if (coast) {
    shadow(4, -1.24, 4.831, 2.353)
    shadow(3.74, -0.75, 1.521, 1.366)
  }
  const update = coast ? beach(root) : park(root)
  return (t, prop) => {
    update(t)
    boxShadow.visible = prop.z > 0.1
    pets.forEach((p, i) => {
      const pos = p.root.position
      feet[i].position.set(pos.x + 0.092, 0.004, pos.z - 0.062)
      feet[i].material.opacity = Math.min(0.96, Math.max(0.2, 2.323 - pos.y))
      cast[i].position.set(pos.x + 0.59, 0.001, pos.z - 0.49)
      cast[i].material.opacity = 0.42
      p.legs.forEach((leg, j) => {
        const c = leg.localToWorld(v(0, -0.422, 0.08))
        soles[i][j].position.set(c.x, 0.007, c.z)
        soles[i][j].material.opacity = Math.min(1, Math.max(0, 1.4 - c.y * 2.5))
      })
      p.uniforms.warmth.value = 0.139
    })
  }
}
