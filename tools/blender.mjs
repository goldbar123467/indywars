import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
const windows = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
const bin = process.env.BLENDER_BIN || (existsSync(windows) ? windows : 'blender')
const r = spawnSync(
  bin,
  [
    '-b',
    '--factory-startup',
    '--python-exit-code',
    '1',
    '--python',
    'blender/build_all.py',
    '--',
    ...process.argv.slice(2),
  ],
  { stdio: 'inherit' },
)
if (r.error) throw r.error
process.exitCode = r.status ?? 1
