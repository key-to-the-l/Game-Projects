# 桌宠工坊 · 第三方组件

- 主体分割使用 [U²-Net](https://github.com/xuebinqin/U-2-Net) 的轻量模型 U2NETP，权重取自 [rembg 的 ONNX 发布包](https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx)。仓库附 [Apache 2.0 许可](runtime/LICENSE-U2Net.txt)。权重 SHA-256：`309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8`。
- 浏览器推理使用 [Microsoft ONNX Runtime Web](https://github.com/microsoft/onnxruntime)，npm 版本 1.17.3，WASM SIMD 单线程后端。见 [MIT 许可](runtime/LICENSE-onnxruntime.txt)和[第三方声明](runtime/ThirdPartyNotices-onnxruntime.txt)。
- Windows 宿主用 Microsoft.Web.WebView2 SDK 1.0.3179.45，桌面包附 SDK 许可。使用系统安装的 Evergreen WebView2 Runtime。
- 示例「石蛋」沿用本项目设定稿。参考视频仅用于理解交互，视频及其中角色未放入发布包。
