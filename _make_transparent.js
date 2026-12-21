const fs = require('fs');
const path = require('path');
const { Jimp } = require('jimp');

(async () => {
  const input = path.join('public', 'medicare-logo.png');
  const output = path.join('public', 'medicare-logo-transparent.png');

  const image = await Jimp.read(input);
  const { width, height, data } = image.bitmap;

  const isNearWhite = (idx) => data[idx] > 235 && data[idx + 1] > 235 && data[idx + 2] > 235;

  const visited = new Uint8Array(width * height);
  const queue = [];

  const seeds = [[0, 0], [width - 1, 0], [0, height - 1], [width - 1, height - 1]];

  const enqueue = (x, y) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const i = y * width + x;
    if (visited[i]) return;
    const idx = i * 4;
    if (!isNearWhite(idx)) return;
    visited[i] = 1;
    queue.push([x, y]);
  };

  for (const [x, y] of seeds) enqueue(x, y);

  while (queue.length) {
    const [x, y] = queue.shift();
    const i = y * width + x;
    const idx = i * 4;
    data[idx + 3] = 0;
    enqueue(x + 1, y);
    enqueue(x - 1, y);
    enqueue(x, y + 1);
    enqueue(x, y - 1);
  }

  await new Promise((resolve, reject) => {
    image.write(output, (err) => (err ? reject(err) : resolve()));
  });
  console.log('Saved', output);
})().catch((err) => { console.error(err); process.exit(1); });
