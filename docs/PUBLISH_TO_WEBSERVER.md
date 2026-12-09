# Step-by-Step Guide: Publishing to Your Own Web Server

This guide gives you exact, numbered steps to publish your **Homeopathic Clinic Management System** onto your own web hosting server (cPanel / Apache + PHP + MySQL, or Nginx VPS) with **zero AI Studio or Firebase dependency**.

---

## Before You Start — Checklist

### On Your Computer (Only Needed to Build `dist/`)
- **Node.js 18 or newer** installed (`node -v`) — only needed on your local computer to run the build command; your cPanel web server does **not** need Node.js.
- Your downloaded/exported project folder on your computer.

### On Your Web Hosting Server (cPanel / Shared Hosting)
- **PHP 8.1 or higher** (check **cPanel → MultiPHP Manager** or **Select PHP Version**; confirm `pdo_mysql`, `mbstring`, and `json` extensions are enabled).
- **MySQL 5.7+ / 8+ or MariaDB 10.3+** (standard in cPanel).
- **Apache `mod_rewrite`** enabled (standard in cPanel).
- **HTTPS / SSL certificate** (free via **cPanel → SSL/TLS Status → Run AutoSSL**).

---

## Step 1: Build the Production Package on Your Computer

1. Open a terminal / Command Prompt inside your project folder.
2. Install build dependencies:
   ```bash
   npm install
   ```
3. Build the production website:
   - **If publishing on a root domain or subdomain** (e.g., `https://yourdomain.com` or `https://clinic.yourdomain.com`):
     ```bash
     npm run build:cpanel
     ```
   - **If publishing inside a subfolder** (e.g., `https://yourdomain.com/clinic/`):
     - **Mac / Linux:**
       ```bash
       VITE_BASE_PATH=/clinic/ npm run build:cpanel
       ```
     - **Windows PowerShell:**
       ```powershell
       $env:VITE_BASE_PATH="/clinic/"; npm run build:cpanel
       ```
4. When the build finishes, you will have a **`dist/`** folder containing everything your web server needs:
   ```text
   dist/
   ├── .htaccess                  ← Apache routing + Authorization header passthrough
   ├── index.html                 ← Main app shell
   ├── config.json                ← Runtime title & optional Google Drive Client ID
   ├── config.example.json
   ├── manifest.webmanifest       ← PWA install manifest
   ├── sw.js / registerSW.js      ← Offline PWA service worker
   ├── favicon.ico, icon.svg, pwa-*.png
   ├── assets/                    ← Compiled JS & CSS bundles
   └── api/
       ├── .htaccess              ← Routes /api/* to index.php & blocks config.php downloads
       ├── index.php              ← Standalone PHP 8+ REST API
       ├── config.example.php     ← Server database config template
       └── schema.sql             ← Optional MySQL schema (tables auto-create automatically)
   ```

---

## Step 2: Zip the Contents of `dist/`

1. Open the **`dist/`** folder on your computer.
2. **Important:** Enable *"Show Hidden Files"* so **`.htaccess`** is included when you select all files!
   - **Mac:** Press `Cmd + Shift + .` inside Finder, select all items inside `dist/`, right-click → **Compress**.
   - **Windows:** In File Explorer → **View → Show → Hidden items**, select all items inside `dist/`, right-click → **Compress to ZIP file**.
   - **Terminal (Mac/Linux — safest method, includes all hidden `.htaccess` files automatically):**
     ```bash
     cd dist && zip -r ../clinic-release.zip . && cd ..
     ```
3. Make sure the zip file has `index.html`, `.htaccess`, and `api/` at its **top level** (not wrapped inside an extra `dist/` folder).

---

## Step 3: Create the MySQL Database in cPanel

1. Log in to **cPanel**.
2. Open **MySQL® Database Wizard** (under the **Databases** section).
3. **Create a Database:**
   - Enter a database name, e.g., `homeoclinic`.
   - Click **Next Step**.
   - Write down the **full database name** shown (cPanel adds a prefix, e.g., `cpaneluser_homeoclinic`).
4. **Create Database User:**
   - Enter a username, e.g., `clinicadmin`.
   - Click **Password Generator**, generate a strong password, copy it safely, and click **Use Password**.
   - Click **Create User**.
   - Write down the **full username** (e.g., `cpaneluser_clinicadmin`) and password.
5. **Add User to Database:**
   - Check the **ALL PRIVILEGES** box at the top.
   - Click **Make Changes** (or **Next Step**).

---

## Step 4: Upload & Extract Files on Your Web Server

