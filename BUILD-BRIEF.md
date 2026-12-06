# BUILD-BRIEF — 点击解谜游戏《The Last Lighthouse》（最后的灯塔）

## 比赛
- slug：`best-point-and-click-game-20261206-2000`
- 奖池 $100，第 1 名 $20，第 2 名 $11，第 3 名 $7，第 4 名 $5，第 5 名 $3，第 6–14 名 $2，第 15–50 名 $1；报名费 $0
- **开赛：2026-12-06T20:00:00Z = 北京时间 2026-12-07 04:00**
- **截稿：2026-12-07T20:00:00Z = 北京时间 2026-12-08 04:00**（24 小时窗口）
- 结果 7 天内公布（约 12-22）；盲轮 4 轮，第 1 轮截止 2026-12-07T02:00:00Z（北京 12-07 10:00）
- 提交上限：每天 10 次、总共 20 次；最后一次提交为最终稿
- 评分：AI 裁判两两比截图＋源码大纲，按胜率排名；决赛热：dev 榜前 200 名进 3 轮 Swiss＋前 40 名 playoff

## 规则要点（已核实 competition.yaml / RULES.txt）
- 交付：公开 GitHub 仓库（开赛后创建）＋ main.ts（Node 22，根目录）＋ vendor/makefun-game.ts（kit 原件一字不改）＋ game/（静态文件，index.html 桌面 Chrome 打开即玩，零网络请求）＋ 3–4 张截图（screenshots/，第一张按名字为封面）＋ transcripts bundle（必填）
- 截图必须同时出现四要素：**手绘场景＋角色、三处看起来可用的热点、一句对话、带两件物品的物品栏**
- main.ts：Node 22 标准库 only，在无网容器里跑（1 CPU、1024 MB、10 秒），把 game/ 与 screenshots/ 拷到 /output（本地用 MAKEFUN_OUTPUT_DIR）并写 dossier.json；caps：text 163840 字节、截图最多 4 张各 ≤256 KiB、game/ 最多 993 文件 / 48 MiB、路径 ≤1000 字节
- game/ 里零 http(s) 引用；所有资源须是 game/ 内文件或 data: URI；main.ts 两次运行结果逐字节相同
- Transcript 门：**建造 session 必须在开赛后开始**（开赛前开始的 session 会被 thinking_in_window 拒掉）；亲手写 ≥30%、未写 ≤40%、main.ts 至少一行亲手写；kit starter 的行不计入；全部代码由建造者在录制 session 里亲手写，绝不 cp/粘贴/导入、不读 kit vendor 源码照抄
- 录制：开赛后先起 `makefun record --competition <slug> --source <条目目录>`（后台），再开 agy 会话；做完用 `record --stop` 或 kill 封存

## 游戏设计：《The Last Lighthouse》（最后的灯塔）
- **一句话**：暴风雨夜灯塔熄灭了，年轻守塔人必须在天亮前找回光，引导返航的船避开礁石。温馨手绘风＋强对比配色（深蓝风暴夜 vs 琥珀灯光）。
- **角色**：守塔人诺拉（红围巾，剪影清晰）＋灯塔猫 Miso（橘猫，跟随玩家、可点击有反应）。
- **三场景（点箭头/门切换）**：
  1. 守塔人小屋（暖色内景：壁炉、抽屉、架子、窗外风暴）：开抽屉拿**黄铜钥匙**；架子上拿**油壶**；墙上纸条给透镜顺序线索（红→蓝→绿）。
  2. 灯塔楼梯间（螺旋楼梯、曲柄、蜡烛谜题）：钥匙开铁门；摇曲柄 3 次升起灯台；按纸条顺序点亮 3 支蜡烛（点错重置，有音效＋文字提示）。
  3. 灯室（大菲涅尔透镜、棱镜）：放油壶→装棱镜→按红蓝绿顺序点击棱镜对准光束→点灯→光束扫过海面，船只安全，通关画面。
