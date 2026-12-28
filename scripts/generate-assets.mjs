import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = readFileSync(path.join(root, 'build', 'icon.svg'))
const sizes = [16, 32, 48, 64, 128, 256, 512, 1024]

mkdirSync(path.join(root, 'build', 'icons'), { recursive: true })
for (const size of sizes) {
  await sharp(source, { density: 384 })
    .resize(size, size)
    .png()
    .toFile(path.join(root, 'build', 'icons', `${size}x${size}.png`))
}
await sharp(source, { density: 384 })
  .resize(512, 512)
  .png()
  .toFile(path.join(root, 'build', 'icon.png'))

writeFileSync(
  path.join(root, 'build', 'icons', 'README.md'),
  'Generated from build/icon.svg by npm run assets. Do not edit by hand.\n'
)

console.log(`Generated ${sizes.length} icon sizes.`)
