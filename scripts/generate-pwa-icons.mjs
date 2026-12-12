import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const logoSource = fs.existsSync('public/flockora-logo-source.jpg')
  ? 'public/flockora-logo-source.jpg'
  : 'public/poultryguard-icon.svg';

async function buildRoundedIconBuffer(size, radiusRatio = 0.18) {
  const radius = Math.round(size * radiusRatio);
  const maskSvg = Buffer.from(
    `<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="0" width="${size}" height="${size}" rx="${radius}" ry="${radius}" fill="#ffffff"/></svg>`,
  );
  const resized = await sharp(logoSource)
    .resize(size, size, { fit: 'cover' })
    .ensureAlpha()
    .png()
    .toBuffer();

  return sharp(resized)
    .composite([{ input: maskSvg, blend: 'dest-in' }])
    .png()
    .toBuffer();
}

async function buildRoundCircleBuffer(size) {
  const half = size / 2;
  const circleSvg = Buffer.from(
    `<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg"><circle cx="${half}" cy="${half}" r="${half}" fill="#ffffff"/></svg>`,
  );
  const resized = await sharp(logoSource)
    .resize(size, size, { fit: 'cover' })
    .ensureAlpha()
    .png()
    .toBuffer();

  return sharp(resized)
    .composite([{ input: circleSvg, blend: 'dest-in' }])
    .png()
    .toBuffer();
}

// 1. PWA manifest icons (192x192, 512x512) + refreshed in-app logo
for (const size of [192, 512]) {
  const buf = await buildRoundedIconBuffer(size, 0.18);
  await sharp(buf).toFile(`public/poultryguard-icon-${size}.png`);
}

if (fs.existsSync('public/flockora-logo-source.jpg')) {
  fs.mkdirSync('public/images', { recursive: true });
  await sharp('public/flockora-logo-source.jpg')
    .resize(512, 512, { fit: 'cover' })
    .jpeg({ quality: 92 })
    .toFile('public/images/flockora-logo.jpg');
}

// 2. Android launcher mipmaps & splash screens when android/ project exists
const androidRes = 'android/app/src/main/res';
if (fs.existsSync(androidRes)) {
  const mipmapDensities = [
    { dir: 'mipmap-mdpi', launcher: 48, foreground: 108 },
    { dir: 'mipmap-hdpi', launcher: 72, foreground: 162 },
    { dir: 'mipmap-xhdpi', launcher: 96, foreground: 216 },
    { dir: 'mipmap-xxhdpi', launcher: 144, foreground: 324 },
    { dir: 'mipmap-xxxhdpi', launcher: 192, foreground: 432 },
  ];

  for (const { dir, launcher, foreground } of mipmapDensities) {
    const outDir = path.join(androidRes, dir);
    fs.mkdirSync(outDir, { recursive: true });

    const squareIcon = await buildRoundedIconBuffer(launcher, 0.2);
    await sharp(squareIcon).toFile(path.join(outDir, 'ic_launcher.png'));

    const roundIcon = await buildRoundCircleBuffer(launcher);
    await sharp(roundIcon).toFile(path.join(outDir, 'ic_launcher_round.png'));

    const innerSize = Math.round(foreground * 0.68);
    const innerBuf = await buildRoundedIconBuffer(innerSize, 0.2);
    await sharp({
      create: {
        width: foreground,
        height: foreground,
        channels: 4,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      },
    })
      .composite([{ input: innerBuf, gravity: 'center' }])
      .png()
      .toFile(path.join(outDir, 'ic_launcher_foreground.png'));
  }

  // Generate clean branded splash screens across drawable folders
  const splashTargets = [
    { dir: 'drawable', width: 480, height: 800, logo: 240 },
    { dir: 'drawable-port-mdpi', width: 320, height: 480, logo: 160 },
    { dir: 'drawable-port-hdpi', width: 480, height: 800, logo: 240 },
    { dir: 'drawable-port-xhdpi', width: 720, height: 1280, logo: 320 },
    { dir: 'drawable-port-xxhdpi', width: 960, height: 1600, logo: 400 },
    { dir: 'drawable-port-xxxhdpi', width: 1280, height: 1920, logo: 512 },
    { dir: 'drawable-land-mdpi', width: 480, height: 320, logo: 140 },
    { dir: 'drawable-land-hdpi', width: 800, height: 480, logo: 200 },
    { dir: 'drawable-land-xhdpi', width: 1280, height: 720, logo: 280 },
    { dir: 'drawable-land-xxhdpi', width: 1600, height: 960, logo: 340 },
    { dir: 'drawable-land-xxxhdpi', width: 1920, height: 1280, logo: 440 },
  ];

  for (const target of splashTargets) {
    const splashDir = path.join(androidRes, target.dir);
    if (!fs.existsSync(splashDir)) continue;
    const emblem = await buildRoundedIconBuffer(target.logo, 0.2);
    await sharp({
      create: {
        width: target.width,
        height: target.height,
        channels: 4,
        background: { r: 14, g: 76, b: 35, alpha: 255 },
      },
    })
      .composite([{ input: emblem, gravity: 'center' }])
      .png()
      .toFile(path.join(splashDir, 'splash.png'));
  }
}
