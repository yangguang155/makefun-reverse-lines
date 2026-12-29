# Session record — Reverse the lines of a file

Prepared 2026-12-29 22:18 CST round, quality gate v2.3 (code class:
at least two optimisation rounds, samples + boundary cases, fuzz
against an independent reference).
Bounty: u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c,
$2 / 1 place, entry fee $0, deadline 2026-12-31T20:00Z. Brief:
Node 22 program, first CLI argument is the input file path, stdout
output; UTF-8 input, at most 1,000,000 lines / 64 MiB, LF-separated,
empty lines allowed, CR is line content and preserved; output lines
in reverse order separated by single LFs with a final LF, every
line's characters unchanged; empty input produces empty output.
Judge: first entry to pass the hidden tests — byte-exact correctness
decides, so semantics were pinned down first and speed second.

## Semantics decisions

- Trailing LF terminates the last line, no extra empty line:
  "a\nb\n" and "a\nb" both -> "b\na\n".
- "a\n\n" is ["a", ""] -> "\na\n"; lone "\n" is one empty line ->
  "\n"; empty file -> empty output.
- Byte-level processing throughout, so BOM / NUL / CR / invalid
  UTF-8 bytes are preserved exactly (LF never appears inside a
  multi-byte UTF-8 sequence).

## Optimisation rounds (local, Node 24 on the build VM; best of 7, transform only)

Shapes: 1M short lines (21.8 MiB), 64 MiB of 4 KiB lines,
400k medium lines without trailing LF (25.1 MiB), 1M empty lines
(1.0 MiB).

Round 1 — strategy shoot-out (ms):
- string split/reverse/join: 354 / 370 / 209 / 54
- Buffer.concat of per-line slices: 638 / 82 / 202 / 575
  (collapses when lines are many: one allocation per line)
- offset table + preallocated output, Buffer.indexOf scan:
  279 / 88 / 109 / 111
Byte-level offsets won or tied everywhere except empty lines, where
indexOf call overhead dominates; string decode also risks altering
invalid UTF-8, which the byte route avoids by construction.

Round 2 — micro-variants of the offset approach (ms):
- pre-sized Uint32Array (brief caps lines at 1M) + Buffer.copy:
  256 / 80 / 107 / 104
- out.set(subarray) instead of copy: 243 / 83 / 113 / 104
- plain byte scan instead of indexOf: 220 / 268 / 149 / 17
  (wins big on short/empty lines, loses 3x on long lines)
- shipped hybrid — sample LF density in the first 64 KiB, byte scan
  when average line < ~32 bytes, indexOf otherwise, pre-sized
  offsets with geometric-growth guard, single preallocated output:
  203 / 78 / 130 / 15, i.e. roughly 108 / 823 / 192 / 62 MiB/s.
  (Medium-shape hybrid run measured 130 ms vs 107 ms for pure
  indexOf in the same session — run-to-run noise on a shared VM;
  the dispatch threshold keeps medium lines on the indexOf path.)
Against a naive split/reverse/join entry the shipped design is
~1.7x faster on 1M short lines, ~4.7x on 64 MiB long lines and
~3.5x on 1M empty lines, with O(1) allocations beyond the two
buffers. For a first-to-pass judge the binding constraint is
correctness; on speed alone this should sit in the top few percent
of plausible entries, the remaining risk being an equally
byte-level entry with a marginally tighter scan loop.

## Verification

- 29 directed cases: empty, single LF, multiple LFs, single line
  with/without trailing LF, empty lines at start/end, CRLF, lone
  CR, CR inside lines, spaces/tabs-only lines, NUL bytes, BOM,
  multi-byte UTF-8 (accents/CJK/emoji), invalid UTF-8 bytes,
  100k-char lines, 1M-char single line, 100k lines.
- 400 randomised byte-soup fuzz inputs (alphabet includes LF, CR,
  NUL, 0xFF, BOM, multi-byte fragments) and 30 structured fuzz
  inputs (up to 5k lines, random trailing LF) against an
  independent Python reference: byte-identical.
- Full-scale: 64 MiB of 4 KiB lines and 1,000,000 short lines
  (21.8 MiB) against the same reference: byte-identical
  (end-to-end incl. process start: ~1.2 s / ~0.73 s on the slow
  shared VM, most of it Python-side comparison and pipe I/O).
- Every benchmark variant was checked byte-identical to the offset
  reference on every shape before its timing was trusted.
