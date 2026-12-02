# GenRender Survey 全平台宣发 Kit（X / LinkedIn / 知乎 / 朋友圈 / 小红书 / 公众号）

> 对应论文：*Video Models as Generative Renderers: Foundations, Interfaces, Systems, and Beyond*（82 页 / 347 篇验证文献 / 72 代表系统 / 54 Tier-3 / 30 基准 / 18 校 42 位作者）
> 交互官网：https://genrender-hub.github.io/
> Awesome 仓库：https://github.com/GenRender-Hub/Awesome-Generative-Renderers

---

## 一、X / Twitter（匹配 @vclee8 Xinye Victor Li 真实风格）

### 1.1 `@vclee8` 原味主帖（中英混排单帖版 · 强烈推荐配 15s 宣传片 `GenRender_X_Promo_15s.mp4`，或 `fig01_teaser.png` + `tab01_stats.png`）

践行一下大粉理论，宣传一下最近和 18 所高校 42 位合作者一起肝出来的 82 页全景综述 ⚡️**Video Models as Generative Renderers**

过去半年，视频生成与世界模型在逐渐推演物理规律，基模的原生视觉能力在重塑生成边界。当两条路径走向交叉、融合，甚至引发存废的激辩时，我们写下这篇 Survey，试图在这场“重构现实”的浪潮中，留下技术演进的真实刻度。

一个很有意思的现象：2026 下半年，做视频生成、游戏 AI 和 World Model 的人好像突然达成了一个共识——与其让一个黑盒视频模型硬扛所有物理、记忆和规则，不如把「世界状态和规则」搬回上游的引擎 / 仿真器 / Coding Agent，让视频模型专注当一个 **Generative Renderer**（忠实保住外部给的结构，只靠视觉先验补全材质、光照和细节）。

我们把 347 篇文献、72 个代表系统（54 个 Tier-3 渲染器 + 18 个 T1–2 参考系统）和 30 个 benchmark 彻底过了一遍，几个比较有意思的发现：
- **爆发速度很夸张**：54 个 Tier-3 结构条件渲染器里，有 36 个集中在 2026 年 8 月中旬之后冒出来，仅 10 月单月就有 18 篇
- **3a vs 3b 不是看 FPS，是看因果**：预固定整段代理（T3a）跑 60 FPS 还是 3a；实时接游戏引擎状态流（T3b）跑 1 FPS 也是 3b
- **代理不是越精细越好**：过细的白盒反而容易把灰模阴影和僵硬动作抄进成片（precision–completion trade-off）
- **三方张力正在形成**：左端是 Genie 4 / Cosmos 3 这类全隐式世界模型，中间是生成式渲染器，右端已经冒出 Claude Fable 5.2 / Code2Video 这种直接写 WebGL/代码、完全绕过视频扩散的路线——我们在 Ch. 9–10 给了 3 条可证伪的折回条件

顺手把交互式官网（带 3D Proxy / Render 卷帘对比、交互演化图、347 篇文献检索）和 Awesome 仓库（带 103 篇作者官方主页/代码直达 + 一键 BibTeX）也做好了，欢迎大家交流讨论，顺便求个 Star 🥺

🌐 https://genrender-hub.github.io/
💻 https://github.com/GenRender-Hub/Awesome-Generative-Renderers
📄 https://arxiv.org/abs/2612.02428

---

### 1.2 自评补刀（发完主帖 5 分钟后自己回复在主帖下面，带 Fig. 17，拉讨论度）

顺着之前聊的「基模吞噬一切」补一句思考：

其实生成式渲染器未必一定是独立小模型，像 Seedance 2.5、Kling 4.0、MiniMax-H3 已经开始把白盒/粘土参考收编成通用基模里的一个“可选模式”（我们统计的 54 个 Tier-3 系统里有 14 个直接走了 H3 的原生参考序列）。

未来视频模型在世界栈里到底会定格成：
1) 常驻逐帧渲染器
2) 光栅化之上的轻量神经着色层（DLSS 5 路线）
3) 离线资产 / 预演生成器
4) 还是只当训练期先验、推理时扔掉（PhysOPSD / Fast-WAM）？

这个问题估计 2027 年就会见分晓。

---

### 1.3 英文国际传播 Thread（5 条精简英文连推，利落无 AI 腔）

