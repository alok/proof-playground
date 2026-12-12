"""Fetch and verify the pinned browser artifacts; no downloaded code is run here."""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import json
from pathlib import Path
from urllib.request import urlopen

PIN = "400344e1c1b03683ec6b19da8d9fb6acd6c52040"
BASE = f"https://raw.githubusercontent.com/seo-rii/wasm-llvm/{PIN}/artifacts/"
OUT = Path(__file__).resolve().parents[1] / "web" / "runtime"
COOP = "lean-browser-cooperative/"
INIT = "lean-browser/"
OUT.mkdir(parents=True, exist_ok=True)


def get(prefix, name, digest):
    published = name.removesuffix('.gz') + '.bin' if name.endswith('.gz') else name
    target = OUT / published
    if target.is_file() and sha256(target.read_bytes()).hexdigest() == digest:
        return target
    with urlopen(BASE + prefix + name, timeout=90) as response:
        data = response.read(30_000_001)
    if sha256(data).hexdigest() != digest:
        raise ValueError(f"Bad digest for {name}")
    staging = target.with_suffix(target.suffix + ".tmp")
    staging.write_bytes(data)
    staging.replace(target)
    return target


receipt = json.loads(get(COOP, "producer-receipt.json",
    "2c0df6afd5a0734fb26e3bd30c3635e81fc826a330c25ac1b093abb945002795").read_text())
index = json.loads(get(INIT, "lean-init.index.json",
    "030b375cee435f12f7163c58c16d128340f9e20fa27a77ab646198be61906555").read_text())
# License bytes are kept alongside the runtime for redistribution.
jobs = [(COOP, f, obj["sha256"]) for f,obj in receipt["assets"].items()]
jobs += [(INIT, c["path"], c["sha256"]) for c in index["chunks"]]
jobs.append((INIT, "LICENSE", "8b28515ffffc5c0fe2807d8ae3735b00b324d9b7ce807dd63ff6ac8922fbce7e"))
jobs.append((INIT, "LICENSE.libuv", "16de0c32b265cb7d46a6d3bd614f259dd4d693a5e26b3407b04aae8d73041f0c"))
with ThreadPoolExecutor(max_workers=4) as executor:
    for result in executor.map(lambda job: get(*job), jobs):
        print(f"Verified {result.name}")
