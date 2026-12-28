# Working with COCO segmentation masks

Use one binary segmentation object per instance. Both of these objects describe the same two-row mask.

```json
{"size":[2,3],"counts":[0,2,1,1,2]}
```

```json
{"size":[2,3],"counts":"021O1"}
```

## Convert a JSON annotation in Node

Save as `annotation.mjs` in the checkout root and run `node annotation.mjs`. No network requests are made.

```js
import { readFile } from 'node:fs/promises'
import { createRunmask } from './web/runmask.mjs'
const rm = await createRunmask(await readFile('./web/runmask.wasm'))
const annotation = JSON.parse('{"size":[2,3],"counts":"021O1"}')
const [h,w] = annotation.size
const runs = rm.expand(annotation.counts,h,w)
console.log([...runs])                  // [0, 2, 1, 1, 2]
console.log([...rm.bounds(runs,h,w)])   // [0, 0, 2, 2]
console.log(rm.area(runs,h,w))          // 3
console.log(JSON.stringify({size:[h,w],counts:rm.compress(runs,h,w)}))
```

For an integer array, validate that every count is a nonnegative integer at most h × w **before** using Uint32Array.from. Typed arrays can silently wrap negative values or truncate fractions. The native decoder checks totals and rejects zero-length interior runs.

## Compute IoU and Dice from overlap

`overlap(a, b, height, width)` returns `[intersection, union]` directly from the run streams without decoding either mask. Both **IoU** and **Dice** follow from those two counts:

- `IoU = intersection / union`
- `Dice = (2 * intersection) / (intersection + union)`

For two empty masks (`intersection = 0`, `union = 0`), `overlap` returns `[0, 0]`, leaving the empty-set convention to the caller. Guard against `union === 0` to avoid `0 / 0 = NaN` (for example, returning `0` or `1` depending on your evaluation convention).

```js
import { readFile } from 'node:fs/promises'
import { createRunmask } from './web/runmask.mjs'

const rm = await createRunmask(await readFile('./web/runmask.wasm'))

function scoresFromOverlap(intersection, union, emptyScore = 0) {
  if (union === 0) return { iou: emptyScore, dice: emptyScore }
  return {
    iou: intersection / union,
    dice: (2 * intersection) / (intersection + union),
  }
}

const a = rm.encode(Uint8Array.of(1, 0, 0, 0, 1, 0), 2, 3)
const b = rm.encode(Uint8Array.of(0, 1, 0, 1, 1, 0), 2, 3)
const [intersection, union] = rm.overlap(a, b, 2, 3) // [1, 4]
console.log(scoresFromOverlap(intersection, union))      // { iou: 0.25, dice: 0.4 }

const empty = rm.encode(new Uint8Array(6), 2, 3)
console.log(scoresFromOverlap(...rm.overlap(empty, empty, 2, 3))) // { iou: 0, dice: 0 }
```

## Layout and storage

- Input pixels are row-major, one byte per pixel. The walk is column-first. Every nonzero byte becomes a foreground pixel. Decoding returns 0 and 1, so multiply by 255 if your display expects full intensity.
- A count list starts with background, even when its length is zero. For the compressed form, the first three counts are stored directly. Starting at index 3, each signed value is the difference from the count two positions earlier. The easiest way to preserve the text representation is to use JSON serialization.
- A COCO library returning Python bytes should decode the counts with ASCII before serializing JSON. A JSON string containing a backslash must be escaped just once by the serializer.
- For an annotation with polygon coordinates, rasterize it first. There is no polygon rasterizer, multi-class decoder or crowd-specific score in this library.
- Bounds return [left, top, width, height] in integer pixels. A foreground run that crosses a column boundary touches both the last and first rows. The resulting box therefore spans the entire height.

## C buffer sizes

Use [the generated header](../runmask.h). Lengths count elements, including the actual used prefix of a previously written result. Provide non-overlapping writable storage.

| Export | Output capacity | Success |
| --- | --- | --- |
| rm_encode | h × w + 1 unsigned 32-bit elements | Count entries written |
| rm_decode | Exactly h × w bytes | 1 |
| rm_compress | At most 7 bytes per count, no trailing null | Bytes written |
| rm_expand | At most min(input bytes, h × w + 1) unsigned 32-bit elements | Counts written |
| rm_bounds | Four unsigned 32-bit elements | 1 |
| rm_area | No output slice | Foreground pixels |
| rm_overlap | Two unsigned 32-bit elements | 1 |

Invalid data or insufficient capacity returns −1. The caller is responsible for valid pointers. See [the C example](../examples/basic.c). The native limit is 2,147,483,646 pixels. The browser adapter has a 128 MiB scratch limit per call.

## Verification

Run `node tests/check.mjs` for the bundled module. After building the native shared library on Linux or Windows, install NumPy and pycocotools in a virtual environment and run `python tests/interop.py`. This independently checks the COCO representation and boxes on 300 generated masks. No external data files are required.
