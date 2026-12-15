# 26th Blind Test Suite Freeze (`twentysixth-sealed`)

- **File**: `changes.json`
- **Cases**: 60 (`Z001`–`Z060`, 6 balanced groups × 10 cases each)
- **SHA-256**: `65E8FB92474DD24E92A9E45E0D48DDD738C1DF04C2B72E551C79A28AB1A93C20`
- **Validation**:
  - 60 items, unique IDs `Z001`..`Z060`, `inputs.length === 2`
  - Group counts: `同义不变改写` (10), `人物和地点分别改动` (10), `条件与未定` (10), `连续更正` (10), `部分撤回` (10), `跨日或复用` (10)
  - Valid `expected` keys (`before`, `after`, `unchanged`, `companion`, `time`), all non-empty values verified as contiguous substrings of `inputs.join(' ')`, no `companion`/`time` duplicated in `unchanged`, no `forbidden` entry is a substring of active `expected` values.
