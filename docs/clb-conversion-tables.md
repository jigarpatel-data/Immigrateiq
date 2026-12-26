# Language test → CLB / NCLC conversion (master)

Shared reference for Next Stop score calculators (CRS, Ontario Workforce Priority, and future calculators).

**Source:** IRCC language test equivalency tables (as shown on Canada.ca language-test conversion pages).  
**French tests** use **NCLC** levels, which map 1:1 to **CLB** for scoring purposes in our calculators.

When a user enters **module scores**, convert each module to CLB/NCLC independently, then use the **lowest** of the four abilities for streams that score on “lowest CLB” (e.g. Ontario Workforce Priority).

---

## CELPIP (General)

CELPIP score equals CLB for levels 4–10 (same number on every module).

| CLB level | Reading | Writing | Listening | Speaking |
| ---: | ---: | ---: | ---: | ---: |
| 10 | 10 | 10 | 10 | 10 |
| 9 | 9 | 9 | 9 | 9 |
| 8 | 8 | 8 | 8 | 8 |
| 7 | 7 | 7 | 7 | 7 |
| 6 | 6 | 6 | 6 | 6 |
| 5 | 5 | 5 | 5 | 5 |
| 4 | 4 | 4 | 4 | 4 |

CELPIP 11–12 also map to CLB 10 for calculator purposes (capped at 10).

---

## IELTS (General Training)

| CLB level | Reading | Writing | Listening | Speaking |
| ---: | ---: | ---: | ---: | ---: |
| 10 | 8.0 | 7.5 | 8.5 | 7.5 |
| 9 | 7.0 | 7.0 | 8.0 | 7.0 |
| 8 | 6.5 | 6.5 | 7.5 | 6.5 |
| 7 | 6.0 | 6.0 | 6.0 | 6.0 |
| 6 | 5.0 | 5.5 | 5.5 | 5.5 |
| 5 | 4.0 | 5.0 | 5.0 | 5.0 |
| 4 | 3.5 | 4.0 | 4.5 | 4.0 |

Use the **minimum band** in each row: a module score at or above that band earns that CLB (take the highest CLB whose minimum is met).

---

## PTE Core

| CLB level | Reading | Writing | Listening | Speaking |
| ---: | :--- | :--- | :--- | :--- |
| 10 | 88–90 | 90 | 89–90 | 89–90 |
| 9 | 78–87 | 88–89 | 82–88 | 84–88 |
| 8 | 69–77 | 79–87 | 71–81 | 76–83 |
| 7 | 60–68 | 69–78 | 60–70 | 68–75 |
| 6 | 51–59 | 60–68 | 50–59 | 59–67 |
| 5 | 42–50 | 51–59 | 39–49 | 51–58 |
| 4 | 33–41 | 41–50 | 28–38 | 42–50 |
| 3 | 24–32 | 32–40 | 18–27 | 34–41 |

---

## TEF Canada (tests taken after December 10, 2023)

NCLC levels (treat as CLB equivalents in scoring).

| NCLC level | Reading | Writing | Listening | Speaking |
| ---: | :--- | :--- | :--- | :--- |
| 10 | 546–699 | 558–699 | 546–699 | 556–699 |
| 9 | 503–545 | 512–557 | 503–545 | 518–555 |
| 8 | 462–502 | 472–511 | 462–502 | 494–517 |
| 7 | 434–461 | 428–471 | 434–461 | 456–493 |
| 6 | 393–433 | 379–427 | 393–433 | 422–455 |
| 5 | 352–392 | 330–378 | 352–392 | 387–421 |
| 4 | 306–351 | 268–329 | 306–351 | 328–386 |

---

## TCF Canada

| NCLC level | Reading | Writing | Listening | Speaking |
| ---: | :--- | :--- | :--- | :--- |
| 10 | 549–699 | 16–20 | 549–699 | 16–20 |
| 9 | 524–548 | 14–15 | 523–548 | 14–15 |
| 8 | 499–523 | 12–13 | 503–522 | 12–13 |
| 7 | 453–498 | 10–11 | 458–502 | 10–11 |
| 6 | 406–452 | 7–9 | 398–457 | 7–9 |
| 5 | 375–405 | 6 | 369–397 | 6 |
| 4 | 342–374 | 4–5 | 331–368 | 4–5 |

---

## Implementation notes

1. **Code source of truth:** [`src/lib/clb-conversion.ts`](../src/lib/clb-conversion.ts) — keep this MD and that module in sync when IRCC updates tables.
2. **Per-module conversion:** `scoreToClb(test, module, score) → number (CLB/NCLC)`.
3. **Lowest ability:** `lowestClb(reading, writing, listening, speaking)`.
4. **OWPS language points** use that lowest CLB band (9+ / 8 / 7 / 6 / ≤5).
5. Users who already know CLB can enter CLB directly; users who only know test scores use this conversion path.
