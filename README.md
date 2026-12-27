<img src="web/mark.svg" width="66" alt="">

# Runmask

Encode binary segmentation masks as **uncompressed COCO-style run lengths**. Decode them, count foreground pixels or compute exact intersection and union sizes without expanding either mask.

[![Verify](https://github.com/Bloodstride-Labs/runmask/actions/workflows/verify.yml/badge.svg)](https://github.com/Bloodstride-Labs/runmask/actions/workflows/verify.yml)
[![GitHub stars](https://img.shields.io/github/stars/Bloodstride-Labs/runmask?style=flat&label=Star%20on%20GitHub&color=ef4b37)](https://github.com/Bloodstride-Labs/runmask)

[Interactive demo](https://bloodstride-labs.vercel.app/runmask) · [Getting involved](CONTRIBUTING.md) · [Kernel](native/lib.blood) · [C header](runmask.h)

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

## Contract

- The input is a contiguous row-major byte array of shape (height, width). Zero is background and every other value is foreground. The run walk goes **down each column** before moving right. Counts alternate starting with background. Only the initial count may be zero. Counts must sum exactly to the number of pixels.
- `encode(mask, height, width)` returns a Uint32Array. `decode(counts, height, width)` returns a Uint8Array with values 0 or 1. `area` returns the number of foreground pixels.
- `overlap(a, b, height, width)` returns [intersection, union]. Divide these counts for IoU when the union is nonzero. Two empty masks give [0, 0], leaving the empty-set convention to the caller. Cost is linear in the total run count with constant kernel scratch space.
- Both dimensions must be positive. The limit is 2,147,483,646 pixels. Compressed COCO strings, polygons and multi-class label maps are outside this interface. Highly fragmented masks may take more space as counts than as raw pixels.
- For C, allocate at least height × width + 1 uint32 elements for `rm_encode`. Pass only the returned prefix to the other functions. `rm_decode` requires exactly height × width bytes. `rm_overlap` requires two uint32 elements. The encode and area exports return a count. Decode and overlap return 1 on success. Invalid inputs return −1 before output is written.

## Build from source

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

## Measurement

Run `node tests/bench.mjs`. It prints host details, raw samples, median and p95 in milliseconds for encoding a 512 × 512 checkerboard, decoding and comparing a stream with itself. The 51 timed calls per case include adapter copies and allocation. Initialization, input generation and ten warmups are excluded. Compare like workloads on the same host. These figures describe the local setup only.

[MIT license](LICENSE) · [Bloodstride Labs](https://github.com/Bloodstride-Labs)


## Column-first scan

The scan is column-first. For the asymmetric mask below (height 2, width 3), the walk visits each column top to bottom before moving right:

```text
mask (rows):    1 0 0
                1 1 0
column walk:    1, 1, 0, 1, 0, 0
counts:         [0, 2, 1, 1, 2]
```

The counts alternate background/foreground starting with background, so they read as 0 background, 2 foreground, 1 background, 1 foreground, then 2 background.
