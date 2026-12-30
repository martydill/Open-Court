// Long tests start first. Each runner gets the next file when it has the least work so far.
import { readdirSync, readFileSync } from 'node:fs';
import { relative, sep } from 'node:path';
import { run } from 'node:test';
import { tap } from 'node:test/reporters';

export function split(files, seconds, count) {
  if (!Number.isInteger(count) || count < 1 || count > files.length) throw new Error('Invalid shard count');
  const shards = Array.from({ length: count }, () => ({ files: [], seconds: 0 }));
  const duration = file => seconds[file] ?? 1;
  for (const file of [...files].sort((a, b) => duration(b) - duration(a) || a.localeCompare(b, 'en'))) {
    const next = shards.reduce((a, b) => a.seconds <= b.seconds ? a : b);
    next.files.push(file);
    next.seconds += duration(file);
  }
  return shards;
}

if (process.argv[1] === import.meta.filename) {
  const [part, count] = process.argv.slice(2).map(Number);
  const files = readdirSync('test', { recursive: true }).filter(f => f.endsWith('.test.js')).map(f => 'test/' + f.split(sep).join('/'));
  const seconds = JSON.parse(readFileSync(new URL('./test-seconds.json', import.meta.url)));
  const shard = split(files, seconds, count)[part - 1];
  if (!shard) throw new Error('Expected a shard number and count, e.g. node scripts/test-shards.js 1 3');

  // The CLI sorts filenames alphabetically. Passing files to run() preserves the order above.
  const tests = run({ files: shard.files, concurrency: 2 });
  tests.on('test:fail', ({ todo }) => { if (!todo) process.exitCode = 1; });
  tests.on('test:summary', ({ file, duration_ms, success }) => {
    if (!success) process.exitCode = 1;
    if (file) console.error('Test timing', relative(process.cwd(), file), (duration_ms / 1000).toFixed(2));
  });
  tests.compose(tap).pipe(process.stdout);
}
