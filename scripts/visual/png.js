'use strict';

// Reads the PNG screenshots of Chrome and compares them, without any dependency.
const zlib = require('node:zlib');

const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
// Bytes of one pixel for each colour type of the format: 2 is RGB and 6 is RGBA.
const CHANNELS = { 2: 3, 6: 4 };

// Each byte of a PNG is stored as its difference with a guess made from the pixels at its left and above. This gives the pixels back.
function unfilter(data, width, height, channels) {
  const stride = width * channels, pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = data[y * (stride + 1)], from = y * (stride + 1) + 1, to = y * stride;
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? pixels[to + x - channels] : 0, up = y ? pixels[to + x - stride] : 0, corner = x >= channels && y ? pixels[to + x - stride - channels] : 0;
      let guess = 0;
      if (filter === 1) guess = left;
      else if (filter === 2) guess = up;
      else if (filter === 3) guess = (left + up) >> 1;
      else if (filter === 4) {
        const sum = left + up - corner, a = Math.abs(sum - left), b = Math.abs(sum - up), c = Math.abs(sum - corner);
        guess = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      pixels[to + x] = data[from + x] + guess;
    }
  }
  return pixels;
}

// {width, height, channels, pixels} of an 8-bit PNG.
function decode(file) {
  if (!file.subarray(0, 8).equals(SIGNATURE)) throw new Error('Not a PNG file.');
  const parts = [];
  let header;
  // A PNG is a list of blocks: size, type, content and checksum.
  for (let at = 8; at < file.length;) {
    const size = file.readUInt32BE(at), type = file.toString('latin1', at + 4, at + 8), content = file.subarray(at + 8, at + 8 + size);
    if (type === 'IHDR') header = { width: content.readUInt32BE(0), height: content.readUInt32BE(4), depth: content[8], channels: CHANNELS[content[9]], interlaced: content[12] };
    if (type === 'IDAT') parts.push(content);
    at += size + 12;
  }
  const { width, height, depth, channels, interlaced } = header;
  if (depth !== 8 || !channels || interlaced) throw new Error('This kind of PNG is not supported.');
  return { width, height, channels, pixels: unfilter(zlib.inflateSync(Buffer.concat(parts)), width, height, channels) };
}

/* What changed between two screenshots, or null when nothing did: {pixels, box: [left, top, right, bottom], sizes}.
 * tolerance: difference of one colour, out of 255, that is ignored. */
function compare(before, after, tolerance = 2) {
  if (before.equals(after)) return null;
  const a = decode(before), b = decode(after), width = Math.max(a.width, b.width), height = Math.max(a.height, b.height), box = [width, height, 0, 0];
  let pixels = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (x < a.width && x < b.width && y < a.height && y < b.height) {
      const i = (y * a.width + x) * a.channels, j = (y * b.width + x) * b.channels, close = channel => Math.abs(a.pixels[i + channel] - b.pixels[j + channel]) <= tolerance;
      if (close(0) && close(1) && close(2)) continue;
    }
    pixels++;
    box[0] = Math.min(box[0], x);
    box[1] = Math.min(box[1], y);
    box[2] = Math.max(box[2], x + 1);
    box[3] = Math.max(box[3], y + 1);
  }
  return pixels ? { pixels, box, sizes: [[a.width, a.height], [b.width, b.height]] } : null;
}

module.exports = { decode, compare };
