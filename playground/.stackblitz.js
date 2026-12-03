import fs from 'node:fs'

// StackBlitz opens this folder on its own, without the workspace and without
// Vite+, whose CLI is a native binary. Install the published package and
// upstream Vite instead of the workspace versions, and run Vite directly.
standaloneManifest('./package.json')

function standaloneManifest(filename) {
  try {
    const pkg = JSON.parse(fs.readFileSync(filename, 'utf-8'))
    for (const [name, spec] of Object.entries(pkg.devDependencies)) {
      if (spec.startsWith('workspace:') || spec.startsWith('catalog:')) pkg.devDependencies[name] = 'latest'
    }
    delete pkg.devDependencies['vite-plus']
    for (const [name, script] of Object.entries(pkg.scripts)) pkg.scripts[name] = script.replace(/^vp /, 'vite ')
    pkg.scripts.dev = 'vite'
    fs.writeFileSync(filename, `${JSON.stringify(pkg, null, 2)}\n`)
  } catch (err) {
    console.error(err)
  }
}
