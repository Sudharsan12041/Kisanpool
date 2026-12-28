# KisanPool

**Sell together. Earn more.**

Built for the Smart India Hackathon. Problem statement: *Multiple intermediaries reduce farmers' earnings and increase consumer prices.*

## The idea

Middlemen exist because one small farmer cannot do three jobs: gather a truckload, set a fair price, and guarantee payment. KisanPool replaces those jobs with software.

| Middleman's job | KisanPool's replacement |
|---|---|
| Gather small lots into a truckload | **Pooling engine**: groups farmers with the same crop, within 15 km, with harvest dates within 3 days, into one 2000 kg lot |
| Set the price | Suggested price range per crop (price model: in progress) |
| Guarantee payment and quality | **Order flow with an OTP**: a buyer can only order a full lot, and delivery is confirmed with a code the buyer gives the agent (escrow is simulated, grading model: in progress) |

## What works today

- Farmer lists produce (village dropdown, voice input for the village) and joins a lot automatically
- Pooling: lots fill up and become READY at 2000 kg
- Buyer shelf: only READY lots can be ordered; ordering creates a real order with a 4-digit OTP
- Delivery agent confirms delivery with the OTP, and the order status moves forward
- Order status flow that refuses skipped or backward steps
- English / Hindi / Tamil labels, offline banner, error messages everywhere
- Role-based responsive workspaces, lot map, pooling details and order tracking
- Backend-configured suggested prices shown separately from live market data
- Demo data script: 10 farmers, 3 buyers, 3 lots

## Still placeholder

| Part | Today | Planned |
|---|---|---|
| Quality grading | Not connected | Photo model and `POST /grade` endpoint |
| Price suggestion | Fixed range per crop | Mandi price forecast model |
| Escrow and payout | Simulated hold and per-listing payout after confirmed delivery | Real escrow and transfers |
| Accounts and notifications | Buyer and agent sign-in | Notification events and extended profiles |

## Run it locally

Needs Python 3 and Node.js.

### 1. Backend

