import { build } from 'esbuild'
import { copyFile, mkdir, writeFile } from 'node:fs/promises'

await mkdir('dist', {recursive: true})
await build({
  entryPoints: ['src/main.js'],
  outfile: 'dist/scene.js',
  bundle: true,
  format: 'esm',
  minify: true,
  legalComments: 'eof'
})
await Promise.all([
  copyFile('src/index.html', 'dist/index.html'),
  copyFile('src/style.css', 'dist/style.css'),
  copyFile('node_modules/three/LICENSE', 'dist/THREE-LICENSE.txt'),
  writeFile('dist/.nojekyll', '')
])
