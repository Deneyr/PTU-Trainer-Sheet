'use strict';

// The comparison of screenshots of `npm run visual`, on small pictures made here.
const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const { decode, compare } = require('../scripts/visual/png.js');

// A PNG without its checksums, which the reader ignores. rows: the filter of each row, then its bytes as they are stored.
function png(width, height, rows, type = 2) {
  const block = (name, content) => { const size = Buffer.alloc(4); size.writeUInt32BE(content.length); return Buffer.concat([size, Buffer.from(name, 'latin1'), content, Buffer.alloc(4)]); };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, type], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), block('IHDR', header), block('IDAT', zlib.deflateSync(Buffer.from(rows.flat()))), block('IEND', Buffer.alloc(0))]);
}
const grey = values => values.flatMap(value => [value, value, value]);

test('each way to store a row gives the pixels back', () => {
  const first = [0, ...grey([10, 30])], expected = [...grey([10, 30]), ...grey([50, 90])];
  // Each stored byte is the difference with: nothing, the left, above, their mean, and the closest of left, above and corner.
  for (const second of [[0, ...grey([50, 90])], [1, ...grey([50, 40])], [2, ...grey([40, 60])], [3, ...grey([45, 50])], [4, ...grey([40, 40])]]) assert.deepEqual([...decode(png(2, 2, [first, second])).pixels], expected, `filter ${second[0]}`);
});

test('a difference gives its size and its place, and noise is ignored', () => {
  const picture = (...values) => png(2, 2, [[0, ...grey(values.slice(0, 2))], [0, ...grey(values.slice(2))]]), before = picture(10, 20, 30, 40);
  assert.equal(compare(before, picture(10, 20, 30, 40)), null);
  assert.equal(compare(before, picture(11, 20, 28, 40)), null);
  assert.deepEqual(compare(before, picture(10, 20, 30, 80)), { pixels: 1, box: [1, 1, 2, 2], sizes: [[2, 2], [2, 2]] });
  // What only one of them has counts as different, and transparency doesn't matter.
  assert.equal(compare(before, png(2, 1, [[0, ...grey([10, 20])]])).pixels, 2);
  assert.equal(compare(png(1, 1, [[0, 5, 5, 5]]), png(1, 1, [[0, 5, 5, 5, 255]], 6)), null);
});
