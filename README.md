# 落名 · 取名工作台

把「喜欢的字」变成可解释、可迭代的候选名字。单文件静态网页，双击 `index.html` 即可使用，无后端、无外部请求；字库、引擎、样式与交互全部内嵌。仅浏览器标签 / iOS 主屏图标需要同目录的两个静态图片文件（缺失不影响功能）。

## 设计思路

单纯全排列不解决取名问题：60 个喜欢的字能排出 3,540 个双字名，人能认真看的只有 30–50 个。**核心是评价，不是生成**。因此采用分层漏斗 + 六维打分 + 偏好反馈：

```
字池结构化 → 硬约束过滤 → 带姓氏组合 → 六维打分 → 全量分页 + 聚焦精选
   34 字          34 字         1,122 组       1,118 条         Top N
```

## 功能

| 能力 | 说明 |
| --- | --- |
| 任意姓氏 | 单姓 / 复姓；32 个多音姓按姓氏读音（曾 zēng、单 shàn、解 xiè、区 ōu…），可点击切换读音 |
| 字池增删 | 添加任意汉字、删除已有字；未收录字仍参与组合，音/形/义按中性降级并标橙 |
| 硬约束 | 避讳字、是否生成单字名、严格谐音过滤、每页条数 |
| 六维打分 | 音 / 形 / 义 / 典 / 重 / 谐，权重滑块实时重排综合分 |
| 排序与分页 | 按综合分或任一单维排序、升降序；有效候选全量列出并翻页，页码可跳转 |
| 偏好学习 | 「喜欢」≥2 次后用选中样本反推权重，「淘汰」进黑名单，结果持续收敛 |
| 聚焦详情 | 点候选行即切换：大名字、六维 SVG 雷达图、分项明细、诗文出处、判读依据、复制/喜欢/淘汰 |
| 本地持久化 | 姓氏、字池、权重、排序、页码、反馈写入 localStorage |

**快捷键**：`←` `→` 翻页，`↑` `↓` 切换聚焦行（输入框聚焦时不拦截）。

## 快速开始

```bash
# 方式一：直接打开
open index.html            # macOS；Windows 双击即可

# 方式二：本地静态服务
python3 -m http.server 8000
# 访问 http://localhost:8000
```

## 评分方法

| 维度 | 默认权重 | 判据 |
| --- | --- | --- |
| 音 | 25 | 姓+名声调平仄、避免三连同调、双声叠韵、姓与名同声母 |
| 形 | 12 | 笔画均衡、总笔画适中、上下/左右/独体结构互补 |
| 义 | 22 | 意象组搭配（植物/自然/动物/器物/动作/数量/抽象…），冷意象轻微降权 |
| 典 | 16 | 是否出自诗文；两字同出一句额外加分（如「鹿+野」出《诗经·小雅·鹿鸣》） |
| 重 | 10 | 取名常用度粗估，越偏离「不常见也不生僻」越降权 |
| 谐 | 15 | 普通话歧义词硬淘汰、易歧义拼音串降权 |

**漏斗**：字池 → 可用（去避讳/与姓同字）→ 组合（不与姓同音、两字不同音同调、避开歧义词）→ 打分 → 全量分页展示。

**偏好学习**：计算喜欢样本在各维的均值与全量候选均值的差，按差值缩放对应权重，再重新排序。权重滑块是基准权重，自适应在其上叠加。

## 数据与边界

- 字音、笔画、结构来自 [cnchar](https://github.com/theajack/cnchar) 字库，覆盖 GB2312 一级 3758 字；多音姓氏另作覆盖。
- 34 个初始字的意象、常用度、诗文出处、读音修正由人工整理在 `window.CHAR_META`。
- 橙字 = **未收录读音 · 音形义按中性计**，字池下方有图例。
- 程序输出的是**候选与证据，不是最终决策**。「重名」是常用度粗估而非官方数据；谐音检测只覆盖普通话常见歧义词；家族避讳、气质与生僻字能否上户仍需人工终审。

## 工程结构

| 文件 | 用途 |
| --- | --- |
| `index.html` | 交付物：单文件静态页，内嵌字库数据、引擎、样式与交互 |
| `favicon.ico` | 浏览器标签图标，16/32/48 三尺寸，由 16px 光学优化版 SVG 渲染 |
| `apple-touch-icon.png` | iPhone「添加到主屏幕」图标，180×180 实色底，由主色版 SVG 渲染 |
| `tools/shell_head.html` | 页面结构与 CSS 源文件 |
| `tools/ui_script.js` | UI 层源文件（状态、渲染、事件委托、键盘导航） |
| `tools/app_template.html` | 完整模板，第一个 `<script>` 块存放 `CHAR_META` / `SEED_POOL` / `NAME_ENGINE` |
| `tools/build.py` | 幂等构建：拼接外壳 + 引擎 + UI，注入字库数据，产出 `index.html` |
| `tools/hanzi_data_snippet.js` | 生成的字库数据片段（拼音/声调/声母韵母/笔画/结构 + 多音姓） |
| `tools/hanzi_set.txt` | GB2312 一级字集 + 34 个初始字，共 3758 字 |
| `tools/gen_hanzi_data.mjs` | 由字集生成数据片段，依赖 `cnchar` + `cnchar-radical` |

**改界面**：编辑 `tools/shell_head.html` 或 `tools/ui_script.js`，然后：

```bash
python3 tools/build.py
```

**改字库数据**：先装依赖再生成，最后同样跑 build：

```bash
npm install cnchar cnchar-radical
node tools/gen_hanzi_data.mjs
python3 tools/build.py
```

## 部署到 Vercel

纯静态单文件，无需构建命令、无需 `package.json`。

1. 把本仓库推到 GitHub（已完成）。
2. 打开 [vercel.com](https://vercel.com) 登录，点 **Add New… → Project**。
3. **Import Git Repository** 选 `woodyyan/babyname`（首次需授权 GitHub 访问）。
4. 配置项：
   - **Framework Preset**：`Other`（不要选 Vite/Next.js）
   - **Root Directory**：`.`（仓库根目录）
   - **Build Command**：留空 / 关闭
   - **Output Directory**：`.` 或留空（根目录已有 `index.html`）
   - 无需环境变量
5. 点 **Deploy**，几十秒后得到 `https://<项目名>.vercel.app`。
6. 之后每次 `git push origin main`，Vercel 自动重新部署。可在 **Project → Settings → Domains** 绑自定义域名。
7. `favicon.ico` 与 `apple-touch-icon.png` 位于仓库根目录，会随静态站点一起托管。iPhone 上已添加过的主屏图标有缓存，需删除后重新「添加到主屏幕」才会显示新图标。

命令行替代方式：

```bash
npm i -g vercel
vercel login
vercel --prod        # 在项目根目录执行，按提示确认即可
```

> `tools/` 是源码链，不是站点资源，会被一并托管但不会被访问；若不想公开，可在 Vercel 的 Output Directory 里做精简，或把 `index.html` 单独放到子目录部署。
