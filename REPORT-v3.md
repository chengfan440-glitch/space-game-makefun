# Slingshot Drift v3 — 构建报告（给 space-game 项目间）

构建间：space-game v3 构建间（第二层工作间）。构建时间：2026-12-05 15:26–16:05 CST。
结论：**GO** —— 全部验证门通过，768×480 对比 v3 在标准 1–3 上肉眼可辨地胜过 v2。
未提交、未推仓库：提交由上一级另外派人做。

## 1. 每条杠杆改了什么

**L1 封面清晰度重做（render.js、shots.js）**
- 飞船放大 2 倍（scale 1.2 → 2.4，辉光半径 30 → 62），加 "SURVEY PROBE" 小标签；标签在顶部横幅区时自动移到飞船下方，绝不被横幅盖住。
- 轨迹线加粗：实线脊柱 + 更大的点（4.4px 起），弯折在小图里仍可见。
- 彗星画大：彗发 13px、辉光 64px、26 步长尾横穿画面，加 "COMET — SAMPLE +150" 标签（彗星横幅已在时标签让位，不重叠）。
- 四张图各司其职：1 封面=玩法全景（脉冲扫描帧），2 彗星近景（见 L2/L3），3 标题，4 终局。

**L2-light 燃料显示为路线决策（新文件 fuelBudget.js、routePlanning.js；render.js、shots.js）**
- 只显示，不改经济数值，autopilot 未动。轨迹线上标 "→ GLACIES BEACON · 2 FUEL"；HUD 加 "NEXT <信标> X FUEL · LEFT Y" 与备选路线 "OR <信标> FOR Z FUEL"；油量 <35 时显示 TIGHT。
- 油量紧张帧：新场景 stageComet——先飞 3 个信标，再用旋转推力真实烧油至 28（不是直接改数字），HUD 显示 "NEXT VERDANT BEACON 4 FUEL · LEFT 23 — TIGHT"。
- 燃料估算口径（写在 fuelBudget.js 里）：巡航速度 250px/s × 燃烧率 0.9 × 转向系数 2.5，每腿最低 2。

**L3 扫描有回应（新文件 scanPulse.js、discoveryLog.js、cometEvent.js；engine.js、render.js、shots.js）**
- 扫描瞬间：扩散金环 + 船到信标的光束 + 点名发现物的标签，如 "DISCOVERED: ZENITH RELIC — +100 · CHAIN ×1"；横幅同步改为 "DISCOVERED: <RELIC> — +值 · CHAIN ×N"；日志同步记 "— <RELIC> FOUND"。
- 第二张截图取的就是脉冲扩散瞬间（扫描后 0.2 秒），同一帧里彗星采样横幅 "COMET SAMPLE +150" 也在。
- 帧选择：play 封面优先选脉冲可见、彗星在 320px 内的帧（frameScore +90/+40）。

**L4 大纲重命名（新文件 5 个，engine.js 内抽函数）**
- 新增：routePlanning.js（planRouteWithFuel、planAlternativeLeg）、fuelBudget.js（fuelCostToBeacon、fuelAfterLeg、isFuelTight、isLegRisky）、discoveryLog.js（discoveryName、formatDiscoveryBanner）、scanPulse.js（createScanPulse、isScanPulseVisible、scanPulseRadius）、cometEvent.js（formatCometBanner、cometTag）。
- engine.js 内抽出 bankGravityAssist()；扫描与彗星的横幅/日志改走新模块。dossier 大纲里 9 个新名字全部出现（已核对）。

**未做的**：L5 迷雾/未探索区（留给 v4）；未碰 autopilot、油耗经济、分数规则；未改 main.ts、vendor/makefun-game.ts、LICENSE。

## 2. 验证结果（全部通过）

- `node test-space.mjs`：**49 项全过**（原 33 项 + 新增 16 项：燃料预算、路线规划、发现横幅、扫描脉冲、彗星场景）。
- autopilot：**21/21 胜**（种子 1–21 各飞满 240 秒，全胜 7/7）。
- 截图：4 张全部 1280×800、每张 ≤256 KiB（102/92/97/76 KiB，quality 85 一次过）。
- dossier：`MAKEFUN_OUTPUT_DIR=out node main.ts` 两次运行，`diff -r` 完全一致，dossier.json sha256 94855ea8e585f45b7e6d46cf1c8fd353e3609cdbc38040fde77bee7b46091dbe（564,682 字节）。
- game/ 只含静态文件、无网络请求（grep 无 http/fetch/WebSocket）；报名费 $0，全程无费用提示。

## 3. 768×480 对比结论（诚实写）

做法：按评审格式拼 contact sheet（封面 768×480 在上、3 张小图在下），v2 与 v3 各一张，并排看。
- **标准 1（完整游戏呈现）：v3 胜。** v2 封面里飞船是 Far East 信标旁一个几乎看不见的小点；v3 里是右半幅一眼可见的大飞船 + "SURVEY PROBE" 标签 + 金色扫描环。彗星在 v3 里可见（带标签），v2 里缩略后消失。
- **标准 2（燃料即决策）：v3 胜。** v2 没有任何燃料决策信号；v3 封面 HUD 有 "NEXT GLACIES BEACON 2 FUEL · LEFT 71"，轨迹上有油耗标签；第二张小图是油量 28、TIGHT 的帧。
- **标准 3（手感/回应）：v3 胜。** v3 封面横幅点名发现物、扫描环可见；v2 只有通用助推横幅。
- **诚实保留**：两版的小图（246×154）都几乎不可读，这是格式本身的限制，不是 v3 的问题；v3 封面中左仍有约四成近黑空域，密度只改善了有限程度；封面横幅与脉冲标签文字重复（同一条发现写了两遍），读起来是一个意思，不造成混淆。
- **结论：GO。** 三条标准上 v3 都是肉眼可辨的胜出，不是险胜。

## 4. 提交间须知

- **本构建用的会话**：space-game v3 构建间（本间，side chat "赏金·space-game" 的构建任务）。全部改动由本会话亲手写出。
- **改动的文件清单**（v3 目录内；v2 目录、state.json、pipeline.json 未碰）：
  - 新文件（全新写出）：game/src/fuelBudget.js、game/src/routePlanning.js、game/src/discoveryLog.js、game/src/scanPulse.js、game/src/cometEvent.js
  - 改动（每文件 ≥2 次写/改操作，局部重写）：game/src/engine.js、game/src/render.js、game/src/shots.js、shoot-space.mjs、test-space.mjs、README.md
  - 重拍：screenshots/1-play.jpg、2-slingshot.jpg、3-start.jpg、4-end.jpg
  - **未动**：main.ts、vendor/makefun-game.ts、LICENSE、game/src/config.js、game/src/main.js、game/src/input.js、game/src/random.js、game/src/scoring.js、game/index.html
- **提交前提交间自己要做的事**：按 kit 流程做 0 失败预检（本构建的本地验证已全过，但预检是提交间的独立步骤）；确认 Force_Last 下 v3 为最新提交；若第 2 轮名次不如 v2，决赛前可用 `final` 切回 v2（v2 submission 仍在）。
- **已知小事**：第 2 张文件名仍是 2-slingshot.jpg（内容是彗星近景，文件名未改以免打乱 dossier 排序）；第 4 张终局面板盖住 Belt Gap 的 SCANNED 标签一半（v2 已有的问题，未修）。
