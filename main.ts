// Reverse the lines of a file, byte-exact.
//
// Semantics (derived from the brief):
// - Lines are separated by LF (0x0A). CR is ordinary line content
//   and is preserved where it sits inside a line.
// - A trailing LF terminates the last line; it does not add an extra
//   empty line. So "a\nb\n" and "a\nb" are both two lines and both
//   produce "b\na\n". "a\n\n" is lines ["a", ""] -> "\na\n".
//   A lone "\n" is one empty line -> "\n".
// - Empty input produces empty output (no final LF invented).
// - Otherwise output is the lines reversed, joined by single LFs,
//   with a final LF after the last output line.
// - Everything is done on raw bytes: LF never occurs inside a
//   multi-byte UTF-8 sequence, so BOM, NUL, CR and even invalid
//   UTF-8 bytes pass through unchanged.
//
// Performance (two optimisation rounds, numbers in SESSION.md):
// one pass collecting line-start offsets into a pre-sized
// Uint32Array, then a single preallocated output buffer filled by
// copying line spans in reverse order. No string decode, no per-line
// allocations, no concatenation chains. The offset scan dispatches
// on sampled line density: a plain byte scan wins when lines are
// short (indexOf call overhead dominates), native Buffer.indexOf
// (memchr) wins when lines are long.
import { readFileSync, writeSync } from "node:fs";

const buf: Buffer = readFileSync(process.argv[2]);
const n = buf.length;
if (n === 0) process.exit(0);

const hasTrailingLf = buf[n - 1] === 0x0a;
const bodyEnd = hasTrailingLf ? n - 1 : n;

// Brief caps input at 1,000,000 lines; pre-size for that, but still
// grow geometrically if a larger file ever shows up.
let starts = new Uint32Array(Math.min(1000001, n + 1));
let count = 0;
const grow = (): void => {
  const bigger = new Uint32Array(starts.length * 2);
  bigger.set(starts);
  starts = bigger;
};

const sampleEnd = Math.min(bodyEnd, 65536);
let sampleLf = 0;
for (let i = 0; i < sampleEnd; i++) if (buf[i] === 0x0a) sampleLf++;

if (sampleEnd > 0 && sampleLf * 32 > sampleEnd) {
  // Short lines: byte scan.
  starts[count++] = 0;
  for (let i = 0; i < bodyEnd; i++) {
    if (buf[i] === 0x0a) {
      if (count === starts.length) grow();
      starts[count++] = i + 1;
    }
  }
} else {
  // Long lines: native memchr via Buffer.indexOf.
  let pos = 0;
  for (;;) {
    if (count === starts.length) grow();
    starts[count++] = pos;
    const lf = buf.indexOf(0x0a, pos);
    if (lf === -1 || lf >= bodyEnd) break;
    pos = lf + 1;
  }
}

// Output size: same bytes, plus a final LF if the input lacked one.
const out = Buffer.allocUnsafe(hasTrailingLf ? n : n + 1);
let w = 0;
for (let i = count - 1; i >= 0; i--) {
  const start = starts[i];
  const end = i + 1 < count ? starts[i + 1] - 1 : bodyEnd;
  if (end > start) {
    buf.copy(out, w, start, end);
    w += end - start;
  }
  out[w++] = 0x0a;
}

let written = 0;
while (written < w) {
  written += writeSync(1, out, written, w - written);
}
