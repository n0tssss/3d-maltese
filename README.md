# 线条小狗 3D 版 · Maltese 3D

> **非官方同人作品，免费体验与下载。** 小白和小金毛来自 [Moonlab Studio（@moonlab_studio）](https://linktr.ee/moonlab_studio) 创作的「线条小狗 Maltese」。本项目由爱好者独立制作，MIT 许可仅适用于自有代码。[来源、免责声明与权利反馈](NOTICE.md)

把小金毛和小白放进网页、直播画面或已有的 Three.js 场景。它们会看向鼠标，也能挥爪打招呼、击掌、拥抱或靠在一起睡觉。

**先玩一下**　[下载源码和模型（ZIP）](https://github.com/n0tssss/3d-maltese/archive/refs/heads/main.zip)，解压后双击本地的 `index.html`，用支持 WebGL 2 的浏览器打开。无需安装 Node.js 或启动服务器。点击「两只一起 → 互动 → 击掌」看第一次配合。

![卧室里的小金毛和小白，右侧为小白的换装面板](docs/images/wardrobe.png)

[GitHub 仓库](https://github.com/n0tssss/3d-maltese) · [使用指南](docs/guide.md) · [贡献动作与提交 PR](CONTRIBUTING.md) · [AI 开发指南](AGENTS.md) · [自定义动作](motions/hello.json) · [代码与素材许可](#许可与素材)

## 选一个入口

| 想做什么 | 从这里开始 |
| --- | --- |
| 看表情、听叫声、试穿搭 | [互动页面](index.html) 可以在卧室、游乐园和海岸之间切换。选单只小狗试表情，选「两只一起」体验互动、聊天和剧场 |
| 给网站加一只小狗 | [网页挂件](examples/embed.html) 只依赖一个脚本，支持拖拽和自主活动 |
| 做直播浏览器源 | [透明画布](examples/obs.html) 支持快捷键。用 `?pet=white` 单独显示小白，用 `?pet=gold&auto` 让小金毛自主活动 |
| 编排两只小狗 | [轮流回应](examples/dialogue.html) 示范叫声和动作配合。[动作指南](docs/guide.md#制作并分享动作) 说明如何用 JSON 写关键帧 |
| 导入 Blender 或其他引擎 | 下载 [小金毛 GLB](models/gold.glb) 或 [小白 GLB](models/white.glb)。每只包含 100 个动画片段 |
| 扩展角色或动作库 | [AGENTS.md](AGENTS.md) 说明代码结构、掌心坐标、动作编排、构建和验证方法 |

网页提供 **33 种表情、68 个单狗选项（含站好）、24 个双狗动作**。每只小狗有 9 种叫声，可以分别搭配 3 套衣服与 4 件头饰。鼠标移出页面后，收起面板，等几秒就能看到随机动作。右上角的「随机动作」默认开启，关闭后仍会跟随鼠标。

GLB 包含骨骼、蒙皮、贴图和动画。动态绒毛、叫声、碰撞响应及双狗配合由网页运行时提供。要导出带穿搭的模型，选中一只小狗换装，进入「设置」，按需勾选全部动画后导出。

## 在网页里试一次击掌

复制 [dist/maltese3d.js](dist/maltese3d.js)，把下面的内容存为同目录下的 `demo.html`。脚本已包含 Three.js。打开页面后点击按钮，先听小白打招呼，再看两只小狗击掌。

~~~html
<!doctype html>
<meta charset="utf-8">
<maltese-pet character="both" style="display:block;height:400px"></maltese-pet>
<button id="hello">打招呼并击掌</button>
<script src="./maltese3d.js"></script>
<script>
  const world = document.querySelector('maltese-pet').world
  const [gold, white] = world.pets
  document.querySelector('#hello').onclick = async () => {
    world.unlockAudio()
    white.setExpression('happy')
    const result = await white.bark('hello')
    if (result === 'finished') await white.highFive(gold)
  }
</script>
~~~

只显示一只小狗时，可将组件的 `character` 改成 `white` 或 `gold`，用 `const [pet] = world.pets` 取出唯一的角色，再调用 `pet.play('wave')` 代替双狗示例。组件从页面移除时会释放资源。

## 在现有项目中使用

在你的应用目录中执行下面的命令，把路径换成本项目的本地目录。当前采用本地安装，未发布到 npm。

~~~sh
npm install "../3d-maltese"
~~~

**Vue、React 等应用**可以在挂载后创建场景，卸载时调用 `world.dispose()`。宿主页面需提供一个有宽高的 `#pet` 容器。

~~~js
import { createWorld } from 'maltese-and-goldie'

const world = createWorld('#pet', { transparent: true, physics: true })
const gold = world.add('gold')
const white = world.add('white')
gold.wear({ outfit: 'sailor', accessory: 'beret' })
white.play('wave')
~~~

**已有 Three.js 场景**可以从 `maltese-and-goldie/core` 导入 `createActor`，把 `actor.root` 加入场景，每帧调用 `actor.update(deltaSeconds)`。具体用法见 [Three.js 示例](docs/guide.md#已有-threejs-场景)、[核心类型](types/core.d.ts) 和 [网页类型](types/index.d.ts)。

## 欢迎贡献动作

欢迎通过 Pull Request（PR）分享新动作，或改进已有动作的节奏、掌心方向和音效。第一次参与可以只提交一个 JSON 文件。

| 想做什么 | 从哪里开始 | 如何播放 |
| --- | --- | --- |
| 给挥爪加一次歪头、编排两只狗先后回应 | 复制 [hello.json](motions/hello.json)，修改关键帧。也可以写两条等长轨道 | 单轨用 `pet.loadMotion`，双轨用 `world.playTracks` |
| 让单只小狗做一个新的内置动作 | 在 [repertoire.js](src/repertoire.js) 里按时间计算姿势 | 单狗「动作」面板或 `pet.act(id)` |
| 让两只狗互相配合，例如击掌或拥抱 | 在 [pairs.js](src/pairs.js) 里安排站位、发起者和接触时刻 | 「两只一起 → 互动」或 `world.play(id, [gold, white])` |

放进 `motions/` 的 JSON 需要主动加载，不会自动加入首页或 GLB。只改 JSON 时，安装依赖后运行 `npm run test:motions` 即可检查格式，无需生成模型或录视频。

[贡献指南](CONTRIBUTING.md) 提供本地预览方法、测试命令和 PR 示例。使用 AI 辅助开发时，请让它同时读 [AGENTS.md](AGENTS.md)。

## 修改与测试

使用 Node.js 22 和 npm。浏览器测试默认使用本机 Edge。使用 Chrome 时把环境变量 `CHANNEL` 设为 `chrome`。在项目根目录执行以下命令。

~~~sh
npm ci
npm run build
npm test
~~~

- 修改表情或五官后，先执行 `npm run icons`，再构建页面。
- 修改模型、骨骼或需要烘焙的单狗动作、表情后，构建页面并执行 `npm run models` 重新生成两份 GLB，再运行测试。
- `npm run sounds` 可单独导出声音包。常规构建和测试不会生成视频。

## 许可与素材

角色原作署名、项目与权利方的关系、内容更正和移除方式见[来源与免责声明](NOTICE.md)。

- **项目自有代码**采用 [MIT 许可证](LICENSE)。可以免费使用、修改、分发和商用。分发代码或其重要部分时，请保留版权声明和许可文本。
- **角色形象、模型和美术**不包含在上述代码许可中。项目未附这些内容的再分发或商用授权。使用 GLB、截图或由代码生成的角色形象前，请另行确认相应权利。
- **犬声采样**来自四份标注 CC0 1.0 的录音。[录音来源](src/recordings/README.md) 列出了作者、原始链接和剪辑位置。
- **Three.js** 保留[原始许可声明](THREE-LICENSE.txt)。独立网页脚本和离线页面中已内嵌代码与 Three.js 的许可文本。