#### Tweet 1/5（配 15s 开场视频 `hero_opening.mp4` 或 `fig01_teaser.png`）
Graphics spent 50 years separating scene construction from rendering. Early T2V collapsed both into one black box—and late 2026 is pulling them apart again.

New 82-page survey with 41 co-authors across 18 institutions:
**Video Models as Generative Renderers**

347 works · 72 systems (54 Tier-3) · 30 benchmarks.

Hub: https://genrender-hub.github.io/
Repo: https://github.com/GenRender-Hub/Awesome-Generative-Renderers
Paper: https://arxiv.org/abs/2612.02428

A quick thread on what is actually shifting 🧵👇

#### Tweet 2/5（配 `fig02_metro.png` + `tab01_stats_en.png`）
1/ The surge is real: 36 of the 54 Tier-3 structure-conditioned renderers in our corpus landed between mid-August and late November 2026 (18 in October alone).

Why render coarse proxies instead of rasterizing? Rasterizers need finished assets (rigging, UVs, cloth, lighting). A generative renderer turns cheap clay/box proxies into photoreal footage—huge win for one-off shots and combinatorially diverse game interactions.

#### Tweet 3/5（配 `fig04_ladder.png`）
2/ Rather than sorting papers by tensor type (depth/edge/pose), we organize external inputs along a **Specification Ladder (T0 → T3b)** by coverage, precision, timing, and state authority.

Two sharp boundaries:
• Extracted controls from recorded video stay at Tier 2 (no editable upstream world)
• Tier 3a (pre-fixed clip) vs. Tier 3b (causal live stream) is about *timing & state authority*, not FPS.

#### Tweet 4/5（配 `fig15_latency.png`）
3/ Inside the renderer stack (Chs. 4–8), four real engineering bottlenecks stand out:
• **Selective reading**: obey proxy trajectories without copying flat clay shading or stiff keyframing (finer proxies are not monotonically better)
• **Memory vs. state**: visual KV caches (now moving toward entity/surface-indexed banks like MemoRenderer & M2R) must yield immediately when upstream engines delete or move objects
• **Throughput ≠ latency**: chunk duration + 3D VAE decoding set the floor on input-to-photon latency, driving tiny VAEs and decoder-free pixel heads
• **Adherence eval**: visual quality / CLIP often rank non-adherent videos higher; we organize 30 benchmarks across 3 pipeline stages.

#### Tweet 5/5（配 `fig17_open_problems.png`）
4/ We don't treat generative rendering as inevitable. Chs. 9–10 map the emerging **three-way tension**:
• Left: implicit generalist video world models (Genie 4, Cosmos 3) — plus convergent generalists taking optional proxies (Seedance 2.5, Kling 4.0, H3)
• Middle: externally specified generative renderers
• Right: code-native procedural 3D / tool-use agents (Claude Fable 5.2, Code2Video, MeshAxiom) skipping video diffusion entirely

We list 3 falsifiable fold-back conditions and 6 open directions. Check out the interactive hub & Awesome list—PRs and stars always welcome!

---

## 二、微信朋友圈文案（3 个版本任选）

### 版本 A：正式官宣 · 学术克制版（配图建议：封面图 + Fig. 1 + Fig. 2 + Fig. 4 + Fig. 7 + Fig. 17）

和 18 所高校 42 位老师、同学一起完成了一篇 82 页的长篇综述：**《Video Models as Generative Renderers: Foundations, Interfaces, Systems, and Beyond》**，现已上线。

过去几个月，视频生成与世界模型领域出现了一个非常清晰的分水岭：与其让单一视频模型硬扛物理、长时记忆与规则逻辑，越来越多系统开始把“世界状态与决策”上移到导演、Coding Agent、游戏引擎和物理仿真器，让视频模型专注做一件事——**作为生成式渲染器，忠实执行外部规格，并用视觉先验补全其余细节**。

全文系统梳理了 **347 篇验证文献、72 个代表系统（含 54 个 Tier-3 渲染器，其中 36 篇爆发于今年 8–11 月）与 30 个评测基准**，覆盖规格阶梯、三大驱动场景、条件注入与选择性阅读、因果训练与少步蒸馏、流式内存与端到端延迟、三阶段遵循度评测，以及与隐式世界模型（Genie 4 / Cosmos 3）和代码原生路线（Fable 5.2 / Code2Video）的三方对话。

同步上线了交互式综述主页（含 3D 代理/渲染对比、交互路线图与一键 BibTeX 文献库）与 Awesome 仓库，链接放在评论区，欢迎同行交流指正！

