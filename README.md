# CadencePlan

A local discrete-day simulator for recurring subscription deliveries. It turns cohort schedules into household orders and allocates finite delivery capacity, stock and a cents budget. The resulting calendar explains delays, expiry, cancellations and remaining inventory.

## Run

Node.js 22 or newer, no installation dependencies.

```sh
npm test
npm start
# http://localhost:4416
# PORT=4516 npm start
```

Use the bundled synthetic scenarios or import an input JSON file. Results, calendars, events and stock balances export as JSON. The browser workspace can also save its current input. State is not persisted by the server.

## Time and order semantics

`startDate` is a valid ISO calendar date. Day numbers are zero-based UTC calendar days. A horizon spans 1–180 days. Products have opening stock and integer unit costs; receipts add stock on a specified day. A cohort specifies households, its product kit, delivery fee, nominal start/end, repeat interval, delivery window and permitted weekdays (`0` Sunday through `6` Saturday).

Nominal due dates never drift when an order is delivered late. A pause skips nominal due dates within its inclusive range. Cancellation suppresses nominal due dates on or after that day and cancels still-pending orders when that day begins. Each scheduled cohort order can be partly served, but a single household kit is indivisible.

Within each day:

1. Receive scheduled stock.
2. Consider eligible orders by earliest deadline, then nominal due date, then id.
3. Cancel pending orders whose cancellation day has arrived.
4. On allowed weekdays, allocate whole household kits within stock, capacity and remaining budget.
5. Expire any unserved households at the end of their inclusive deadline day.

An order whose window continues beyond the horizon remains pending. Orders cannot borrow future stock or overspend the budget. This ordering is a documented policy, not an optimal allocation or route solver.

## Accounting

Each served household costs consumed kit quantities multiplied by integer unit costs, plus one delivery fee. Receipts add stock but do not incur another charge in this model; it is consumption accounting, not a purchasing cash-flow ledger. There are no taxes, discounts, currency conversions or fractional cents.

The engine reports these conservation identities:

- requested household deliveries = fulfilled + expired + cancelled + pending;
- opening inventory + received = consumed + closing inventory;
- cumulative charges = sum of daily charges, bounded by budget.

`demandCostCents` prices every generated nominal order before later backlog cancellations. Its budget gap is therefore a planning demand gap, not a payable balance. Paused and future-cancelled nominal dates generate no order and are listed separately.

## Bounds and interface

At most 30 products, 100 cohorts, 5,000 receipts, 18,000 orders and 180 days. A cohort has at most 10,000 households, 30 pause intervals and a 30-day window. Total demand cost above 9 quadrillion cents is rejected to preserve exact integer operations. The operational budget is bounded at 1 trillion cents.

`engine.mjs` is pure; `POST /api/evaluate` returns the ledger. HTTP input is bounded at 1 MB. Browser edits and failed imports clear old results, and responses to superseded requests are ignored. These scenario limits are validation bounds; only the representative and randomized cases in `VALIDATION.md` were performance-tested.

No route distances, warehouse transfers, spoilage, replenishment optimization, fairness objective, saved project store or live subscription integration exists.

## Convenience launchers

From this directory, `./run.sh` starts this project and `./test.sh` runs its native test suite. These scripts change to their own directory, so they also work when invoked by absolute path.

## License

MIT. See `LICENSE`.
