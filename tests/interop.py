"""Optional independent check against pycocotools with the local C ABI."""
import ctypes as ct
from pathlib import Path
import sys
import numpy as np
import pycocotools.mask as coco

lib = ct.CDLL(str(Path(__file__).resolve().parents[1] / ("runmask.dll" if sys.platform == "win32" else "runmask.so")))
p, size, u = ct.c_void_p, ct.c_size_t, ct.c_uint32
for method in (lib.rm_encode, lib.rm_expand, lib.rm_compress, lib.rm_decode, lib.rm_bounds):
    method.argtypes = [p, size, u, u, p, size]
    method.restype = ct.c_int32

rng = np.random.default_rng(4822)
for k in range(300):
    h, w = map(int, rng.integers(1, 140, 2))
    mask = (rng.random((h,w)) < [0, 1, .005, .5, .95][k % 5]).astype(np.uint8)
    ref = coco.encode(np.asfortranarray(mask))
    counts = np.empty(mask.size + 1, np.uint32)
    n = lib.rm_encode(mask.ctypes.data, mask.size, h, w, counts.ctypes.data, counts.size)
    assert n > 0
    buf = np.empty(n * 7, np.uint8)
    length = lib.rm_compress(counts.ctypes.data, n, h, w, buf.ctypes.data, buf.size)
    assert length > 0 and buf[:length].tobytes() == ref["counts"]
    other = np.empty_like(counts)
    assert lib.rm_expand(ref["counts"], length, h, w, other.ctypes.data, other.size) == n
    np.testing.assert_array_equal(other[:n], counts[:n])
    box = np.zeros(4, np.uint32)
    assert lib.rm_bounds(counts.ctypes.data, n, h, w, box.ctypes.data, 4) == 1
    np.testing.assert_array_equal(box, coco.toBbox(ref))
print("300 compressed COCO strings, expanded runs and bounding boxes matched")
