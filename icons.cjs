// Bake the actual WebGL face poses once. The page can show all thumbnails
// immediately without a second renderer or moving either live actor.
const { chromium } = require('playwright-core')
const { build } = require('esbuild')
const fs = require('node:fs/promises')
;(async () => {
  const bundle = await build({
    stdin: {
      contents: `
  import * as T from 'three'
  import {createActor,expressions} from './src/actor'
  import {expression} from './src/face'
  window.previews=()=>{
    const renderer=new T.WebGLRenderer({antialias:true,alpha:true})
    const w=152,h=106,cols=6,rows=Math.ceil(Object.keys(expressions).length/cols)
    renderer.setSize(w,h,false)
    const scene=new T.Scene(), cam=new T.OrthographicCamera(-1,1,h/w,-h/w,.05,20)
    const lamp=new T.DirectionalLight(0xffeee1,1.54)
    lamp.position.set(-3,6,3)
    scene.add(lamp,new T.HemisphereLight(0xfff5e4,0xfab191,2.1))
    const atlas=document.createElement('canvas')
    atlas.width=cols*w
    atlas.height=2*rows*h
    const ctx=atlas.getContext('2d')
    for(const [index,kind] of ['white','gold'].entries()){
      const pet=createActor(kind,{yaw:0,density:.21})
      scene.add(pet.root)
      if(pet.collar)pet.collar.visible=false
      pet.uniforms.pixels.value=.003
      for(const [i,id] of Object.keys(expressions).entries()){
        const pose=pet.poseAt(id,'idle',.893)
        pet.neck.rotation.set(pose.nod,0,pose.tilt)
        pet.uniforms.blush.value=pose.blush||0
        expression(pet,pose.eyes,pose.mouth,pose.wink,0,{...pose,time:.866})
        // Tuck the floating marks into the close crop.
        if(pose.question)pet.query.position.set(.459,.202,.92)
        if(pose.alert)pet.alert.position.set(.406,.052,.93)
        pet.root.updateMatrixWorld(true)
        const centre=pet.head.localToWorld(new T.Vector3(0,pet.config.faceY-.132,.86))
        cam.position.set(centre.x,centre.y,6)
        cam.zoom=pose.question||pose.alert?1.16:pose.sweat?1.29:1.587
        cam.updateProjectionMatrix()
        renderer.render(scene,cam)
        ctx.drawImage(renderer.domElement,(i%cols)*w,(Math.floor(i/cols)+rows*index)*h)
      }
      pet.dispose()
    }
    return atlas.toDataURL('image/webp',.859).split(',')[1]
  }
`,
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
  })
  const b = await chromium.launch({ channel: process.env.CHANNEL || 'msedge' })
  try {
    const page = await b.newPage()
    await page.addScriptTag({ content: bundle.outputFiles[0].text })
    const result = Buffer.from(await page.evaluate(() => window.previews()), 'base64')
    await fs.writeFile('src/faces.webp', result)
    console.log('Rendered both expression sets', result.length)
  } finally {
    await b.close()
  }
})()
