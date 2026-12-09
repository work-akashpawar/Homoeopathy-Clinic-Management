# Homeopathic Clinic Management System — Platform Owner User Manual

> **Audience:** Platform Owner (Administrator managing one or more homeopathic clinics on your own web hosting server)  
> **Architecture:** 100% Standalone Multi-Tenant Web App & PWA (cPanel / Apache / Nginx + PHP 8+ + MySQL)

---

## Table of Contents

1. [System Overview & User Roles](#1-system-overview--user-roles)
2. [Initial Server & cPanel Configuration](#2-initial-server--cpanel-configuration)
3. [First-Time Platform Owner Setup](#3-first-time-platform-owner-setup)
4. [Managing Multiple Clinics & Licenses](#4-managing-multiple-clinics--licenses)
5. [Expiring-Soon Alerts & Automatic Lockout](#5-expiring-soon-alerts--automatic-lockout)
6. [Managing Clinic Doctors, Assistants & Passwords](#6-managing-clinic-doctors-assistants--passwords)
7. [Daily Clinical Modules Overview](#7-daily-clinical-modules-overview)
8. [Offline Mode & Installing the App (PWA)](#8-offline-mode--installing-the-app-pwa)
9. [Backups & Disaster Recovery](#9-backups--disaster-recovery)
10. [Optional: Enabling Google Drive Backup](#10-optional-enabling-google-drive-backup)
11. [Owner Troubleshooting & FAQ](#11-owner-troubleshooting--faq)

---

## 1. System Overview & User Roles

This application is a **multi-tenant** Homeopathic Clinic Management System. You can host it once on your own domain and provide completely isolated clinic workspaces to as many independent homeopathic clinics as you want—while keeping full control over who has access and exactly when each clinic's access expires.

### What Multi-Tenant Isolation Means
- Every clinic has its own separate **Patients, Clinical Cases, Appointments, Dispensary Inventory, Invoices, Expenses, Settings, Backups, and Staff Accounts**.
- Staff from Clinic A can **never** see, search, or modify data belonging to Clinic B.
- Each active clinic has **unlimited usage** (unlimited patients, cases, invoices, and staff) for as long as its license is active and unexpired.

### The Three Roles

| Role | Who Uses It | Permissions |
| :--- | :--- | :--- |
| **Platform Owner** (`super_admin`) | You (Software Owner) | Create/manage all clinic organizations, set exact license expiry dates, suspend/reactivate any clinic, switch into any clinic workspace, reset any Head Doctor or Assistant password, full access inside every clinic. |
| **Head Doctor** (`head_doctor`) | Owner of a licensed clinic | Full access inside **their own clinic only**: create/edit/delete patients, cases, appointments, inventory, billing, expenses; manage clinic settings & branding; create/disable/reset passwords for Assistant Doctors; create & restore backups. |
| **Assistant Doctor** (`assistant`) | Junior doctor / receptionist / clinic staff | Inside **their own clinic only**: register new patients, create new cases/appointments/invoices, add follow-ups to existing cases, update appointment status, and edit records they personally created. Cannot delete records, cannot edit other doctors' core records, cannot change clinic settings, and cannot restore backups. |

---

## 2. Initial Server & cPanel Configuration

Before opening the application for the first time on your live web hosting server, complete these four setup steps once.

### Requirements on Your Web Hosting Server
- **Web Server:** cPanel (Apache with `mod_rewrite` enabled) or Nginx
- **PHP Version:** PHP **8.1 or higher** with `pdo_mysql`, `mbstring`, and `json` extensions enabled (standard on cPanel)
- **Database:** MySQL 5.7+ / MySQL 8+ or MariaDB 10.3+
- **SSL Certificate:** HTTPS enabled (use cPanel **SSL/TLS Status → Run AutoSSL** for free HTTPS; required for PWA install and secure login)

### Step 2.1: Build the Production Package (On Your Computer)
If you are uploading from source code:
```bash
npm install
npm run build:cpanel
```
This creates a `dist/` folder containing the complete frontend app, `.htaccess`, `config.json`, and the `api/` folder.

> **Hosting in a subfolder?** If you want the app at `https://yourdomain.com/clinic/` instead of the root domain, run:
> ```bash
> VITE_BASE_PATH=/clinic/ npm run build:cpanel
> ```

### Step 2.2: Upload Files to cPanel
1. Compress the **contents** of the `dist/` folder into a `.zip` file (so `index.html`, `.htaccess`, `config.json`, and the `api/` folder are at the top level of the zip—not nested inside a `dist/` folder).
2. Log in to **cPanel → File Manager**.
3. Navigate to `public_html/` (or your subdomain folder / subfolder like `public_html/clinic/`).
4. Upload the `.zip` file and click **Extract**.
5. Click **Settings** (top-right of cPanel File Manager) and check **Show Hidden Files (dotfiles)**. Verify that both of these files exist:
   - `public_html/.htaccess`
   - `public_html/api/.htaccess`

### Step 2.3: Create Your MySQL Database in cPanel
1. Open **cPanel → MySQL Database Wizard**.
2. **Step 1 (Create Database):** Enter a database name (for example, `homeoclinic`). Note the full prefixed name cPanel creates (e.g., `cpaneluser_homeoclinic`).
3. **Step 2 (Create Database User):** Create a MySQL username (e.g., `cpaneluser_clinicadmin`) and click **Password Generator** to create a strong password. Copy and save it safely.
4. **Step 3 (Assign Privileges):** Check **ALL PRIVILEGES** and click **Make Changes**.

### Step 2.4: Configure `api/config.php`
1. In **cPanel File Manager**, open `public_html/api/`.
2. Right-click `config.example.php` → **Copy** → name the copy **`config.php`** inside the same `api/` folder.
3. Right-click `config.php` → **Edit** and fill in your actual cPanel MySQL details:

```php
<?php
return [
    'db_host' => 'localhost', // Try '127.0.0.1' if 'localhost' fails on your host
    'db_port' => 3306,
    'db_name' => 'cpaneluser_homeoclinic',
    'db_user' => 'cpaneluser_clinicadmin',
    'db_pass' => 'YOUR_STRONG_MYSQL_PASSWORD',

    // Replace with a long random 64-character secret string (keep private!)
    'app_secret' => 'REPLACE_WITH_64_RANDOM_HEX_CHARACTERS',

    // Keep empty for standard same-domain hosting
    'allowed_origin' => '',

    // Login session duration in seconds (43200 = 12 hours)
    'token_ttl_seconds' => 43200,

    // Browser title shown on login and setup pages
    'app_title' => 'Homeopathic Clinic Management System',
];
```

4. Click **Save Changes**.

> **Database Tables Are Auto-Created:** You do **not** need to import `schema.sql` manually. As soon as you visit your website, `api/index.php` automatically creates all 4 required MySQL tables (`organizations`, `users`, `clinical_records`, `server_backups`).  
> **Security Check:** `api/.htaccess` automatically blocks direct browser downloads of `config.php`, `config.example.php`, and `schema.sql`.

### Step 2.5: Optional Branding in `config.json`
In `public_html/config.json`, you can customize the default title without rebuilding the app:
```json
{
  "appTitle": "Your Brand Clinic Management",
  "apiBaseUrl": "./api",
  "googleDriveClientId": ""
}
```

---

## 3. First-Time Platform Owner Setup

1. Open your browser and visit your domain over HTTPS: `https://yourdomain.com` (or `https://yourdomain.com/clinic/`).
2. If `api/config.php` has a typo or database connection error, the screen will display a clear **Server Database Configuration Required** notice with a **Retry Connection** button. Double-check `db_host`, `db_name`, `db_user`, and `db_pass` in `api/config.php`.
3. Once connected to your empty MySQL database, the **Initial Platform Owner Setup** screen appears automatically.
4. Fill in the form:
   - **Owner Full Name:** Your name (e.g., `Dr. Akash Pawar`).
   - **Owner Login Email:** The master email you will use to sign in.
   - **Master Password:** Minimum 8 characters (use a strong password and store it in a password manager).
   - **Primary Clinic Name:** Name of your default/primary clinic workspace.
   - **Default Currency:** Choose INR (`₹`), USD (`$`), GBP (`£`), EUR (`€`), or AED.
   - **Sample Starter Data (Optional):** Toggle whether to pre-load sample patients/cases/inventory for exploring the interface, or leave unchecked to start completely clean.
5. Click **Create Platform Owner & Launch Clinic**.
6. Your master Platform Owner account is created, signed in immediately, and the initial setup route **locks permanently** so no one else can ever claim the platform.

---

## 4. Managing Multiple Clinics & Licenses

As the Platform Owner, you control every clinic on your server from the **Clinics & Licenses** modal.

### Opening the Clinics & Licenses Modal
- Click **Orgs & Licenses** in the top header bar, **or**
- Click **Clinics & Licenses** in the left sidebar.

At the top of the modal, you will see:
- **Live Summary Strip:** `Total · Active · Expiring Soon (≤15d) · Locked / Expired`.
- **Attention Strip (when needed):** Highlights how many clinics are expiring within 15 days or currently locked, with one-click shortcuts to filter them.
- **Search & Status Filter Tabs:** Search instantly by clinic name, Head Doctor email, or clinic ID, and filter by **All**, **Active**, **Expiring Soon**, or **Locked**.

---

### 4.1 Provisioning (Adding) a New Clinic
Clinics can **only** be created by you (there is no public self-registration).

1. Open **Clinics & Licenses** and click **Add New Clinic**.
2. Enter:
   - **Clinic Organization Name** (e.g., `Aarogya Homeopathic Clinic`)
   - **Head Doctor Full Name** (e.g., `Dr. Ananya Kulkarni`)
   - **Head Doctor Login Email** (must be unique across all clinics)
   - **Initial Head Doctor Password** (click **Generate** for a strong 12-character password, or type your own, minimum 8 characters)
   - **Default Currency** (`₹`, `$`, `£`, `€`, or `AED`)
3. Choose the clinic's **Access Validity Period**:
   - **6 Months** (`180 days`)
   - **1 Year** (`365 days`)
   - **Custom Days** (enter any exact number of days from today)
   - **Exact Date** (pick a specific calendar date from the date picker; a live preview shows the exact number of days through the end of that day)
4. Click **Create Clinic & Issue License**.
5. A green **New Clinic Provisioned** handover banner appears at the top of the modal showing the Clinic Name, Doctor Name, Login Email, and Password. Click **Copy Credentials** and send them securely to the clinic's Head Doctor (e.g., via WhatsApp or email).

> **Tip:** Advise every new Head Doctor to change their temporary password after signing in using **Change Password** at the bottom of the left sidebar.

---

### 4.2 Extending, Renewing, or Setting an Exact Expiry Date
1. Open **Clinics & Licenses** and locate the clinic (use Search or the **Expiring Soon** / **Locked** tab).
2. Click **Control License** on that clinic's row.
3. Choose one of the three modes:
   - **Exact Date:** Pick the exact calendar date (`YYYY-MM-DD`) when the clinic's access should end. Access remains active until **11:59:59 PM** on that date and locks automatically right after midnight. A live preview shows the resulting days remaining (or warns if you picked a past date to expire access immediately).
   - **Add to Current:** Adds `6 Months (180d)`, `1 Year (365d)`, or `Custom Days` onto the clinic's existing expiry date (or from today if already expired).
   - **Set From Today:** Resets expiry to `6 Months`, `1 Year`, or `Custom Days` starting from today.
4. Click **Apply Exact Date** or **Apply License**.
5. The new expiry date takes effect **immediately** on the server—if the clinic was expired or suspended, it unlocks right away (provided the chosen date is in the future).

---

### 4.3 Suspending or Reactivating a Clinic Instantly
Need to pause a clinic's access immediately (for example, pending renewal payment) without changing its expiry date?
1. Open **Clinics & Licenses**.
2. Click **Suspend** on the clinic row.
3. Access locks immediately on the server. Any active clinic staff are locked out on their next sync or page refresh and see a clear suspension notice.
4. When ready to restore access, click **Reactivate** on the same row.

---

### 4.4 Switching Into a Clinic's Workspace
As Platform Owner, you can inspect or assist inside any clinic:
1. Open **Clinics & Licenses**.
2. Click **Switch Into Clinic** on any clinic row.
3. Your workspace switches immediately to that clinic's isolated database, settings, and branding.
4. Even if a clinic is suspended or expired, **you** (the Platform Owner) can still switch into it to view data or download a backup—a red notice banner at the top reminds you that regular doctors are locked out.

---

## 5. Expiring-Soon Alerts & Automatic Lockout

The platform tracks license expiry automatically using the **server clock** (doctors cannot bypass expiry by changing their computer's date/time).

| Time Remaining | Clinic Staff Experience | Platform Owner Experience |
| :--- | :--- | :--- |
| **More than 15 days** | Normal workspace. Sidebar shows remaining days and exact `Valid until` calendar date. | Shown as **Active** in green. |
| **4 to 15 days left** | Calm **amber renewal banner** appears at the top of the workspace showing exact days left and expiry date (can be dismissed for the current session). | Count appears on **Orgs & Licenses (`N`)** in header and **`N due`** in sidebar. Listed under **Expiring Soon** tab. |
| **1 to 3 days left** | Persistent **crimson urgent banner** at the top of the workspace (cannot be dismissed) warning that access is about to expire. | Flagged as **Urgent** in crimson inside **Clinics & Licenses**. |
| **Expired (past expiry date) or Suspended** | **Full Lockout Screen:** Staff cannot sign in or sync data. Displays clinic name, reason, expiry date, and a **Retry Access** button once you renew. | Flagged under **Locked** tab. You can still renew or reactivate in one click. |

---

## 6. Managing Clinic Doctors, Assistants & Passwords

Because this app runs independently without requiring external email/SMTP servers, password creation and resets are handled directly by the **Platform Owner** and **Head Doctors**.

### Resetting a Head Doctor's Password (Platform Owner)
1. Open **Clinics & Licenses**.
2. Click **Reset Password** on the clinic's row.
3. Select the doctor account from the dropdown.
4. Enter a new password (min. 8 characters) or click **Generate**, then click **Save Password**.
5. Copy the new credentials from the green confirmation banner and share them with the doctor.
   - *Security note:* Resetting a password immediately invalidates all previously logged-in sessions for that account.

### Managing Assistant Doctors (Head Doctor or Platform Owner)
1. Switch into the target clinic (if you are the Platform Owner) and click **Doctor Profiles** in the sidebar.
2. **Add Staff:** Enter Full Name, Clinic Email, Initial Password (or click **Generate**), choose role (**Assistant Doctor**, or **Head Doctor** if you are Platform Owner), and save.
3. **Disable / Enable Staff:** Toggle any Assistant's status to immediately revoke or restore access.
4. **Reset Assistant Password:** Set a new password anytime and hand it over securely.
5. **Preview Assistant Mode:** Click the preview toggle inside **Doctor Profiles** to verify what Assistant Doctors can and cannot see/edit without changing real database permissions.

### Changing Your Own Password (All Users)
Every signed-in user (Owner, Head Doctor, or Assistant) can click **Change Password** at the bottom of the left sidebar, enter their current password and new password, and update immediately.

---

## 7. Daily Clinical Modules Overview

Inside any active clinic workspace, doctors have access to 7 integrated clinical modules:

1. **Dashboard:** Daily KPI overview (today's appointments, total patients, clinical cases, monthly revenue, low-stock remedies, quick action buttons).
2. **Appointments:** Schedule new or follow-up OPD appointments, track status (`Scheduled`, `In Consultation`, `Completed`, `Cancelled`, `No Show`), and jump straight into case taking or invoicing.
3. **Patient Directory:** Register patients with auto-numbered clinic Reg IDs, structured medical history (chronic conditions, past surgeries, known allergies), contact details, and full visit history.
4. **Clinical Cases:** Classical constitutional homeopathic case taking—chief complaints, mind & disposition, physical generals (thermal state, thirst, cravings/aversions), particulars & modalities, miasmatic analysis (Psora, Sycosis, Syphilis, Tubercular), repertory rubrics, prescriptions, and chronological **Follow-Ups** with Herring's Law assessment.
5. **Dispensary:** Manage homeopathic remedies by potency (`Q`, `3X`–`CM`, `LM 1`–`LM 30`), vehicle, batch, expiry date, and minimum stock alert levels, plus quick prescription printing.
6. **Financials & Invoicing:** Create consultation & medicine bills, track `Paid` / `Partial` / `Pending` balances, cash vs. online/UPI modes, and print formatted clinic invoices.
7. **Expenses & P&L:** Record clinic overhead (rent, remedies/bottles, salaries, utilities, maintenance) and view automatic Profit & Loss summaries.
8. **Global Patient Search (`Ctrl+K` / `Cmd+K`):** Press `Ctrl+K` anywhere in the app to instantly search patients by name, Reg ID, phone, or symptom and jump straight to their Profile, Case, or Invoice.
9. **Org Settings & Materia Medica:** Head Doctors can customize clinic name, tagline, doctor name, qualification, registration number, logo, invoice prefix, default consultation/follow-up fees, and consult the built-in Materia Medica reference.

---

## 8. Offline Mode & Installing the App (PWA)

### How Offline Mode Works
- Every clinic's records are cached locally inside the browser's **IndexedDB** storage.
- If clinic internet drops during OPD hours, the top status badge switches to **Offline**.
- Doctors can continue viewing patients, adding cases, creating invoices, and booking appointments normally—changes are stored safely in a durable local queue (`Offline (N)`).
- As soon as internet reconnects, the app automatically flushes all queued edits to your MySQL server and shows a confirmation toast.

### Installing as a Desktop or Mobile App
- Click **Install** in the top header (or **Install App (PWA)** in the sidebar) to install the clinic software onto a Windows/Mac desktop or Android/iOS tablet/phone home screen.
- Requires hosting your domain over **HTTPS**.

---

## 9. Backups & Disaster Recovery

Click **Backup & Recovery** in the sidebar (or **Quick Backup** in the top header) to access three independent backup layers (each strictly scoped to the currently active clinic):

1. **Server MySQL Snapshots (Recommended Daily Use):**
   - Click **Quick Backup** or create a named snapshot inside **Backup & Recovery**.
   - Stores a point-in-time snapshot directly inside your hosting server's MySQL `server_backups` table (retains up to 30 snapshots per clinic).
   - Head Doctors and Platform Owner can restore any snapshot with one click.
2. **Local JSON Export & Restore (100% Offline):**
   - Download a `.json` backup file directly to your computer or USB drive at any time.
   - Restore from a `.json` file anytime (Head Doctor / Platform Owner only).
3. **Optional Google Drive Backup:**
   - Off-site automated or manual cloud archiving to the clinic's own Google Drive (see Section 10).

> **Owner Best Practice:** In addition to per-clinic snapshots, enable automatic weekly MySQL backups in your **cPanel → Backup** tool so your entire multi-clinic database is protected at the server level.

---

## 10. Optional: Enabling Google Drive Backup

Server Snapshots and Local JSON Backups work immediately with zero Google setup. Only follow these steps if you want to offer optional Google Drive archiving:

1. Go to [Google Cloud Console](https://console.cloud.google.com/) and create a project.
2. Enable the **Google Drive API**.
3. Configure the **OAuth Consent Screen** and create an **OAuth 2.0 Client ID** of type **Web application**.
4. Under **Authorized JavaScript origins**, add your exact domain (e.g., `https://clinic.yourdomain.com`).
5. Copy the generated Client ID (`xxxxx.apps.googleusercontent.com`).
6. Open `public_html/config.json` in cPanel File Manager and set:
   ```json
   {
     "appTitle": "Homeopathic Clinic Management System",
     "apiBaseUrl": "./api",
     "googleDriveClientId": "YOUR_CLIENT_ID.apps.googleusercontent.com"
   }
   ```
7. Save and reload the browser. Clinics can now optionally connect their Google Drive inside **Backup & Recovery**.

---

## 11. Owner Troubleshooting & FAQ

**Q: I uploaded the app to cPanel, but I see "Server Database Configuration Required".**  
A: Verify that `public_html/api/config.php` exists (copied from `config.example.php`) and that `db_name`, `db_user`, `db_pass`, and `app_secret` no longer contain placeholder text (`YOUR_...` / `REPLACE_WITH_...`). If `db_host => 'localhost'` fails, change it to `'127.0.0.1'`.

**Q: Login succeeds, or returns 401 "Authentication required" immediately on cPanel.**  
A: Some shared hosts strip the `Authorization` header unless Apache passes it to PHP. Confirm `public_html/.htaccess` and `public_html/api/.htaccess` were uploaded (enable *Show Hidden Files* in cPanel File Manager). Both files contain the `RewriteRule .* - [E=HTTP_AUTHORIZATION:%{HTTP:Authorization}]` rule.

**Q: A clinic paid for renewal, but their doctors still see the expired lockout screen.**  
A: After updating the license in **Clinics & Licenses**, ask the clinic doctor to click **Retry Access** on the lockout screen (or sign in again).

**Q: Can a clinic change their computer clock to extend their license?**  
A: No. Every authenticated API call verifies `license_status = 'active'` and `license_expiry_ms > server_now` strictly on your server.

**Q: I forgot my own Platform Owner password. How do I recover it?**  
A: Because you own the cPanel MySQL database, you can reset your password hash directly in **cPanel → phpMyAdmin** (exact SQL command is documented in `docs/TECHNICAL_DOCUMENTATION.md`, Section 10.5).
