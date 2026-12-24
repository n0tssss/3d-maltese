# 线条小狗 3D 开发指南

当前仓库包含小金毛 `gold`、小白 `white`、网页 SDK、可直接打开的互动官网和通用 GLB。接到开发任务时先区分需求属于接入、编排还是修改模型。用现有接口就能完成的功能放在调用方，方便后续升级。

## 选择入口

| 目标 | 从这里开始 |
| --- | --- |
| 在普通网页、直播浏览器源中显示角色 | 复制 `dist/maltese3d.js`，它已包含 Three.js。参考 `examples/embed.html`、`examples/obs.html` 和 `examples/dialogue.html` |
| 在 Vue、React 或带打包器的应用里控制角色 | 在宿主项目执行 `npm install "/项目的绝对路径"`，从 `maltese-and-goldie` 导入 `createWorld`。挂载时初始化，卸载时调用 `world.dispose()` |
| 加入已有的 Three.js 场景 | 从 `maltese-and-goldie/core` 导入 `createActor`、`validateMotion`。只使用宿主已有的渲染器与帧循环 |
| 在 Blender 或其他引擎里使用 | 导入 `models/gold.glb` 或 `models/white.glb`。需要穿搭时，在官网选角色、换装、打开设置，勾选完整动画后导出 |
| 修改官网或角色本身 | 改 `src/` 下的源文件。按本文末尾的流程重新构建并验证 |

## 最小可运行网页

将下例存成与 `maltese3d.js` 同目录的 HTML。两只小狗的顺序为小金毛、小白。脚本注册自定义元素，外部异步加载时可以在注册前监听元素的 `ready` 事件，从 `event.detail` 读取 world。

~~~html
<!doctype html>
<meta charset="utf-8">
<maltese-pet character="both" style="display:block;height:420px"></maltese-pet>
<button id="hi">打招呼并击掌</button>
<script src="./maltese3d.js"></script>
<script>
  const world = document.querySelector('maltese-pet').world
  const [gold, white] = world.pets
  gold.wear({ outfit: 'sailor', accessory: 'beret' })
  white.wear({ outfit: 'berry', accessory: 'bow' })
  document.querySelector('#hi').onclick = async () => {
    world.unlockAudio()
    white.setExpression('happy')
    const [status] = await Promise.all([white.act('wave'), white.bark('hello')])
    if (status === 'finished') await white.highFive(gold)
  }
</script>
~~~

- 单狗用 `character="white"` 或 `character="gold"`。也可直接写 `outfit="garden" accessory="sprout"`。标签上的穿搭作用于组件内所有角色。独立搭配用 `pet.wear({...})`，缺省项保持不变，传 `'none'` 卸下该件。
- 需要独立容器时用 `const world = createWorld('#host', { transparent: true })`，容器要有宽高。再调用 `world.add('gold')` 和 `world.add('white')`。同一容器只创建一个 world。
- 对外接口以 `types/index.d.ts` 和 `types/core.d.ts` 为准。实际可选名从 SDK 的 `movements`、`expressions`、`pairs`、`barks`、`outfits`、`accessories` 读取。调用时传英文键名。
- `pet.play('wave')` 立即返回角色。SDK 的 `await pet.act('wave')` 可等待动作完成。收到 `interrupted` 时终止后续编排。坐下和打盹持续到切换动作，用 `pet.play('idle')` 恢复站立。
- 双狗调用 `world.play('hug', [gold, white])`，第一个角色发起。显式操控前可关闭 `world.autonomous`。官网的鼠标注视和随机开关由首页单独管理。嵌入网页按需启用 `autonomous`。
- 音频在用户点击后解锁。用 `bark('hello')` 播放实录叫声并驱动口型。纯模型只发出 `sound` 事件。麦克风仅用于宿主明确需要的口型输入，用完调用 `world.stopMic()`。

## 自定义动作

仅需调整现有动作节奏或叠加表情时，在应用中传入 JSON 对象即可。下面假设已有 `world`、`gold`、`white`。浏览器直接打开本地 HTML 时传对象可以避免 file:// 的 fetch 限制。