---

### 版本 B：个人思考 · 锐评吸睛版（配图建议：Fig. 2 + Fig. 17 + 官网截图）

82 页、347 篇文献、72 个系统、18 校 42 人，这篇 **Video Models as Generative Renderers** 综述终于收官上线了。

写完最大的体感是：2026 下半年，世界模型和视频生成正在经历一次很酷的“职责重划”——
左端是 Genie 4 / Cosmos 3 押注全隐式端到端；
中间是 50+ 个 Tier-3 生成式渲染器把状态交回引擎和代码、让视频模型专攻渲染；
右端甚至冒出了 Fable 5.2 这种直接写 WebGL 代码、压根不用视频扩散的新变量。

到底视频模型以后会成为常驻渲染器、DLSS 5 式的轻量着色层、离线资产工具，还是只留作训练先验？我们在第 9–10 章把正反证据和可证伪条件都摊开聊了一遍。

做了个交互式网站和纯享版 Awesome 论文库，放评论区了，欢迎大家围观讨论、顺手点个 Star～

---

### 版本 C：轻松杀青 · 致谢团队版（配图建议：第 1 页封面 + 官网 15s 视频或 4 张核心图）

熬了无数个通宵，和 18 所高校 42 位伙伴一起打磨的 82 页综述 **《Video Models as Generative Renderers》** 终于杀青发布啦！🎉

从第一版大纲到最后逐篇核对 347 条引用、72 个系统指标、重绘全套架构图，再到把交互式官网和 Awesome 仓库一起搭起来，特别感谢每一位 Core Contributors、合作同学和各位指导老师的全力托举！

论文、交互主页和 Awesome 论文库都放在评论区，欢迎大家自取、转发、提 PR 补充最新工作～

---

## 三、小红书图文笔记（2 套高传播版本）

### 版本 A：趋势洞察爆款版

**备选标题（4 选 1）**：
1. `82页长文拆解｜2026视频生成新范式：生成式渲染器来了！`
2. `347篇论文看完后发现：视频模型正在变成「渲染器」🔥`
3. `世界模型路线大分化！Genie 4、渲染器、代码直出谁会赢？`
4. `18校42人联合82页综述：把72个视频渲染系统一次讲透`

**正文**：
最近和 18 所高校 42 位研究者一起肝完了一篇 **82 页全景综述**，系统盘点了 **347 篇文献、72 个代表系统和 30 个评测基准**，主题就一个：**Video Models as Generative Renderers（视频模型作为生成式渲染器）**。

一句话看懂这个正在爆发的趋势👇
传统图形学把「建场景」和「渲染」拆开；早期文生视频把两件事揉进一个黑盒，结果物理容易穿帮、长时记忆会忘、改个细节要反复抽卡。
而 **2026 年 8–11 月短短三个多月，突然涌现了 36 个 Tier-3 生成式渲染器（10 月单月 18 篇！）**——大家把布局、物理、规则和世界状态交回给游戏引擎、物理仿真器和 Coding Agent，**让视频模型专心当“渲染器”**：输入粗糙的白盒灰模、3D 框或代码代理，视频先验自动补出写实材质、光影、布料和动态细节！

📌 **划重点：5 个最值得看的干货**
1️⃣ **五级规格阶梯（T0 → T3b）**：不再按深度图/姿态图平铺，而是按“谁掌管状态权威”划分。注意：3a（预固定片段）和 3b（实时引擎状态流）的区别在于**因果时序**，不是帧率！
2️⃣ **为什么不直接光栅化？**：传统渲染需要精模/绑定/贴图/打光；生成式渲染器吃粗糙白盒就能出写实片，在影视一次性镜头和游戏多角色泛化上极省资产成本。
3️⃣ **代理不是越细越好**：WorldDraft 和 ProxyGenBench 都证明，太细的白盒反而容易导致灰模色块泄露、动作发僵（精度-补全权衡）。
4️⃣ **实时交互拼的不只是 FPS**：输入到光子延迟（T_ITP）卡在 Chunk 时长和 3D VAE 解码，最新前沿已经卷到单卡 41–83 FPS、物体表面索引 KV 记忆（MemoRenderer / M2R）和无 VAE 像素直出。
5️⃣ **三方终局对决**：左端 Genie 4 / Cosmos 3（全隐式世界模型）、中间生成式渲染器、右端 Claude Fable 5.2 / Code2Video（直接写代码/WebGL 绕过视频扩散），我们在第 9–10 章拆透了三种路线的边界和未来 6 大方向！

