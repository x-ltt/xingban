# Thirty-Second Sealed Blind Test Set (`FF01`–`FF60`)

- **Dataset**: `changes.json`
- **SHA-256**: `B038B12DAE6F5EE2E61E69C9393B08BD6C59F2DEBBD40A391DED9F58903EA110`
- **Total Cases**: `60` (`FF01`–`FF60`)

## Group Counts

| Group | Range | Count |
| --- | --- | ---: |
| `不变信息同义改写` | `FF01`–`FF10` | 10 |
| `多字段组合变更` | `FF11`–`FF20` | 10 |
| `部分未知与待定` | `FF21`–`FF30` | 10 |
| `多次改口` | `FF31`–`FF40` | 10 |
| `撤回部分信息` | `FF41`–`FF50` | 10 |
| `跨日或复用` | `FF51`–`FF60` | 10 |

## Validation Summary

- Exact two-turn inputs (`inputs.length === 2`): 60/60 pass (`0` errors)
- Slot exclusivity (`unchanged` free of time/person words; `after` disjoint from `time`/`companion`): `0` errors
- Contiguous substring rule: `0` errors
- Today-only rule (`expected` free of cross-day markers): `0` errors
- `在家` -> `家` rule: `0` errors
- `forbidden` disjointness & original-plan exclusion: `0` errors
