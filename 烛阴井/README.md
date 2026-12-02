# 烛阴井 · 第七层

**[观看中文配音玩法演示（5 分 46 秒）](https://key-to-the-l.github.io/Game-Projects/candle-well/#demo)** · [下载 MP4](./演示视频/candle-well-demo.mp4) · [中文字幕](./演示视频/candle-well-demo.zh-CN.srt)。跟随实机画面体验入井、控光、搜集和撤离。

一款在浏览器里玩的第一人称撤离游戏。你要下井收集「烬」，在永夜到来前找到出口。背的烬越多，你就越亮；熄灯能避开其他拾光人，却会让井里的「蚀」更凶。可以选「独行」，也可以选「争光」，与四名电脑对手争夺资源和出口。

**[下载游戏（HTML）](https://github.com/key-to-the-l/Game-Projects/raw/refs/heads/main/%E7%83%9B%E9%98%B4%E4%BA%95/%E5%BC%80%E5%A7%8B%E6%B8%B8%E6%88%8F.html)**，用桌面版 Chrome 或 Edge 打开，点「下井」开始。游戏脚本已内嵌，游玩无需安装依赖。WASD 移动，鼠标瞄准，按住 E 交互，F 开关手提灯，Esc 暂停。详见[操作说明](./操作说明.txt)。

![井口主菜单](./文档/图/g_menu.jpg)

**设计文档**：[游戏设计思路](./文档/游戏设计思路.html) · [关卡设计文档](./文档/关卡设计文档.html)。离线阅读时，请将整个 `文档/` 文件夹一起下载，保留里面的 `图/` 目录，再用浏览器打开 HTML。

**源码**：[source/src](./source/src/) 为游戏逻辑、渲染与关卡代码。开发时，在 `source/` 目录执行以下命令，然后用浏览器打开 `play.html`：

```sh
npm ci
npx --no-install esbuild src/main.js --bundle --outfile=out/game.js
```