🔗 我们还顺手搭了**交互式官网**（可拖动卷帘看 3D 代理→写实渲染对比 + 347 篇一键搜 BibTeX）和 **Awesome 论文库**，地址放评论区置顶，做视频生成/世界模型/具身智能的宝子强烈建议收藏！

**推荐配图顺序（8 图）**：
- P1：封面大字图（或 `fig01_teaser.png`）
- P2：`fig02_metro.png`（四脉络演化 & 10 月 18 篇大爆发）
- P3：`fig04_ladder.png`（五级规格阶梯）
- P4：`fig07_domains.png`（影视/游戏/具身三大闭环）
- P5：`fig11_injection.png`（四类架构注入位点）
- P6：`fig14_streaming.png`（三类流式执行调度对比）
- P7：`fig15_latency.png`（输入到光子延迟时间轴）
- P8：`fig17_open_problems.png`（三方格局 & 六大方向）

**话题标签**：
`#世界模型 #视频生成 #AI论文 #科研干货 #人工智能前沿 #计算机视觉 #具身智能 #AIGC #综述论文`

---

### 版本 B：科研 / PhD 视角硬核拆解版

**备选标题**：
`做视频生成/世界模型必看！82页综述帮你理清2026最新脉络`

**正文**：
如果你最近刷 arXiv 觉得视频生成和 World Model 论文多到看不过来——从 Matrix-Game 4.0、EdenLive、M2R、MemoRenderer、GameWM、CWM 2.0 到 Genie 4、Seedance 2.5、Claude Fable 5.2——这篇 82 页综述可以直接当你的领域地图用 🗺️

我们把 347 篇工作收束进同一套框架，重点回答科研里最实在的 6 个问题：
- **架构怎么选？**（Ch. 4–5）对比全部 54 个 Tier-3 系统的 4 类注入路径（融合 18 / 平行分支 13 / H3 原生参考序列 14 / 其他上下文 4 / 交叉注意力 3），总结了防“照抄白盒”的 5 类通用解药。
- **数据与蒸馏怎么训？**（Ch. 6）对齐比堆量更重要；普通 DMD 蒸馏会掉控制力，必须加结构引导与干净历史回放。
- **实时流式怎么压延迟？**（Ch. 7）汇总 20 组实测吞吐/延迟/显存数据，拆解表面/实体索引 KV 记忆、轻量 VAE 与去 VAE 像素头。
- **怎么科学评测？**（Ch. 8）整理 30 个基准分成“规格构造 / 规格渲染 / 终局体验”三阶段，给出跨阶梯泄露率定义与 4 个对照诊断实验。
- **这个方向会不会被更强基模吞掉？**（Ch. 9–10）不吹不黑，给出 3 条可证伪折回条件，并把代码直出路线（WebGL/Code2Video）拉进同一张台面对比。

所有 72 个系统矩阵、30 个基准和 347 条带官方主页/GitHub 链接的文献都已经整理成交互网页和开源 CSV/JSON，评论区自取，欢迎提 Issue/PR 一起共建！

`#科研日常 #博士日常 #顶会论文 #AI前沿 #视频生成 #世界模型 #深度学习`

---

## 四、知乎专栏与高赞回答配套（配合 `GenRender_Survey_Zhihu.md` 一键导入）

> **一键导入提示**：`GenRender_Survey_Zhihu.md` 已专门按知乎编辑器规则排版——全篇采用**一作第一人称视角**，全部 9 张高清图表均绑定线上公开 HTTPS 链接（导入时知乎会自动抓取上传至知乎图床，**无需手动逐张传图**），图注直接写入 `![图注](url)` 自动映射为知乎原生灰字图注，公式统一采用知乎原生 `$...$` / `$$...$$` 语法，文末附可复制 `BibTeX` 代码块。
>
> **操作路径**：打开 `https://zhuanlan.zhihu.com/write` → 点击顶部工具栏「文档导入」→ 选择 `GenRender_Survey_Zhihu.md` → 选定封面图（推荐 `fig01_teaser.png` 或 `fig02_metro.png`）并绑定下方 5 个话题即可直接发布。

### 4.1 知乎专栏备选标题（5 选 1）

