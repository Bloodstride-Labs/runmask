# Contributing to Runmask

Pick a [good first issue](https://github.com/Bloodstride-Labs/runmask/labels/good%20first%20issue). Check the latest comments and describe your plan before starting. Questions and sample inputs are welcome in [Discussions](https://github.com/Bloodstride-Labs/runmask/discussions).

1. Fork the repository and branch from `main`. Keep the change focused on one behavior.
2. For the demo, run `python -m http.server 8000 --bind 127.0.0.1 --directory web` and open <http://127.0.0.1:8000/>. Use a keyboard and try a narrow viewport.
3. Run `node tests/check.mjs` with Node 22+ to test the checked-in WebAssembly. Synthetic examples keep reports reproducible and avoid sharing private data.
4. For a kernel change, add a test under `native/`, follow the [build steps](README.md#build-from-source), regenerate the header and WebAssembly, and rerun the tests. Keep the algorithm in Blood.
5. Link the issue in the PR. Include commands and results, and explain any checks you could not run. For performance work include the machine, workload, raw samples and a correctness check.

For a possible vulnerability, use GitHub's private vulnerability reporting option if enabled. Otherwise contact the maintainer privately through [their profile](https://github.com/harshitgupta31415) before posting technical details.

## Pull request requirements

Use the [PR template](.github/pull_request_template.md) and include verification results. All authors except harshitgupta31415 must declare AI use. If assisted, list the model names on a separate `Model:` line, describe their role and explain how you checked the result. Read the [submission rules](AGENTS.md#pull-requests).

Everyone who uses AI to write or edit any part of the code, PR title or PR description must star the target repository before submitting, even for a single line or a small wording change. You should also [follow Bloodstride Labs](https://github.com/Bloodstride-Labs) and [star the organization’s other repositories](https://github.com/Bloodstride-Labs?tab=repositories).