~~~js
const hello = {
  version: 1, name: '轻轻挥爪', base: 'wave', duration: 2.8, loop: false,
  keyframes: [
    { time: 0, headTilt: 0, expression: 'smile' },
    { time: 0.65, headTilt: -10, expression: 'happy', event: 'greeting' },
    { time: 2.5, headTilt: 0, expression: 'smile' }
  ]
}
const key = await white.loadMotion(hello)
await white.act(key)
const reply = { ...hello, name: '点头回应', base: 'bow' }
await world.playTracks({ tracks: { white: hello, gold: reply } })
~~~

- `playTracks` 要求各角色均有轨道且时长相同，Promise 在启动后返回。单轨文件参考 `motions/hello.json`。重名动作使用 `loadMotion` 返回的键。使用 `validateMotion` 校验外部数据。
- `duration` 和 `time` 用秒，关键帧时间严格递增，范围从 0 到 duration。旋转用度，坐姿和嘴形用 0 到 100，位移每 100 单位对应场景中的 1。通道范围和插值规则见 `src/tracks.js`。自定义回调直接修改 Pose 时角度用弧度。
- `base` 附带自己的配套音效。新增音效用 `sound`，需要宿主响应时写 `event` 并监听 `pet.on('keyframe', fn)`。保留基础动作的抬爪路径时，省略对应的 leftArm 或 rightArm 通道。指定该通道会覆盖目标爪的位置。
- 已有 Three.js 场景中用 `const dog = createActor('white')`，`scene.add(dog.root)`，每帧调用 `dog.update(dt)`，dt 为秒。多个角色可从主入口导入 `ensemble`，只调用一次 `cast.update(dt, elapsedSeconds)`，避免再次逐只更新。宿主控制 SDK 帧循环时设 `manual: true` 并调用 `world.step(dt)`。

## 帮贡献者准备动作 PR

先读 [贡献指南](CONTRIBUTING.md)，确定预期效果是单独加载的动作文件，还是首页和 SDK 内置动作。按改动范围选择验证方式。

- **JSON 投稿**。从 `motions/hello.json` 另存一份，保留示例。单轨交给 `loadMotion`。双轨用 `{ tracks: { gold, white } }`，两条轨道时长相同。运行 `npm run test:motions` 检查所有 JSON，不需要改注册表、重打包或修改 GLB。此命令使用已构建的核心模块，修改校验器后先构建。
- **内置单狗动作**。优先在 `repertoire` 增加唯一的英文键。`src/characters.js` 将它并入 `movements`，`src/actor.js` 的 `perform` 和 `applyMove` 负责执行和过渡。同步 `singleCues`、`types/core.d.ts` 的 `Move`、动作测试和完整 GLB 数量。无需另写面板按钮。
- **内置双狗动作**。在 `src/pairs.js` 的 `pairs` 和 `duo` 同时登记并实现，补 `pairCues` 与 `types/index.d.ts` 的 `Pair`。用 `first` 区分发起者，按实际站位计算左右。两只狗分别发起一次，并对调左右再测。双狗互动只在运行时编排，单独修改它无需烘焙 GLB。
- **交付**。保留已有公开动作 ID。用对应的自动化测试和实际播放验证效果，在 PR 说明中写出复现步骤、关键时刻和未验证项。不要把本机缓存、临时预览、无权分发的素材或无关构建差异带入 PR。无需录视频。

## 修改源代码

