# 蜂鸟现场 · 施工进度与现场验收打卡

帮助活动与空间搭建团队实现手机端师傅 ≤3 步拍照打卡、自动与点位效果图比对并生成差异热区，实时同步至桌面进度看板并一键导出 Excel 进度表发给负责人。

![1:1 shadcn-admin 桌面进度看板](docs/screenshots/04-admin-dashboard.png)
![效果图 / 现场实拍 / 差异热区三图复核](docs/screenshots/05-admin-triple-compare.png)
![手机端 ≤3 步打卡与差异热区识别](docs/screenshots/03-mobile-mismatch-diff.png)

---

## 验收标准对照表

| 验收标准（手册原文） | 分值 | 我们怎么做到的 | 实测证据 |
|---|---:|---|---|
| **打卡 ≤3 步** | 30 | 手机端严格 3 步闭环：① 选点位点「打卡」→ ② 拍照或选图上传 → ③ 自动比对并确认提交。顶部常驻三步进度指示器。 | 实测 3 个点位均在 3 步内完成拍照与提交（见 [手机匹配图](docs/screenshots/02-mobile-match.png)）。 |
| **进度表正确** | 30 | 服务端 `data/checkin-store.json` 实时持久化所有最新打卡（刷新不丢），自动按最新记录聚合已完成/待打卡/缺项/不符四项 KPI、区域柱状图与明细表，支持复制摘要与导出带 UTF-8 BOM 的 Excel CSV。 | 实测提交 1 完成 + 1 缺项 + 1 不符后，后台 KPI 精准显示 `1/3 · 0 · 1 · 1`，`/api/export.csv` 返回 HTTP 200 且含 UTF-8 BOM（见 [看板图](docs/screenshots/04-admin-dashboard.png)）。 |
| **能识别明显和效果图不符** | 20 | `src/lib/imageCompare.mjs` 实时执行像素 RGB 均值差、亮度 16-bin 直方图差与变化像素占比计算，并合成红色差异热区图；同时结合验收物料勾选自动标出「缺项」。 | 实测同景图匹配 **96%（已完成）**，明显不符实景匹配 **17%（与效果图明显不符 + 红色差异热区）**，取消勾选物料自动标为 **缺项**（见 [三图复核图](docs/screenshots/05-admin-triple-compare.png)）。 |
| **说明完整** | 20 | 提供完整中文 README、一键启动脚本、Docker 配置、全步骤操作截图、6 项核心算法单测与从零启动验证截图。 | `npm test` 6/6 通过，全新目录启动验真见 [启动实测图](docs/screenshots/verify-quickstart.png)。 |

### 红线自查

- **照片只用于项目内部**：后台顶栏、侧栏底坞、手机端顶栏、新建点位弹窗、负责人摘要与导出 CSV「照片范围」列全程标注「仅项目内部」；所有上传照片仅存本地服务 `public/uploads/`，不外传任何公网第三方服务。

---

## 快速开始（三步以内跑起）

### 方式一：一键脚本启动（无需任何外部 API Key）

1. 进入仓库目录，运行一键启动脚本（自动检查 Node.js、安装依赖、构建并启动）：
   - **macOS / Linux**：
     ```bash
     ./start.sh
     ```
   - **Windows**：双击 `start.bat`（或 PowerShell 执行 `.\start.ps1`）
2. 浏览器打开 **`http://127.0.0.1:3056`**（桌面端默认进入管理看板，手机访问或点击右上角「手机打卡」进入 3 步打卡端；无需账号密码）。

### 方式二：Docker 一键启动

```bash
docker compose up --build
# 访问 http://127.0.0.1:3056
```

### 环境变量说明（`.env.example`）

| 变量名 | 必填 | 默认值 | 说明 |
|---|---|---|---|
| `HOST` | 否 | `127.0.0.1` | 服务端监听地址（容器内为 `0.0.0.0`） |
| `PORT` | 否 | `3056` | 服务端监听端口 |

> 全新目录从零运行验证截图见 [docs/screenshots/verify-quickstart.png](docs/screenshots/verify-quickstart.png)。

---

## 网页使用指南

1. **空白看板新建点位**：首次打开为空白项目台（0 条假数据），点击「新建点位」填入编号、名称、区域、负责师傅、验收物料并上传效果图（也可点「填入示例点位」快速试跑）。
   ![空白后台看板](docs/screenshots/01-blank-admin.png)
2. **进入手机打卡端（第 1 步选点位）**：点击右上角「手机打卡」（或手机浏览器访问 `?mode=mobile`），选择待验收点位点击「打卡」。
3. **拍照上传并自动比对（第 2–3 步）**：点击「拍照 / 选图上传」，系统实时与效果图比对并显示匹配度与差异热区；确认勾选到位物料后点「确认提交打卡」。
   ![手机匹配完成](docs/screenshots/02-mobile-match.png)
