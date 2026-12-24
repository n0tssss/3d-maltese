# 使用指南

[返回首页](../README.md) · [开发约定](../AGENTS.md) · [网页 SDK](#sdk) · [Three.js](#已有-threejs-场景) · [自定义动作](#制作并分享动作) · [模型](#模型与动画库)

## 互动官网

打开 [线条小狗3D版](../index.html)，在顶部切换暖暖卧室、游乐园和晴空海岸。可用 #bedroom、#park、#coast 指定初始场景。首页下方选择角色，再选择玩法。选角色或切换分类时不会发声。

| 选择对象 | 玩法 | 点选后的效果 |
| --- | --- | --- |
| 小金毛或小白 | 表情 | 静音预览，保留选中的表情 |
| 小金毛或小白 | 动作 | 播放单只小狗的动作和配套音效 |
| 小金毛或小白 | 叫声 | 试听这只小狗，口型和小动作跟随叫声 |
| 小金毛或小白 | 换装 | 衣服和头饰分开选，立即试穿，只影响选中的小狗 |
| 两只一起 | 互动 | 两只小狗一起做动作，点「先动 ⇄」切换发起方 |
| 两只一起 | 聊天 | 指定谁先开口，听一段约五秒的对话 |
| 两只一起 | 剧场 | 播放带镜头的故事，退出后回到剧场列表 |

切换小狗会保留单只小狗上次打开的分类。切换角色、分类或场景会停止上一次播放。「停止」结束当前表演，「复位」同时恢复镜头和默认表情。直接摸小狗也能触发触碰反应。右上角喇叭控制全局静音，控制面板里的「设置」可以分别调节叫声与动作音量或显示碰撞体。选中单只小狗可在设置中导出它的 GLB。

按 E 展开或收起，Esc 停止播放或返回，R 复位，H 隐藏界面。开源信息和随机动作开关在页面右上方。

进入首页后，两只小狗各自跟随鼠标，鼠标停住时也会保持注视。移出页面后恢复朝前，收起角色面板后，空闲几秒会偶尔自己活动。鼠标回来会停止随机动作。右上角「随机动作」默认开启，关闭后仍然跟随鼠标。手动动作、对话与剧场优先。

### 给两只小狗换装

选一只小狗，打开「换装」。可以给小金毛配海风水手服和画家帽，再点小白配莓果针织衫和蝴蝶结。试试「两只一起 → 互动 → 击掌」。切换动作、场景、角色或复位都会保留穿搭。「换装 → 恢复原样」只清空当前角色的搭配。刷新网页后回到原样。

在单只小狗的「设置」里导出 GLB。要让穿搭跟着整套动画一起导出，勾选「导出时包含全部 100 个动画片段」。默认导出保留当前表情和 3 个基础动画。完整导出从居中的默认站姿开始，保留所选衣服、头饰和完整的动画库。

在 [conversations.js](../src/conversations.js) 里按秒编排对话。每一行依次写开始时间、角色编号和叫声名，0 代表小金毛，1 代表小白。例如 `[0.89, 0, 'hello']` 表示小金毛在第 0.89 秒打招呼。转头、抬爪和气泡跟随叫声，细节在 [chat.js](../src/chat.js)。

## 本地示例

下载后解压，保留目录结构，用支持 WebGL 2 的现代浏览器打开 HTML。演示不需要启动服务或登录。摄像机、鼠标和触摸控制均在本地运行。

| 入口 | 玩法 |
| --- | --- |
| [卧室](../index.html) | 点「两只一起」进入「剧场」播放《轮到我啦》，点击礼物或按 D 播放《壁炉旁的礼物》 |
| [网页挂件](../examples/embed.html) | 支持单只或双狗，拖动角色、自动活动 |
| [直播画布](../examples/obs.html) | 透明网页，浏览器源获得焦点后按 1 至 5 触发欢迎、比心、感谢、双狗庆祝、鼓掌。M 申请麦克风，Esc 停止。可加 ?pet=white 或 ?pet=gold，附加 auto 参数开启自主行为 |
| [双狗对话](../examples/dialogue.html) | 选小金毛的叫声，让两只轮流回应、点头并击掌 |
| [小白](../models/white.glb) 和 [小金毛](../models/gold.glb) | 导入 Blender、Three.js 或支持 glTF 2.0 动画的工具 |

拖动背景环绕，滚轮缩放，按住 Shift 拖动平移。移动设备也支持双指操作。在互动页点「先动 ⇄」让小白先动，再选「也想玩」，可以看到它先抬爪抗议，再交替跺脚。

## 网页组件

复制 [dist/maltese3d.js](../dist/maltese3d.js) 到网站。该文件内置 Three.js 并注册网页组件。

~~~html
<maltese-pet character="both" autonomous transparent style="height:360px"></maltese-pet>
<script src="./maltese3d.js"></script>
<script>
  const world = document.querySelector('maltese-pet').world
  const [gold, white] = world.pets
  gold.wear({outfit: 'sailor', accessory: 'beret'})
  white.wear({outfit: 'berry', accessory: 'bow'})
  white.on('pet:head', () => white.act('ears'))
</script>
~~~

character 支持 white、gold 和 both。默认启用拖拽、物理和透明背景。用 passive 关闭交互，physics="false" 关闭角色间碰撞，transparent="false" 启用底色。可指定初始 motion 和 expression。移除元素会停止渲染并释放资源。

也可以直接在网页标签上指定穿搭。挂载后修改属性会同步更新组件内的所有角色。双狗分别搭配时调用各自的 `wear()`。

~~~html
<maltese-pet character="white" outfit="garden" accessory="sprout" motion="wave"></maltese-pet>
~~~

## SDK

在宿主项目中安装本地目录，详见[接入步骤](../README.md#在现有项目中使用)。带打包器的应用从 `maltese-and-goldie` 导入 ES 模块。普通 HTML 加载上面的脚本后，也可以从全局 `Maltese3D` 取出同名方法。

~~~js
import { createWorld } from 'maltese-and-goldie'

const world = createWorld('#pet', { transparent: true, physics: true })
const gold = world.add('gold')
const white = world.add('white', { eyeGap: .613, density: .7 })
white.on('collision', ({ part, otherPart }) => console.log(part, otherPart))

async function show() {
  world.unlockAudio()
  white.setExpression('sparkle')
  await Promise.all([white.act('wave'), white.bark('ask')])
  await gold.act('bow')
  await white.highFive(gold)
  await world.play('request', [white, gold])
}
document.querySelector('#go').onclick = show
~~~

页面需要有明确宽高的 `#pet` 容器和一个 `#go` 按钮。浏览器通常要求点击后才能发声。调用 world.dispose() 释放资源。类型声明和动作名见 [核心类型](../types/core.d.ts) 与 [网页类型](../types/index.d.ts)。

| 方法 | 说明 |
| --- | --- |
| pet.wear({outfit:'garden', accessory:'sprout'}) | 换上背带裤和嫩芽。可只传其中一项，传 'none' 卸下该件。通过 pet.wardrobe 读取当前搭配 |
| pet.play('walk').layer({rightArm:76}) | 链式调用，边走边举爪。layer(null) 清除叠加姿势 |
| await pet.act('bow', {speed:1.3}) | 等待动作完成。中断返回 interrupted。坐下、打盹等持续动作立即返回 holding，切换动作退出 |
| await pet.walkTo({x:1,z:.3}) | 改变站位。传入另一只狗可以走到同伴身边。目标之间要留出可通行空间 |
| pet.lookAt(other) | 叠加朝向同伴的转头角度，layer(null) 取消 |
| pet.setMouth(open,round) | 两个参数在 0 到 1，传 null 交回表情控制。可接入角色驱动数据 |
| await world.microphone(pet,stream) | stream 可传 MediaStream，省略时请求设备权限。world.stopMic() 停止采集，外部流由调用方管理 |
| await pet.bark('hello') | 发出两声短汪，返回 finished 或 interrupted。同一只狗的新叫声打断旧叫声，两只可以同时叫 |
| world.setAudioLevels(.8,.6) | 分别设置狗叫和动作音量，范围为 0 到 1。world.muted 控制静音，world.stopAudio() 停下当前声音 |
| world.captureAudio() | 取得当前场景音轨，返回 {stream, dispose} 或 null。录制完成后调用 dispose() |
| pet.on(name, fn) | 返回取消订阅函数。支持 grab、release、click、pet:head、pet:ear、pet:face、pet:body、pet:arm、pet:foot、pet:tail、pet:collar、land、collision、separate、start、interrupt、finish、keyframe、expression、pairstart、pairend、sound、barkstart、barkend、speechstart、speechend、micstart、micend、volume |
| pet.mount('head', node) | 将自定义 Three.js 物件挂到任意关节。返回卸下函数 |
| world.debug = true | 粉色表示头部和躯干的实体近似体，青色表示软接触检测区 |
| world.autonomous = true | 空闲一段时间后随机互动。创建时可传 personality，包含 0 至 1 的 energy 和 social 以及 favourites 动作名数组 |
| world.stop() | 停止动作、音效与麦克风。若要持续静止，另设 autonomous 为 false |

### 叫声与动作音效

在首页选小白或小金毛，再打开「叫声」试听。进入「设置」可分别调节叫声和动作音量。要让自定义动作在指定时间发声，在动作 JSON 的关键帧中添加 `sound` 字段。浏览器限制自动播放时，在点击事件里调用 world.unlockAudio()。小白音调更高，小金毛的声音更低。叫声和嘴形共用每一声的起点与时长，收尾后恢复表情。

| 叫声 ID | 听感 | 叫声 ID | 听感 | 叫声 ID | 听感 |
| --- | --- | --- | --- | --- | --- |
| woof | 单声汪 | hello | 打招呼 | excited | 三连汪 |
| ask | 好奇上扬 | cuddle | 撒娇 | whim | 委屈呜咽 |
| protest | 不服气 | hushed | 轻声叫 | howl | 仰头长嗷 |

系统从四份标注 CC0 的真实犬类录音中剪出 17 个片段，包括短汪、呜咽、轻哼和换气。详见[素材来源与许可](../src/recordings/README.md)。每只狗有 9 种叫法，每种提供 4 种剪辑变化。连续触发时按组打乱播放，避免连续重复。部分叫法共用底层录音。其余动作音效保留本地程序合成。网页与 SDK 已内嵌录音，可离线使用。

- [audio.js](../src/audio.js) 设置角色音色、选段与轻微变速。[synthesis.js](../src/synthesis.js) 设置叫声节奏、口型和动作拟音。[cues.js](../src/cues.js) 编排动作触发点。
- SDK 的 `synthesize(id, white, variant)` 返回单声道 32 kHz Float32Array。第二个参数传 true 选择小白，第三个参数可传 0 到 3 固定版本。例子 `synthesize('hello', true, 2)` 会生成小白的第三个招呼声。
- 修改 [WAV 文件](../src/recordings/) 后运行 `npm run build`。执行 `npm run sounds` 会输出 72 个叫声版本、20 条动作音效、三份试听与来源说明。其中「听它们聊天.wav」与首页第一段对话共用编排。单体与双狗故事播放和离线渲染共用 [storyCues.js](../src/storyCues.js)。

旧接口 pet.say(text) 只按标点选择叫声，不朗读文字。已移除 pet.audio(file) 与官网的录音导入。直播 SDK 的 microphone() 仅分析音量来驱动口型，须主动调用，完全不回放、录制或上传输入流。独立核心 createActor 通过 sound 事件传递动作音效，由宿主播放。

## 已有 Three.js 场景

~~~js
import { createActor, contactSolver } from 'maltese-and-goldie/core'

const white = createActor('white', { x: 1.48, yaw: 0, density: .85 })
const gold = createActor('gold', { x: -1.48, yaw: 0 })
scene.add(white.root, gold.root)
white.setExpression('happy').play('chinPaws')
const solve = contactSolver()

function update(deltaSeconds) {
  white.update(deltaSeconds)
  gold.update(deltaSeconds)
  solve([white, gold])
  renderer.render(scene, camera)
}
~~~

角色正面为 +Z，地面为 Y=0，需要光照。用父节点整体定位和缩放。比例和毛色见 [characters.js](../src/characters.js)。把自定义函数传给 play 可逐帧设置姿势，回调里的角度使用弧度。

~~~js
white.play((pose, seconds) => {
  pose.tilt = .14 * Math.sin(seconds * 3)
  pose.hand[1] = .65
  pose.open = .5 + .4 * Math.sin(seconds * 11)
})
~~~

需要双狗编排时可从主入口导入 ensemble，调用 const cast = ensemble([white,gold])，在帧循环中调用 cast.update(deltaSeconds,elapsedSeconds) 即可完成角色更新和碰撞求解。cast.pair('hug',white,gold) 播放互动。不要再对同一角色重复执行 update。

## 制作并分享动作

从 [motions/hello.json](../motions/hello.json) 复制一份，修改动作名、时长和关键帧。先调用 `validateMotion(data)` 检查格式，再交给角色播放。要在上层应用里排演双狗动作，可直接调用 `world.play('highFive', [gold, white])`。自定义两条同步轨道的示例见 [AGENTS.md](../AGENTS.md)。

~~~js
const id = await white.loadMotion('./motions/hello.json')
white.play(id)
~~~

在 file:// 环境用 JSON 对象直接调用 loadMotion。URL 加载需由网页服务器提供。双轨文件可用 await world.playTracks(project) 同步启动。完整单轨示例见 [hello.json](../motions/hello.json)。

~~~json
{
  "version": 1,
  "name": "举爪打招呼",
  "base": "walk",
  "duration": 3,
  "loop": false,
  "keyframes": [
    {"time": 0, "rightArm": 0, "expression": "smile"},
    {"time": 1, "rightArm": 88, "headTilt": -12, "expression": "laugh", "event": "hello", "sound": "hello"},
    {"time": 3, "rightArm": 0, "headTilt": 0, "expression": "smile"}
  ]
}
~~~

时间单位为秒。每个参数独立插值，未设置的通道沿用基础动作。ease 可选 smooth、linear、hold。旋转用度，sit、open、round、blush 用百分比，x、z、jump 每 100 单位等于 1 个场景单位。范围与校验见 [tracks.js](../src/tracks.js)。sound 字段可填叫声或音效标识。关键帧音效与基础动作一起播放。event 字段仍可触发自定义逻辑。导入 JSON 不执行脚本。

## 模型与动画库

小白和小金毛源自 Moonlab Studio 创作的「线条小狗 Maltese」。本项目提供的 GLB 为非官方同人模型，根节点 `extras.attribution` 中记录了原作信息。使用前请阅读[来源与免责声明](../NOTICE.md)。

GLB 可在 Blender 的「文件 → 导入 → glTF 2.0」加载。每只含 100 个动画片段，包括 Wave、Nod、Bark、65 个单体动作及 32 个表情片段。用非线性动画编辑器切换。角色靠父子节点驱动，部分五官通过缩放替换，根节点 extras.colliders 保存局部检测球参数。官网「设置」默认导出当前造型和 Wave、Nod、Bark，也可以勾选完整动画库。

网页使用动态绒毛、拖拽形变、关节接触、程序化表情和道具。Bark 是双声短汪的口型片段，播放时可配合对应角色的 hello 音频。GLB 本身无音轨，采用标准粗糙材质，不附带房间、道具、双人编排和物理求解器。碰撞采用跟随关节的球体近似，贴脸等动作有意容许少量重叠，快速拖拽或极端比例下可能穿插。没有通用的家具避障。直播示例是透明网页，桌面常驻、鼠标穿透等需要宿主应用集成。

## 动作与穿搭的实现

[步态与跳跃](../src/footwork.js) 根据落脚时机记录支撑脚的位置，迈步时再移到下一个落点。跳跃分为下蹲、腾空、收脚、落地回弹。托腮、洗脸和擦眼泪使用脸部局部坐标，关节目标根据头部朝向与脸型更新。[掌心方向](../src/palms.js) 与手臂分开计算。leftPalm 和 rightPalm 的局部 +Z 指向肉垫外侧，+Y 从大肉垫指向中间趾垫。击掌时掌心相对，挥爪时趾垫在上，触脸时掌心向内。调整鼓掌和击掌时，记得把 [发声时间](../src/cues.js) 对准两爪接触的时刻。

`createActor` 和 `world.add` 的第二个参数都支持 `outfit` 和 `accessory`。SDK 导出的 `outfits`、`accessories` 提供可选项的中文名称。

| 参数 | 可选值 |
| --- | --- |
| outfit | none 原样、sailor 海风水手服、berry 莓果针织衫、garden 园丁背带裤 |
| accessory | none 不佩戴、beret 画家帽、bow 蝴蝶结、daisy 小雏菊、sprout 小嫩芽 |

[衣服与头饰](../src/wardrobe.js) 是独立的三维部件。衣服根据躯干尺寸生成，跟随 body 节点，头饰挂在 head 节点。替换时会释放上一件的贴图、几何体和材质。GLB 根节点 extras.wardrobe 保存搭配编号。衣服为无袖剪裁，使用关节跟随和前爪避让，没有独立的布料物理。极端的自定义体型或动作可能出现局部穿插。网页面料贴图由 Canvas 绘制，无 DOM 环境使用纯色材质。

模型用连续蒙皮连接头部、躯干和四肢。形体生成和骨骼权重在 src/skin.js，比例在 src/characters.js。浏览器端的绒毛按三角形重心坐标继承权重。GLB 保留蒙皮。leftShoulder 和 rightShoulder 参与上臂变形，leftForearm 和 rightForearm 分担弯曲并保持前臂厚度，leftArm 和 rightArm 控制前爪的位置与旋转。伸爪时保持掌心和肉垫比例。小金毛的短尾巴由 forkedTail 生成，可在 src/skin.js 调整尾端的浅分叉。前爪采用独立目标和速度限制，手腕旋转与爪心位置分开插值。坐姿的脚掌方向、两只小狗依偎时的落爪位置在 src/motion.js 和 src/pairs.js 中。默认闭嘴，毛色与肉垫颜色可通过 coat 和 pad 调整。

![击掌、挥爪、捂脸和鼓掌时的掌心与趾垫方向](images/paws.png)

## 离线渲染

视频导出需要 FFmpeg 和支持 H.264 WebCodecs 的浏览器。可选命令 `npm run render:playtime` 和 `npm run render` 分别生成《轮到我啦》和《壁炉旁的礼物》，均为 1080 × 1080、30 fps，可追加 `-- 另一个文件名.mp4` 保留原视频。编辑源码后重新构建。网页组件、SDK、核心模块分别在 dist/maltese3d.js、dist/sdk.mjs 和 dist/puppies.mjs。单体动作见 [repertoire.js](../src/repertoire.js)，双人编排见 [pairs.js](../src/pairs.js)，碰撞见 [physics.js](../src/physics.js)，新短片镜头见 [playtime.js](../src/playtime.js)。