| 功能 | 编辑位置与约定 |
| --- | --- |
| 官网 | `src/main.js` 串起渲染与输入。`src/home.html`、`src/template.html`、`src/home.css` 定义页面。`src/studio.js` 是官网角色面板，管理单狗、双狗、静音、换装、导出和随机动作 |
| 注视与随机 | `src/controls.js` 将两只小狗的眼睛分别投影到屏幕。`src/motion.js` 缓动头颈。`src/ensemble.js` 负责随机行为。仅在鼠标离开、面板收起且没有手动播放时启动。鼠标静止也应保持注视 |
| 新单狗动作 | 在 `src/repertoire.js` 新增键及 `[中文名, 秒数, (pose, time, side) => {...}]`。常用基础动作另见 `src/actor.js`。步态、跳跃复用 `src/footwork.js`。声音触点在 `src/cues.js` |
| 新双狗互动 | 在 `src/pairs.js` 补名称、时长和双狗编排，用 first、side 和角色站位处理发起方互换。双狗触发点放入 `pairCues` |
| 头脸与比例 | `src/characters.js` 定义尺寸和表情，`src/face.js` 绘制五官，`src/puppy.js` 组装角色，`src/skin.js` 生成蒙皮，`src/coat.js` 控制绒毛，`src/physics.js` 定义碰撞球 |
| 穿搭与挂件 | `src/wardrobe.js` 定义衣服和头饰，面板缩略图在 `src/studio.js`。自定义物体可用 `const detach = pet.mount('head', object)`，撤下时调用 `detach()` 并按需释放自己的资源 |
| 导出与类型 | `src/export.js` 烘焙动画，`models.cjs` 生成两只标准模型。新增动作或表情时一并更新类型、导出数量校验、页面说明与测试 |

### 爪子与接触

模型面向本地 +Z，+Y 向上。左、右关节按模型坐标的 X 负、正方向区分。前爪的 leftArm、rightArm 控制爪心与蒙皮，leftPalm、rightPalm 单独控制肉垫。掌心局部 +Z 是接触面法线，+Y 从大肉垫指向中间趾垫。两侧使用同一套局部轴。

在动作函数里调用 `reach(p, side, x, y, z, mix, palm)`。位置使用角色局部坐标，普通目标的高度从地面算起，mix 从 0 过渡到 1。掌心姿态由 `src/palms.js` 求解。挥爪用 `show`，鼓掌用 `together`，双狗击掌用 `meet`，牵爪用 `hold`，抱住同伴用 `hug`，轻拍同伴用 `pat`。托腮和洗脸用 `touchFace` 让爪子跟着头走。验证时分别看掌心方向、趾垫上下、两爪间距和声音时刻，并交换发起方。

## 构建和验证

用 Node.js 22 和 npm。首次运行 `npm ci`。浏览器检查默认用本机 Edge，设置环境变量 `CHANNEL=chrome` 可切到 Chrome。Windows PowerShell 可以用 `npm.cmd`。

1. 五官或表情有变化时先运行 `npm run icons`。修改声音采样时检查 `src/recordings/` 的来源记录。
2. 运行 `npm run build` 生成离线 `index.html` 和 `dist/`。测试会加载这些文件。
3. 模型、绑定、要导出的单狗动作、表情或烘焙逻辑有变化时运行 `npm run models`，再执行 `npm test`。常规测试不录视频。需要快速定位时分别运行 `node tests/actors.mjs`、`node tests/interaction.cjs`、`node tests/browser.cjs` 和 `node tests/sounds.mjs`。
4. 用桌面与窄屏检查官网。确认站姿、抬爪、接触、回收四个阶段和 GLB 重新导入后的效果。标准 GLB 保留骨骼、动画和贴图，网页绒毛、声音与双狗编排由运行时提供。

## 打包与许可

- 接口说明与示例见 [使用指南](docs/guide.md)。更新动作、表情或控件时同步检查 [README](README.md) 和对应示例。
- 角色原作署名和素材许可见 [NOTICE.md](NOTICE.md)。维护 README、站点、独立脚本和 GLB 导出时保留来源与非官方声明。角色模型根节点的 `extras.attribution` 随默认模型和换装导出一起保存。
- 项目自有代码采用 [MIT](LICENSE)。保留代码和 [Three.js](THREE-LICENSE.txt) 的许可声明。角色形象、美术、GLB 和第三方录音不在代码许可范围内。新增素材时记录来源及使用条件，录音记录在 [src/recordings/README.md](src/recordings/README.md)。
- 构建后检查 `git status --short` 和 `npm pack --dry-run`。仅从已核对的 Git 快照导出源码，避免包含本机参考文件、私密配置、临时目录和旧版本压缩包。发布前确认素材再分发权限。
