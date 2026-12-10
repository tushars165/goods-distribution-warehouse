# PickFlow – Warehouse picking for food distribution

Next.js 15 (App Router, TypeScript), Zustand, lucide-react.
Photos are from Unsplash (Unsplash License) in `public/images`.

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # business rules, offline replay, dedupe, locks, ERP push, users
npm run build
```

## Entry points
| Route | Experience |
|---|---|
| `/` | Marketing site with two ways in: **Admin panel** and **Picker app** |
| `/admin/login` | Admin panel sign-in (supervisors & admins, email + password, desktop-first) |
| `/picker/login` | Picker sign-in for shared iPads: employee ID (typed or scanned from the badge), then PIN; locks after 5 wrong PINs |

The two sign-ins are independent: a picker can't sign in to the admin panel, staff can't use a picker PIN,
and signing in or out of one doesn't affect the other.

| Who | Sign-in |
|---|---|
| Chris V. (Admin) | `/admin/login` · `chris@harvestlane.com` / `Harvest@2026` |
| Dana M. (Supervisor) | `/admin/login` · `dana@harvestlane.com` / `Harvest@2026` |
| Pickers (Priya S. has tasks) | `/picker/login` · employee ID `1001`–`1006` · PIN `1234` |

## Screens
| Route | Purpose | Permission |
|---|---|---|
| `/dashboard` | Live board: statuses, totals by picker/run, allocate, reassign, prioritise, check, UBD, utilisation, ERP sync | `dashboard.view` |
| `/picker` | Mobile/iPad picker app: tasks, barcode scan, **map**, **timeline**, **log**, offline mode | `tasks.pick` |
| `/picking` | Choose picking method; route map and walking distance per method | `dashboard.view` (change: `picking.configure`) |
| `/erp` | ERP orders & stock: orders, products & stock, customers (UBD), delivery runs, new order | `erp.view` / `erp.manage` |
| `/integration` | ERP integration: options assessment, connection, pull/push, duplicate guard, flags, sync log | `integration.manage` |
| `/reports` | Productivity reporting, Excel/PDF | `reports.view` / `reports.export` |
| `/audit` | Append-only audit trail | `audit.view` |
| `/sync` | Offline sync, task locks, conflicts | `sync.manage` |
| `/users` | Create users, roles & permission matrix, custom roles | `users.manage` / `roles.manage` |
| `/settings` | Zone benchmarks, locations, units of measure, UBD customers | `settings.manage` |

## How state works
- Shared data (tasks, ERP, users…) is in `localStorage` and syncs across browser tabs, standing in for the server.
- Each tab is its own "device" (`sessionStorage`): its own sign-in, device ID, Wi-Fi state and offline outbox.
  Offline mode follows the browser's connection (or the Wi-Fi pill in the picker app).
- Picker actions are commands with unique IDs (`src/lib/store.ts` → `reduceCmd`). Offline they queue in the outbox;
  on reconnect they replay, and the server ignores IDs it has already applied. Tasks are locked to one device.
