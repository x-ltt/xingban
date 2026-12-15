import { readFileSync, existsSync, statSync } from 'node:fs'
import { dirname, join, resolve, relative, isAbsolute, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const here = dirname(fileURLToPath(import.meta.url))
const entries = JSON.parse(readFileSync(join(here, 'evidence-map.json'), 'utf8'))
const expected = Array.from({ length: 48 }, (_, i) => 'T' + String(i + 1).padStart(2, '0'))
assert.deepEqual(Object.keys(entries).sort(), expected)
const missing = []
let count = 0
for (const id of expected) {
  const row = entries[id]
  assert.ok(row.note?.trim() && Array.isArray(row.evidence) && row.evidence.length, id)
  for (const name of row.evidence) {
    const target = resolve(here, 'evidence', name)
    const rel = relative(resolve(here, '..'), target)
    assert.ok(rel && !rel.startsWith('..' + sep) && rel !== '..' && !isAbsolute(rel), id)
    count++
    if (!existsSync(target) || !statSync(target).isFile() || !statSync(target).size) missing.push([id, name])
  }
}
console.log({ cases: expected.length, references: count, missing: missing.length })
if (missing.length) {
  console.error(missing.slice(0, 6))
  process.exitCode = 1
}
