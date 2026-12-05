# Validation

Executed locally on 2026-12-04:

```sh
npm test
```

Result: **11 tests passed, 0 failed**. 10 engine tests and 1 HTTP integration test. Includes 100 seeded randomized scenarios checking household, money and inventory conservation; budget/capacity limits; partial service, arrivals, inclusive deadlines, future windows, pauses, cancellations, weekday restrictions and deterministic allocation.

HTTP tests start an ephemeral loopback server, evaluate a bundled scenario, reject malformed JSON (400) and invalid model input (422), serve the application and refuse unlisted files (404). They close the server after execution.

Browser automation and rendered appearance are verified separately by the collection-level checks. This record does not claim those checks have already passed. No real integrations, customer data, remote services or production deployment were tested. Numeric input bounds are not a performance guarantee for every maximal input.
