# userscripts

个人用户脚本（油猴 / ScriptCat）合集。

后台脚本走 ScriptCat 的 `@background` + `@crontab`，静默定时执行，无需开页面；页面脚本在匹配站点注入 UI。

## 安装

1. 装扩展：[ScriptCat](https://chromewebstore.google.com/detail/scriptcat/ndcooeababalnlpkfedmmbbbgkljhpjf)（推荐，支持后台定时）或 [Tampermonkey](https://www.tampermonkey.net/)（兼容，无后台定时）
2. 点下表的**版本徽章**（形如 `v2.0.2 install`）安装 GitHub raw；已发布到 Greasy Fork 的脚本另有 **`GF vX` 徽章**，点它从 GF 安装（版本实时取自 GF，与仓库同步徽章各自独立）
3. **先登录对应网站** —— 脚本依赖浏览器 Cookie 鉴权

## 脚本一览

| 脚本 | 类型 | 作用 | 触发 | 安装 |
| --- | --- | --- | --- | --- |
| **Epic 免费游戏** | 后台定时 | 免费游戏自动加购物车 + 重复提醒，手动结算 | 每天 | <a href="https://raw.githubusercontent.com/Weidows/userscripts/master/scripts/epic-freegame-claimer.user.js" target="_blank" rel="noopener"><img src="https://img.shields.io/badge/v2.0.2-install-9cf.svg" alt="v2.0.2 install"></a> |
| **ModelScope 魔粒** | 后台定时 | 访问页面触发签到，领魔粒 | 每天 | <a href="https://raw.githubusercontent.com/Weidows/userscripts/master/scripts/modelscope-magicube-checkin.user.js" target="_blank" rel="noopener"><img src="https://img.shields.io/badge/v1.1.0-install-9cf.svg" alt="v1.1.0 install"></a> |
| **OtakuFans 签到** | 后台定时 + 页面授权 | 领 7 天登录奖励 | 每天 | <a href="https://raw.githubusercontent.com/Weidows/userscripts/master/scripts/otakufans-rewards-auth.user.js" target="_blank" rel="noopener"><img src="https://img.shields.io/badge/%E6%8E%88%E6%9D%83_v1.0.0-install-9cf.svg" alt="授权 v1.0.0 install"></a> <a href="https://raw.githubusercontent.com/Weidows/userscripts/master/scripts/otakufans-rewards-checkin.user.js" target="_blank" rel="noopener"><img src="https://img.shields.io/badge/%E7%AD%BE%E5%88%B0_v1.0.0-install-9cf.svg" alt="签到 v1.0.0 install"></a> |
| **Bangumi 番源** | 页面脚本 | 番剧页展示在线观看源 + BT 磁链 | 打开 bgm.tv | <a href="https://raw.githubusercontent.com/Weidows/userscripts/master/scripts/bgm-anime-source-helper.user.js" target="_blank" rel="noopener"><img src="https://img.shields.io/badge/v1.0.1-install-9cf.svg" alt="v1.0.1 install"></a> <a href="https://greasyfork.org/zh-CN/scripts/599220" target="_blank" rel="noopener"><img src="https://img.shields.io/greasyfork/v/599220?label=GF" alt="Greasy Fork"></a> |
| **卷轴滚动** | 页面脚本 | 滚轮 / 键盘 / 锚点改走临界阻尼动画平滑「展卷」+ VSCode 风格缩略图 | 任意网页 | <a href="https://raw.githubusercontent.com/Weidows/userscripts/master/scripts/scroll-unroll.user.js" target="_blank" rel="noopener"><img src="https://img.shields.io/badge/v1.5.1-install-9cf.svg" alt="v1.5.1 install"></a> <a href="https://greasyfork.org/zh-CN/scripts/601009" target="_blank" rel="noopener"><img src="https://img.shields.io/greasyfork/v/601009?label=GF" alt="Greasy Fork"></a> |
| **X 时间线增强** | 页面脚本 | 时间线加宽 30% + 多图按原比例自适应铺开 + 一键存原图 | 打开 x.com | <a href="https://raw.githubusercontent.com/Weidows/userscripts/master/scripts/x-timeline-enhancer.user.js" target="_blank" rel="noopener"><img src="https://img.shields.io/badge/v1.1.1-install-9cf.svg" alt="v1.1.1 install"></a> <a href="https://greasyfork.org/zh-CN/scripts/610966" target="_blank" rel="noopener"><img src="https://img.shields.io/greasyfork/v/610966?label=GF" alt="Greasy Fork"></a> |

## 通用：自定义执行时间

编辑脚本元信息的 `@crontab` 行 —— **该行不能带行内 `//` 注释**（ScriptCat 会把注释当表达式，报「错误的定时表达式」）：

```js
// @crontab  * * once * *     // 每天首次匹配即跑（默认，当日幂等）
// @crontab  * * once * 4     // 每周四首次匹配即跑
// @crontab  10 22 once * 4   // 每周四 22:10（对齐北京时间新游上架）
// @crontab  * 9-18 once * *  // 每天 9:00–18:59 之间只跑一次
```

## 各脚本说明

### Epic 免费游戏 · `epic-freegame-claimer`

- 机制：带 Cookie 的 `GM_xmlhttpRequest` 把当周免费游戏加进购物车 → 给你购物车链接，你点链接手动结算（自动下单会触发 Arkose 验证码，后台过不了）
- 重复提醒：每天跑一次，只要免费游戏还在购物车里就再提醒一次；结算后自动停止
- 边界：依赖 `store.epicgames.com` 登录 Cookie；兑换码类（`isCodeRedemptionOnly`）无法自动领取，会被跳过

### ModelScope 魔粒 · `modelscope-magicube-checkin`

- 机制：魔粒无独立领取接口，访问页面即由后端发放 → 脚本模拟访问 + 余额接口校验
- 通知：`GM_notification` 弹成功 / 失败

### OtakuFans 签到 · `otakufans-rewards-auth` + `otakufans-rewards-checkin`

- **两个脚本都要装**，靠同一个 `@storageName` 传授权（授权脚本装好刷新一次网站才生效）
- 机制：签到接口只认 Firebase ID Token（带 Cookie 一样 401），Token 存在站点 IndexedDB，后台沙盒读不到 → 授权脚本在你逛站时把 `refreshToken` + 设备指纹写入共享存储，后台脚本每天换新 Token（Firebase 会轮换，脚本已回写）
- 顺手补签：授权脚本在你逛站时若发现当天未领会直接领掉
- 兜底：共享存储失效（ScriptCat 实验特性）时，在 otakufans.net 点脚本菜单「复制授权信息」，把 `apiKey` / `refreshToken` / `fingerprint` / `timeZone` 手动填进**签到脚本**存储

### Bangumi 番源 · `bgm-anime-source-helper`

![1792420690219](image/README/1792420690219.png)

- 在线观看：拉 [`bangumi-data`](https://github.com/bangumi-data/bangumi-data)（正是 Animeko 番源的同一套上游数据）建 `bangumi_id → 各站 id` 索引；URL 模板以数据自带的 `siteMeta` 为准，**站点改 URL 无需改脚本**
- B站分集直达：`media_id` →（`pgc/review/user`）`season_id` →（`pgc/view/web/season`）逐集 `ep` id，直出 `.../bangumi/play/ep{id}`
- BT 索引：蜜柑（优先用 bangumiId 精确订阅）/ 动漫花园 / Nyaa / ACGNX / ACG.RIP，全部走 RSS，不受前端改版影响
- 磁链获取（实测）：动漫花园与 ACGNX 的 RSS `<enclosure>` 本身就是 magnet；Nyaa 由 `infoHash` 合成；蜜柑由 `/Home/Episode/{40位hash}` 合成（该 hash 即 infohash）；ACG.RIP 只给 `.torrent` + 详情页
- 策略：源权重 → 画质 → 字幕 → 字幕组白 / 黑名单 → 集数命中 → 做种 → 时效，面板可调；章节页每集注入 `🔍 BT`
- 兜底：条目不在索引里（新番常见）时降级为各站站内搜索

### 卷轴滚动 · `scroll-unroll`

- 机制：接管 `wheel` / 键盘翻页键 / 页内锚点，用临界阻尼（SmoothDamp）逐帧写入滚动位置——连续滚不重启动画、可中途改道、无过冲；页面自身的 `scroll-behavior: smooth` 会被临时压成 `auto`（逐帧写入与浏览器再动画化会互相打架）
- 装饰层（各项可分别开关）：滚动前沿的出纸阴影，强度随速度变化（下行时上边更重、上行时下边更重，停稳后完全淡出）；卷芯进度条滚动时浮现
- 缩略图（VSCode 风格，可开关）：右栏按比例重绘页面骨架（背景色块 + 图片占位 + 真实文字行盒），视口指示器跟着滚动走；可点击 / 拖动跳转（1:1 跟手）；静息半透明、悬停变实；窄屏（<720px）自动隐藏；开着缩略图时卷芯进度自动让位
- 缩略图挡事时：在它上面**双击鼠标右键**收起，默认 20 秒后自动回来（时长与手势都能关，见设置面板）。注意：这块区域是我们自己的 UI，右键**不弹系统菜单**（否则第一次右键就弹菜单、双击永远凑不成）—— 想用系统菜单就先 `Alt+M` 收掉缩略图或把手势关掉
- 配置：**ScriptCat** 走脚本元信息里的 `@UserConfig`（扩展控制面板出现「配置」按钮）；**Tampermonkey / Violentmonkey** 用脚本菜单「⚙ 设置面板（Alt+O）」或页面内设置面板。两边读写同一批存储键（`scroll.*` / `decor.*` / `site.blacklist`），不会各说各话
- 主动放行：正文里的内嵌滚动框、按住 `Ctrl`（缩放）/ `Alt`（临时原生）、横向滚动、输入框 / 编辑器内的翻页键；`body{overflow:hidden}` + 主容器滚动的 SPA 布局会自动改用那个容器
- 视频里空格归播放器：页面上有「在看的视频」（视口内可见面积 ≥ 20%、不是静音循环无控件的装饰背景）时，空格 = 暂停 / 播放而不是翻页；焦点落在 `<video>` 上（哪怕尺寸很小，或视频藏在 Shadow DOM 里）一律放行。做法是只掐掉「空格滚一屏」这个默认行为、**不拦截事件传播**，站点自己的空格快捷键照常收到；等这一轮事件走完再看播放状态有没有被它切过，没切才由脚本补一次 —— 这样既不会「空格只滚不暂停」，也不会和 YouTube / B 站自己的空格绑成两次切换互相抵消。`Shift+空格` 仍然上翻；设置面板里可关
- Shadow DOM 感知：事件穿过影子边界时 `e.target` 会被重定向成宿主自定义元素，只看它会误判 —— 判断「是否在打字」、找内层滚动框、找锚点链接一律走 `composedPath`，所以 `<my-input>` 这类组件里的输入框、组件内部的自定义滚动框、组件里的 `#锚点` 链接都能正确分辨（`closed` 模式的 shadow root 对外部隐藏内部节点，那种情况无解）
- 快捷键：`Alt+S` 平滑开关 / `Alt+M` 缩略图 / `Alt+O` 设置面板；缩略图上**双击右键**暂时收起 20s；脚本菜单里另有各子功能单独开关、顺滑度（0.20–0.80s）、距离倍率（0.6–2×）、本页黑名单、重置
- 性能：热路径（每帧 / 每个滚动事件）**不读 `scrollHeight` / `clientHeight` / `getBoundingClientRect`** —— 读这些会强制同步布局。文档高度走缓存（DOM 变动只标脏，滚动中完全不重算，停下或下一帧空闲时才校准一次真值），缩略图尺度参数与每帧样式写入都做了去重。缩略图重绘是整页级的重活（遍历 DOM + 逐元素 `getBoundingClientRect`/`getComputedStyle` + 逐文本节点 `Range.getClientRects`），改成分片执行（每片 ≤ 6ms 后让出主线程）+ 滚动动画期间不启动，所以滚动时不再被它整段吞掉主线程。实测（仿 feed 压测页 + CPU 4× 降速，滚动 16s）：LoAF 长帧从 17 次 / 阻塞 261ms 降到 5 次 / **阻塞 0ms**，滚动过程中掉帧（>32ms）18 次 → 1 次
- 自测：双击 `test/scroll-demo.html`（脚本以普通 `<script>` 加载，不需要扩展；左下角面板有实时读数与缩略图开关）。键盘守卫/Shadow DOM 回归用 `test/input-guard.html`，同一个文件加 `?mode=native` 就是「不载脚本」的原生对照组，两边跑同一批按键对比；视频空格用 `test/video-space.html`（canvas `captureStream` 造假视频流，覆盖大播放器 / 小预览 / 装饰背景 / 原生控件焦点 / 站点自己也绑空格 / Shadow DOM / 输入框 / 无视频 八类，`window.__all()` 读各视频状态），自动回归跑 `node test/run-video-space.mjs`（起独立 profile 的 headless Edge，用 CDP 发真实按键）；滚动抖动压测用 `test/heavy-feed.html`（仿 feed：DOM 持续变动 + 懒加载插入 + 粘性顶栏），自动回归跑 `node test/run-perf.mjs`（headless Edge + CDP 真实滚轮，量 LoAF 阻塞时长与滚动中掉帧数，脚本开/关两组对照，阻塞时长不达标即退出码非 0）

### X 时间线增强 · `x-timeline-enhancer`

- 加宽：主列 600px → 780px（+30%），文章外层那条 `max-width:600px` 容器一起抬；窗口太窄时自动按 `innerWidth - 480px` 收（不会挤没右栏）；仅 `x.com` / `twitter.com` 生效
- 多图排版：把 X 的多图横滑列表（`data-testid="ScrollSnap-List"` + `scroll-snap-type: x mandatory`）改成「按行铺满」的 flex —— **每个格子按图片自己的宽高比**（`img.naturalWidth / naturalHeight`），图片 `object-fit: contain`，所以 9:16 竖图整个看得见、绝不裁切。行怎么切：动态规划分组，让每行铺满后的高度最贴近 320px（竖图一行最多 2 张、一行最多 4 张），结果是 2 张竖图并排、4 张竖图 2×2、4 张方图仍是 2×2、竖图和横图混在一行也同高。列宽变化会按新宽度重算；图还没加载完先借用 X 给的 `aspect-ratio`，加载完自动重排
- 左右翻页箭头和「第 n 张」页码一起隐藏；图片浮层（`role="dialog"`）里保留原生横滑，点图仍进 X 自己的查看器
- 存图：每张图悬停**右上角**出 `⬇`（存这一张），多图推文右上角常驻 `⬇ 全部 n`（依次下整条推文）；取 `pbs.twimg.com` 的 `name=orig` 原图，文件名 `用户名_推文id_序号.jpg`；`orig` 缺失时退到 `4096x4096`，仍失败就新标签打开原图手动另存。按钮不放右下角：那块是 X 自己的视频下载键 / 全屏键，压上去两个都点不动；视频推文上只能存封面（X 的视频本体归它自己的下载键管）
- 实现：只往 X 自己的节点上加 `data-xtw-*` 属性和一张 `!important` 样式表，不重建 DOM；X 重渲染会冲掉这些属性，`MutationObserver` 限频 120ms 补回。连续下载按 320ms 间隔 —— 浏览器第一次会弹「允许多文件下载」，点允许即可

## 验证

| 脚本 | 怎么看 |
| --- | --- |
| Epic / ModelScope / OtakuFans | 登录站点后，ScriptCat 脚本列表悬停「运行状态」看下次执行时间 / `GM_log`；余额 / 连续天数 / 库内游戏为最终依据 |
| OtakuFans 授权 | `F12 → 控制台` 过滤 `[OtakuFans授权]` |
| Bangumi | 登录 bgm.tv 开 `https://bgm.tv/subject/400602`：应有「哔哩哔哩」按钮 + B站分集直达，BT 每条带 `磁链`；`F12` 过滤 `[bgmh]` |
| 卷轴滚动 | 双击 `test/scroll-demo.html`：滚轮应「一次滑到位」；右侧出现缩略图（有内容纹理，可点击 / 拖动跳转）；`Alt+M` 开关缩略图、`Alt+O` 开设置面板、`Alt+S` 开关平滑；左下角面板实时显示 `y / target / speed / 缩略图笔画数`；`F12` 里 `window.__scrollUnroll.state()`、`.minimap()`、`.media()` 查内部状态 |
| 卷轴滚动 · 视频空格 | `node test/run-video-space.mjs`（20 项断言，退出码非 0 即失败）；手动看则双击 `test/video-space.html`：第 1 段大播放器按空格应暂停（页面不滚）、再按恢复；第 2/3 段（小预览 / 静音循环装饰）空格照常翻页；第 4 段点一下播放器（焦点进 `<video>`）后空格切换播放；第 5 段影子树里的视频同样暂停；第 6 段站点自己也绑了空格时净结果只切一次（不能两次抵消）；第 7 段输入框里空格只打字不滚动；第 8 段无视频区域空格照常翻页 |
| X 时间线增强 | 打开 `https://x.com/home`：主列应明显变宽（600 → 780）；多图推文按各自比例铺开（2 张 9:16 并排成两竖图、4 张竖图 2×2、竖+横混排也等高且不裁切），不再能横滑；图片**右上角**悬停出 `⬇`、多图推文右上角有 `⬇ 全部 n`，点后浏览器下载 `用户名_推文id_序号.jpg`（原图）；视频推文的 `⬇` 不挡 X 自己的播放 / 全屏键；`F12` 里 `window.__xtw.state()` / `.layoutAll()` |

## 说明

- 后台脚本在沙盒中，无法操作 DOM，一律用 `GM_xmlhttpRequest` 带 Cookie 请求；页面脚本直接操作 DOM
- 未登录 / Cookie 失效会 `reject` 并通知，需先手动登录对应站点
- 网络超时触发 `CATRetryError`，60s 后自动重试一次
