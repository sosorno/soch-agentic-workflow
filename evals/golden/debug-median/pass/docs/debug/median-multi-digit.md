---
status: resolved
next_action: none
---
## Symptoms
median([2, 10, 3]) returns 2, expected 3.

```yaml
hypothesis: _ordered sorts by str(), so multi-digit numbers order lexically
confirming_evidence: sorted([2, 10, 3], key=str) == [10, 2, 3]
falsification_test: single-digit inputs pass; top() is wrong for the same inputs
fix_rationale: numeric sort fixes every caller of _ordered, not only median
blind_spots: mixed int/str inputs
```
