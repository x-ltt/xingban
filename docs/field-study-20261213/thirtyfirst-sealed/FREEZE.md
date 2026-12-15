# Thirty-First Sealed Blind Test Set (`EE01`–`EE60`) Freeze Record

- **Batch**: 31st blind batch (`thirtyfirst-sealed`)
- **ID Range**: `EE01`–`EE60`
- **Total Case Count**: `60`
- **File**: `changes.json`
- **Size (bytes)**: `24579`
- **SHA-256 (uppercase)**: `09CD9B709006E19075FD3CA840BB8CA2D7845B0508C38124FFF2E2AC07E4C5E7`

## Group Counts

| Group | ID Range | Count |
| --- | --- | ---: |
| `不变信息同义改写` | `EE01`–`EE10` | 10 |
| `多字段组合变更` | `EE11`–`EE20` | 10 |
| `部分未知与待定` | `EE21`–`EE30` | 10 |
| `多次改口` | `EE31`–`EE40` | 10 |
| `撤回部分信息` | `EE41`–`EE50` | 10 |
| `跨日或复用` | `EE51`–`EE60` | 10 |
| **Total** | **`EE01`–`EE60`** | **60** |

## Validation Summary

Verified programmatically with Node (`ERRORS: 0`):
1. Exact two-turn input rule (`inputs.length === 2`, non-empty strings) across all 60 cases.
2. Slot exclusivity (`expected.unchanged` free of clock/time expressions and person names; `expected.after` disjoint from `time` and `companion`).
3. Contiguous substring rule (all non-empty `expected` values appear verbatim in `inputs.join('\n')`).
4. Today-only rule (no cross-day markers in `expected`; cross-day details placed in `forbidden`).
5. `在家` -> `家` concise mapping rule.
6. `forbidden` disjointness from all non-empty `expected` values, exclusion of original `before` baselines, exclusion of weather/cause words, and exclusion of bare `"一点"`.
