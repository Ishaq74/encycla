import { existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import process from 'node:process';

const candidates = ['magick', 'convert'];
const encoder = candidates.find((command) => {
  const result = spawnSync(command, ['-version'], { stdio: 'ignore' });
  return result.status === 0;
});

if (!encoder) {
  throw new Error(
    'ImageMagick is required to optimize Encycla inspiration images (install imagemagick).',
  );
}

const sources = [
  ...Array.from({ length: 5 }, (_, index) =>
    join(
      'docs/encycla-inspiration/encycla_carte_des_destinations/images',
      `image_${index + 1}.png`,
    ),
  ),
  'docs/encycla-inspiration/encycla_d_part_de_l_exp_dition/images/image_1.png',
  'docs/encycla-inspiration/encycla_multijoueur_desktop/images/image_1.png',
];

let converted = 0;
let saved = 0;

for (const source of sources) {
  if (!existsSync(source)) throw new Error(`Missing inspiration image: ${source}`);
  const output = source.replace(/\.png$/i, '.webp');
  if (existsSync(output) && statSync(output).mtimeMs >= statSync(source).mtimeMs) continue;

  mkdirSync(dirname(output), { recursive: true });
  const result = spawnSync(
    encoder,
    [
      source,
      '-resize',
      '1280x1280>',
      '-strip',
      '-quality',
      '78',
      '-define',
      'webp:method=6',
      output,
    ],
    { encoding: 'utf8' },
  );
  if (result.status !== 0 || !existsSync(output)) {
    throw new Error(
      `Could not convert ${source} to WebP: ${result.stderr || result.error || 'unknown error'}`,
    );
  }
  saved += statSync(source).size - statSync(output).size;
  converted += 1;
}

process.stdout.write(
  `optimize-inspiration: ${converted} images converted, ${Math.round(saved / 1024)} KiB saved\n`,
);