From the project folder (first time):

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
cd backend
python -m pip install -r requirements.txt
python accounts.py delivery_agent
python -m uvicorn main:app --reload
```

The API runs at http://localhost:8000. Its interactive test page is at http://localhost:8000/docs.

If Windows reports `WinError 10013` while running `python main.py`, check whether port 8000 is already used. In PowerShell run `Get-NetTCPConnection -LocalPort 8000 -State Listen`. Stop the listed process if it is an older KisanPool server. If Windows has reserved that port, choose an available port in the command, for example `python -m uvicorn main:app --host 127.0.0.1 --port 8001 --reload`, and set the frontend proxy target in `frontend/vite.config.js` to that same port.

If PowerShell blocks the activation script, run `Set-ExecutionPolicy -Scope Process -ExecutionPolicy RemoteSigned` first.

Next time, only activate the environment and run the last command:

```powershell
.\.venv\Scripts\Activate.ps1
cd backend
python -m uvicorn main:app --reload
```

### 2. Frontend (in a second terminal)

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

Vite forwards `/api` requests to the backend on port 8000. For a phone rehearsal on the same trusted Wi-Fi, run `npm run dev -- --host 0.0.0.0` and open the Network URL printed by Vite on the phone.

For a hosted build, run `npm ci` and `npm run build` from `frontend`. Serve `dist` with a fallback to `index.html` for app routes. Forward `/api/*` to FastAPI with the `/api` prefix removed before that fallback. For separate frontend and API origins on the same site, set `VITE_API_URL` before building and set `KISANPOOL_FRONTEND_ORIGINS` on the API to the exact frontend origin. Multiple origins are comma-separated. Keep the SQLite database on persistent storage.

### Hosted HTTPS demo

Use the Render Blueprint in `render.yaml` to deploy the Docker image from this repository. Review the paid service and persistent disk before creating them. The service serves the web app and API from one HTTPS address. SQLite lives under `/var/data`.

For a fresh hosted demo, open the service shell and run `python seed_demo.py` once, then `python accounts.py delivery_agent`. Seeding resets demo transactions. Routine deploys and restarts use the existing database without seeding. To verify persistence, record a delivered order and its farmer payout, restart the service and reopen both views.

### Local demo reset

```powershell
cd backend
$env:KISANPOOL_DB = Join-Path $PWD "kisanpool-demo.db"
python seed_demo.py
python accounts.py delivery_agent
python -m uvicorn main:app --reload
```

Stop the existing backend first. Run these commands from the backend folder in the same terminal. Create the agent only once per demo database. Resetting the dedicated demo database erases orders, listings, lots and demo participants. Registered accounts survive the reset.

## Demo walkthrough (about 3 minutes)

For the seeded walkthrough, use a disposable database and run the demo reset. Register a farmer from the Farmer workspace and a buyer from the Buyer workspace. Create the delivery agent locally with `python accounts.py delivery_agent` and a password of at least 12 characters. Use a separate browser profile for the agent to keep both sessions open.

| # | Who | Do this | You should see |
|---|---|---|---|
| 1 | Buyer | Open **Buyer** | Onion lot "Ready to order". Tomato lot "Needs 300 kg more" with a disabled button |
| 2 | Farmer | Open **Farmer**: Tomato, 300 kg, Peelamedu, harvest date printed by the seed script, Submit | "Your produce joined lot #1!" and "It is full and ready for buyers" |
| 3 | Buyer | Select the delivery agent, then **Order Lot** on Tomato | Order page with a 4-digit OTP |
| 4 | Agent | Sign in to the assigned agent account, enter the order number and OTP, **Verify OTP & confirm delivery** | "Delivery verified"; quality grading remains unavailable |
| 5 | Buyer | **Refresh status** on the order page | OTP hidden and "Delivered" highlighted |
| 6 | Farmer | Open **My Listings** and refresh | The 300 kg tomato listing shows a simulated ₹6,600 payout at the saved ₹22/kg rate. Each farmer sees their own contributions and total. |

Seed dates are relative to the day you run the reset. Tomato checkout uses ₹22/kg, so the 2,000 kg lot totals ₹44,000. Each sale uses the midpoint of its configured demo range, rounded down to whole rupees. Checkout saves the rate and weight together. Older receipts without a recorded price show that explicitly.

The shared produce catalog in `frontend/src/crops.json` supplies crop names, icons, and demo ranges to the frontend and backend. Include it when deploying the API.

## How an order moves

`ESCROW_HELD` → `PICKUP_SCHEDULED` → `DELIVERED` → `GRADED` → `PAYMENT_RELEASED`

The demo moves directly from `ESCROW_HELD` to `DELIVERED` when the assigned agent verifies the OTP. Pickup scheduling, grading and real payment release are reserved for later workflows. A lot goes `OPEN` → `READY` (2000 kg reached) → `ORDERED`.

## API

| Method | Path | What it does |
|---|---|---|
| GET | `/lots` | All lots with totals, status, suggested price, center coordinates and harvest date |
| GET | `/price?crop=Tomato` | Fixed suggested range for a supported crop; no history or forecast |
| GET | `/listings` | Signed-in farmer’s listings and their current lot statuses, newest first |
| POST | `/listings` | A signed-in farmer adds produce; it joins or creates a lot |
| POST | `/orders` | Signed-in buyer reserves a READY lot using `lotId` and `agentId` |
| POST | `/orders/{id}/confirm` | The assigned agent confirms delivery with the OTP |
| GET | `/orders/{id}` | Owner-only order status, lot details and pending delivery code |

Farmer and buyer registration and role-specific sign-in use `POST /auth/register` and `POST /auth/login`. Use `GET /session` for the current account, `GET /agents` for the buyer's delivery-agent choices and `POST /auth/logout` to end the session. Auth, listing and order POST requests require the header `X-KisanPool-Request: 1`. The browser uses an HTTP-only session cookie with an eight-hour lifetime. Use HTTPS and set `KISANPOOL_SECURE_COOKIE=1` behind a TLS-terminating proxy. Use the same hostname for both local services.

Five incorrect delivery codes lock the order for 15 minutes. Confirmation consumes the code. Legacy orders without an identified buyer remain private. The schema upgrade retains existing records and requires unique lot IDs in orders. Resolve any historical duplicate orders before upgrading.

From `backend`, run `python -m unittest discover -v` for the HTTP workflow and pooling boundary tests. They create temporary databases. Set `KISANPOOL_DB` to choose a separate database for manual trials.

## Project structure

```
backend/
  main.py          API routes and input checks
  pooling.py       the lot-forming logic
  pricing.py       fixed suggested ranges shared by API responses
  orders.py        orders, OTP and the status flow
  database.py      SQLite tables
  seed_demo.py     reset and load demo data
frontend/src/
  api.js           every call to the backend
  pages/           role dashboards, map, prices, grading and account screens
  components/      shared app shell, UI components and interactive map
  i18n.js          English, Hindi and Tamil labels
```

## Known limitations

- Payments are simulated: there is no real money movement.
- Only 8 villages are known, because the pooling distance needs their coordinates.
- The newest messages are English only.
- Pages update when you press Refresh, not live.
- Lot coordinates are available for the pooled-lot map; individual farmer coordinates, delivery destinations are not exposed on the public map.
- Photo grading is marked upcoming until the grading service is available.
- Historical market prices, price forecasts, extended profiles and notifications are not implemented.

## Team

Add your team name and members here.
