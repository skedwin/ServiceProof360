# ServiceProof360™

Digital Service Verification and Contract Compliance Platform for ICT Maintenance Services.

## Stack

- **Backend:** Laravel 12 + Sanctum + Spatie Permission
- **Frontend:** React + Vite + Tailwind (adapted from ChurchPro admin template)
- **Database:** MySQL / MariaDB

## Local setup

1. Ensure MySQL is running and database `serviceproof360` exists.
2. Copy `.env` values if needed (DB credentials, ports).
3. Install PHP deps and migrate:

```bash
composer install
php artisan migrate:fresh --seed
```

4. Frontend dependencies (if `node_modules` missing):

```bash
npm --prefix frontend install
npm --prefix frontend run build
```

5. Run API + Vite:

```bash
# Terminal 1
php artisan serve --host=127.0.0.1 --port=8010

# Terminal 2
npm --prefix frontend run dev
```

- App (Vite): http://127.0.0.1:5174/app/
- API: http://127.0.0.1:8010
- Built SPA via Laravel: http://127.0.0.1:8010/app/

## Demo logins

| Role | Email | Password |
|---|---|---|
| Super Administrator | admin@serviceproof360.test | password |
| ICT Officer | ict@serviceproof360.test | password |
| Finance | finance@serviceproof360.test | password |
| Technician | tech@serviceproof360.test | password |

## What is implemented

### Phase 0–1
- Auth (Sanctum cookie session) + RBAC
- Organizations, vendors, departments, locations
- Asset register with QR tokens
- Contracts + covered assets
- QR verification (green / amber / red)
- Dashboard KPIs

### Phase 2 (operations)
- Corrective tickets (create, assign, link asset/contract)
- Digital job cards with guarded workflow
- Evidence + dual approvals

### Phase 3 (compliance & planning)
- Preventive maintenance schedules (monthly/quarterly/annual) with ticket generation
- Invoice creation from closed dual-approved jobs
- Automated invoice validation gate (coverage, closures, approvals, duplicates, amounts)
- Payment approval / dispute workflow

### Phase 4 (visibility & admin)
- Management reports (coverage, vendor performance, service history)
- Audit trail for API mutations + login/logout
- Users admin (create, roles, activate/deactivate)
- Organization settings

### Phase 5 (ops hardening)
- Asset & contract registration forms in UI
- SLA tracking on tickets (from contract resolution hours) + dashboard compliance %
- QR label download (SVG)
- PDF Service Proof export for job cards
- PM generation creates assigned job cards; auto-assign by workload

### Phase 6 (admin & edit)
- Asset & contract edit on detail pages (+ asset history)
- Vendor CRUD
- Departments & locations under Settings
- Ticket edit / resolve / cancel; evidence delete; PM schedule pause/activate

### Phase 7 (ops UX)
- Branded Service Proof PDFs (org logo, header, evidence thumbnails)
- Dashboard SLA alerts + My Jobs technician workspace
- Ticket status / SLA filters

## Demo flows

**Invoice validation**
1. Login as finance (or admin)
2. Open **Invoices** → `INV-2026-001` (submitted, linked to closed job)
3. Click **Run Validation** → should pass → **Approve Payment**

**Preventive**
1. Login as admin/ICT
2. Open **Preventive** → seeded quarterly schedule (due today)
3. Click **Generate Now** → creates PM tickets under **Tickets**

**SLA**
1. Open **Tickets** — open printer ticket shows **SLA Breached**
2. Dashboard **SLA Breached** / **SLA Compliance %** reflect open tickets with due dates

**QR + PDF**
1. **Assets** → open an asset → **Download QR Label**
2. **Job Cards** → open a job → **Export Service Proof PDF**

## Next phases

Flutter technician mobile app (requires Flutter SDK), MFA/LDAP, push/email SLA escalations.
