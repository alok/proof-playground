# Lean in the Browser

[Open the playground](https://alok.blog/proof-playground/) · [Run the parity suite](https://alok.blog/proof-playground/parity.html)

Run the actual Lean 4.34.1 elaborator, kernel and interpreter in a browser worker. No Lean server receives your source. Use **Check file** for theorems and commands such as `#eval`, or **Run main** for an `IO` program.

The playground is not the novel part: the goal is to make browser Lean testable. The parity page runs the same fixtures in the actual browser and compares them to the official native release at Lean commit `5045d0056413266e57c625dcd7c365b10e377c52`. It checks independent expected outcomes as well as differential agreement: a matching failure is not a pass unless the fixture was meant to fail. For diagnostics, only fixture paths and platform line endings are normalized; the position, severity, message and stream remain part of the comparison.

## First result

Chromium 149.0.7827.0 matched official x86_64 Linux Lean on 21/21 fixtures, including three expected errors, an explicit program exit code of 7, a warning, Unicode output and eight wider-than-64-bit division/remainder cases. The playground program also returned `sum = 15` at a 390 px viewport.

## Reproduce

- `npm ci` (Node 22+; Python 3 for the local static server). Then run `python3 scripts/fetch-runtime.py`.
- `npm run serve`, then open <http://localhost:8124/> or the parity page linked there.
- `npm test` runs the parity page and a phone-width UI smoke test in Chromium. Supply `CHROMIUM=/path/to/chrome` outside Linux or to select a different browser. `SITE_URL=https://…/` tests an existing deployment.
- `LEAN=/path/to/lean npm run baseline` regenerates the reference from [official native Lean 4.34.1](https://github.com/leanprover/lean4/releases/tag/v4.34.1). Review an existing baseline diff; never refresh the oracle just to turn a failure green.

## Scope and provenance

- The pinned upstream [wasm-llvm cooperative Lean build](https://github.com/seo-rii/wasm-llvm/tree/400344e1c1b03683ec6b19da8d9fb6acd6c52040/producer/lean-browser) by seo-rii supplies the compiler and wasm32 Init library. This project is a consumer, not an independent compiler port or rebuild. Runtime inputs are content-verified. The setup script downloads them from the pinned public commit; the deployed browser downloads them from its own origin. See [upstream notices](https://github.com/seo-rii/wasm-llvm/tree/400344e1c1b03683ec6b19da8d9fb6acd6c52040/artifacts/lean-browser). App/harness source is MIT; the upstream Lean and libuv artifacts retain their own Apache-2.0 and MIT licenses.
- Init only. No Mathlib, Lake, LSP or editor infoview. Roughly 137 MiB of first-use network downloads and substantially more browser memory; a browser with Wasm JSPI (such as recent desktop Chromium) is required. No threaded WASM or cross-origin isolation needed for this build. Safari/iOS have not been qualified.
- Fixture parity does not establish full semantic equivalence or a security guarantee. Don't treat a successful check containing `sorry` as a complete proof; Lean emits a warning.
