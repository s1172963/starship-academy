# 星舰学院 · Starship Academy

一个把 **Scratch 风格积木编程**、**星舰试飞过场**、**真人快打式对位格斗** 结合在一起的 STEM 教学演示。学生用真实的 Scratch 积木（帽子积木、C 形循环、数字参数、拖拽吸附）给主角 **雷神 Thor** 编写战斗程序，对抗由状态机 AI 控制的 **毁灭博士 Doctor Doom**。

界面为双语：英文为主，较小的中文为副标题。

> 本项目为**非官方、非商用、教学演示**，与 SpaceX、漫威、Mortal Kombat 及其权利人无关。角色与星舰均为风格化致敬。详见 `NOTICE.md`。

---

## 快速开始

```bash
npm install
npm run build          # 产物输出到 build/
```

用任意静态服务器托管 `build/`，然后打开 **starship.html**：

```bash
npx http-server build -p 8000          # http://localhost:8000/starship.html
# 或：python -m http.server 8000 --directory build
```

开发模式（热更新）：

```bash
npm start              # webpack dev server：http://localhost:8601/starship.html
```

`build/starship.html` 是本平台入口；`build/` 里的 `index.html`、`player.html` 等是
scratch-gui 自带的示例页面，本平台不使用。

---

## 能做什么

1. **搭程序**：从左侧工具箱（战斗 / 连招 / 控制）把积木拖进脚本区。
2. **选帽子积木**
   - `▶ 游戏开始`：立即进入对战。
   - `★ 星舰试飞`：先播放发射与舱内视频（带声音），播完自动进入对战。
3. **点“运行积木”**：程序自上而下执行，循环、等待、连招、条件判断都实时生效。
4. **对战**：雷神按指令出招；毁灭博士会根据距离和血量接近、格挡、后撤与反击。
5. **看 HUD**：对角血条、体力/能量条、99 秒回合计时、连击数，以及 `FIGHT!` / `K.O.` /
   `FLAWLESS VICTORY` / `DOUBLE K.O.` 结算大字。

### KO 视频规则

只有**真正以 KO 结束**（任一方被击倒，含双方同时 KO）才会播放 `assets/ko.mp4`；
KO 结算显示 **2 秒后**再播放，让玩家先看清 KO 瞬间。视频按**原比例**显示，
未填满的区域保持黑色（`object-fit: contain`），并保留原视频声音。

**Stop、Restart、时间到判胜负（TIME UP）等非 KO 结束一律不播放**；
播放前点 Run / Restart 会取消待播的视频。

### 暂停行为

按 Stop 会冻结战斗：角色动画、补间动画、回合计时全部暂停；再按一次 Stop（或 Run）恢复。
Thor 的血条为亮蓝色，Doom 保持原有配色。

---

## 操作键位

| 动作 | 玩家 1（雷神） | 玩家 2（手动控制博士） |
|---|---|---|
| 移动 | `A` / `D` | `←` / `→` |
| 跳跃 | `W` | `↑` |
| 格挡 | `S` | `↓` |
| 轻拳 | `J` | `1` |
| 重拳 | `K` | `2` |
| 腿击 | `L` | `3` |
| 投锤 | `U` | `4` |
| 闪电 | `I` | `5` |

博士默认由 AI 控制；第二列用于调试或双人对打。

---

## 积木一览

| 分类 | 积木 | 作用 |
|---|---|---|
| 战斗（帽子） | 星舰试飞 | 播放过场视频后进入对战 |
| 战斗（帽子） | 游戏开始 | 立即开始对战 |
| 战斗 | 前进 / 后退 N 步 | 位移 |
| 战斗 | 跳跃 / 冲刺 / 闪避 | 位移；闪避带短暂无敌 |
| 战斗 | 轻拳 / 重拳 / 腿击 | 近战，伤害与前后摇递增 |
| 战斗 | 投掷雷神之锤 / 闪电攻击 | 远程 / 高伤招式 |
| 战斗 | 格挡 | 举盾减伤（消耗体力） |
| 连招 | 连招组合（C 形） | 把多块招式串成一套连招 |
| 控制 | 等待 N 秒 / 重复 N 次 / 重复执行 | 控制流（重复次数上限 1000） |
| 控制 | 如果碰到对手 / 如果对方在格挡 | 条件分支 |

积木触发的近战招式带“出手霸体”（前摇不会被打断），并会自动贴近到攻击距离，
保证示例程序稳定命中。

---

## 数值设定（见 `src/lib/starship/config.js`）

- 双方血量 / 体力 / 能量各 100。
- 伤害：轻拳 8、重拳 16、腿击 12、投锤 24、闪电 36。
- 格挡减伤：近战约承受 20%（投锤 35%、闪电 50%），且格挡成功不再被打硬直。
- 回合 99 秒；体力会随时间恢复，命中与被命中都会积攒能量。
- AI：约每 480ms 决策一次；进入约 420px 开始接近，约 200px 内进攻；
  血量领先时更爱格挡，落后时更激进。

---

## 内置示例

两套示例都调到能一路打到 KO：

- **简单示例**：靠近 → 打一套近身连招 → 循环“投锤 + 闪电”收尾。
- **进阶 KO 连招**：更长的脚本，用循环与条件串出完整 KO。

在游戏画面下方的 “Samples / 示例程序” 处切换；教程弹窗里有逐块讲解。

---

## 项目结构

```
src/playground/starship-academy.jsx      # 页面入口：三栏布局、积木编辑器、工具栏、KO 视频
src/playground/starship-academy.css      # 页面样式（编辑器、舞台、过场）
src/components/game/starship-game.jsx    # Phaser 3 场景：过场/舱内 + 对战
src/lib/starship/block-defs.js           # 自定义积木 JSON + 工具箱 XML
src/lib/starship/interpreter.js          # 积木 XML -> 游戏指令 解释器
src/lib/starship/bridge.js               # 积木层与游戏层的事件总线
src/lib/starship/config.js               # 全部数值 / 配色 / AI 参数
src/lib/starship/demo-programs.js        # 两套示例程序
src/lib/starship/sound.js                # 程序化音效（Web Audio）
assets/launch.mp4, cabin.mp4, ko.mp4     # 过场与 KO 视频
```

---

## 构建、测试与自检

```bash
npm run build     # webpack 生产构建，输出到 build/
npm test          # lint + 单测 + 构建 + 集成测试
node smoke.mjs    # 可选：无头浏览器冒烟测试（需本机 Chrome）
```

星舰主包使用内容哈希命名（`starship.<hash>.js`），更新构建后浏览器会自动加载新包，
无需手动清缓存。

---

## 许可证

本项目基于裁剪版 scratch-gui（AGPL-3.0-only），整体以 **GNU AGPL-3.0-only** 发布，
完整文本见 `LICENSE`；上游归属见 `NOTICE.md`。Phaser、React 等依赖各自保留 MIT 许可证。
