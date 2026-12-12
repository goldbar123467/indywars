import sharp from 'sharp'
const root = 'blender/previews/'
const rows = [
  ['coupe', 'sedan', 'ccpd', 'taxi', 'suv', 'pickup', 'bus', 'truck'],
  ['racer', 'helicopter', 'npc1', 'npc2', 'npc3', 'npc4', 'npc5', 'npc6'],
  ['player', 'kit', 'mags', 'nell', 'bea', 'victor', 'cass', 'marker'],
  ['cone', 'barrel', 'barricade', 'barrier', 'roadblock', 'ramp', 'fence', 'ring'],
  [
    'lamp_arch',
    'lamp_ornate',
    'signal_mast',
    'signal_wire',
    'stop_sign',
    'street_sign',
    'parking_meter',
    'billboard',
  ],
  ['bench', 'trash', 'bike_rack', 'bollard', 'bus_shelter', 'planter', 'hydrant', 'mailbox'],
  ['tree_maple', 'tree_oak', 'tree_locust', 'tree_pine', 'corn', 'dumpster', 'ac_unit', 'basketball'],
  ['picnic', 'picnic_umbrella', 'vending', 'light_pool', 'skid', 'scorch', 'particle'],
]
const size = 256
const width = 8 * (size + 10) + 10
const height = rows.length * (size + 36) + 68
const captions = []
const layers = []
for (const [y, row] of rows.entries()) {
  for (const [x, name] of row.entries()) {
    const top = 58 + y * (size + 36)
    const left = 10 + x * (size + 10)
    layers.push({
      input: await sharp(root + name + '.png')
        .resize(size, size)
        .png()
        .toBuffer(),
      top,
      left,
    })
    captions.push(
      '<text x="' +
        (left + 3) +
        '" y="' +
        (top + size + 21) +
        '">' +
        name.replaceAll('_', ' ').toUpperCase() +
        '</text>',
    )
  }
}
layers.push({
  input: Buffer.from(
    '<svg width="' +
      width +
      '" height="' +
      height +
      '"><g font-family="sans-serif" font-size="15" font-weight="bold" fill="#ede6d4"><text x="12" y="37" font-size="26" fill="#ff6933">CIRCLE CITY   /   CAST AND STREET KIT</text>' +
      captions.join('') +
      '</g></svg>',
  ),
  top: 0,
  left: 0,
})
await sharp({ create: { width, height, channels: 3, background: '#111d2d' } })
  .composite(layers)
  .png()
  .toFile(root + 'contact.png')
