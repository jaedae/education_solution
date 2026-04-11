/**
 * PM2 — API(9101) + 정적 프리뷰(9100)
 * 웹: 먼저 루트에서 `npm run build` 실행 후 `pm2 start` 할 것.
 */
const path = require("node:path");

const rootDir = __dirname;

module.exports = {
  apps: [
    {
      name: "education-server",
      cwd: path.join(rootDir, "server"),
      script: "node",
      args: "src/index.js",
      instances: 1,
      autorestart: true,
      max_memory_restart: "800M",
      env: {
        NODE_ENV: "production",
      },
    },
    {
      name: "education-web",
      cwd: rootDir,
      script: "node",
      args: "./node_modules/vite/bin/vite.js preview --host 0.0.0.0 --port 9100 --strictPort",
      instances: 1,
      autorestart: true,
      max_memory_restart: "400M",
      env: {
        NODE_ENV: "production",
      },
    },
  ],
};
