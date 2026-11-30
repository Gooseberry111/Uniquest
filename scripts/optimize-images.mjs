/**
 * Generates responsive, modern image formats from source images.
 *
 *   assets-src/<group>/<name>.(png|jpg|jpeg|webp)
 *     -> public/images/<group>/<name>-<width>.(avif|webp|jpg)
 *
 * Also writes src/generated/images.json, a manifest of available images and
 * widths, so components only reference photos that actually exist.
 *
 * Run after adding or replacing a source image:  npm run images
 */
import { mkdir, readdir, writeFile } from 'node:fs/promises'
import { extname, join, basename } from 'node:path'
import sharp from 'sharp'

const SRC = 'assets-src'
const OUT = 'public/images'
const WIDTHS = { hero: [640, 1024, 1600], destinations: [480, 800], default: [640, 1200] }

const manifest = {}

for (const group of (await readdir(SRC)).sort()) {
  manifest[group] = {}
  const files = (await readdir(join(SRC, group))).filter((f) => /\.(png|jpe?g|webp)$/i.test(f))
  await mkdir(join(OUT, group), { recursive: true })
  for (const file of files) {
    const name = basename(file, extname(file))
    const input = sharp(join(SRC, group, file))
    const { width: srcWidth = 0, height: srcHeight = 0, hasAlpha = false } = await input.metadata()
    const widths = (WIDTHS[group] ?? WIDTHS.default).filter((w) => w <= srcWidth)
    if (!widths.length) widths.push(srcWidth)
    manifest[group][name] = {
      widths,
      aspect: srcHeight ? +(srcWidth / srcHeight).toFixed(4) : null,
      // Transparent images fall back to PNG instead of JPEG.
      alpha: hasAlpha,
    }
    for (const width of widths) {
      const resized = input.clone().resize({ width, withoutEnlargement: true })
      const base = join(OUT, group, `${name}-${width}`)
      await resized.clone().avif({ quality: 55 }).toFile(`${base}.avif`)
      await resized.clone().webp({ quality: 78 }).toFile(`${base}.webp`)
      if (hasAlpha)
        await resized.clone().png({ compressionLevel: 9, palette: false }).toFile(`${base}.png`)
      else await resized.clone().jpeg({ quality: 80, mozjpeg: true }).toFile(`${base}.jpg`)
    }
    console.log(`optimised ${group}/${file}`)
  }
}

await mkdir('src/generated', { recursive: true })
await writeFile('src/generated/images.json', `${JSON.stringify(manifest, null, 2)}\n`)
console.log('wrote src/generated/images.json')
