# Windows setup and recon · 2026-12-11

Windows 11 Pro 10.0.26300. Node v22.23.2, npm 10.9.8, Git 2.54.0.windows.1. GPU enumeration showed an RTX 5070 with NVIDIA driver 617.42, integrated AMD graphics and the Microsoft software adapter. No second NVIDIA adapter or Intel Iris Xe was reported. Installed Chrome 158.0.8127.108 and Edge 158.0.4370.61.

Blender 5.3.1 with MCP add-on 2.3, protocol 19. Scene info, solid viewport screenshot, Python execution and multi-angle material previews succeeded. Available tools at intake were `get_addon_status`, `get_scene_info`, `execute_blender_code`, `look`, `search_assets`, `import_asset`, `generate_3d`, `generate_gaussian_world`, `generate_image`, `generate_video`, `disable_telemetry` and `record_trajectory_feedback`. Libraries and paid generators were off. No system installs were made.

## Local dependencies

```powershell
npm ci
npx gltf-transform --version
npm run dev
```

This installs glTF Transform CLI/API 4.5.1 and Playwright 1.66.0 locally. Existing Chromium caches 1194/1243 predate Playwright's expected 1259. Tests use installed Chrome. On a machine without Chrome, install the managed browsers and select Chromium in the same PowerShell window.

```powershell
npx playwright install chromium firefox webkit
$env:CHROME_CHANNEL = 'chromium'
```

Blender was installed outside PATH. The build wrapper discovers this Windows install directly. For a standalone CLI in this shell, use the following.

```powershell
$env:Path = "C:\Program Files\Blender Foundation\Blender 5.3;$env:Path"
blender --version
blender -b --factory-startup --python blender/build_all.py -- --only cone
```

The wrapper also accepts BLENDER_BIN. No KTX executable was found on PATH. All M0 assets are textureless. For a future textured build, the [Khronos v4.4.2 release](https://github.com/KhronosGroup/KTX-Software/releases/tag/v4.4.2) supplies this optional Windows installer. It was not run.

```powershell
$installer = Join-Path $env:TEMP 'KTX-Software-4.4.2-Windows-x64.exe'
Invoke-WebRequest -Uri 'https://github.com/KhronosGroup/KTX-Software/releases/download/v4.4.2/KTX-Software-4.4.2-Windows-x64.exe' -OutFile $installer
& $installer
# In a fresh shell
ktx --version
toktx --version
```

## Build and QA

```powershell
npm run assets
npm run check:budgets
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
npm run shots
npm run bench
```

The browser tools serve dist locally on ports 4173 or 4174. Rebuild before testing edits. Normal deployment only needs npm ci and npm run build. Connect Vercel to the repository and use the checked-in static configuration. The default asset base is /assets. To host the same files elsewhere, set VITE_ASSET_BASE to the asset directory before building and allow cross-origin GET requests there.

To refresh from Overpass, use `npm run osm -- --refresh` explicitly, then rebuild assets. Without a raw cache the checked-in projected database is used for offline builds. For review PNGs run `node tools/blender.mjs --previews` after worldgen.
