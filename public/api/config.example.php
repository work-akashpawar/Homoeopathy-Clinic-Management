<?php
/**
 * Homeopathic Clinic Management System — Server Database Configuration
 *
 * SETUP ON cPANEL:
 * 1. Copy this file to `api/config.php` inside your public_html/api/ folder.
 * 2. Create a MySQL database & user in cPanel -> MySQL Databases (grant ALL PRIVILEGES).
 * 3. Fill in your MySQL details and a long random APP_SECRET below.
 *    (api/.htaccess blocks direct browser access to config.php.)
 */

return [
    'db_host' => 'localhost',
    'db_port' => 3306,
    'db_name' => 'YOUR_CPANEL_DB_NAME',
    'db_user' => 'YOUR_CPANEL_DB_USER',
    'db_pass' => 'YOUR_CPANEL_DB_PASSWORD',

    // Generate a random 64-character secret string for signing login tokens
    // Example command: php -r "echo bin2hex(random_bytes(32));"
    'app_secret' => 'REPLACE_WITH_A_LONG_RANDOM_SECRET_KEY',

    // Optional: set your exact production origin if frontend is hosted separately
    // Leave empty for standard same-domain cPanel hosting (recommended)
    'allowed_origin' => '',

    // Session token lifetime in seconds (default: 12 hours)
    'token_ttl_seconds' => 43200,

    // Optional default app title
    'app_title' => 'Homeopathic Clinic Management System',
];