1. In **cPanel**, open **File Manager**.
2. Click **Settings** (top-right corner), check **Show Hidden Files (dotfiles)**, and click **Save**.
3. Open your target web directory:
   - Root domain: `public_html/`
   - Subdomain (e.g., `clinic.yourdomain.com`): the document root folder assigned to that subdomain (e.g., `public_html/clinic/` or `clinic.yourdomain.com/`).
   - Subfolder (e.g., `yourdomain.com/clinic/`): create and open `public_html/clinic/`.
4. Click **Upload** (top toolbar), upload your `clinic-release.zip`, then return to File Manager.
5. Right-click `clinic-release.zip` → **Extract** → **Extract Files**.
6. Delete `clinic-release.zip` after extraction so no zip archive remains publicly accessible.
7. Confirm your folder on the server now looks like this:
   ```text
   public_html/                 (or your subdomain / subfolder)
   ├── .htaccess                ← MUST exist
   ├── index.html
   ├── config.json
   ├── sw.js
   ├── manifest.webmanifest
   ├── assets/
   └── api/
       ├── .htaccess            ← MUST exist
       ├── index.php
       ├── config.example.php
       └── schema.sql
   ```

---

## Step 5: Configure `api/config.php` with Your MySQL Credentials

1. Inside cPanel File Manager, open the **`api/`** folder.
2. Right-click **`config.example.php`** → **Copy** → set destination to `api/config.php` (inside the same `api/` folder) → click **Copy Files**.
3. Generate a random 64-character secret key for `app_secret`:
   - In cPanel **Terminal** (or on your local computer):
     ```bash
     php -r "echo bin2hex(random_bytes(32)) . PHP_EOL;"
     ```
   - *(Or generate a 64-character random password in any password manager using letters and numbers.)*
4. Right-click **`api/config.php`** → **Edit** and replace the placeholder values with your real Step 3 MySQL details:
   ```php
   <?php
   return [
       'db_host' => 'localhost', // If connection fails on some hosts, try '127.0.0.1'
       'db_port' => 3306,
       'db_name' => 'cpaneluser_homeoclinic',
       'db_user' => 'cpaneluser_clinicadmin',
       'db_pass' => 'YOUR_MYSQL_PASSWORD_FROM_STEP_3',

       // Paste your 64-character random secret key here
       'app_secret' => 'PASTE_YOUR_64_CHARACTER_RANDOM_SECRET_HERE',

       // Leave empty for standard same-domain hosting
       'allowed_origin' => '',

       // Login token lifetime in seconds (43200 = 12 hours)
       'token_ttl_seconds' => 43200,

       // Optional browser title shown on login/setup screens
       'app_title' => 'Homeopathic Clinic Management System',
   ];
   ```
5. Click **Save Changes**.
6. *(Recommended)* Right-click `api/config.php` → **Change Permissions** → set to **`0640`** (or `0600` if supported by your host).

> **No Manual SQL Import Needed:** You do **not** need to import `schema.sql`. On the very first visit, `api/index.php` automatically creates all 4 MySQL tables (`organizations`, `users`, `clinical_records`, `server_backups`).

---

## Step 6: Enable HTTPS (SSL) on Your Domain

HTTPS is strongly recommended for clinical privacy and **required** for PWA desktop/mobile installation and offline Service Worker caching.