1. **【问题驱动 · 最推荐】** `视频模型的终局是“世界模型”还是“生成式渲染器”？82 页综述梳理 347 篇文献与 72 个系统`
2. **【现象切入 · 高点击】** `三个半月涌现 36 篇：为什么大家突然把“世界状态”搬出视频模型？82 页生成式渲染器综述全拆解`
3. **【路线交锋 · 强讨论】** `隐式基模、生成式渲染器与代码直出：347 篇文献看懂 2026 世界模型的“三方终局”`
4. **【硬核框架 · 收藏向】** `当视频模型成为生成式渲染器：从五级规格阶梯（T0–T3b）到 83 FPS 实时流式系统的 82 页全景综述`
5. **【图形×AI 跨界向】** `图形学拆开半个世纪的“建场与渲染”，为什么在 2026 视频生成里重新分家了？`

### 4.2 知乎绑定话题（Topics，上限 5 个）

- 必选核心词：`世界模型`、`视频生成`、`计算机视觉`、`计算机图形学`、`扩散模型（Diffusion Model）`
- 备选替换词：`具身智能`、`人工智能`、`深度学习`、`AIGC`

### 4.3 知乎「关联问题回答」引流模板（发完专栏后顺手答 2–3 个高关注问题，流量翻倍）

**适合关联搜索的问题方向**：
- *如何评价 2026 年世界模型（World Model）的技术路线分化？*
- *视频生成模型距离真正的物理世界模拟器还有多远？*
- *Sora / Genie 之后，可控视频生成和神经渲染有哪些值得关注的新方向？*

#### 回答模板 A：路线之争问题下（精炼观点 + 挂专栏卡片）

泻药。利益相关：刚和港中文、港科大（广州）、上交、自动化所、复旦、NUS、清华、北大等 18 所高校的 41 位合作者一起写完一篇 82 页的长篇综述 ***Video Models as Generative Renderers***（`arXiv:2612.02428`，梳理了 347 篇核验文献和 72 个系统），正好正面回答这个问题。

今年下半年最核心的一个现象是：**在我们统计的 54 个 Tier-3 结构条件渲染器里，有 36 个集中在 8 月中旬到 11 月底这短短三个半月冒出来（10 月单月 18 篇）。** 为什么大家突然不让一个端到端视频模型硬扛一切了？因为实测撞上了三堵墙：

1. **临界物理推演不过关**：在毫米级偏移就会反转结局的 FlipTest 上，最强闭源模型配对准确率只有 18.3%（低于随机盲猜的 25%）；
2. **静态几何都会漂**：StrideWorld 测了 15 个开源交互世界模型，14 个转一圈镜头静态场景就变形了，唯一稳住的是带显式 3D 缓存的；
3. **局部改稿抽卡太贵**：导演只想让撞击晚半秒、其余机位打光全锁死，纯靠改 Prompt 重摇种子根本没法进工业管线。

于是社区迅速裂变成了现在的**三方拉锯**：
- **左端（全隐式通用派）**：Genie 4、Cosmos 3，外加把白盒代理收编成“原生可选模式”的 Seedance 2.5、Kling 4.0、MiniMax-H3；
- **中间（生成式渲染器派）**：上游用引擎 / 物理仿真器 / Coding Agent 管状态和规则，下游视频模型吃廉价白盒灰模或包围盒，专心补材质光影，单卡已经卷到 41–83 FPS（Matrix-Game 4.0、EdenLive、NVIDIA M2R、MemoRenderer、CWM 2.0）；
- **右端（代码原生无扩散派）**：Claude Fable 5.2、Code2Video 直接写单文件 WebGL2 / Manim 代码，干脆绕开视频扩散。

但这绝不意味着“外置状态稳赢”——代理过细会导致灰模底色泄露和动作僵硬（精度–补全权衡），多帧 Chunk 和 3D VAE 卡死了端到端按键响应延迟 $T_{\text{ITP}}$，而实体销毁后的视觉记忆擦除至今没彻底解决。我们在综述第 9–10 章专门列出了 **3 条可证伪的折回条件**和未来视频模型在世界栈里的 **4 种候选终局角色**。

详细拆解和 72 个系统的完整对比，我整理成了一篇长文，感兴趣的朋友可以直接看这篇专栏（同步开源了交互式官网和 347 篇一键 BibTeX 仓库）：

