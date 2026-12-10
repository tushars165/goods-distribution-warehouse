# PickFlow — Status

**Live link:** not deployed yet. Run locally at http://localhost:3000. The admin panel is at `/admin/login` and the picker app at `/picker/login`.

**Note:** PickFlow is one Next.js app. It has no server or database yet: the ERP, users and data are simulated inside the app and saved in the browser, so each browser has its own copy. The products, customers, orders and runs are demo data for "Harvest Lane Foods" only. The error-cost rates, benchmarks and delivery drive times are example values, and the client's operations team must supply and approve the real ones. Today's update changes the saved data format, so the demo data resets once and everyone has to sign in again. Before go-live the app needs a real backend, a database and an ERP connection.

## 1. Test accounts

These accounts are built into the demo data. They are not for production. Each screen checks the user's role before it opens.

**Staff password:** `Harvest@2026`
**Picker PIN:** `1234`

| Name | Sign-in | Role |
|---|---|---|
| Chris V. | chris@harvestlane.com at `/admin/login` | Admin (can do everything) |
| Dana M. | dana@harvestlane.com at `/admin/login` | Supervisor (all three warehouses) |
| Priya S. | Employee ID 1001 at `/picker/login` | Picker, Main and North warehouses, pilot group (has tasks) |
| Aaron K. | Employee ID 1002 at `/picker/login` | Picker, Main warehouse |
| Mei L. | Employee ID 1003 at `/picker/login` | Picker, Main and West warehouses, pilot group |
| Tomás R. | Employee ID 1004 at `/picker/login` | Picker, North and Main warehouses |
| Jordan B. | Employee ID 1005 at `/picker/login` | Picker, North warehouse |
| Sam W. | Employee ID 1006 at `/picker/login` | Picker, West and Main warehouses |

Drivers don't need an account. They sign on the supervisor's screen when a task is loaded. Staff and pickers sign in separately: a picker PIN won't open the admin panel, and a staff password won't open the picker app.

## 2. What we built today

**Bay check-in.** Before picking each line, the picker scans the bay label, for example DG-04-C1. A wrong bay is rejected with "Go to DG-04-C1" and the mistake is logged. The right bay records the arrival time. In Settings, the bay scan can be optional, which allows "I'm here" without scanning, or required, which blocks the line until the bay is checked.

**Where pickers are.** The dashboard's "Pickers now" panel shows each picker's last bay and how long ago they were there. The warehouse map shows teammates at their last bay. There's no GPS indoors, so the last scanned bay is the position.

**Pick slip with signatures.** Every task has a printable pick slip at `/slip/<task>`. The top of the slip has the warehouse, run, dock, departure, delivery window and picker. Below that it lists the orders and customers. It then lists every line with its bay, product, split, cartons and use-by dates, with boxes to fill in by hand. Three people sign on screen, and each signature is stored with the name and time:

- The picker signs when the task is finished.
- The supervisor signs at "Check & sign".
- The driver signs at "Load". This marks the orders as dispatched in the ERP.

**Wrong pick: send back and cost.** A supervisor can send any finished task that isn't loaded yet back for a re-pick, with a reason: wrong product, wrong quantity, wrong customer split, or damaged. The task reopens for the same picker, the cartons go back into stock, and the picker sees "Sent back for re-pick".

**Cost of errors.** Errors are costed as time lost × labour rate, and every rate can be changed in Settings. The defaults are:

- labour: $38 an hour;
- wrong product: 2 minutes;
- wrong bay: 3 minutes;
- re-pick: 15 minutes;
- late delivery: $120 per order.

**Delivery dates and late orders.** Every order has a delivery date and an arrival window: the truck's departure plus the drive time for that run, give or take 30 minutes. New orders go on the next truck that hasn't left. The dashboard's new "Deliveries" panel covers today and tomorrow and shows each order as one of: on track; at risk (not loaded 45 minutes before the truck leaves); missed its truck; late; delivered; or delivered late. From the panel the supervisor can move an order to a later run or to tomorrow, record that the customer was told, and mark it delivered. A late delivery records the penalty automatically.

**Live reporting.** Productivity reports now update as soon as a picker finishes a task. Before this fix, finished tasks didn't appear until the demo history was refreshed. The new "Errors and delays" panel shows the total cost, time lost, wrong products, wrong bays, re-picks and late orders, by picker. The Excel export includes it as an "Errors and cost" sheet.

**Project documentation.** A 39-page Word document, `docs/PickFlow-Project-Documentation.docx`, covers:

- business case and USPs;
- features and user flows by role;
- architecture and technical design;
- planned API and ERP integration;
- AI workflow and delivery method;
- third-party packages;
- DEV, Staging and Production environments;
- compliance;
- setup, testing and release;
- RCAs and SOPs;
- revenue model.

It includes four diagrams and 19 screenshots.

## 3. How to see the new features

a) **Bay check-in:** sign in to `/picker/login` as Priya (1001 / 1234). Press "Start picking" on the current task. In the first line's bay box, type a wrong bay such as `DG-01-A1` to see it rejected, then type `DG-04-C1` and press "Check in".

