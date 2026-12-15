# Thirtieth Sealed Blind Test Set Freeze (`DD01`–`DD60`)

- **Dataset**: `changes.json`
- **SHA-256**: `84B571EDF639E37802D930EEA3DEB05117FF58AC91D41A90D4E09CAD9B5684D4`
- **Total Cases**: `60` (`DD01`–`DD60`, each with `inputs.length === 2`)

## Group Counts

| Group | Range | Count |
| --- | --- | ---: |
| `不变信息同义改写` | `DD01`–`DD10` | 10 |
| `多字段组合变更` | `DD11`–`DD20` | 10 |
| `部分未知与待定` | `DD21`–`DD30` | 10 |
| `多次改口` | `DD31`–`DD40` | 10 |
| `撤回部分信息` | `DD41`–`DD50` | 10 |
| `跨日或复用` | `DD51`–`DD60` | 10 |

## Programmatic Validation Summary

All schema and mandatory validation checks passed via Node verification (`ERRORS: []`, `ALL_INPUTS_LEN_2: true`):
0. **Two-Turn Inputs Schema**: Every row (`DD01`–`DD60`) has `inputs.length === 2` with two non-empty Chinese utterance strings.
1. **Slot Exclusivity**: `expected.unchanged` contains no clock/time words or person names; `expected.after` does not duplicate or overlap `time` or `companion`.
2. **Contiguous Substring Rule**: Every non-empty `expected` value appears verbatim in `inputs` (with the `在家` -> `家` home expression rule satisfied).
3. **Today-Only Rule**: No cross-day tokens (`明天`, `后天`, `明晚`, `下周`, `下个月`, `昨天`) appear in `expected`.
4. **在家 -> 家 Rule**: Natural home expressions (`家` when `inputs` uses `在家`) are normalized cleanly.
5. **Forbidden Disjointness & Safety Rules**: Every `forbidden` entry is completely disjoint from non-empty `expected` values, excludes original `before` baseline plans, excludes standalone weather/cause words, and excludes bare `"一点"`.
