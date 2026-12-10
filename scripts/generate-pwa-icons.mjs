import sharp from 'sharp';

const source = 'public/poultryguard-icon.svg';

await Promise.all([192, 512].map((size) =>
  sharp(source)
    .resize(size, size)
    .png()
    .toFile(`public/poultryguard-icon-${size}.png`),
));