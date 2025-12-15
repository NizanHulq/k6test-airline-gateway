# k6-tests - Modular Gateway Testing Suite

> Status: the garuda-bumblebee gateway is currently on hold. Expect the scripts to fail until upstream services are reachable and seeded with data.

This folder contains a single k6 entry point (`main.js`) that routes to purpose-built modes. Each mode validates a deeper stage of the booking journey, so you can ramp confidence step by step before handing the service over to QA or running heavier scenarios.

---

## Prerequisites
- k6 0.46+ installed locally (verified with k6 v1.3.0). Windows users can install or upgrade with `winget install GrafanaLabs.k6 --accept-source-agreements --accept-package-agreements`, then confirm via `k6 --version`.
- On k6 v1.3.0 for Windows the `--env-file` flag is not supported; load env variables manually before running (see below).
- Network access to the target `BASE_URL` environment (dev/staging).
- Optional: ability to update route, passenger, and trip matrices under `matrices/` when you need different scenarios.

---

## Configure Your Environment

1. Duplicate the sample env file:
   - Linux/macOS: `cp k6.config.example.env k6.config.env`
   - Windows PowerShell: `Copy-Item k6.config.example.env k6.config.env`
2. Edit `k6.config.env` with credentials and run-time tweaks that match the gateway you are testing.

### Load environment variables (PowerShell)
```powershell
Get-Content k6.config.env |
  Where-Object { $_ -and $_ -notmatch '^\s*#' } |
  ForEach-Object {
    $name, $value = $_ -split '=', 2
    Set-Item -Path "env:$($name.Trim())" -Value $value.Trim()
  }
```
Optional sanity check:
```powershell
Get-Item env:BASE_URL
Get-Item env:MODE
```
Keep the same PowerShell session open while you run k6 so the variables stay in scope.

> Linux/macOS users can continue to run `export $(cat k6.config.env | xargs)` (or `env $(cat ...) k6 run ...`) if they prefer the one-liner approach.

### Core variables
| Key | Required | Default | Purpose |
| --- | --- | --- | --- |
| `BASE_URL` | yes | - | Root URL for the gateway under test. All HTTP requests are built from this.
| `ACCEPT_LANG` | optional | `id` | Header sent with each call.
| `CURRENCY` | optional | `IDR` | Currency passed to availability and fare requests.
| `MODE` | yes | `SMOKE` | Selects the scenario to execute (see table below).
| `GO_PLUS` / `RET_PLUS` | optional | `30` / `41` | Day offsets injected into availability search payloads.
| `MAX_VUS` | optional | `50` | Upper bound for dynamically allocated VUs (LOAD mode uses up to this value).
| `TIMEOUT_MS` | optional | `65000` | Per-request timeout used by the internal HTTP client.
| `GRACEFUL_STOP` | optional | `30s` | Graceful stop window for scenarios.

### Matrix limits & seeds
| Key | Used by | Description |
| --- | --- | --- |
| `LIMIT_GO`, `LIMIT_BACK` | `ENUM_FARE`, `LOAD` (CHAIN target) | Caps the number of go/back combinations explored to keep runs bounded.
| `LIMIT_SCENARIOS` | `E2E` | Stops the test after N end-to-end chains (default 2).

### E2E specifics
| Key | Purpose |
| --- | --- |
| `DRY_RUN_BOOKING` | When `true`, the E2E flow stops after Fare (safe for unavailable booking suppliers). Set `false` to exercise real booking + retrieve.
| `PHONE_SEED`, `EMAIL_SEED` | Deterministic customer data injected into booking payloads.

### LOAD tuning
| Key | Purpose |
| --- | --- |
| `LOAD_TARGET` | Choose focus for LOAD mode: `AVAIL`, `FARE`, or `CHAIN` (Avail then Fare).
| `STAGES` | JSON array overriding the default ramp (`[{"target":20,"duration":"5m"}, ...]`).
| `RPS_1`, `RPS_2` | Fallback arrival rates if `STAGES` is not provided.

> Keep `k6.config.env` out of version control: it may store URLs and credentials specific to your environment.

---

## Running the Suite