1. In **cPanel**, open **SSL/TLS Status** (or **Let's Encrypt SSL**).
2. Select your domain/subdomain and click **Run AutoSSL** (wait 1–2 minutes for the certificate to activate).
3. To automatically redirect `http://` visitors to `https://`:
   - Open `public_html/.htaccess` in cPanel File Manager → **Edit**.
   - Uncomment lines 14–15 (remove the `#` signs):
     ```apache
     RewriteCond %{HTTPS} !=on
     RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]
     ```
   - Click **Save Changes**.

---

## Step 7: Verify Your Live Site & Claim Your Platform Owner Account

### 7.1 Quick API & Security Check
1. Open this URL in your browser:
   ```text
   https://yourdomain.com/api/status
   ```
   You should see a JSON response like:
   ```json
   {
     "configured": true,
     "initialized": false,
     "engine": "php-mysql",
     "appTitle": "Homeopathic Clinic Management System"
   }
   ```
2. Verify `api/config.php` is protected by visiting:
   ```text
   https://yourdomain.com/api/config.php
   ```
   You **must** see a **403 Forbidden** error (confirming `api/.htaccess` is blocking public access to your database credentials).

### 7.2 Create Your Platform Owner Account
1. Visit your main site URL:
   ```text
   https://yourdomain.com
   ```
2. The **Initial Platform Owner Setup** screen opens automatically.
3. Enter your **Owner Name**, **Owner Email**, **Master Password** (min. 8 characters), **Primary Clinic Name**, and **Default Currency**.
4. Choose whether to include starter sample data or begin with an empty database, then click **Create Platform Owner & Launch Clinic**.
5. Your Platform Owner account is created and signed in immediately, and the first-run setup screen **locks permanently**.
6. You can now open **Clinics & Licenses** in the sidebar to create isolated clinic organizations for your clients, set exact calendar expiry dates, and hand over Head Doctor credentials.

---

## Step 8: Optional Customizations (`config.json`)

Open `public_html/config.json` in cPanel File Manager to adjust branding or enable optional Google Drive backup without rebuilding:

```json
{
  "appTitle": "Your Brand Clinic Management",
  "apiBaseUrl": "./api",
  "googleDriveClientId": ""
}
```
- Leave `googleDriveClientId` empty if you only want built-in **MySQL Server Snapshots** and **Local JSON Backups**.
- To also allow optional Google Drive archiving, create a Google Cloud OAuth 2.0 Web Client ID with your exact `https://yourdomain.com` in **Authorized JavaScript origins** and paste the Client ID into `googleDriveClientId`.

---

## Alternative: Publishing on an Nginx + PHP-FPM VPS

If your server uses **Nginx** instead of Apache/cPanel:
1. Install PHP 8.1+ with `php-fpm`, `php-mysql`, `php-mbstring`, and MySQL/MariaDB.
2. Upload the contents of `dist/` to `/var/www/homeo-clinic-cms/`.
3. Copy `/var/www/homeo-clinic-cms/api/config.example.php` to `config.php` and enter your MySQL credentials + `app_secret`.
4. Copy the provided Nginx config template from `deploy/nginx.conf.example` to `/etc/nginx/sites-available/clinic.yourdomain.com`, update `server_name` and `fastcgi_pass` (to match your server's PHP-FPM socket), enable the site, and run Certbot for HTTPS:
   ```bash
   sudo ln -s /etc/nginx/sites-available/clinic.yourdomain.com /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   sudo certbot --nginx -d clinic.yourdomain.com
   ```

---

## How to Publish Future Updates Safely

Whenever you make changes to the app and want to update your live web server:
1. Run `npm run lint && npm run build:cpanel` on your computer.
2. Zip the contents of `dist/` — **remove `config.json` from the zip** (or back up your live `public_html/config.json` first) so your live branding / Google Drive Client ID is preserved.
3. Notice `dist/api/` only includes `config.example.php` (never `config.php`), so extracting an update zip will **never overwrite** your live `public_html/api/config.php` or touch your MySQL database data.
4. Upload and extract the update zip into `public_html/`, delete the zip file, and reload your site.

---

## Troubleshooting Quick Reference

| Issue | Likely Cause | Fix |
| :--- | :--- | :--- |
| `/api/status` shows `"configured": false` | `api/config.php` missing or still has `YOUR_...` placeholders, or wrong MySQL credentials | Double-check `db_name`, `db_user`, `db_pass`, and `app_secret` in `api/config.php`. Try changing `db_host` from `'localhost'` to `'127.0.0.1'`. |
| `/api/status` returns **404 Not Found** | `api/.htaccess` was not uploaded or Apache `mod_rewrite` is off | Enable *Show Hidden Files* in cPanel File Manager and verify both `public_html/.htaccess` and `public_html/api/.htaccess` exist. |
| **500 Internal Server Error** on `/api/status` | Server is running PHP 7.x or missing `pdo_mysql` | Open **cPanel → MultiPHP Manager** and switch the domain to **PHP 8.1, 8.2, or 8.3** with `pdo_mysql` enabled. |
| Sign-in succeeds, then immediately says **401 Authentication required** | Shared host strips `Authorization` header | Confirm the `RewriteRule .* - [e=HTTP_AUTHORIZATION:%1]` lines exist in both `.htaccess` and `api/.htaccess`. |
| Blank white page when hosted in a subfolder (`/clinic/`) | Built without `VITE_BASE_PATH` | Rebuild with `VITE_BASE_PATH=/clinic/ npm run build:cpanel` and re-upload `dist/`. |
| PWA **Install** button doesn't appear | Site is opened over `http://` instead of `https://` | Enable AutoSSL in cPanel and open the site using `https://`. |
