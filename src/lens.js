import * as T from 'three'

// Keep the foreground sharp. Blur increases with depth behind the dogs.
export function lens(renderer, camera) {
  const target = new T.WebGLRenderTarget(1, 1, { depthTexture: new T.DepthTexture(1, 1), samples: 2 })
  target.texture.colorSpace = T.SRGBColorSpace
  const screen = new T.Scene()
  const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const uniforms = {
    frame: { value: target.texture },
    depth: { value: target.depthTexture },
    pixel: { value: new T.Vector2() },
    focus: { value: 10 },
    radius: { value: 1 },
  }
  const shader = new T.ShaderMaterial({
    uniforms,
    vertexShader: `varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
 varying vec2 coord;
 uniform sampler2D frame,depth;
 uniform float focus,radius;
 uniform vec2 pixel;
 void main(){
   float z=texture2D(depth,coord).x;
   float d=.1/(1.-z*.999);
   float blur=smoothstep(.46,4.25,d-focus)*radius;
   vec3 col=texture2D(frame,coord).rgb;
   if(blur>.18){
     vec2 ray=vec2(0.,1.);
     float n=1.;
     for(int i=0;i<20;i++){
       ray=mat2(-.73737,.67549,-.67549,-.73737)*ray;
       vec2 uv=coord+ray*pixel*blur*sqrt((float(i)+.25)/20.);
       vec3 c=texture2D(frame,uv).rgb;
       float w=1.+dot(c,vec3(.44));
       col+=c*w;n+=w;
     }
     col/=n;
   }
   vec2 p=(coord-.5)*vec2(1.,.84);
   col*=1.05-.54*dot(p,p);
   col=col/(vec3(1.)+.058*col);
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
 }`,
  })
  screen.add(new T.Mesh(new T.PlaneGeometry(2, 2), shader))
  return (scene, focal) => {
    const { width: w, height: h } = renderer.domElement
    if (target.width !== w || target.height !== h) target.setSize(w, h)
    uniforms.focus.value = focal
    uniforms.radius.value = Math.min(11, 0.0078 * h)
    uniforms.pixel.value.set(1 / w, 1 / h)
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.render(screen, flat)
  }
}
