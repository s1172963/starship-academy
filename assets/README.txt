素材即插即用说明（Starship Academy）
====================================

把图片放到这个 assets/ 目录，重新构建（npm run build）后即生效；
或者直接放进 build/assets/ 并刷新页面，立即生效（免构建）。

支持的文件名（PNG 或 JPG 均可，两种后缀都会自动尝试）：
  assets/thor.png       雷神角色立绘（建议透明背景，竖构图，人物朝右）
  assets/doom.png       毁灭博士角色立绘（建议透明背景，竖构图，人物朝左）
  assets/intro.png      过场“星舰试飞”背景（整屏铺满）
  assets/arena.png      对战背景（整屏铺满，缺省用暗黑格斗场）

没有对应文件时，游戏自动回退到内置矢量画面，不会报错。

当前 assets/ 内的 thor.png / doom.png 由你提供的 Iron Studios 角色图
自动抠背景生成。想换成更清晰的图，直接用同名文件覆盖即可。
