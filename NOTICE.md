Starship Academy — 积木编程 + 星舰试飞过场 + 真人快打式对战 STEM 教学平台
========================================================================

本项目基于 Scratch 官方开源生态（scratch-gui / scratch-blocks / scratch-vm）裁剪改造，
并与 Phaser 游戏引擎缝合而成。仅用于个人作品展示与 STEM 教学，非商用。

上游开源项目与许可证（按使用模块列出）
------------------------------------------------------------------------

| 模块 | 上游仓库 | 许可证 | 用途 |
|------|----------|--------|------|
| scratch-gui | https://github.com/scratchfoundation/scratch-gui | AGPL-3.0-only | 整体骨架、积木编辑器布局（三栏：积木区 / 脚本区 / 舞台） |
| scratch-blocks | https://github.com/LLK/scratch-blocks | Apache-2.0 | 真实 Scratch 积木渲染、拖拽嵌套、工具箱 |
| scratch-vm | https://github.com/scratchfoundation/scratch-vm | AGPL-3.0-only | 积木运行时与工程模型（此版本中由自有解释执行层驱动游戏，VM 保留作为编辑器基座） |
| Phaser | https://github.com/phaserjs/phaser | MIT | 过场动画渲染、对战舞台、血条 UI、NPC AI、碰撞判定 |
| React / ReactDOM | https://github.com/facebook/react | MIT | UI 渲染 |
| Redux | https://github.com/reduxjs/redux | MIT | 状态容器 |
| scratch-render | https://github.com/scratchfoundation/scratch-render | BSD-3-Clause | Scratch 渲染器（保留在编辑器骨架中） |

本项目自行编写的整合代码（战斗积木定义、解释执行器、Phaser 过场/战斗场景、UI、教学文案）
采用与 scratch-gui 相同的 GNU AGPL-3.0-only 许可证，详见仓库根目录 LICENSE 文件。

致敬与免责声明
------------------------------------------------------------------------

本项目是对以下作品的致敬性教学还原，所有角色、星舰、品牌、标志、界面风格均为
风格化/原创近似表达，未使用官方高清贴图、影像或音频：

- SpaceX 星舰（Starship）及猛禽发动机：致敬 SpaceX。本项目与 SpaceX 官方无关，开场中“第 15 次试飞”为虚构教学情境，并非真实任务安排。
- 漫威“雷神 (Thor)”与“毁灭博士 (Doctor Doom)”：致敬漫威角色。本项目与漫威/迪士尼官方无关。
- 真人快打 (Mortal Kombat) 对位格斗 UI（血条、FIGHT!、K.O.、FLAWLESS VICTORY）：致敬 NetherRealm/华纳兄弟。本项目与官方无关。

本平台为纯前端应用，不收集、不传输任何用户数据，无后端、无追踪。

用途限制：仅供中学 / 高等 STEM 课堂演示与计算思维教学使用，严禁用于商业盈利。
如需使用官方受版权保护的素材，请自行向权利人取得授权。

教学使用建议
------------------------------------------------------------------------
1. 将 build/ 通过任意本地静态服务器启动（如 `python -m http.server 8000`），打开 starship.html。
2. 左侧为积木工具箱，中间为脚本区，右侧为游戏画面（已放大，超过 Scratch 默认尺寸）。
3. 把积木拖进脚本区，点击“运行积木程序”，即可自动播放锁定的开场过场并进入对战。
4. 提供两套内置示例：“一套基础三连击”、“带条件判断的防御反击流”，可直接加载运行，也可自行拼搭。
