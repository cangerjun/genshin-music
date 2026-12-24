#!/usr/bin/env python3
"""Android 专项配置：强制横屏显示 + 隐藏状态栏/导航栏（任务栏）。

在 `tauri android init` 生成 src-tauri/gen/android 之后运行。
只修改生成的 Android 工程文件，不改动 Tauri 共享配置。
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
ANDROID = ROOT / 'src-tauri' / 'gen' / 'android' / 'app' / 'src' / 'main'
MANIFEST = ANDROID / 'AndroidManifest.xml'

if not MANIFEST.is_file():
    sys.exit(f'[configureAndroid] 找不到 {MANIFEST}，请先运行 tauri android init')

# 1) AndroidManifest.xml：MainActivity 强制横屏
text = MANIFEST.read_text(encoding='utf-8')
pattern = re.compile(r'(<activity\b[^>]*android:name="\.MainActivity"[^>]*>)', re.DOTALL)
match = pattern.search(text)
if not match:
    sys.exit('[configureAndroid] AndroidManifest.xml 中未找到 .MainActivity')
tag = match.group(1)
if 'android:screenOrientation=' in tag:
    tag = re.sub(r'android:screenOrientation="[^"]*"', 'android:screenOrientation="landscape"', tag)
else:
    tag = tag.replace('<activity', '<activity\n            android:screenOrientation="landscape"', 1)
if 'android:configChanges=' in tag:
    def ensure_config(m):
        attrs = m.group(1)
        for flag in ('orientation', 'screenSize'):
            if flag not in attrs:
                attrs += '|' + flag
        return 'android:configChanges="' + attrs + '"'
    tag = re.sub(r'android:configChanges="([^"]*)"', ensure_config, tag)
text = text[:match.start(1)] + tag + text[match.end(1):]
MANIFEST.write_text(text, encoding='utf-8')
print('[configureAndroid] 已设置 android:screenOrientation="landscape"')

# 2) MainActivity.kt：沉浸式全屏，隐藏状态栏与导航任务栏
kotlin_files = list((ANDROID / 'java').rglob('MainActivity.kt'))
if not kotlin_files:
    sys.exit('[configureAndroid] 未找到 MainActivity.kt')
kt_file = kotlin_files[0]
kt = kt_file.read_text(encoding='utf-8')

IMMERSIVE_METHODS = '''
    private fun applyImmersiveLandscape() {
        requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE
        window.addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        WindowInsetsControllerCompat(window, window.decorView).apply {
            hide(WindowInsetsCompat.Type.systemBars())
            systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) applyImmersiveLandscape()
    }
'''

needed_imports = [
    'android.content.pm.ActivityInfo',
    'android.os.Bundle',
    'android.view.WindowManager',
    'androidx.core.view.WindowCompat',
    'androidx.core.view.WindowInsetsCompat',
    'androidx.core.view.WindowInsetsControllerCompat',
]
lines = kt.splitlines()
pkg_idx = next((i for i, l in enumerate(lines) if l.startswith('package ')), -1)
if pkg_idx < 0:
    sys.exit('[configureAndroid] MainActivity.kt 中未找到 package 声明')
existing = [l.strip() for l in lines if l.startswith('import ')]
body = [l for l in lines if not l.startswith('import ')]
all_imports = list(dict.fromkeys(existing + [f'import {i}' for i in needed_imports]))
kt = '\n'.join(body[:pkg_idx + 1] + all_imports + body[pkg_idx + 1:]) + '\n'

if 'applyImmersiveLandscape' not in kt:
    cls = re.search(r'(class\s+MainActivity[^{]*\{)', kt)
    if not cls:
        sys.exit('[configureAndroid] 未找到 MainActivity 类定义')
    insert_at = cls.end()
    kt = kt[:insert_at] + IMMERSIVE_METHODS + kt[insert_at:]

if 'override fun onCreate(' in kt:
    kt = re.sub(
        r'(override fun onCreate\([^)]*\)\s*\{\s*super\.onCreate\([^)]*\))',
        r'\1\n        applyImmersiveLandscape()',
        kt,
        count=1,
    )
else:
    kt = kt.replace(
        IMMERSIVE_METHODS,
        IMMERSIVE_METHODS + '''
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        applyImmersiveLandscape()
    }
''',
        1,
    )

kt_file.write_text(kt, encoding='utf-8')
print(f'[configureAndroid] 已配置沉浸式横屏: {kt_file.relative_to(ROOT)}')