b) **Required bay scan:** sign in as Chris at `/admin/login`. Open Settings, then "Error and delay costs", and switch on "Bay label scan required". Back in the picker app, a line can't be confirmed until its bay is checked in.

c) **Picker location:** after checking in at a bay, sign in as Dana and open Dashboard. "Pickers now" shows Priya at DG-04-C1 with the time. The warehouse map in Picking methods shows her there too.

d) **Signatures and pick slip:**

1. Finish Priya's task and sign on the "Task complete" screen.
2. As Dana, open Dashboard, then Pick tasks. Press "Check & sign" on the task, then "Load", and let a driver sign.
3. Open the printer icon for the pick slip. All three signatures show at the bottom.

e) **Send back:** on a finished task that isn't loaded, press "Send back" and choose a reason. Priya's task list shows it again with "Sent back for re-pick". Reports, then "Errors and delays", shows the 15-minute re-pick cost.

f) **Deliveries:** as Dana, open Dashboard and find the Deliveries panel. Switch between Today and Tomorrow. Use "Move to …", "Notify" or "Delivered" on any order that needs attention.

g) **Delivery window for customers:** as Chris, open ERP orders & stock, then Customers, and select a customer. The Delivery column shows the date, window and status for each order.

Late in the day most orders are on tomorrow's trucks, so "Deliveries today" may be nearly empty. Use the Tomorrow button. "Notify" only records that the customer was told; it doesn't send a message yet.

## 4. Also done

**Tests.** 3 new automated tests cover bay check-in, send-back, sign-off, loading, delivery and rescheduling. **All 51 tests pass.** TypeScript and ESLint report no errors.

**Browser checks.** We checked these screens in a headless browser at phone (390 px), iPad (1180 px) and desktop (1280 px) widths, with no crashes or console errors:

- pick screen;
- dashboard;
- reports;
- settings;
- pick slip;
- deliveries panel.

**Fixed a false alarm on deliveries.** The demo data dated orders for today even when their truck had already left, so the panel showed 13 late orders on a fresh load. Demo delivery dates now follow the clock:

- open orders go on the next truck that hasn't left;
- checked orders whose truck has left show as loaded;
- once past their window, those loaded orders show as delivered.

**Fixed reporting** so a finished task appears in productivity reports straight away.

**Removed the hard-coded teammates on the warehouse map.** It now shows real picker positions from bay check-ins in the last two hours.

**Not done yet:**

- real backend, database and API endpoints;
- live ERP connection;
- deployment to Staging and Production;
- driver app with proof of delivery;
- real SMS or email to customers;
- screen to add new warehouses;
- a separate picking method for each warehouse.

## 5. Workflow across all roles

![Work flow by role](images/workflow-by-role.png)

**Orders.** They come from the ERP, and PickFlow turns them into tasks for each warehouse using the active picking method: by order, by delivery run, or by zone. The supervisor allocates tasks to pickers on shift.

**Picking.** The picker checks in at each bay, scans the carton, enters the quantity and any use-by dates, and flags problems.

**Checking and loading.** The supervisor checks and signs the finished task, or sends it back for a re-pick, which is costed. The driver signs to load it.

**Delivery.** The order is tracked against its delivery window until it's marked delivered. Late orders can be moved to another run, and the customer is notified.

The ERP status follows each step: allocated, picking, picked, checked, dispatched, delivered.

## 6. Roles and features

| Role | Screens | What they do |
|---|---|---|
| Picker (employee ID + PIN) | `/picker`: Dashboard, My shifts, Task list, Pick, Scan, Issues, Activity log, My performance, Help & training | Clock in and out. See today's shift and current task with its delivery window. Start, pause, resume and finish tasks. Check in at each bay, scan cartons, set quantities and use-by dates. Flag out of stock, damaged, short or "needs supervisor". Sign off a finished task. See their own speed against the benchmark. Send feedback. Works offline and syncs later |
| Driver (no sign-in) | Supervisor's screen, pick slip | Check the loaded cartons against the pick slip and sign to load. The orders become dispatched |
| Supervisor | Dashboard, Picking methods, Shifts & roster, ERP orders & stock, Productivity reports, Rollout plan, Picker feedback, Help, Audit, Sync | Build tasks from ERP orders. Allocate, reassign and prioritise. Watch live status, totals by picker and run, and each picker's last bay. Check and sign, send back for a re-pick, and load with the driver's signature. Track deliveries, then move, notify or mark delivered. Build the roster. Review reports, errors and cost, and export to Excel or PDF |
| Admin | Every screen, plus Settings, Users & roles, ERP integration | Everything a supervisor does. Also: warehouses and locations; picking method; use-by rules (master switch, per product, per customer); error-cost rates and the bay-scan rule; users, roles and permissions, home warehouse and site access, pilot group; ERP connection, pull and push |
| Customer (no sign-in) | (through the ERP) | Orders are tagged with the warehouse that picks them and a delivery window. Late orders are rescheduled, and the customer is told |

Every picker, supervisor and admin action is written to the audit log with the person, time and warehouse, and can't be edited.

---

**PickFlow**
Warehouse picking for food distribution
