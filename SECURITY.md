# Reporting a problem privately

Contact [the maintainer](https://github.com/harshitgupta31415) using the contact address on the GitHub profile. Include the affected Runmask revision, Blood version, OS and a minimal synthetic example. Keep private annotations, credentials and sensitive reports out of public issues.

## Native boundary

Runmask uses Blood 0.0.25. All eleven names in [the manifest](native/package.blood) are **exports** implemented in [the Blood source](native/lib.blood). No external native implementation is imported. Native callers use the generated [C header](runmask.h). Pass live, correctly aligned buffers with element counts and disjoint output storage.

## Browser artifact

The checked-in [WebAssembly module](web/runmask.wasm) lets the browser, Node examples and offline package run without installing a compiler. It is built from the same source. The verification workflow checks the header and the artifact and runs the suite against the bundled and rebuilt modules. The offline check below rejects a changed digest, unexpected imports, or a mismatch between the declared and exported kernel names.

~~~sh
node tests/verify-artifact.mjs
~~~

See the [build instructions](README.md#build-from-source) to rebuild locally. The binary digest identifies an artifact. It does not replace review of source changes or serve as a signature.
