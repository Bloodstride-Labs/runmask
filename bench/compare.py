"""Reproduce the native comparison. Run from the project root with the built shared library."""
import ctypes as ct
import hashlib
import importlib.metadata
import json
import platform
import random
import statistics
import sys
from pathlib import Path
from time import perf_counter_ns

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
LIB = ROOT / ("runmask" + (".dll" if sys.platform == "win32" else ".so"))
lib = ct.CDLL(str(LIB))
pointer, length, u32 = ct.c_void_p, ct.c_size_t, ct.c_uint32
rng = random.Random(481)
cases = []


def measure(case, functions, check):
    times = {name: [] for name in functions}
    keys = list(functions)
    for step in range(-6, 101):
        rng.shuffle(keys)
        for name in keys:
            fn = functions[name]
            start = perf_counter_ns()
            result = fn()
            elapsed = perf_counter_ns() - start
            check(result)
            del result
            if step >= 0:
                times[name].append(elapsed)
    cases.append(dict(case=case, times_ns=times))
    print(case, {k:round(statistics.median(v)/1000,3) for k,v in times.items()}, "us", flush=True)


def save(deps):
    report = dict(os=platform.platform(), python=platform.python_version(), cpu=platform.processor(),
                  versions={k:importlib.metadata.version(k) for k in deps},
                  binary_sha256=hashlib.sha256(LIB.read_bytes()).hexdigest(), samples=101, warmups=6,
                  shuffle_seed=481, cases=cases)
    (ROOT / "bench/results.json").write_text(json.dumps(report, indent=2)+"\n", encoding="utf8", newline="\n")

import pycocotools.mask as coco
import ultrafast_pycocotools.mask as fast

lib.rm_encode.argtypes = [pointer, length, u32, u32, pointer, length]
lib.rm_overlap.argtypes = [pointer, length, pointer, length, u32, u32, pointer, length]
lib.rm_encode.restype = lib.rm_overlap.restype = ct.c_int32


def encode(a):
    runs = np.empty(a.size + 1, np.uint32)
    n = lib.rm_encode(a.ctypes.data, a.size, *a.shape, runs.ctypes.data, runs.size)
    if n <= 0:
        raise ValueError("encode failed")
    return runs[:n]


def score(a, b, shape):
    counts = np.empty(2, np.uint32)
    code = lib.rm_overlap(a.ctypes.data, a.size, b.ctypes.data, b.size,
                          *shape, counts.ctypes.data, counts.size)
    if code != 1:
        raise ValueError("overlap failed")
    return int(counts[0]) / int(counts[1])


def cases_for(a, b, prepared):
    def ours():
        x, y = encode(a), encode(b)
        return lambda: score(x, y, a.shape)

    def pair(package):
        def pack(x):
            return package.encode(np.asfortranarray(x))
        left, right = pack(a), pack(b)
        return lambda: float(package.iou([left], [right], [0])[0, 0])

    def method(factory):
        return factory() if prepared else lambda: factory()()

    return {"Runmask": method(ours), "pycocotools": method(lambda:pair(coco)),
            "ultrafast-pycocotools": method(lambda:pair(fast)),
            "NumPy": lambda: np.count_nonzero(a & b) / np.count_nonzero(a | b)}


if __name__ == "__main__":
    y, x = np.ogrid[:512, :512]
    for name, source in [("Disk", (x-240)**2 + (y-236)**2 < 121**2),
                         ("Noise", np.random.default_rng(480).integers(0, 2, (512,512)))]:
        a = source.astype(np.uint8)
        b = np.roll(a, (7,13), axis=(0,1))
        truth = np.logical_and(a,b).sum() / np.logical_or(a,b).sum()
        for prepared in (False, True):
            measure(name+(" · prepared" if prepared else " · raw"), cases_for(a,b,prepared),
                    lambda actual: np.testing.assert_allclose(actual, truth, rtol=0, atol=1e-12))
    save(["numpy","pycocotools","ultrafast-pycocotools"])