After exporting the environment variables, run scenarios from the folder that contains `main.js`:

```bash
k6 run main.js
```

Override any variable for a one-off run with `-e KEY=value` (alongside the exported env):

```bash
k6 run -e MODE=SMOKE main.js
```

> k6 v1.3.0 on Windows may log `unknown field "gracefulStop"` because the option is exported from JavaScript. The value is still honoured; you can ignore the warning or remove `GRACEFUL_STOP` from `k6.config.env` if it becomes noisy.

### Stage progression and expectations

| Order | Mode (`MODE=`) | What it covers | Signals it is safe to proceed |
| --- | --- | --- | --- |
| 1 | `SMOKE` | Single availability request with the first route/pax combination. | `http_req_failed` near 0, response parses as JSON, `avail_duration` well under the `TIMEOUT_MS` ceiling. |
| 2 | `CHAIN_MIN` | Availability + Fare using rotating routes/pax. Validates prices and non-empty itineraries. | `chain_success` ratio >= 80%, `avail_duration` p95 < 60s, `fare_duration` p95 < 10s. |
| 3 | `ENUM_FARE` | Enumerates multiple go/back combos to hunt gaps in fare coverage and slow availability responses. | At least one `fare_combo_ok` per iteration, `slow_avail` metric rarely records values (>60s indicates backend slowness). |
| 4 | `E2E` | Full chain: Availability -> Fare -> (optional) Booking -> Retrieve. | In dry runs: `chain_success` counts increase. In live runs: booking code returned and retrieve confirms it. |
| 5 | `LOAD` | Ramping arrival-rate test focused on availability, fare, or short chain behavior. | `http_req_failed` < 3%, target-specific metrics (`avail_http_ok`, `fare_http_ok`) outnumber errors, `ok_but_empty` stable and understood. |

### Ready-to-run commands

```bash
# Smoke check
k6 run -e MODE=SMOKE main.js

# Minimal chain (Availability + Fare)
k6 run -e MODE=CHAIN_MIN main.js

# Fare enumeration
k6 run -e MODE=ENUM_FARE -e LIMIT_GO=5 -e LIMIT_BACK=3 main.js

# E2E dry run (no booking)
k6 run -e MODE=E2E -e DRY_RUN_BOOKING=true -e LIMIT_SCENARIOS=2 main.js

# E2E live booking (ensure downstream systems are ready)
k6 run -e MODE=E2E -e DRY_RUN_BOOKING=false -e LIMIT_SCENARIOS=1 main.js

# Load test focused on availability
k6 run -e MODE=LOAD -e LOAD_TARGET=AVAIL main.js

# Load test focused on fare pricing
k6 run -e MODE=LOAD -e LOAD_TARGET=FARE main.js

# Load test chaining availability then fare
k6 run -e MODE=LOAD -e LOAD_TARGET=CHAIN main.js
```

Consider tagging runs (`--tag env=staging`) so that Grafana/xk6 outputs remain traceable when you ingest the metrics elsewhere.

---

## Outputs and Summaries
- Each mode has a dedicated summary handler under `summaries/`. k6 prints the summary to STDOUT and you can redirect it to a file if needed.
- Trend and counter metrics surface in k6 Cloud/InfluxDB the same way; the summary merely highlights the key signals mentioned above.
- `LOAD` mode raises `ok_but_empty` to flag 200 responses that returned empty availability results. Inspect the collected samples in the summary when this spikes.

---

## Troubleshooting Checklist
- **HTTP 5xx or timeouts**: confirm the gateway deployment is up and reachable from your machine; adjust `TIMEOUT_MS` only after verifying connectivity.
- **Empty availability lists**: tweak `GO_PLUS` / `RET_PLUS` or update the matrices under `matrices/` with routes that are expected to be on sale.
- **Missing fares in chain modes**: ensure inventory caches are warm; rerun `SMOKE` first to verify availability data.
- **Booking failures in live E2E**: set `DRY_RUN_BOOKING=true` until suppliers are reinstated. When re-enabling, make sure `PHONE_SEED` / `EMAIL_SEED` are unique enough for the target system.

Happy testing, and feel free to extend the matrices or add new modes as the gateway evolves.
