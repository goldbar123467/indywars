import sharp from 'sharp'
const root = 'blender/previews/'
const photos = ['cone', 'barrel', 'coupe']
const layers = await Promise.all(
  photos.map(async (name, i) => ({
    input: await sharp(root + name + '.png')
      .resize(400, 400)
      .png()
      .toBuffer(),
    top: 12,
    left: 12 + i * 412,
  })),
)
await sharp({ create: { width: 1248, height: 424, channels: 3, background: '#101e30' } })
  .composite(layers)
  .png()
  .toFile(root + 'contact.png')
