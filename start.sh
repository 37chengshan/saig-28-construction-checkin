#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

echo "==> [蜂鸟现场 · 施工进度与现场验收打卡] 检查 Node.js 环境..."
if ! command -v node >/dev/null 2>&1; then
  echo "错误：未检测到 Node.js，请先安装 Node.js 20+（推荐 22 LTS）。"
  exit 1
fi
echo "Node.js: $(node -v) | npm: $(npm -v)"

if [ -f .env ]; then
  echo "==> 加载 .env 环境变量"
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi


if [ ! -d node_modules ]; then
  echo "==> 安装依赖 (npm install)..."
  npm install --no-audit --no-fund
fi

echo "==> 构建前端 (npm run build)..."
npm run build

export PORT="${PORT:-3056}"
export HOST="${HOST:-127.0.0.1}"
echo "==> 启动服务成功，请在浏览器打开：http://${HOST}:${PORT}"
echo "==> 健康检查：http://${HOST}:${PORT}/api/health"
exec node service/server.mjs