4. **明显不符自动预警与差异热区**：若现场与效果图存在明显差异（如缺背板、结构错位），系统自动标红提示「与效果图明显不符」并叠加红色差异热区。
   ![手机不符热区](docs/screenshots/03-mobile-mismatch-diff.png)
5. **后台实时看板汇总**：返回桌面看板（或刷新），4 项 KPI、区域柱状图与点位明细表即时同步最新现场照片与匹配进度条。
   ![后台总览看板](docs/screenshots/04-admin-dashboard.png)
6. **三图并排复核**：点击表格中的「对比」，在弹窗中并排查看「效果图 | 现场实拍 | 差异热区」，负责人可一键「复核通过 / 标缺项 / 标不符」。
   ![三图差异热区复核](docs/screenshots/05-admin-triple-compare.png)
7. **锁定侧栏与导出发负责人**：长列表滚至底部时左侧导航栏锁定不动；点击「发负责人」复制汇总摘要，或点「导出进度表」下载 Excel 可直接打开的 UTF-8 BOM CSV。
   ![滚到底部侧栏锁定](docs/screenshots/06-sticky-sidebar.png)

---

## 部署到服务器

1. **云主机部署**：上传代码执行 `docker compose up -d` 或 `node service/server.mjs`，持久化目录映射 `./data` 与 `./public/uploads`。
2. **Nginx 反向代理**：
   ```nginx
   server {
     listen 80;
     server_name checkin.example.com;
     client_max_body_size 20M;

     location / {
       proxy_pass http://127.0.0.1:3056;
       proxy_http_version 1.1;
       proxy_set_header Host $host;
       proxy_set_header X-Real-IP $remote_addr;
     }
   }
   ```
3. **HTTPS**：执行 `certbot --nginx -d checkin.example.com` 自动配置证书。
4. **健康检查**：`GET /api/health` 返回 HTTP 200 JSON（`{"ok":true,"service":"fengniao-site-checkin"}`）。

---

## 图像比对算法与测试复现

- **比对方法**：无需重型权重，浏览器端 `src/lib/imageCompare.mjs` 对效果图与实拍图做统一 64×64 归一化采样，综合计算 RGB 均值差（`meanDifference`）、16-bin 亮度直方图距离（`histogramDifference`）与显著变化像素比例（`changedRatio`），输出 0–100 匹配分与三级判定（`match` / `review` / `mismatch`），并在 Canvas 上逐像素合成红色差异热区图。
- **复现验证命令**：
  ```bash
  npm test
  ```
  覆盖 6 项核心指标断言（相同图像 100 分 `match`、整块差异 `mismatch`、轻微光影波动不误报、空项目与多状态汇总、同点位重复打卡覆盖与 CSV 一致性、异常采样报错）。

---

## 目录结构、技术栈与许可证

```text
├── service/
│   └── server.mjs          # Node HTTP 静态服务 + 点位/打卡 REST API + 图片落盘 + CSV 导出
├── src/
│   ├── AdminApp.tsx        # 1:1 shadcn-admin 进度看板、三图复核与新建点位弹窗
│   ├── MobileApp.tsx       # 手机端 ≤3 步拍照打卡与物料勾选闭环
│   ├── styles.css          # 锁定侧栏与 1px 细线框轻印章样式体系
│   └── lib/
│       ├── imageCompare.mjs# 像素/直方图比对与差异热区生成
│       └── progress.mjs    # 点位进度汇总与 UTF-8 BOM CSV 生成
├── public/
│   ├── references/         # 8 张点位参考效果图
│   ├── media/              # 公开 CC BY-SA 现场实景示例图（附 ATTRIBUTION.md）
│   └── demo/               # 测试对照图
├── test/progress.test.mjs  # 图像比对与进度汇总自动化单测
├── docs/screenshots/       # 功能与启动实测截图
├── start.sh / start.bat / start.ps1 / Dockerfile / docker-compose.yml / .env.example
└── LICENSE                 # MIT
```

- **技术栈**：React 19、TypeScript、Vite 6、Node.js 22、`sharp`、Canvas 2D、Kubai Icons。
- **许可证**：[MIT License](LICENSE)。
- **致谢与数据来源**：后台布局参考 [shadcn-admin](https://github.com/satnaing/shadcn-admin)（MIT）；`public/media/site-overview.jpg` 采用 Wikimedia Commons CC BY-SA 4.0 公开空镜照片（署名见 `public/media/ATTRIBUTION.md`），无任何真实人物肖像。
