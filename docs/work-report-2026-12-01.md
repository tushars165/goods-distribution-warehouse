# Work report: Tuesday 1 December 2026

**Project:** PickFlow, the warehouse picking app (Next.js 15, React 19, TypeScript, Zustand)
**Branch:** `main`

## Summary

| | |
|---|---|
| Commits today | 2: `5262673` (13:32) and `c0b1a5a` (15:45) |
| Files changed | 59 |
| Lines | +7,199 / −823 |
| New screens and routes | `/shifts`, `/rollout`, `/feedback`, `/help`, `/slip/[id]` |
| Tests | 51 passing (Vitest) |
| Quality checks | `tsc --noEmit` and `eslint src` both clean |

---

## 1. Picker app (iPad and phone)

The step-by-step picker screen was replaced with a small panel app that has a left sidebar.

- **Sections:** Dashboard, Task list, Pick, Scan, Issues, Activity log, Shifts, My performance, Help.
- **Task controls:** Start, Pause, Resume and Finish. Lines can be marked picked from the list.
- **Timestamps:** recorded automatically, and can also be entered by hand.
- **Barcode scanning:** for products, and for bays (see §8).
- **Issues dashboard:** out of stock, damaged, shortages and items that need a supervisor, with counts by type.
- **Feedback:** a button on every screen opens the feedback sheet.
- **Layouts:** responsive for phone, tablet and desktop. Phones get a slide-out drawer and a bottom navigation bar.
- **New components:** `DashboardSection`, `TasksSection`, `ScanSection`, `IssuesSection`, `ActivitySection`, `ShiftsSection`, `PerformanceSection`, `HelpSection`, `FeedbackSheet`, `shared.tsx`.
- **Removed:** `TaskListScreen`, `StatusBar`, `IpadFrame`.

## 2. Sign-in and shifts

- **Picker sign-in:** a simple page with a warehouse banner replaces the old stepper. It has a warehouse selector, and the fields are protected from browser autofill.
- **Shift calendar for pickers:** shows the week, and pickers clock in and out. Late starts are flagged.
- **Roster for admins (`/shifts`):** assign shifts per picker and per site, and copy a week forward.
- **Permission:** new `shifts.manage` permission.

## 3. Picking methods and task building

- **Picking methods screen:** redesigned with three methods (by order, by run and by zone), each with a simple explanation.
- **Tasks built from ERP orders:** tasks are now generated from the orders according to the chosen method (`buildTasks`). They are grouped by warehouse first, then by method.
- **Changing the method:** tasks that haven't started are regrouped.

## 4. Management dashboard

- **Live status board:** the supervisor sees every task live.
- **Totals panel:** totals by picker and by run.
- **Task management:** allocate, reallocate and prioritise tasks. The picker list is filtered by site and shows shift tags.
- **Pickers now:** what each picker is working on and their last bay.

## 5. Productivity reporting

- **Per-picker metrics:** cartons per hour, lines, accuracy and time.
- **Periods:** daily, weekly and monthly.
- **Breakdowns:** by zone, run and hour, plus a staff comparison against benchmarks.
- **Unit-of-measure rules:** taken into account in the figures.
- **Live updates:** reports refresh as soon as a task is completed (`liveFigures`). This fixes reporting not updating after a task finished.
- **Export:**
  - Excel through a new dependency-free XLSX writer (`src/lib/xlsx.ts`, with tests).
  - PDF through the browser's print dialog.

## 6. Settings and configuration

- **Use-by dates:**
  - a master switch;
  - a per-product setting;
  - a per-customer override.
- **Multiple warehouses:** sites Main (Dandenong South), North (Epping) and West (Laverton), with:
  - stock for each site;
  - locations for each site;
  - users with a home site and access to other sites;
  - a site switcher in the top bar.
- **Customers in the ERP screen:**
  - customer view showing which warehouse picks each order;
  - Add customer;
  - New order with a choice of warehouse.

