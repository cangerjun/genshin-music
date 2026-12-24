import fs from 'fs';

// 安装包版本号 = 最新 changelog 版本号（src/lib/core/changelog.ts 的第一条记录）。
// 在 tauri build 之前运行，避免配置里的版本与 changelog 漂移。
const changelog = fs.readFileSync('./src/lib/core/changelog.ts', 'utf8');
const match = changelog.match(/version:\s*['"]([^'"]+)['"]/);
if (!match) {
  console.error('[syncTauriVersion] 无法从 src/lib/core/changelog.ts 读取版本号');
  process.exit(1);
}
const version = match[1];

const configs = [
  './src-tauri/tauri.conf.json',
  './src-tauri/tauri.sky.conf.json',
  './src-tauri/tauri.strinova.conf.json',
  './src-tauri/tauri.nte.conf.json',
];
for (const file of configs) {
  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (json.version === version) continue;
  json.version = version;
  fs.writeFileSync(file, JSON.stringify(json, null, 2) + '\n');
  console.log(`[syncTauriVersion] ${file}: version -> ${version}`);
}