[在此处粘贴你刚发布的知乎专栏文章链接，知乎会自动转为卡片]

- 论文：[https://arxiv.org/abs/2612.02428](https://arxiv.org/abs/2612.02428)
- 交互官网：[https://genrender-hub.github.io/](https://genrender-hub.github.io/)
- GitHub Awesome 库：[https://github.com/GenRender-Hub/Awesome-Generative-Renderers](https://github.com/GenRender-Hub/Awesome-Generative-Renderers)

#### 回答模板 B：文献盘点 / 入门指南问题下（干货导读 + 挂专栏卡片）

刚和 18 所高校 42 位作者联合在 arXiv 上线了一篇 82 页的全景综述 ***Video Models as Generative Renderers***（[arXiv:2612.02428](https://arxiv.org/abs/2612.02428)），把 2016–2026 年间的 **347 篇核验文献、72 个代表系统（54 个 Tier-3 + 18 个 Tier 1–2）和 30 个评测基准**做了一次系统拉通，可以直接当这个方向的检索地图用：

- **想理清分类边界（Ch. 2）**：提出了五级**规格阶梯（T0 → T3b）**，重点划清“录屏提取深度/姿态留在 Tier 2，外部可编辑构造才进 Tier 3”以及“Tier 3a/3b 看因果闭环、与 FPS 正交”两条硬规则；
- **想看工程实现细节（Ch. 4–7）**：拆解了 54 个系统的四类注入通路（输入融合 18 / 控制分支 13 / H3 原生参考序列 14 + 其他上下文 4 / 交叉注意力 3）、不损控制力的结构引导少步蒸馏、实体/网格表面索引 KV 记忆（Mallea / MemoRenderer / M2R），以及去 3D VAE 的低延迟像素直出方案；
- **想找 Benchmark 和代码（Ch. 8 & GitHub）**：30 个基准按“规格构造 → 规格渲染 → 终局体验”三阶段切分，全部官方主页、代码链接与 CSV 总表已开源在 [Awesome-Generative-Renderers](https://github.com/GenRender-Hub/Awesome-Generative-Renderers)，交互式检索主页见 [genrender-hub.github.io](https://genrender-hub.github.io/)。

核心结论与图表导读可以看我刚发的这篇知乎长文：

[在此处粘贴你刚发布的知乎专栏文章链接]

---

## 五、LinkedIn 英文文案（国际学术与工业界版 · 零 GPT 套话）

### 5.1 Lead Author Deep-Dive（主推一作深度版 · 配 `GenRender_X_Promo_15s.mp4` 或 `fig01_teaser.png` + `tab01_stats_en.png` + `fig02_metro.png` + `fig17_open_problems.png`）

Computer graphics spent half a century separating scene construction from pixel rendering. Early text-to-video collapsed both into a single black box—and late 2026 is pulling them apart again.

Together with 41 collaborators across 18 institutions (CUHK, HKUST(GZ), SJTU, CASIA, Fudan, NUS, USTC, PKU, HKU, Tsinghua, and more), we are sharing our 82-page survey:

"Video Models as Generative Renderers: Foundations, Interfaces, Systems, and Beyond"

Over the past few months, we audited 347 primary sources, 72 representative systems (including 54 Tier-3 structure-conditioned renderers), and 30 benchmarks to map what is rapidly becoming a core architectural split in video generation and world modeling.

Why is this happening now?
Standalone video generators have made remarkable leaps in visual priors, yet continue to hit three hard walls in production and simulation: brittle counterfactual physics, geometric drift across camera revisits, and the prohibitive cost of re-rolling seeds for local shot edits. Instead of asking one denoiser to simultaneously act as physics engine, state database, and shader, a wave of recent systems—36 of our 54 Tier-3 renderers landed between mid-August and late November 2026 alone—moves state and rules back upstream into game engines, physics simulators, and coding agents, leaving the video model to faithfully render specified structure and complete unconstrained surface detail.

Five technical takeaways from the survey:

1. Why not just rasterize if 3D structure already exists upstream?
Finished rasterization requires sculpted meshes, UV maps, rigging, secondary cloth/hair simulation, and lighting. Generative renderers turn inexpensive clay block-outs, 3D boxes, or capsule mechanics into photorealistic footage—dramatically cutting asset cost for one-off shots and combinatorially diverse game interactions.

2. The Specification Ladder (T0 → T3b): provenance and causality over tensor shape.
Depth or pose extracted from recorded footage stays at Tier 2 because there is no editable world behind it. Within Tier 3, pre-fixed clips (3a) vs. live causal streams (3b) is a question of state authority and timing, completely orthogonal to wall-clock FPS.

3. Finer proxies are not monotonically better (the precision–completion trade-off).
Overly detailed grey-shaded drafts or rigid placeholder keyframes leak flat albedo and stiff articulation into the final video, whereas coarse semantic/mechanic proxies paired with visual references often let the video prior move more naturally.

4. Steady-state FPS ≠ interactive responsiveness.
At Tier 3b (now reaching 25–83 FPS on single GPUs), input-to-photon latency is floored by multi-frame chunk buffering and 3D causal VAE decoding—driving entity/surface-indexed KV memory banks (e.g., MemoRenderer, M2R) and decoder-free pixel-space heads.

5. An honest three-way tension—not a foregone conclusion.
We place generative renderers in direct conversation with implicit generalist world models on the left (Genie 4, Cosmos 3, plus convergent generalists like Seedance 2.5, Kling 4.0, and MiniMax-H3 that natively accept clay proxies) and code-native WebGL/procedural agents on the right (Claude Fable 5.2, Code2Video) that bypass video diffusion altogether, laying out 3 falsifiable fold-back conditions and 6 open problems.

Paper (arXiv): https://arxiv.org/abs/2612.02428
Interactive Survey Hub (EN/ZH): https://genrender-hub.github.io/
Awesome List & Verified BibTeX/CSV: https://github.com/GenRender-Hub/Awesome-Generative-Renderers
Hugging Face Paper Page: https://huggingface.co/papers/2612.02428

Feedback, discussions, and PRs for new works are very welcome!

#ComputerVision #ComputerGraphics #VideoGeneration #WorldModels #GenerativeAI #EmbodiedAI #DeepLearning

---

### 5.2 Concise Edition（精炼快读版 · 配 `tab01_stats_en.png` + `fig02_metro.png`）

36 structure-conditioned video renderers appeared in just 3.5 months between mid-August and late November 2026 (18 in October alone). Something fundamental is shifting in how video models and world models are built.

With 41 co-authors across 18 institutions, we put together an 82-page survey—"Video Models as Generative Renderers"—synthesizing 347 verified references, 72 systems, and 30 benchmarks into one framework.

The core shift: instead of forcing a single end-to-end video model to hold long-horizon memory, exact game rules, and counterfactual physics inside latent tokens, systems are moving state upstream into engines, physics simulators, and coding agents—using the video model strictly as a generative renderer over cheap clay block-outs, G-buffers, or 3D proxies.

What we cover inside:
• A 5-tier Specification Ladder (T0 → T3b) separating provenance from tensor format, and causal state loops (3b) from inference FPS (3a)
• Architectural pathways across all 54 Tier-3 systems, selective proxy reading, and control-preserving few-step distillation
• Real-time streaming systems (up to 83 FPS), surface-indexed KV memory, and breaking the 3D VAE input-to-photon latency floor
• The emerging three-way tension among implicit world models (Genie 4, Cosmos 3), generative renderers, and code-native WebGL agents (Claude Fable 5.2)—with 3 falsifiable fold-back conditions

📄 Paper: https://arxiv.org/abs/2612.02428
🌐 Interactive Hub: https://genrender-hub.github.io/
💻 GitHub Awesome List: https://github.com/GenRender-Hub/Awesome-Generative-Renderers

#VideoGeneration #WorldModels #ComputerGraphics #ComputerVision #GenerativeAI

---

### 5.3 First-Comment Link Card（防 LinkedIn 外链降权的首评模板）

Links & open-source resources for "Video Models as Generative Renderers" (82 pages, 347 verified works, 72 systems, 30 benchmarks):

• arXiv (2612.02428): https://arxiv.org/abs/2612.02428
• Interactive Survey Hub (with live 3D proxy-to-render wipe comparisons, interactive roadmap & searchable library): https://genrender-hub.github.io/
• GitHub Awesome Repository (machine-readable CSVs + one-click BibTeX): https://github.com/GenRender-Hub/Awesome-Generative-Renderers
• Hugging Face Daily Papers: https://huggingface.co/papers/2612.02428

If we missed your recent work or if you have updated latency/benchmark numbers, feel free to open an issue or PR on GitHub!


