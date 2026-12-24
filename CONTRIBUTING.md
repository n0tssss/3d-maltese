# 给线条小狗贡献动作

欢迎提交新动作，也欢迎修正某个动作中的一次滑步、一次翻爪或一声提前响起的击掌。一个 PR 聚焦一个效果，方便维护者复现和评审。

[项目首页](README.md) · [接口和动作格式](docs/guide.md#制作并分享动作) · [AI 开发指南](AGENTS.md) · [来源与许可](NOTICE.md)

## 第一次贡献可以只改一个 JSON

1. 在 GitHub 上 [Fork 本项目](https://github.com/n0tssss/3d-maltese/fork)，从最新的 `main` 新建分支，例如 `motion/nod-hello`。
2. 将 [motions/hello.json](motions/hello.json) 复制成 `motions/nod-hello.json`。保留原示例，把新文件的 `name` 改成「点头问好」。
3. 在第 0、0.5 和 1 秒的三个已有关键帧中分别添加 `"nod": 0`、`"nod": 14` 和 `"nod": 0`。这样小狗会在第一次挥爪时点一下头。
4. 使用 Node.js 22。在项目根目录运行下面两条命令。Windows PowerShell 也可以用 `npm.cmd`。

~~~sh
npm ci
npm run test:motions
~~~

检查命令会遍历 `motions/` 下的 JSON，使用 SDK 的 `validateMotion` 校验轨道、关键帧和参数范围。它能发现拼错的表情名、越界的角度和不等长的双轨，动作是否自然还要实际播放看看。

**单轨与双轨**　单轨是一个动作对象。双轨文件的结构是 `{ "tracks": { "gold": …, "white": … } }`，两个位置各放一个完整的单轨对象，`duration` 相同。双轨适合轮流打招呼。需要随两只狗的站位调整接触点时，用下面的内置双狗编排。

### 在本地预览

在 [examples](examples/) 中复制一份 `embed.html`，把下面这段放在副本末尾的 `</html>` 前。用浏览器打开副本，点击「选择动作」加载 JSON。单轨默认给小白播放，把 `white` 换成 `gold` 就能检查小金毛。预览副本无需提交。

~~~html
<label>选择动作 <input id="motion" type="file" accept=".json"></label>
<button id="replay">重播</button>
<script>
  async function preview() {
    const file = document.querySelector('#motion').files[0]
    if (!file) return
    world.unlockAudio()
    world.autonomous = false
    world.stop()
    const data = JSON.parse(await file.text())
    if (data.tracks) return world.playTracks(data)
    const key = await white.loadMotion(data)
    white.play(key)
  }
  document.querySelector('#motion').onchange = preview
  document.querySelector('#replay').onclick = preview
</script>
~~~

单轨的 `base` 可以复用内置动作，例如 `"base": "wave"`。关键帧时间以秒为单位，严格递增且不超过 `duration`。旋转用度。可用字段、范围和插值见 [tracks.js](src/tracks.js)。`sound` 播放已有声音，`event` 通知宿主。使用已有挥爪轨迹时，省略对应手臂的通道，避免覆盖掌心目标。

## 给首页和 SDK 增加内置动作

[首页面板](src/studio.js) 从 `movements` 和 `pairs` 生成按钮。`motions/` 下的 JSON 由使用者自行加载，合并 JSON 投稿不会自动生成面板按钮或 GLB 片段。

| 需要改的地方 | 单狗动作 | 双狗互动 |
| --- | --- | --- |
| 动作定义 | 在 [repertoire.js](src/repertoire.js) 写 `动作键: [中文名, 秒数, (pose, t, side) => { … }]`。参考 `chinPaws`。时间用秒，姿势旋转用弧度 | 在 [pairs.js](src/pairs.js) 的 `pairs` 登记名称与时长，在 `duo` 的分支中编排两只狗。参考 `highFive` |
| 运行时 | [characters.js](src/characters.js) 合并成 `movements`。[actor.js](src/actor.js) 里的 `perform` 调用姿势函数，`applyMove` 处理进入与收尾 | [ensemble.js](src/ensemble.js) 同步两只狗。`first` 表示发起者，左右方向由实际站位决定 |
| 声音 | 在 [cues.js](src/cues.js) 补 `singleCues` | 在同一文件补 `pairCues`。角色编号 0 为发起者，1 为同伴 |
| 对外类型 | 更新 [Move](types/core.d.ts) | 更新 [Pair](types/index.d.ts) |
| 导出 | 新增可烘焙的单狗动作时更新完整动画数量和两份标准 GLB | 双狗配合由网页运行时执行，无需单独导出 GLB |

沿用现有英文动作 ID 的含义。新 ID 注意避开已有动作名和 SDK 方法名。当前[声音测试](tests/sounds.mjs)要求除 `idle` 外的内置动作都要有触发点，时间应在 `[0, 时长)` 内。例如 `highFive` 在第 1.744 秒播放 `slap`，调整接触时间时别忘了同步音效。

### 验证内置动作

安装依赖后执行以下命令。浏览器测试默认用 Edge，也可将环境变量 `CHANNEL` 设为 `chrome` 使用本机 Chrome。

~~~sh
npm run build
# 仅当改动影响标准 GLB 时执行下一行
npm run models
npm test
~~~

- 检查起势、动作峰值、落脚和回到待机。用小金毛和小白分别播放。双狗互动还要交换发起者与左右位置，确认没有滑步、穿插或掌心翻转。接触动作可在[动作测试](tests/actors.mjs)中补关键帧断言。
- 对照 [导出逻辑](src/export.js) 核实新增片段。数量变化时同步 [模型检查](models.cjs)、[界面及导出测试](tests/interaction.cjs)、[导出选项](src/template.html) 和文档中的相关数字。
- 首页和测试读取构建产物。请从源文件生成 `index.html`、`dist/` 和受影响的 `models/`，检查差异后再提交。只改 JSON 不需要这些步骤。

## 提交 PR

将分支推送到自己的 Fork，向上游 `main` [发起 Pull Request](https://docs.github.com/zh/pull-requests/how-tos/create-pull-requests/creating-a-pull-request-from-a-fork)。写明动作文件或 ID、怎样播放、预期效果和验证结果。未验证的部分请写明。截图可选，无需录制视频。

示例标题为 **动作 · 挥爪时轻轻点头**。以下是一份示例说明。

> 新增 `motions/nod-hello.json`。给小白加载后，第 0.5 秒点头，第 1 秒抬头，原来的挥爪和叫声保留。已通过 `npm run test:motions`，并在本地预览了两只小狗。

请只贡献有权分享的内容。项目自有代码采用 [MIT](LICENSE)，角色形象、模型与第三方素材另见[来源与免责声明](NOTICE.md)。新增素材请说明作者、来源和许可，避免提交未获授权的参考图、视频或录音。
