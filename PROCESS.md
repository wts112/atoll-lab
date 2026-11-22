# Qoder 开发过程

## 2026-11-22 · 项目启动

- 用户提供《参赛执行文档 · 灵屿 · 感知实验室》，要求开始开发，并在 wts112 下创建 GitHub 私仓。
- 使用 Qoder 阅读执行文档，冻结为静态浏览器原型；没有启动桌面端、登录或数据库工作。
- 从 Qoder Sites React 模板初始化 atoll-lab，保留静态构建通路；去掉本次新生成但不需要的模板 UI 库与后端示例，使用 React 19、TypeScript、Vite 和原生 CSS / Canvas。React 版本沿用模板，区别于执行文档中建议的 React 18。
- 注册 Qoder Sites 工作台；源码、预览与公开发布是三个不同状态，不能相互替代。
- 新增模拟输入状态（中文态 / 英文态）以明确纠正方向；保留 IDE、终端、聊天与密码场景。密码场景不记入历史。
- 先编写实验室、灵动岛和端到端验收测试；判定核心与模拟组件分别交给 Qoder 子代理实现。核心代码与测试均由 Qoder 协助生成，不能套用参考帖子中的“全部由我亲自编写”表述。
- 初次运行测试时依赖尚未安装，出现 vitest 未找到；这不是测试红灯证据。待安装结束，必须重新运行并记录缺失实现的失败，再进入实现与验证。
- 启动时 GitHub CLI 登录 line-gram；用户切换到 wts112 后，经身份核验创建私仓 https://github.com/wts112/atoll-lab，API 返回 isPrivate: true。本地 origin 已关联；用户随后明确授权在首版通过测试后创建初始提交并推送。

## 2026-11-22 · 首版验收

- `npm test`：9 个测试文件，`689 passed (689)`。其中判定核心 665 项，模拟算法与 React 组件 24 项。
- `npm run build`：TypeScript 类型检查与 Vite 生产构建通过；JS 226.01 kB（gzip 74.17 kB），CSS 16.31 kB（gzip 4.01 kB）。
- `PLAYWRIGHT_CHANNEL=chrome npm run test:e2e`：`9 passed (6.6s)`，在 375、768、1440 三档视口分别验证输入与场景边界、灵动岛/剪贴板、网络抖动恢复。
- 单测验证了密码场景跳过分析与历史、IME 组词期间不判定、保守词不误改；浏览器验证了示例输入、脚本形状字符串不执行、原始文本不被改写和无横向滚动。
- `npm audit --omit=dev --json` 当次报告生产依赖已知漏洞 0；这不是全部开发依赖审计，也不代表无安全风险。
- 最初 Playwright 浏览器下载被 `SELF_SIGNED_CERT_IN_CHAIN` 阻断；未关闭 TLS 校验，改用本机已安装的 Chrome。Qoder 内置浏览器视口为 0×0，未将其截图失败当成视觉验收成功。
- 本轮重启已结束的本地预览进程后重新运行测试；没有为通过验证而更改应用源代码。截图流程产生 9 张图片、0 个页面脚本错误，并检查桌面和移动视口无横向溢出。
- 真实失败后修复：规则评分从错误的 0–1 改为 0–100；共享拼音/英文词 `me` 的歧义理由先于保护词分支；空密码场景仍展示硬性排除；移除图表固定行内高度，修正移动端尺寸与图例颜色。这些是 Qoder 完成的修改，不冒充用户亲手修改。
- 测试先行证据有边界：核心代理在测试运行器尚未安装时已经实现代码，不能声称核心全程 TDD；实验室、灵动岛和模拟组件则在实现前确认过缺失实现的测试失败。

## 真实作品截图

以下均由 Playwright 驱动本机 Chrome 操作实际页面截取，没有合成界面，也没有伪造 Qoder 会话。全页截图可作为素材，发帖时按实际需要裁切。

| 文件 | 说明 |
| --- | --- |
| [01-desktop-overview.png](screenshots/01-desktop-overview.png) | 1440px 全页：`github` 命中技术词典，给出英文态建议；包含灵动岛脉动与三路依据。 |
| [02-ambiguous-me.png](screenshots/02-ambiguous-me.png) | `me` 同时可能是拼音和英文词，明确歧义并保守放行。 |
| [03-identifier-exclusion.png](screenshots/03-identifier-exclusion.png) | `useState` 作为代码标识符硬性排除，避免误改。 |
| [04-five-decisions.png](screenshots/04-five-decisions.png) | 五条停顿后记录的真实判断，展示三种决策和历史上限。 |
| [05-qos-baseline.png](screenshots/05-qos-baseline.png) | 模拟网络平稳状态：RTT 20ms，预算 8 MB/s。 |
| [06-qos-jitter.png](screenshots/06-qos-jitter.png) | 注入模拟抖动后的预算下降；实际发送速率与发送量显示最近一次时钟步的数据。 |
| [07-clipboard-fifo.png](screenshots/07-clipboard-fifo.png) | 页面内生成三条内容并按 FIFO 消费第一条，不读取系统剪贴板。 |
| [08-island-shelf.png](screenshots/08-island-shelf.png) | 灵动岛磁吸态与三个虚构示例文件，明确标注演示。 |
| [09-mobile-375.png](screenshots/09-mobile-375.png) | 375px 全页响应式布局，输入、决策、三路依据和实验区依次排列。 |

## 2026-11-22 · 首次公开发布

- Qoder Sites 公开地址：https://atoll-lab-an3rt4fujfs.qoder.website 。发布状态返回 `published: true`，站点 `active`，访问策略 `public`，不要求登录。
- 仅上传 `dist` 内的 HTML、JS、CSS 与自制 SVG；未上传源码、测试、过程记录、截图、node_modules 或本机路径。上传前检查未发现 source map、符号链接、私钥或常见令牌格式。
- 使用全新、无 Cookie 的 Chrome 浏览器上下文，在 375、768、1440 三档视口分别访问线上地址，均为 HTTP 200；六个输入示例、语言态切换、密码场景、灵动岛、队列消费与抖动恢复断言通过，无页面脚本错误或横向溢出。
- 三档验收分别比较线上 JS/CSS 与本地生产构建的 SHA-256，两个资源哈希均一致，确认测试的是本次发布的版本。
- GitHub 源码仓库仍为私有；演示站公开不等于仓库公开。这是浏览器交互首版，不是已完成的桌面应用或赛事最终交付。

## 尚未验证或需要用户补充

- Mac / iPhone / Windows 真实设备组合、手机移动网络、Lighthouse 性能与可访问性分数、非开发者可用性测试。
- Qoder 会话截图（请截实际操作，不生成伪截图）。
- 本人实际修改过的内容及原因，不预先编造“纠正了 AI 的两个错误”。
- 作品帖与论坛提交尚未执行；不能把首版程序交付说成已完成赛事提交。
