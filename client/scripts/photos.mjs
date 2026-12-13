import sharp from "sharp";
for (let i = 0; i < 12; i++)
  for (const width of [640, 1280, 1800]) {
    await sharp("public/images/" + i + ".jpg")
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 81 })
      .toFile("public/images/" + i + "-" + width + ".webp");
  }
