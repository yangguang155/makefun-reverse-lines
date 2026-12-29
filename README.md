# makefun-reverse-lines

[![make.fun · u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c](https://make.fun/badge/u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c)
[![rank](https://make.fun/badge/u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c/yangguang155/makefun-reverse-lines/rank.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c)
[![reward](https://make.fun/badge/u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c/yangguang155/makefun-reverse-lines/reward.svg)](https://make.fun/bounty/u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c)

Reverse the lines of a text file, byte-exact: same lines, opposite
order, nothing else touched.

## Run it

```bash
node main.ts input.txt
```

The first command-line argument is the path to the input file
(UTF-8, up to 1,000,000 lines / 64 MiB). The reversed text goes to
stdout. Standard library only, no network.

## Semantics

- Lines are separated by LF (`\n`). A carriage return inside a line
  is line content and is preserved exactly where it sits, so CRLF
  files keep their CRs (now at the end of each reversed line, as in
  the input).
- A trailing LF terminates the last line; it does not create an
  extra empty line. `"a\nb\n"` and `"a\nb"` are both two lines and
  both produce `"b\na\n"`.
- Empty lines are real lines: `"a\n\n"` is `["a", ""]` and produces
  `"\na\n"`; a lone `"\n"` is one empty line and produces `"\n"`.
- Empty input produces empty output — no final LF is invented.
- Otherwise the output joins the reversed lines with single LFs and
  ends with a final LF after the last line.

## Design

All work happens on raw bytes. LF (`0x0A`) never occurs inside a
multi-byte UTF-8 sequence, so byte processing is exact for any
UTF-8 input — and BOM, NUL, CR, and even invalid UTF-8 bytes pass
through unchanged because nothing is ever decoded or re-encoded.

One pass collects line-start offsets into a pre-sized `Uint32Array`;
then a single preallocated output buffer (input size, plus one byte
if the input lacked a trailing LF) is filled by copying line spans
in reverse order. No per-line allocations, no string concatenation.
The offset scan dispatches on sampled line density: a plain byte
scan when lines are short (where `Buffer.indexOf` call overhead
dominates), native memchr via `Buffer.indexOf` when lines are long.
Benchmarks and verification are recorded in [SESSION.md](SESSION.md).

<sub>Entered on [make.fun](https://make.fun/bounty/u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c?utm_source=github&utm_medium=readme&utm_campaign=u-hazel-marten-61-8892-first-to-pass-reverse-the-84196b2c)</sub>
