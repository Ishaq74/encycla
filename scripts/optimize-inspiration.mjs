import { existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import process from 'node:process';

const encoder = spawnSync('cwebp', ['-version'], { stdio: 'ignore' }).status === 0;

if (!encoder) {
  throw new Error(
    'cwebp is required to optimize Encycla inspiration images (install webp or libwebp-tools).',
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
    'cwebp',
    [
      '-quiet',
      '-q',
      '78',
      '-m',
      '6',
      '-resize',
      '1280',
      '0',
      '-metadata',
      'none',
      source,
      '-o',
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
