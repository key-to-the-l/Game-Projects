# 小猫骑车

[在线游玩：前往串岛灯门](https://npub16xnqdvl8w2mncp9v2a02n32dr0gg3zj45ypgxs0dz544w75vtams9w2l5z.nsite.run/?visit=gate) · [从环岛公路出发](https://npub16xnqdvl8w2mncp9v2a02n32dr0gg3zj45ypgxs0dz544w75vtams9w2l5z.nsite.run/)

选一只猫当骑手，沿海岸公路骑到苇湾灯埠，拐进灯门岔道。在风干鱼铺停好车，可以递鱼、逗猫，再把拍到的照片做成岛票发给朋友。想结伴出发，可以用骑手号互加好友，到对方的小岛并排骑行、按铃或合影。

在线入口无预设到期日，可用性取决于第三方网关和联机节点。首次联网游玩需要注册，请保存自己的骑手号和密码。

## 在本机运行

下载或克隆仓库，进入本目录。使用 Python 3 启动静态服务器：

```sh
python -m http.server 8000 --bind 127.0.0.1
```

浏览器打开 <http://127.0.0.1:8000/> 即可骑行。网页会按需从同一目录加载模型，请保留 `models/`。好友和岛票功能需要联网。

| 入口 | 内容 |
| --- | --- |
| [index.html](./index.html) | 骑行、串岛与拍照 |
| [cat-studio.html](./cat-studio.html) | 猫角色展示 |
| [ragdoll.html](./ragdoll.html) | 布偶猫模型展示 |
