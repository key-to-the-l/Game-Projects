# OC 星球 · 桌宠工坊与角色工作室

**[观看桌宠工坊新实录（约 59 秒）](https://key-to-the-l.github.io/Game-Projects/oc-planet/#demo)** · [下载 MP4](./media/pet-studio-demo.mp4) · [字幕与章节](./media/pet-studio-demo.md)。这次从石蛋入住花果山拍起，演示小屋互动、待办投喂与海边房间，最后回到行者猴角色工作室生成档案卡。

**新入口：[在线生成 2D 桌宠](https://htmlpreview.github.io/?https://github.com/key-to-the-l/Game-Projects/blob/main/oc-planet/pet-studio/index.html) · [下载 Windows 桌面版](https://raw.githubusercontent.com/key-to-the-l/Game-Projects/main/oc-planet/downloads/OC-Pet-Studio-win-x64.zip) · [桌宠使用说明](./pet-studio/)**。上传自己的图片，写房间设定，自动去底、绑定和生成动作。可让它住在置顶小屋，也可以只让宠物浮在桌面上。

桌宠工坊的石蛋以孙悟空为原型，默认住在花果山水帘洞。可以让它坐石台、饮山泉、吃山桃，或回洞中歇脚。

## 行者猴角色工作室

把同一只原创角色带过设定稿、动作舞台和档案卡：给石蛋换一件靛蓝短褂，写下它的口头禅，再点「打招呼」，它就会穿着刚选的衣服说出那句话。

**[在线试玩](https://htmlpreview.github.io/?https://github.com/key-to-the-l/Game-Projects/blob/main/oc-planet/play.html)** · **[观看中文配音演示（MP4，3 分 13 秒）](https://htmlpreview.github.io/?https://github.com/key-to-the-l/Game-Projects/blob/main/oc-planet/watch.html)** · [视频章节与讲解词](./media/walkthrough.md)

[![OC 星球：中文配音玩法实录](./media/cover.jpg)](https://htmlpreview.github.io/?https://github.com/key-to-the-l/Game-Projects/blob/main/oc-planet/watch.html)

| 视频时间 | 可以怎样玩 |
|---|---|
| 00:12 | 从石蛋、小雪、赤焰等 6 个角色或随机搭配开始；点设定稿里的姿势让角色上台。 |
| 00:39 | 调整毛色、上衣、腰带、裤子、头箍、瞳色、棒身。7 个部位共 46 项配色，可一键还原原版。 |
| 01:14 | 从 4 款初始表情中挑一张脸，再写名字、性格、口头禅、喜好与背景。性格影响台词和带星标的招牌动作。 |
| 01:53 | 播放 12 个动作：打招呼、大笑、生气、发呆；出招、翻筋斗、转一圈、跳跃；吃桃、思考、巡山、跳舞。 |
| 02:32 | 导出 PNG 档案卡；导出或导入 JSON 以继续编辑同一个角色。进度保存在当前浏览器。 |

**试试视频里的角色**：下载[蓝团的角色数据](https://raw.githubusercontent.com/key-to-the-l/Game-Projects/main/oc-planet/media/blue-oc.json)，在「OC DNA → 导入 JSON」中打开。它是一只穿蓝褂、拿玉棒、招牌动作是吃桃的行者猴。[看蓝团的档案卡](./media/blue-card.png)。

## 本地运行

运行仅依赖浏览器和静态文件服务，不需要生成模型或 API 密钥。在本目录执行：

```sh
python -m http.server 5173 --bind 127.0.0.1 --directory demo
```

打开 <http://127.0.0.1:5173/>。Windows 也可双击 `demo/启动Demo.bat`。需要发给别人双击即玩的单个文件时，运行 `python tools/make_preview.py --offline`，将生成的 `offline.html` 发给对方即可。

## 作品内容

- [demo/](./demo/)：HTML、CSS、JavaScript、原画、分区和骨骼素材。按原画分区换色，9 个动作由 WebGL 骨骼驱动，另 3 个使用原画姿势切换。
- [设计文档](./docs/OC_Demo_设计文档.md)：产品目标及 2D 原型的迭代记录。多人互动、模型生成和 3D 是后续方向。
- [动作近景](./shots/tail-motion.html)：下载 HTML 即可离线逐帧比较出招、巡山与跳舞。
- [tools/](./tools/)：原画裁切、换色区域、表情和骨骼的制作脚本；运行这些制作工具需要 Python、NumPy、OpenCV。成品游玩不依赖它们。
- [media/](./media/)：实录、[中文字幕](./media/walkthrough.zh-CN.srt)及视频中的示例角色。[录制脚本和旁白](./tools/walkthrough/)一并保留。