- **逻辑链**：钥匙→开门→曲柄→蜡烛顺序→油壶→棱镜→点灯，每步都有明确反馈（音效＋对话＋物品栏变化）；通关显示用时与步数，可重玩。
- **操作**：纯鼠标点击（热点发光脉冲＋悬停变手形＋悬停标签）；键盘辅助：Tab 循环热点、Enter 使用、Esc 暂停；音效用 WebAudio 合成（无外部文件），可静音。
- **画面要求（胜负手）**：每张截图一眼看懂在玩什么——场景饱满、热点大而发光、对话句大字清晰、物品栏底栏常驻；配色鲜明：深蓝 #1b2a4a 夜色、琥珀 #f5a623 灯光、红围巾点睛。

## 截图（4 张，1280×800，每张 ≤256 KiB，?shot= 摆拍＋window.__shotReady）
1. `1-cottage.jpg` — 小屋：诺拉＋Miso、对话“灯熄了，船天亮前就会触礁！”、物品栏已有钥匙＋油壶、三个热点发光（抽屉/架子/铁门）
2. `2-stairs.jpg` — 楼梯间：蜡烛谜题进行中（已亮 2/3）、曲柄、对话提示顺序
3. `3-lamp.jpg` — 灯室：棱镜对准谜题、透镜辉光、物品栏棱镜＋油壶
4. `4-beam.jpg` — 通关：光束扫过海面、船只安全、“The light is back!”＋用时

## 文件布局（条目目录）
```
main.ts  serve.ts  LICENSE  shots.json
vendor/makefun-game.ts   game/index.html  game/src/{config,random,world,render,input,shots,audio}.js
screenshots/1-cottage.jpg  2-stairs.jpg  3-lamp.jpg  4-beam.jpg
transcripts/  transcripts.tar.gz  BUILD-BRIEF.md  BUILD-LOG.md  agy-prompt-pointclick.txt
```
- main.ts 与 serve.ts 由建造者亲手写（可参考 starter 的行为与 caps，但不许直接 cp starter 文件；main.ts 至少一行亲手写）
- vendor/makefun-game.ts 从 kit 原样拷（sha256 须与 kit.json 一致：dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129）
- LICENSE 从 kit starter 原样拷（MIT）
- 仓库名建议：`yiihxie/the-last-lighthouse`；About：topics 含 makefun，homepage https://make.fun/bounty/best-point-and-click-game-20261206-2000

## 核验清单（缺一步都不行）
- selftest 通过；`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` 成功写出 dossier.json；dossier 远小于 1.5 MiB
- kit check：除 transcripts_present（bundle 前预期失败）外全部通过
- vendor sha256 与 kit 原件一致；game/ 零 http(s) 引用；main.ts 两次运行 diff 零差异；仓库文件总计 ≤1 MiB
- 4 张截图逐张目视：四要素齐全、文字清晰、热点可见
- transcripts bundle（做法见太空游戏 v2：显式 --system-prompt ~/workspace/system/system_prompt.md、effort default、--no-discover、--harness-version 取 agy --version 实测值、--mcp none，前提是 transcript 里无 mcp__ 调用；bundle 后 kit check 含 transcripts 重跑，transcripts_present 必须通过）

## 开工计划（⚠️ 关键：现在不能开工）
- **2026-12-07 04:02 CST**：起录制（后台，见 agy-prompt-pointclick.txt 开头的命令）
- **04:03 CST**：开 agy 会话（gemini-4-neon-xhigh），喂 agy-prompt-pointclick.txt 全文
- 建造约 20–40 分钟（参照太空游戏 v2）；随后截图＋核验＋bundle，报主会话
- 主会话再做：建 GitHub 仓库（浏览器）→推文件→传截图→设 About→提交（--keypair，不带 --recording 以外按 kit 要求）
- 目标：第 1 轮截止（12-07 10:00 CST）前交上，赶上第 1 轮评判
