# Self-Hosted Deployment Guide (cPanel / Apache / Nginx)

This Homeopathic Clinic Management System is **100% standalone** — zero Firebase, zero AI Studio dependency, zero third-party login requirement, and zero Composer dependencies.

- **Frontend:** Offline-first React PWA with per-clinic IndexedDB caching and automatic background sync queue.
- **Backend:** Pure **PHP 8+ REST API** (`api/index.php`) + **MySQL / MariaDB** (PDO prepared statements, `password_hash`, HMAC-SHA256 Bearer tokens).
- **Backups:** Built-in MySQL Server Snapshots + 100% Offline Local JSON Export/Restore + Optional Google Drive Backup.

---

## Quick 4-Step Deployment on cPanel (Shared Web Hosting)

### Step 1: Build the Production Package
Run on your computer:
```bash
npm install
npm run build:cpanel
```
This creates a ready-to-upload `dist/` folder containing:
- The compiled frontend app (`index.html`, `assets/`, PWA manifest & service worker)
- `.htaccess` (Apache SPA fallback + `Authorization` header passthrough)
- `config.json` (optional app title / Google Drive client ID)
- `api/` (`index.php`, `config.example.php`, `schema.sql`, and `api/.htaccess`)

### Step 2: Upload to cPanel `public_html/`
1. Zip the **contents** of the `dist/` folder (so `index.html`, `.htaccess`, and `api/` are at the top level of the zip).
2. Open **cPanel → File Manager → `public_html/`** (or a subfolder such as `public_html/clinic/`).
3. Upload and extract the zip file.
4. Make sure hidden files (`.htaccess` and `api/.htaccess`) are present (enable *"Show Hidden Files"* in cPanel File Manager Settings).

### Step 3: Create MySQL Database & Configure `api/config.php`
1. Open **cPanel → MySQL Database Wizard**.
2. Create a new database (e.g. `cpaneluser_homeoclinic`) and a new MySQL user with a strong password.
3. Grant **ALL PRIVILEGES** to that user on the new database.
4. In **cPanel File Manager**, open `public_html/api/`:
   - Copy `config.example.php` to **`config.php`**.
   - Edit `config.php` and enter your `db_host` (`127.0.0.1`), `db_name`, `db_user`, `db_pass`, and a random 64-character `app_secret` string.
5. *(Optional)* You do **not** need to import `schema.sql` manually — `api/index.php` automatically creates all 4 MySQL tables on first connection. (`schema.sql` is also included if you prefer importing via phpMyAdmin.)

> **Security Note:** `api/.htaccess` automatically blocks public web access to `api/config.php`, `api/config.example.php`, and `api/schema.sql`. Always serve your clinic over **HTTPS** (free Let's Encrypt / AutoSSL in cPanel).

### Step 4: Open Your Website & Claim Platform Owner Account
1. Visit `https://yourdomain.com` in your browser.
2. On first run with an empty database, the **Initial Platform Owner Setup** screen appears automatically.
3. Enter your Owner Name, Owner Email, Master Password, and Primary Clinic Name, then click **Create Platform Owner & Launch Clinic**.
4. Once created, the bootstrap screen locks permanently and your site transitions to normal Email & Password sign-in.

---

## Managing Multiple Clinics, Staff & Passwords (No SMTP Required)

- **Add New Clinics (Platform Owner):** Open **Clinics & Licenses** in the sidebar to create isolated clinics, assign a 6-month / 1-year / custom-day license, set the Head Doctor's initial password, copy credentials with one click, suspend/reactivate licenses, or reset any Head Doctor's password.
- **Add Assistant Doctors (Head Doctor):** Open **Doctor Profiles** in the sidebar to create Assistant Doctor accounts with an initial password, reset Assistant passwords at any time, disable/enable accounts, or preview Assistant mode.
- **Self Password Change:** Every signed-in doctor can update their own password via **Change Password** in the sidebar footer.

---

## Hosting in a Subfolder (e.g. `https://yourdomain.com/clinic/`)

Build with `VITE_BASE_PATH` set to your subfolder path:
```bash
VITE_BASE_PATH=/clinic/ npm run build:cpanel
```
Upload the contents of `dist/` into `public_html/clinic/` and configure `public_html/clinic/api/config.php`. Because `config.json` uses `"apiBaseUrl": "./api"`, API requests automatically resolve to `/clinic/api/*`.

---

## Deploying on Nginx VPS

Use the provided template at `deploy/nginx.conf.example`. Make sure PHP 8.1+ (`php-fpm`, `php-pdo`, `php-mysql`) is installed and update `fastcgi_pass` to match your server's PHP-FPM socket.

---

## Optional: Enabling Off-Site Google Drive Backup

Server Backups (MySQL snapshots) and Local JSON Backups work out of the box with zero Google setup. If you also want optional Google Drive archiving:
1. Create a **Web Application OAuth 2.0 Client ID** in Google Cloud Console and enable the **Google Drive API**.
2. Add your exact website origin (e.g. `https://clinic.yourdomain.com`) under **Authorized JavaScript origins**.
3. Open `public_html/config.json` in cPanel File Manager and set `"googleDriveClientId": "YOUR_CLIENT_ID.apps.googleusercontent.com"`.
4. Reload the page — the Google Drive tab in **Backup & Recovery** will activate automatically.
