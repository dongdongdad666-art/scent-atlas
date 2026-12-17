# SCENT ATLAS 气味地形

风景香水 · 三时刻品牌影片版 · 2026 年 12 月

这是可直接部署的静态网站。三支香水共用一套交互瓶身，各有独立的场景、瓶签、文字、香调和风景卡。所有图像、字体和渲染代码都随站点交付。

## 观看无声影片

在首页三款香水任一首屏或「品牌故事」点击「观看影片」，也可以[直接观看《一天，三处风景》](https://scent.szydym.com/#/film)。片长 45 秒。按 Esc 或点关闭后返回浏览。影片以 H.264 编码，只有视频轨。网页按屏幕宽度与节省流量设置选择 1080p 或 540p，打开播放器时才加载。单文件离线版内嵌 540p 影片。

## 最快体验

打开交付目录中的 `SCENT-ATLAS.html`。建议使用新版 Edge、Chrome 或 Safari。直接双击这个文件即可离线使用。部署目录的 `dist/index.html` 请通过 HTTP 访问，避免本地文件的跨源限制影响玻璃纹理和卡片导出。

1. 在首屏切换 04:17、06:32、19:08。电脑可使用左右方向键，手机可左右轻扫。把鼠标移到瓶签上，可以放大观察玻璃和纸纹。
2. 向下滚动，水滴会穿过当前香水的风景。反向滚动可回看。点击「进入三调」或导航中的「气味旅程」直接前往香调章节。切换前调、中调、后调，轻触香材名查看细节。点左下角的水滴切换雾层，移动指针或手指拨开雾气。
3. 打开香水详情，拖动瓶身或使用方向键旋转。右侧工具依次用于转动、放大、复位。轻触瓶身或按「试喷前调」「再喷中调」「再喷后调」，依次显出三层香调。切换香水或复位后重新从前调开始。使用下方时刻切换香水。
在香水详情里点「包装影像」可切换瓶身与包装、完整风景海报。

4. 在「香气档案」里切换影像与对照视图。点心形收藏，在详情中将两支以上香水加入试香清单，就可以按前、中、后调对比。移除条目后可在抽屉内撤销。
5. 「寻香指南」根据风景、气味偏好和心情推荐香气。出现次数最多的方向优先，三个答案各不相同时以第二题的气味选择为准。可以返回、重新选择、查看结果和下载风景卡。
6. 通过详情或推荐结果打开「风景卡」，保存 1200 × 1600 像素的 PNG。切换网站语言可导出对应语言的版本。

## 网站入口

| 内容 | 路径 |
| --- | --- |
| 首页 | `#/` |
| 三个时刻 | `#/home/rain`、`#/home/coast`、`#/home/sand` |
| 气味旅程 | `#/journey/rain`、`#/journey/coast`、`#/journey/sand` |
| 香气档案 | `#/archive` |
| 独立详情 | `#/scent/rain`、`#/scent/coast`、`#/scent/sand` |
| 寻香指南 | `#/finder` |
| 品牌故事 | `#/about` |

所有路径都使用地址栏片段，静态服务器无需额外配置路由重写。保留旧链接 `#top`、`#story`、`#bottle`、`#collection` 的兼容跳转。

## 本地开发与交付

使用 Node.js 22 或更新版本，在项目根目录运行以下命令。站点、验证脚本和本地预览均无运行时包依赖。

```sh
node validate.mjs
node serve.mjs
```

默认预览地址为 [本地预览](http://127.0.0.1:4177)。如该端口被占用，运行 `node serve.mjs 4180` 选择其他端口。

- `dist/` 是直接维护的发布源码。修改文件后重新运行 `node validate.mjs` 校验。
- `node offline.cjs` 在根目录重新生成可双击运行的单文件版本。制作时收录本地图片、字体、字体许可及脚本。
- `node validate.mjs --release` 将交付的静态文件与 `release-manifest.json` 中记录的 SHA-256 比对，仅供核对这次交付。后续修改请使用常规校验命令。
- `npm test` 与 `npm run build:edgeone` 分别调用同一个无依赖校验脚本。
- `tests/flow.cjs` 使用 Playwright 及独立浏览器配置，覆盖桌面、触屏、WebGL 与 Canvas 2D 降级。需要可通过 Node 解析的 Playwright 模块及 Chromium 系浏览器。可用环境变量 `PLAYWRIGHT_MODULE` 和 `EDGE_PATH` 指定本机位置。启动本地服务器后，在新终端运行下方命令。

```sh
node tests/flow.cjs http://127.0.0.1:4177/ qa
node tests/quality.cjs http://127.0.0.1:4177/ qa-quality
```

`tests/quality.cjs` 使用本机 Edge 和 Playwright。在 320、390、680、1440 像素宽度检查三种风景的上下边缘、水滴轨迹、试喷与时刻热区、键盘焦点、档案对照和手机推荐结果。输出截图和 quality.json。

## 部署

- 直接上传模式使用 `SCENT-ATLAS-EdgeOne.zip` 或 `dist/` 中的全部内容，入口 `index.html` 位于站点根目录。
- 仓库模式使用本项目根目录，沿用原项目的 `edgeone.json`，输出目录为 `dist`。
- 正式站点为 [scent.szydym.com](https://scent.szydym.com/)。EdgeOne Pages 使用本仓库的 `codex/edgeone-migration` 分支，部署前请先在本地完成测试。

## 维护地图

| 位置 | 用途 |
| --- | --- |
| `dist/content.js` | 两种语言的香气设定、香材和场景顺序 |
| `dist/main.js` | 页面、历史位置、手势、寻香规则、收藏和试香清单 |
| `dist/style.css` | 排版、响应式布局、影像转场和减动模式 |
| `dist/atelier.js` | 瓶身几何、玻璃着色、液面、拖转惯性、喷雾与 Canvas 2D 兼容渲染 |
| `dist/weather.js` | 雾气、浪花微光和细沙，页面隐藏或离屏时暂停 |
| `dist/postcard.js` | 本地合成与导出风景卡 |
| `dist/assets/` | 21 张本地 WebP 素材及两档无声 MP4，含香材图、三组包装摄影、场景和影片封面 |
| `dist/fonts/` | Cormorant Garamond 500 正体与斜体，Fontsource 5.2.5。授权见同目录 LICENSE.txt。中文使用用户设备的宋体或衬线回退字体 |

## 使用边界

SCENT ATLAS 为实验香氛概念作品。试喷是视觉交互，试香清单是本地偏好记录。没有开启支付、下单、寄送、会员账户、广告追踪或跨设备同步。收藏、清单和语言使用当前浏览器的本地存储，禁用存储时仅本次浏览有效。移动单文件、切换浏览器或域名后，原收藏可能无法继续读取。

在支持 WebGL 的浏览器中可以实时转动三维瓶身。无法使用 WebGL 时保留 Canvas 2D 版本。开启系统「减少动态效果」后，水滴改为静态展示，持续漂浮、转场与喷雾粒子会减弱或关闭，仍可主动转瓶、切换和查看香调。

## 设计参考

- [Ffern 的 Green Forest](https://ffern.co/product/winter-23-edp) 展示了独立香水档案如何承接季节故事。[SW19 的时刻系列](https://en.sw19official.com/category/parfum/121/) 启发了三个时刻的切换方式。
- [BAUM 的选香流程](https://www.baumjapan.com/baum/special/fragrance-finder/qa.html) 展示了以感受引导选择的方法。本项目使用三道题，分配给三种风景。
- [EIDOLON 的制作复盘](https://prasoonthapa.com/work/eidolon) 讨论了在不同页面间共用瓶身、折射环境及弱设备降级。[Studio Mirage 的花园案例](https://studiomirage.io/works/margiela) 把香材探索同数字留念结合。这里用项目自己的瓶身、程序和图像实现试喷与风景卡。

## 三时刻商业视觉

2026 年 12 月 17 日更新。三组图都基于已选定的包装概念生成。每款的 Hero.webp 是带中英文排版的横版海报，Photo.webp 是竖版产品摄影风格概念图。首屏的动态双语标题独立排版，桌面遮去海报内的固定标题，手机优先加载竖图。档案、清单、寻香结果与导出风景卡共用竖图。原始 KV 可在产品页的包装影像中完整查看。改图时需复核产品的安全区、放大镜和海报文字位置。
