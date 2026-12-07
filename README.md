[![make.fun · best-point-and-click-game-20261206-2000](https://make.fun/badge/best-point-and-click-game-20261206-2000.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![rank](https://make.fun/badge/best-point-and-click-game-20261206-2000/yiihxie/the-last-lighthouse/rank.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)
[![reward](https://make.fun/badge/best-point-and-click-game-20261206-2000/yiihxie/the-last-lighthouse/reward.svg)](https://make.fun/bounty/best-point-and-click-game-20261206-2000?utm_source=github&utm_medium=readme&utm_campaign=best-point-and-click-game-20261206-2000)

# The Last Lighthouse · 最后的灯塔

一款纯 Canvas 2D 手绘点击解谜网页游戏。暴风雨夜灯塔熄灭，守塔人诺拉（红围巾）带着橘猫 Miso，在三个场景里一步步把灯重新点亮，护送 MV Starling 安全绕礁。桌面 Chrome 打开即玩，无构建步骤、无外部依赖、零网络请求，所有画面与音效均由代码程序化生成。

Built for [make.fun's "Make the best point and click game" bounty](https://make.fun/bounty/best-point-and-click-game-20261206-2000) ($100 in USDC).

## 核心玩法：三场景逻辑链

- **小屋**：翻抽屉找到黄铜钥匙，从架子上取下油壶，读纸条得到红蓝绿顺序线索。
- **楼梯间**：用钥匙打开铁门，摇动曲柄三次，按红蓝绿顺序点亮三支蜡烛——顺序错了会重置，得重来。
- **灯室**：取下棱镜，给灯注油，装回棱镜，把红蓝绿三色对准，点灯。光束亮起，护送 MV Starling 安全绕过暗礁，结算显示用时与步数，可以重玩。
- **橘猫 Miso**：会记住解谜里程碑，跟着诺拉穿过三个场景。

## 操作说明

| 按键 / 鼠标 | 功能 |
| --- | --- |
| 鼠标左键点击 | 与场景里的物品、热点互动 |
| `Tab` / `Enter` | 在可互动热点之间切换 / 确认 |
| `1`–`5` | 从物品栏选择物品 |
| `M` | 静音 / 恢复 WebAudio 合成音效 |
| `Esc` | 返回 / 关闭面板 |

## 项目结构

- `main.ts`：Node 22 打包入口，将 `game/` 与 `screenshots/` 复制至输出目录并调用 `vendor/makefun-game.ts` 生成规范化 `dossier.json`。
- `serve.ts`：本地静态文件服务器，`node serve.ts` 后打开 http://localhost:8080 即玩。
- `game/index.html`、`game/src/`：全静态页面与游戏源码（世界、渲染、输入、音效、场景、截图分镜）。
- `game/src/shots.js`：4 个确定性截图场景入口（`?shot=1` 至 `?shot=4`）。
- `selftest.mjs`：无头自测脚本（完整解谜链、错序重置、Miso 记忆、四要素检查）。
- `screenshots/`：4 张真实渲染截图（1280×800，不修图）。

## 本地运行与打包

```bash
# 本地伺服游玩
node serve.ts
# 浏览器打开 http://localhost:8080

# 生成交付输出目录（Node 22+）
MAKEFUN_OUTPUT_DIR=./out node main.ts
```
