<p align="center"><img src="docs/icon.svg" width="64" alt=""></p>
<h1 align="center">蜂鸟现场 · 施工进度和现场验收打卡</h1>

[在线体验](https://checkin.citygenius.top/) · [数命平台总站](https://hub.citygenius.top/) · [演示视频](https://c.wss.ink/f/z41znck0b1p) · [架构图](docs/architecture.png) · [一页说明](docs/一页说明.md)

师傅按点位交照片，负责人在同一张进度表里查看已完成、缺项和需要返工的位置。

## 江岸区蜂鸟创意的使用需求

1. 手机打卡。选择点位、拍照或选图、提交。系统记录点位、时间和现场照片。

2. 对照效果图。按清单标出缺项，用像素差异和亮度分布标出明显不符的区域。负责人可以并排查看效果图、现场图和差异图。

3. 进度交接。每个点位按最新一次打卡统计，导出进度表和验收台账供负责人使用。真实照片仅供项目内部查看，服务应部署在限制成员访问的网络内。

## 多人同时访问

多人可以一起查看同一份项目看板，点位、照片和整改记录对所有访问者可见。同时上传可能覆盖先前的更新，请错开提交，刷新确认后再继续。

## 交付内容

[师傅打卡](https://checkin.citygenius.top/?mode=mobile) · [负责人看板](https://checkin.citygenius.top/?mode=admin)

## 使用示例

![项目看板](docs/screenshots/01-blank-admin.png)

![手机打卡](docs/screenshots/02-mobile-match.png)

![差异提示](docs/screenshots/03-mobile-mismatch-diff.png)

![进度汇总](docs/screenshots/04-admin-dashboard.png)

![三图对照](docs/screenshots/05-admin-triple-compare.png)

## 架构

![蜂鸟现场 · 施工进度和现场验收打卡架构图](docs/architecture.png)

[下载交互图源](docs/architecture.html)（保存后用浏览器打开）

- 前端：React 19、TypeScript 和 Vite 构建师傅端及负责人端。
- 后端：Node.js 通过 `/api/checkins` 保存打卡；`/api/export.csv` 和 `/api/ledger.html` 提供报表。
- 存储：记录写入 `data/checkin-store.json`，照片和差异图保存在 `public/uploads/`。
- 图像比对：`src/lib/imageCompare.mjs` 在浏览器做采样评分，不调用云端视觉或文本模型。

## 快速开始

准备 Node.js 24 和 npm。可配置 `HOST` 与 `PORT`，启动脚本自动安装依赖并构建前端。变量名及示例见 [.env.example](.env.example)。

```bash
bash start.sh
```

打开 [本地页面](http://127.0.0.1:3056/)。在 [师傅端](http://127.0.0.1:3056/?mode=mobile) 选一个点位，分别提交匹配和明显不符的样图，回 [负责人端](http://127.0.0.1:3056/?mode=admin) 查看最新状态并导出。

## 目录与测试

`src/` 包含前端和图像比对，`service/` 提供打卡与报表接口，`test/` 存放测试。

```bash
npm ci
npm run lint
npm test
npm run build
```
