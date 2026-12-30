<img src="web/mark.svg" width="66" alt="">

# Runmask

Read COCO segmentation masks, convert between pixels and runs, and measure area, bounding boxes and overlap.

[![Verify](https://github.com/Bloodstride-Labs/runmask/actions/workflows/verify.yml/badge.svg)](https://github.com/Bloodstride-Labs/runmask/actions/workflows/verify.yml)
[![GitHub stars](https://img.shields.io/github/stars/Bloodstride-Labs/runmask?style=flat&label=Star%20on%20GitHub&color=ef4b37)](https://github.com/Bloodstride-Labs/runmask)

[Interactive demo](https://runmask.vercel.app/) · [Getting involved](CONTRIBUTING.md) · [Kernel](native/lib.blood) · [C header](runmask.h)

[COCO format guide](docs/COCO.md) · [Decode JSON interactively](https://runmask.vercel.app/#codec) · [C example](examples/basic.c)

**Try it offline** · [Place a cropped detection on a canvas](examples/first-run.mjs) · [Find an open starter task](https://github.com/Bloodstride-Labs/runmask/issues?q=is%3Aissue+is%3Aopen+no%3Aassignee+-linked%3Apr+label%3A%22good+first+issue%22)

Paste a small mask at an offset and recover it without changing its area. From this checkout with Node.js 22+, run `node examples/first-run.mjs`. Expect `3 foreground pixels`.

**[Open the workbench · Audit segmentation quality](https://runmask.vercel.app/workbench/)**

Find the weakest mask pairs and compare pixel-weighted overlap with per-image scores. Export the full audit, including pairs with no foreground. Use a JSON array with a unique id, size [height, width], reference and prediction. Counts can be COCO strings or arrays. Empty pairs are excluded from the mean. Limit 1 MiB.

For a local preview, run `python -m http.server 8000 --bind 127.0.0.1 --directory web` from this checkout and open [the local workbench](http://127.0.0.1:8000/workbench/). Run `node tests/workbench.mjs` to exercise the sample and error cases.

## Audit COCO runs and compare prediction masks by image

Compare matching binary annotations without decoding full bitmaps. Report area, bounds, intersection, union, IoU and Dice for each named pair. Accept compressed COCO strings or explicit run arrays.

~~~sh
node tools/audit.mjs examples/input.json
~~~

Run from the repository root with Node.js 22 or newer. The result goes to standard output. Redirect it to a new file to use it in another tool. The command accepts regular files up to 8 MiB. Supply up to 10,000 pairs with a unique string id, size [height,width], reference and prediction counts in COCO column order. Each mask may contain up to eight million pixels. Two empty masks produce null scores. Malformed records stop the report.

Import the named function `run` from `./tools/audit.mjs` for programmatic use. See [the workflow tests](tests/workflow.mjs) for input and output examples.

## Try it

[Download the source](https://github.com/Bloodstride-Labs/runmask/archive/refs/heads/main.zip) or clone the repository. The WebAssembly build comes with a dependency-free JavaScript adapter. Both the native library and WebAssembly use the same Blood kernel.

```sh
git clone https://github.com/Bloodstride-Labs/runmask.git
cd runmask
node tests/check.mjs
python -m http.server 8000 --bind 127.0.0.1 --directory web
```

Use Node 22+ for the tests. For the demo, visit <http://127.0.0.1:8000/>. The browser runs the example locally. No camera or image upload is required.

## Node example

Save as `example.mjs` in the repository root and run `node example.mjs`.

```js
import { readFile } from 'node:fs/promises'
import { createRunmask } from './web/runmask.mjs'

const lib = await createRunmask(await readFile('./web/runmask.wasm'))
const a = lib.encode(Uint8Array.of(1,0,0, 1,1,0), 2, 3)
const b = Uint32Array.of(1, 2, 3)
console.log([...a])                   // [0, 2, 1, 1, 2]
console.log(lib.area(a, 2, 3))        // 3
console.log([...lib.decode(a, 2, 3)]) // [1, 0, 0, 1, 1, 0]
console.log([...lib.overlap(a, b, 2, 3)]) // [1, 4]
```

In a browser, import the adapter from the served `web` directory and call `await createRunmask()`. This loads the adjacent module. Each result owns its storage. Invalid arguments throw. Each call has a 128 MiB scratch limit in the adapter, including both inputs and output.

## Column-first scan

The scan is column-first. For the asymmetric mask below (height 2, width 3), the walk visits each column top to bottom before moving right:

```text
mask (rows):    1 0 0
                1 1 0
column walk:    1, 1, 0, 1, 0, 0
counts:         [0, 2, 1, 1, 2]
```

The counts alternate background/foreground starting with background, so they read as 0 background, 2 foreground, 1 background, 1 foreground, then 2 background.

If you flip every pixel, the walk becomes `0, 0, 1, 0, 1, 1`. It starts in the background, so the first count is now 2. Run this after the Node example.

```js
const inverted = Uint8Array.of(0,1,1, 0,0,1)
const runs = lib.encode(inverted, 2, 3)
console.log([...runs]) // [2, 1, 1, 2]
console.log([...lib.decode(runs, 2, 3)]) // [0, 1, 1, 0, 0, 1]
```

## Compressed annotations and boxes

Use the same `lib` as in the Node example. A compressed string represents runs, not pixel bytes.

```js
const annotation = {size:[2,3], counts:'021O1'}
const [height,width] = annotation.size
const expanded = lib.expand(annotation.counts,height,width)
console.log([...lib.bounds(expanded,height,width)]) // [0, 0, 2, 2]
console.log(lib.compress(expanded,height,width))   // 021O1
```

The [format guide](docs/COCO.md) covers byte order, capacity checks, JSON escaping and troubleshooting. For an all-background mask, bounds returns four zeros.

## Contract

- The input is a contiguous row-major byte array of shape (height, width). Zero is background and every other value is foreground. The run walk goes **down each column** before moving right. Counts alternate starting with background. Only the initial count may be zero. Counts must sum exactly to the number of pixels.
- `encode(mask, height, width)` returns a Uint32Array. `decode(counts, height, width)` returns a Uint8Array with values 0 or 1. `area` returns the number of foreground pixels.
- `overlap(a, b, height, width)` returns [intersection, union]. Divide these counts for IoU when the union is nonzero. Two empty masks give [0, 0], leaving the empty-set convention to the caller. Cost is linear in the total run count with constant kernel scratch space.
- Both dimensions must be positive. The limit is 2,147,483,646 pixels. Polygons and multi-class label maps are outside this interface. Highly fragmented masks may take more space as counts than as raw pixels.
- For C, allocate at least height × width + 1 uint32 elements for `rm_encode`. Pass only the returned prefix to the other functions. `rm_decode` requires exactly height × width bytes. `rm_overlap` requires two uint32 elements. The encode and area exports return a count. Decode and overlap return 1 on success. Invalid inputs return −1 before output is written.

## Build from source

[Native exports, WebAssembly provenance and private reporting](SECURITY.md) · Run `node tests/verify-artifact.mjs` to verify the bundled kernel before use.

Use [Blood 0.0.25](https://github.com/anomalyco/blood/releases/tag/v0.0.25), Clang 16+ and LLVM's wasm-ld on PATH. The compiler is pre-alpha. Use an x86-64-v3 capable build host. On Windows install Visual Studio C++ Build Tools, the Windows SDK and lld-link. Use the C example as a native integration check.

```sh
cd native
blood check
blood lint
blood test
blood build runmask --emit cdylib --opt 3 --emit-header ../runmask.h -o ../runmask.so
blood build runmask --emit cdylib --opt 3 --target wasm32-unknown-unknown -o ../web/runmask.wasm
cd ..
clang -I. examples/basic.c ./runmask.so -o basic
LD_LIBRARY_PATH="$PWD" ./basic
node tests/check.mjs
```

On Windows, replace the shared library output suffix with `.dll`, link with `clang -I. examples/basic.c runmask.lib -o basic.exe` and run `.\basic.exe`. C slice lengths count elements. Use distinct, non-overlapping output buffers and follow the generated header's aliasing contract.

[MIT license](LICENSE) · [Bloodstride Labs](https://github.com/Bloodstride-Labs)

## Install a local release candidate

Use Node.js 22+ and npm. From this checkout run `npm pack --ignore-scripts`. In a separate project install the resulting file with `npm install --offline --ignore-scripts /path/to/package.tgz`, replacing the path with the printed tarball name. The package is marked private to prevent accidental publication. No registry release is implied.

~~~js
import {load} from '@bloodstride-labs/runmask'
const api = await load()
console.log(Object.keys(api))
~~~

The workflow subpath exports run for the file workflow. Use `python tests/package_check.py` for a clean offline installation and consumer check.

## Dataset audit

Import summarize from tools/audit.mjs or the package workflow subpath. Pass one uniquely identified pair per image and category. Use a string category, or omit it to group the pair under uncategorized. An omitted prediction is background. Two empty masks contribute no IoU score. The result contains every row, per-category counts and totals. Micro IoU divides summed intersections by summed unions. Macro IoU averages nonempty pair scores. An all-empty category reports null for both.

## Match instance masks by category

Import matchObjects from tools/audit.mjs or the workflow export. Pass a list of images such as `[{id:1,size:[2,2],references:[{id:4,category:'car',counts:[0,1,3]}],predictions:[]}]`. Counts may be compressed COCO strings or ordinary arrays. IDs must be unique per side and image. Results contain matches and both sets of unmatched IDs.

The Blood kernel computes IoU within a category. Greedy matching prefers higher IoU, then original reference and prediction order. The default threshold is inclusive at 0.5. Empty unions never match. The default limit is 100,000 comparisons per call. This assignment rule does not calculate COCO average precision.

## Combine compressed regions

Use `api.combine(a,b,height,width,'union')` with canonical Uint32Array runs. Operations are union, intersection, difference (left minus right), and xor. Use expand first for compressed COCO strings. The Blood kernel walks the two run streams directly, including the optional initial zero run, and coalesces adjacent spans. Native rm_combine takes modes 0–3 in that order. Zero destination capacity measures the required run count. Invalid runs return −1 and a short output returns −2 before any write.

## Diagnose segmentation errors

Call `api.confusion(reference,prediction,height,width)` for TP, FP, FN, TN, precision, recall, specificity, accuracy, F1 and IoU. Undefined ratios are null. An empty reference and prediction have accuracy one and undefined IoU. Call `api.errors(reference,prediction,height,width)` to get canonical run streams for the false positives and false negatives. Both operations use the native Blood run kernels without expanding images.

## Crop a mask without allocating an image

`api.crop(runs,h,w,left,top,width,height)` returns canonical COCO runs for a nonempty rectangle entirely inside the original mask. Coordinates are zero-based and the right and bottom edges are excluded. Pass compressed strings through expand first. The Blood kernel transforms cumulative run boundaries into the cropped coordinate system and joins adjacent runs. Its work scales with input runs, even for large uniform images. Native rm_crop measures the output for zero capacity and rejects invalid input or a short destination before writing. Use separate input and output buffers.

## Restore a cropped detection to a larger frame

Call `api.paste(runs,h,w,left,top,canvasHeight,canvasWidth)` for a new zero-background canvas. Coordinates are integral and the source rectangle must fit completely. The output uses canonical COCO column order. Use combine with union to overlay the result on an existing frame. Blood visits source runs and splits foreground spans only at padded column boundaries. Native rm_paste returns the required length for zero output capacity and leaves undersized buffers untouched.

## Compare detections in different parts of an image

Use local COCO counts and place each detection at its top-left pixel. No full-size canvas is allocated. For each pair the result contains the integer intersection followed by the union.

~~~js
import {load} from './node.mjs'
const masks = await load()
const a = {counts: Uint32Array.of(0,4), height:2, width:2, x:0, y:0}
const b = {...a, x:1, y:1}
const c = {...a, x:2}
console.log([...masks.offsetBatch([[a,b], [a,c]], 4, 4)]) // [1, 7, 0, 8]
~~~

The last arguments are canvas height and width. All masks must fit completely within that canvas. Expand compressed strings first. Counts are column-major, start with background and may have a zero only in the first position. Two empty foregrounds return zero for both counts. The caller decides how to interpret a zero union.

The JavaScript adapter packs up to 100,000 pairs and 16,777,216 run counts per call. The Blood kernel projects each run boundary into the common rectangle and walks the resulting streams together. Its time is linear in the run count, and its additional scratch space is constant.

For the C interface, concatenate counts in pair order, left then right. Supply five uint32 fields per mask in the same order (height, width, x, y, count length). The final output must be a separate array with two uint32 slots per pair. The function rm_offset_batch returns the pair count, −1 for invalid data or −2 for insufficient capacity. It validates the full batch before writing. See the [C example](examples/basic.c).