## 7. Rollout and support

- **Rollout tracker (`/rollout`):** 9 phases with checklists, plus a pilot group of users.
- **Picker feedback:** pickers send feedback from the app. Supervisors review it in `/feedback`, and a badge shows how much is unread.
- **Help and training guides (`/help`):** separate guides for pickers and for staff, with completion tracking.
- **Permission:** new `rollout.manage` permission.

## 8. Tracking, signatures and delivery (`c0b1a5a`)

- **Bay check-in:**
  - The picker scans the bay label before picking. A wrong bay is rejected and logged.
  - When scanning is optional, the picker can press "I'm here" instead.
  - A setting makes the bay scan required.
- **Picker location:** the dashboard and warehouse map show each picker's last bay and how long ago they were there.
- **Pick slip (`/slip/[id]`):** a printable slip with the orders, the lines in pick order with their bays, boxes for use-by dates, and three signature blocks.
- **Signatures:** drawn on screen (`SignaturePad`, `SignDialog`) at three steps:
  1. The picker signs off the task.
  2. The supervisor runs Check & sign.
  3. The driver signs at Load, which sets the ERP order to dispatched.
- **Send back for re-pick:** the task reopens, stock is restored, and the re-pick is counted.
- **Error costs:**
  - The cost is the time lost multiplied by the labour rate. It counts wrong products, wrong bays and re-picks, plus a penalty for each late order.
  - All the rates can be edited in Settings.
  - Reports have a new "Errors and delays" panel and an Excel sheet.
- **Delivery dates:** every order gets a delivery date and an arrival window, worked out from the run's departure time plus drive time.
- **Deliveries panel (today and tomorrow):**
  - Each order shows as on track, at risk, missed its truck, late, delivered, or delivered late.
  - Late orders can be moved to a later run, or the customer can be notified.
  - Orders can be marked delivered.

## 9. Look and feel

- **Blue theme:** admin, supervisor and picker screens restyled after the Inventix reference, with pill navigation and floating cards.
- **Dark mode.**
- **Responsive layout:** a sidebar on desktop, an icon rail on tablets and a drawer on phones.
- **Styles:** about 770 lines added to `globals.css`.

## 10. Documentation

- Claude Doc "PickFlow – Solution Overview", with a data-flow diagram and a workflow diagram for each role.
  It doesn't yet cover the multi-warehouse or delivery features.

---

## Bugs fixed today

- Reporting didn't update after a task was completed. It now uses live figures.
- Phone layout broke because of a grid override. The override now only applies to wide screens.
- Duplicate React keys appeared on the warehouse map after locations were added per site.
- The feedback sheet was hidden behind the bottom navigation.
- Chrome autofilled the admin login details into the picker sign-in.
- The topbar was crowded on small screens.
- Seed orders had unrealistic delivery dates, which showed 13 false late orders.

## Testing

- `npx vitest run`: **51 / 51 tests pass**. New tests cover shifts, task building, multiple warehouses, customers, use-by settings, rollout, reporting, and the bay, sign-off, loading and delivery flows.
- `npx tsc --noEmit`: no errors.
- `npx eslint src`: no warnings.
- Each screen was checked visually in headless Chrome at phone, tablet and desktop widths, with no console errors.

## Known limitations

- **Demo backend:** the ERP is simulated, so there are no real API endpoints yet.
- **History:** weekly and monthly report history is demo data.
- **Picking method:** one method is shared across all sites.
- **Sites:** there's no screen to add new sites.
- **Notify customer:** only logs that the customer was told; it doesn't send a message.
- **Deliveries:** are marked by hand, as there's no driver app.

## Next steps

- Update the Solution Overview doc with the multi-warehouse and delivery features.
- Plan the real backend and API endpoints to replace the simulated ERP.
- Run the pilot with the pilot group (Priya and Mei) and review their feedback.
