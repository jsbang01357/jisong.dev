// Read only the prefix of an uploaded image. Unsupported or truncated headers
// keep the browser's natural sizing; never guess the aspect ratio.
export function dimensions(data) {
  const d = new DataView(data);
  if (d.byteLength < 10) return;
  const word = (n) => d.getUint16(n, true);
  const id = d.getUint32(0);
  let width, height;
  if (id === 0x89504e47 && d.byteLength >= 24) {
    width = d.getUint32(16);
    height = d.getUint32(20);
  } else if (id === 0x47494638) {
    width = word(6);
    height = word(8);
  } else if (
    id === 0x52494646 &&
    d.byteLength >= 30 &&
    d.getUint32(8) === 0x57454250
  ) {
    const format = d.getUint32(12);
    if (format === 0x56503858) {
      width = 1 + word(24) + 65536 * d.getUint8(26);
      height = 1 + word(27) + 65536 * d.getUint8(29);
    } else if (format === 0x5650384c) {
      width = 1 + (word(21) & 16383);
      height = 1 + ((d.getUint32(21, true) >>> 14) & 16383);
    } else if (format === 0x56503820) {
      width = word(26) & 16383;
      height = word(28) & 16383;
    }
  } else if (d.getUint16(0) === 0xffd8) {
    let rotate = false;
    for (let i = 2; i + 9 <= d.byteLength && d.getUint8(i) === 255;) {
      const marker = d.getUint8(i + 1);
      if (marker === 0xe1 && d.getUint32(i + 4) === 0x45786966)
        rotate = swapsAxes(d, i + 10, i + 2 + d.getUint16(i + 2));
      if ([0xc0, 0xc1, 0xc2, 0xc3].includes(marker)) {
        width = d.getUint16(i + 7);
        height = d.getUint16(i + 5);
        if (rotate) [width, height] = [height, width];
        break;
      }
      if (marker === 0xda || marker === 0xd9) break;
      i += 2 + d.getUint16(i + 2);
    }
  }
  if (width && height && width <= 65535 && height <= 65535)
    return [width, height];
}

export async function reserveImages(html, store) {
  const pattern =
    /<img [^>]*?src="\/posts\/media\/([a-f0-9]{64}\.(?:webp|png|jpeg|gif))"/g;
  const names = [
    ...new Set(Array.from(html.matchAll(pattern), (match) => match[1])),
  ];
  if (!names.length) return html;
  const sizes = await store.imageSizes(names.slice(0, 100));
  return html.replace(pattern, (tag, name) => {
    const size = sizes[name];
    return size
      ? tag + ' width="' + size[0] + '" height="' + size[1] + '"'
      : tag;
  });
}

// JPEG EXIF orientations 5–8 swap the displayed width and height.
function swapsAxes(d, tiff, end) {
  const limit = Math.min(end, d.byteLength);
  if (tiff + 8 > limit) return false;
  const little = d.getUint16(tiff) === 0x4949;
  if (d.getUint16(tiff + 2, little) !== 42) return false;
  const first = tiff + d.getUint32(tiff + 4, little);
  if (first + 2 > limit) return false;
  const stop = Math.min(limit, first + 2 + 12 * d.getUint16(first, little));
  for (let i = first + 2; i + 12 <= stop; i += 12) {
    if (d.getUint16(i, little) === 0x0112) {
      const orientation = d.getUint16(i + 8, little);
      return orientation >= 5 && orientation <= 8;
    }
  }
  return false;
}
