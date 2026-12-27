"""Build the Markdown and browser tables from one set of checked-in raw timings."""
import json, math, statistics
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
# Support arbitrary checkout directory names.
TITLE = "Runmask"
SLUG = TITLE.lower()
TEXT = """IoU for two 512 × 512 masks with a shifted disk or seeded noise. Raw includes encoding both row-major masks. Prepared reuses the encoded pair. Runmask uses uncompressed counts, while pycocotools and the Rust ultrafast-pycocotools library use their own compressed format. NumPy keeps dense masks in both cases. NumPy led the raw and noisy cases. The Rust library led on the prepared disk."""
DEPENDENCIES = "numpy==2.5.5 pycocotools==2.0.11 ultrafast-pycocotools==0.1.20"
raw = json.loads((ROOT/"bench/results.json").read_text())
assert raw["samples"] == 101 and len(raw["cases"]) == 4
columns = list(raw["cases"][0]["times_ns"])
assert columns == ["Runmask","pycocotools","ultrafast-pycocotools","NumPy"]
table = "| Workload | " + " | ".join(columns) + " |\n|---|" + "---:|"*len(columns) + "\n"
rows = ""
for case in raw["cases"]:
    assert list(case["times_ns"]) == columns
    values = []
    for name in columns:
        times = sorted(case["times_ns"][name])
        assert len(times) == raw["samples"] and times[0] > 0
        values.append((statistics.median(times)/1000,times[math.ceil(.95*len(times))-1]/1000))
    label = case["case"]
    cells = [f"{m:,.1f} / {tail:,.1f}" for m,tail in values]
    table += "| "+label+" | "+" | ".join(cells)+" |\n"
    best = min(m for m,_ in values)
    rows += f'<tr><th scope="row">{label}</th>'
    for (m,tail),cell in zip(values,cells):
        css = ' class="best"' if m == best else ''
        rows += f'<td{css}>{cell}</td>'
    rows += '</tr>\n'
sources = "https://github.com/Bloodstride-Labs/"+SLUG+"/tree/main/bench"
machine = "Intel Core i5-13420H · Windows 11 · Python "+raw["python"]+" · "+' · '.join(
    name+' '+version for name,version in raw["versions"].items())
md = f"""## Competitor comparison

Median / p95 in microseconds. Lower is better. {machine}.

{table}
{TEXT}

Each method ran six warmups and 101 timed calls in shuffled order. The driver checks each
result after timing. Measurements include Python calls and output allocation. The host
was shared and the figures are workload-specific. The browser demo uses WebAssembly.
The comparison uses native code via Python.

[Raw timings](bench/results.json) · [Runner](bench/compare.py)

After the native build, install the comparison dependencies with `python -m pip install {DEPENDENCIES}`.
Run `python bench/compare.py` and `python bench/report.py` from the repository root to regenerate both tables.
"""
html = f"""<section class="bench" id="benchmarks" aria-labelledby="bench-heading">
    <h2 id="bench-heading">Competitor comparison</h2>
    <p>Median / p95 in microseconds. The lowest median in each row is highlighted.</p>
    <div class="scroll" role="region" tabindex="0" aria-label="Native results in microseconds">
      <table><thead><tr><th scope="col">Workload</th>{''.join('<th scope="col">'+name+'</th>' for name in columns)}</tr></thead>
      <tbody>{rows}</tbody></table>
    </div>
    <p>{TEXT}</p>
    <p class="meta">{machine}. Native calls via Python, 101 samples per method. Includes allocation. The interactive demo above uses WebAssembly.</p>
    <a href="{sources}">Method and raw samples ↗</a>
  </section>"""
def replace(file, start, end, text):
    path = ROOT/file
    s = path.read_text(encoding="utf8")
    a,b = s.index(start)+len(start),s.index(end)
    assert b >= a
    path.write_text(s[:a]+"\n"+text.rstrip()+"\n"+s[b:], encoding="utf8", newline="\n")
replace("README.md","<!-- comparisons -->","<!-- /comparisons -->",md)
replace("web/index.html","<!-- comparisons -->","<!-- /comparisons -->",html)
