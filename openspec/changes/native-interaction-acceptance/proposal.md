# Native acceptance without per-feature adapters

Refs #566. The feature-tree blind run located and tested a real gap, but a handwritten adapter had to parse a human reporter and be corrected. Enable the existing semantic mapping command to discover supported installed native runners, execute reviewed exact cases, and bind fresh machine-readable passes and observed events without an adapter per feature.

Reuse `capture-interaction --map --isolate`, the case `from` binding and semantic matcher. No new acceptance gate, dependency, arbitrary command discovery or claim about browser visuals. Support declared, installed Vite+ and Vitest first; unknown runtimes remain unsupported.
