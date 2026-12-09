<?php
declare(strict_types=1);

/**
 * Homeopathic Clinic Management System — Standalone PHP 8+ / MySQL REST API
 * Zero external packages (pure PHP PDO + password_hash + HMAC-SHA256 tokens).
 */

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate');
header('X-Content-Type-Options: nosniff');

// ============================================================================
// Load Server Configuration
// ============================================================================
$configPath = __DIR__ . '/config.php';
$config = file_exists($configPath) ? require $configPath : null;

if (is_array($config) && !empty($config['allowed_origin'])) {
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin !== '' && $origin === $config['allowed_origin']) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Vary: Origin');
        header('Access-Control-Allow-Headers: Authorization, Content-Type, X-Requested-With');
        header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
    }
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// ============================================================================
// Response & Validation Helpers
// ============================================================================
function sendJson(array $payload, int $status = 200): never
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function sendError(string $message, int $status = 400, string $code = 'BAD_REQUEST', array $extra = []): never
{
    sendJson(array_merge(['error' => $message, 'code' => $code], $extra), $status);
}

function readJsonBody(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        sendError('Invalid JSON request payload.', 400, 'INVALID_JSON');
    }
    return $decoded;
}

function nowIso(): string
{
    return gmdate('Y-m-d\TH:i:s.000\Z');
}

function nowMs(): int
{
    return (int) floor(microtime(true) * 1000);
}

function sanitizeId(string $raw, string $prefix = 'rec'): string
{
    $cleaned = preg_replace('/[^a-zA-Z0-9_\-]/', '_', trim($raw)) ?? '';
    if ($cleaned === '') {
        $cleaned = $prefix . '_' . bin2hex(random_bytes(8));
    }
    return substr($cleaned, 0, 128);
}

function isValidId(string $id): bool
{
    return $id !== '' && strlen($id) <= 128 && (bool) preg_match('/^[a-zA-Z0-9_\-]+$/', $id);
}

function normalizeEmail(string $email): string
{
    return strtolower(trim($email));
}

function isValidEmail(string $email): bool
{
    return filter_var($email, FILTER_VALIDATE_EMAIL) !== false && strlen($email) <= 160;
}

function clampStr(string $value, int $max, string $fallback = ''): string
{
    $trimmed = trim($value);
    if ($trimmed === '') {
        return $fallback;
    }
    return mb_substr($trimmed, 0, $max, 'UTF-8');
}

function parseExactExpiryDateMs(mixed $dateStr, mixed $tzOffsetMinutesRaw = 0): ?int
{
    $clean = trim((string) ($dateStr ?? ''));
    if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $clean, $matches)) {
        return null;
    }
    $year = (int) $matches[1];
    $month = (int) $matches[2];
    $day = (int) $matches[3];
    if ($year < 2020 || $year > 2125 || !checkdate($month, $day, $year)) {
        return null;
    }
    $utcEndSec = gmmktime(23, 59, 59, $month, $day, $year);
    if ($utcEndSec === false) {
        return null;
    }
    $tzNum = is_numeric($tzOffsetMinutesRaw) ? (int) round((float) $tzOffsetMinutesRaw) : 0;
    $clampedTzOffset = max(-840, min(840, $tzNum));
    return ($utcEndSec * 1000) + 999 + ($clampedTzOffset * 60 * 1000);
}

function base64UrlEncode(string $data): string
{
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function base64UrlDecode(string $data): string|false
{
    $remainder = strlen($data) % 4;
    if ($remainder > 0) {
        $data .= str_repeat('=', 4 - $remainder);
    }
    return base64_decode(strtr($data, '-_', '+/'), true);
}

function getBearerToken(): ?string
{
    $header = $_SERVER['HTTP_AUTHORIZATION']
        ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION']
        ?? '';
    if ($header === '' && function_exists('getallheaders')) {
        $headers = getallheaders();
        foreach ($headers as $k => $v) {
            if (strtolower((string) $k) === 'authorization') {
                $header = (string) $v;
                break;
            }
        }
    }
    if (preg_match('/^Bearer\s+(\S+)$/i', trim($header), $matches)) {
        return $matches[1];
    }
    return null;
}

function getAppSecret(array $config): string
{
    $secret = (string) ($config['app_secret'] ?? '');
    if ($secret === '' || str_starts_with($secret, 'REPLACE_WITH_') || strlen($secret) < 16) {
        sendError('Server app_secret is not configured properly in api/config.php.', 503, 'SERVER_CONFIG_ERROR');
    }
    return $secret;
}

function createAuthToken(array $userRow, array $config): string
{
    $secret = getAppSecret($config);
    $ttl = max(300, (int) ($config['token_ttl_seconds'] ?? 43200));
    $payload = [
        'uid' => $userRow['id'],
        'tv' => (int) $userRow['token_version'],
        'iat' => time(),
        'exp' => time() + $ttl,
    ];
    $headerB64 = base64UrlEncode(json_encode(['alg' => 'HS256', 'typ' => 'JWT']));
    $payloadB64 = base64UrlEncode(json_encode($payload));
    $sig = hash_hmac('sha256', $headerB64 . '.' . $payloadB64, $secret, true);
    return $headerB64 . '.' . $payloadB64 . '.' . base64UrlEncode($sig);
}

function verifyAuthToken(string $token, array $config): ?array
{
    $parts = explode('.', $token);
    if (count($parts) !== 3) {
        return null;
    }
    [$headerB64, $payloadB64, $sigB64] = $parts;
    $secret = getAppSecret($config);
    $expectedSig = base64UrlEncode(hash_hmac('sha256', $headerB64 . '.' . $payloadB64, $secret, true));
    if (!hash_equals($expectedSig, $sigB64)) {
        return null;
    }
    $decodedJson = base64UrlDecode($payloadB64);
    if ($decodedJson === false) {
        return null;
    }
    $payload = json_decode($decodedJson, true);
    if (!is_array($payload) || empty($payload['uid']) || empty($payload['exp'])) {
        return null;
    }
    if ((int) $payload['exp'] < time()) {
        return null;
    }
    return $payload;
}

// ============================================================================
// Database Connection & Auto-Schema Initialization
// ============================================================================
function isConfigPopulated(?array $config): bool
{
    if (!is_array($config)) {
        return false;
    }
    foreach (['db_host', 'db_name', 'db_user', 'app_secret'] as $key) {
        $val = trim((string) ($config[$key] ?? ''));
        if ($val === '' || str_starts_with($val, 'YOUR_') || str_starts_with($val, 'REPLACE_WITH_')) {
            return false;
        }
    }
    return true;
}

function connectDatabase(array $config): PDO
{
    $host = (string) ($config['db_host'] ?? 'localhost');
    $port = (int) ($config['db_port'] ?? 3306);
    $dbName = (string) ($config['db_name'] ?? '');
    $user = (string) ($config['db_user'] ?? '');
    $pass = (string) ($config['db_pass'] ?? '');

    $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $host, $port, $dbName);
    $pdo = new PDO($dsn, $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);

    ensureSchema($pdo);
    return $pdo;
}

function ensureSchema(PDO $pdo): void
{
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS `organizations` (
          `id` VARCHAR(128) NOT NULL,
          `name` VARCHAR(160) NOT NULL,
          `owner_email` VARCHAR(160) NOT NULL,
          `license_status` ENUM('active', 'suspended', 'expired') NOT NULL DEFAULT 'active',
          `license_plan` ENUM('6_months', '1_year', 'custom') NOT NULL DEFAULT '1_year',
          `license_duration_days` INT NOT NULL DEFAULT 365,
          `license_start_date` VARCHAR(64) NOT NULL,
          `license_expiry_date` VARCHAR(64) NOT NULL,
          `license_expiry_ms` BIGINT NOT NULL,
          `clinic_settings_json` LONGTEXT NOT NULL,
          `created_by` VARCHAR(128) NOT NULL,
          `created_at` VARCHAR(64) NOT NULL,
          `updated_at` VARCHAR(64) NOT NULL,
          PRIMARY KEY (`id`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS `users` (
          `id` VARCHAR(128) NOT NULL,
          `org_id` VARCHAR(128) NOT NULL,
          `email` VARCHAR(160) NOT NULL,
          `display_name` VARCHAR(120) NOT NULL,
          `password_hash` VARCHAR(255) NOT NULL,
          `role` ENUM('super_admin', 'head_doctor', 'assistant') NOT NULL DEFAULT 'assistant',
          `status` ENUM('active', 'disabled') NOT NULL DEFAULT 'active',
          `token_version` INT NOT NULL DEFAULT 1,
          `created_by` VARCHAR(128) NOT NULL,
          `created_at` VARCHAR(64) NOT NULL,
          `updated_at` VARCHAR(64) NOT NULL,
          PRIMARY KEY (`id`),
          UNIQUE KEY `uniq_users_email` (`email`),
          KEY `idx_users_org` (`org_id`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS `clinical_records` (
          `org_id` VARCHAR(128) NOT NULL,
          `collection_name` VARCHAR(32) NOT NULL,
          `record_id` VARCHAR(128) NOT NULL,
          `data_json` LONGTEXT NOT NULL,
          `created_by` VARCHAR(128) NOT NULL,
          `created_by_name` VARCHAR(120) NOT NULL DEFAULT '',
          `created_by_role` VARCHAR(32) NOT NULL DEFAULT 'head_doctor',
          `updated_by` VARCHAR(128) NOT NULL,
          `created_at` VARCHAR(64) NOT NULL,
          `updated_at` VARCHAR(64) NOT NULL,
          PRIMARY KEY (`org_id`, `collection_name`, `record_id`),
          KEY `idx_records_org_col` (`org_id`, `collection_name`),
          KEY `idx_records_org_creator` (`org_id`, `created_by`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS `server_backups` (
          `id` VARCHAR(128) NOT NULL,
          `org_id` VARCHAR(128) NOT NULL,
          `label` VARCHAR(160) NOT NULL,
          `snapshot_json` LONGTEXT NOT NULL,
          `patient_count` INT NOT NULL DEFAULT 0,
          `case_count` INT NOT NULL DEFAULT 0,
          `appointment_count` INT NOT NULL DEFAULT 0,
          `invoice_count` INT NOT NULL DEFAULT 0,
          `expense_count` INT NOT NULL DEFAULT 0,
          `approx_size_bytes` INT NOT NULL DEFAULT 0,
          `created_by` VARCHAR(128) NOT NULL,
          `created_by_name` VARCHAR(120) NOT NULL DEFAULT '',
          `created_at` VARCHAR(64) NOT NULL,
          PRIMARY KEY (`id`),
          KEY `idx_backups_org_created` (`org_id`, `created_at`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");
}

// ============================================================================
// Domain Serializers & Permission Helpers
// ============================================================================
const ALLOWED_COLLECTIONS = ['patients', 'cases', 'appointments', 'inventory', 'invoices', 'expenses'];

function defaultClinicSettings(string $clinicName, string $ownerName, string $ownerEmail, string $currencySymbol = '₹'): array
{
    return [
        'clinicName' => $clinicName,
        'tagline' => 'Classical Constitutional Homeopathy & Holistic Care',
        'doctorName' => $ownerName,
        'qualification' => 'BHMS, MD (Hom)',
        'regNumber' => 'REG-HOMEO-001',
        'phone' => '',
        'email' => $ownerEmail,
        'address' => '',
        'currencySymbol' => $currencySymbol,
        'newPatientFee' => 500,
        'followUpPatientFee' => 300,
        'defaultConsultationFee' => 500,
        'defaultFollowupFee' => 300,
        'patientRegPrefix' => 'PHC',
        'patientRegStartNumber' => 1001,
        'driveConfig' => [
            'clientId' => '',
            'apiKey' => '',
            'isConnected' => false,
            'userEmail' => '',
            'userName' => '',
            'userPhoto' => '',
            'lastBackupTime' => null,
            'lastBackupFileId' => null,
            'isDemoDrive' => false,
            'autoSyncIntervalMinutes' => 60,
            'autoSyncSchedule' => '1_hour',
            'retentionDays' => 30,
            'retentionVersions' => 30,
        ],
    ];
}

function serializeOrganization(array $row): array
{
    $settings = json_decode((string) $row['clinic_settings_json'], true);
    if (!is_array($settings)) {
        $settings = defaultClinicSettings((string) $row['name'], 'Head Doctor', (string) $row['owner_email']);
    }
    return [
        'id' => (string) $row['id'],
        'name' => (string) $row['name'],
        'ownerEmail' => (string) $row['owner_email'],
        'licenseStatus' => (string) $row['license_status'],
        'licensePlan' => (string) $row['license_plan'],
        'licenseDurationDays' => (int) $row['license_duration_days'],
        'licenseStartDate' => (string) $row['license_start_date'],
        'licenseExpiryDate' => (string) $row['license_expiry_date'],
        'licenseExpiryMs' => (int) $row['license_expiry_ms'],
        'clinicSettings' => $settings,
        'createdBy' => (string) $row['created_by'],
        'createdAt' => (string) $row['created_at'],
        'updatedAt' => (string) $row['updated_at'],
    ];
}

function serializeMember(array $row): array
{
    return [
        'uid' => (string) $row['id'],
        'orgId' => (string) $row['org_id'],
        'email' => (string) $row['email'],
        'displayName' => (string) $row['display_name'],
        'role' => $row['role'] === 'super_admin' ? 'head_doctor' : (string) $row['role'],
        'isSuperAdmin' => $row['role'] === 'super_admin',
        'status' => (string) $row['status'],
        'invitedBy' => (string) $row['created_by'],
        'createdAt' => (string) $row['created_at'],
        'updatedAt' => (string) $row['updated_at'],
    ];
}

function buildActor(array $userRow, array $org): array
{
    $isSuperAdmin = $userRow['role'] === 'super_admin';
    $effectiveRole = $isSuperAdmin ? 'super_admin' : (string) $userRow['role'];
    $clinicRole = $isSuperAdmin ? 'head_doctor' : (string) $userRow['role'];

    return [
        'uid' => (string) $userRow['id'],
        'email' => (string) $userRow['email'],
        'displayName' => (string) $userRow['display_name'],
        'orgId' => $org['id'],
        'orgName' => $org['name'],
        'role' => $clinicRole,
        'isSuperAdmin' => $isSuperAdmin,
        'effectiveRole' => $effectiveRole,
    ];
}

function isOrgLicenseActive(array $org): bool
{
    return ($org['licenseStatus'] ?? '') === 'active' && (int) ($org['licenseExpiryMs'] ?? 0) > nowMs();
}

function fetchOrgById(PDO $pdo, string $orgId): ?array
{
    $stmt = $pdo->prepare('SELECT * FROM organizations WHERE id = ? LIMIT 1');
    $stmt->execute([$orgId]);
    $row = $stmt->fetch();
    return $row ? serializeOrganization($row) : null;
}

function fetchAllOrgs(PDO $pdo): array
{
    $stmt = $pdo->query('SELECT * FROM organizations ORDER BY created_at ASC');
    return array_map('serializeOrganization', $stmt->fetchAll());
}

function requireAuth(PDO $pdo, array $config): array
{
    $token = getBearerToken();
    if (!$token) {
        sendError('Authentication required. Please sign in.', 401, 'UNAUTHENTICATED');
    }
    $claims = verifyAuthToken($token, $config);
    if (!$claims) {
        sendError('Your session has expired. Please sign in again.', 401, 'TOKEN_EXPIRED');
    }
    $stmt = $pdo->prepare('SELECT * FROM users WHERE id = ? LIMIT 1');
    $stmt->execute([$claims['uid']]);
    $user = $stmt->fetch();
    if (!$user) {
        sendError('User account not found.', 401, 'USER_NOT_FOUND');
    }
    if ((int) $user['token_version'] !== (int) ($claims['tv'] ?? -1)) {
        sendError('Your session was invalidated because your password or account status changed. Please sign in again.', 401, 'SESSION_REVOKED');
    }
    if ($user['status'] !== 'active') {
        sendError('Your clinic account has been disabled by your Head Doctor or Platform Owner.', 403, 'ACCOUNT_DISABLED');
    }
    return $user;
}

function requireOrgAccess(PDO $pdo, array $user, string $orgId, bool $requireHeadDoctor = false): array
{
    if (!isValidId($orgId)) {
        sendError('Invalid organization ID.', 400, 'INVALID_ORG_ID');
    }
    $org = fetchOrgById($pdo, $orgId);
    if (!$org) {
        sendError('Clinic organization not found.', 404, 'ORG_NOT_FOUND');
    }
    $isSuperAdmin = $user['role'] === 'super_admin';
    if (!$isSuperAdmin) {
        if ($user['org_id'] !== $orgId) {
            sendError('Access denied: You do not belong to this clinic organization.', 403, 'ORG_FORBIDDEN');
        }
        if (!isOrgLicenseActive($org)) {
            $reason = $org['licenseStatus'] === 'suspended'
                ? 'This clinic license has been suspended by the platform owner.'
                : 'This clinic license has expired. Please contact the platform owner to renew access.';
            sendError($reason, 403, 'LICENSE_BLOCKED', ['organization' => $org]);
        }
        if ($requireHeadDoctor && $user['role'] !== 'head_doctor') {
            sendError('Permission denied: Only Head Doctors or the Platform Owner can perform this action.', 403, 'HEAD_DOCTOR_ONLY');
        }
    }
    return $org;
}

// ============================================================================
// Route Dispatcher
// ============================================================================
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$requestUri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$scriptDir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/api/index.php')), '/');
$route = $requestUri;
if ($scriptDir !== '' && str_starts_with($route, $scriptDir)) {
    $route = substr($route, strlen($scriptDir));
}
if (str_starts_with($route, '/index.php')) {
    $route = substr($route, strlen('/index.php'));
}
$route = '/' . ltrim($route, '/');
if ($route !== '/') {
    $route = rtrim($route, '/');
}

// 1. GET /api/status (Public health & setup check)
if ($method === 'GET' && ($route === '/status' || $route === '/')) {
    if (!isConfigPopulated($config)) {
        sendJson([
            'configured' => false,
            'initialized' => false,
            'engine' => 'php-mysql',
            'appTitle' => 'Homeopathic Clinic Management System',
            'setupError' => 'Copy api/config.example.php to api/config.php and enter your cPanel MySQL database details.',
        ]);
    }
    try {
        $pdo = connectDatabase($config);
        $count = (int) $pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
        sendJson([
            'configured' => true,
            'initialized' => $count > 0,
            'engine' => 'php-mysql',
            'appTitle' => (string) ($config['app_title'] ?? 'Homeopathic Clinic Management System'),
        ]);
    } catch (Throwable $e) {
        sendJson([
            'configured' => false,
            'initialized' => false,
            'engine' => 'php-mysql',
            'appTitle' => (string) ($config['app_title'] ?? 'Homeopathic Clinic Management System'),
            'setupError' => 'Could not connect to MySQL database. Verify db_host, db_name, db_user, and db_pass in api/config.php.',
        ]);
    }
}

// All other endpoints require a working MySQL database connection
if (!isConfigPopulated($config)) {
    sendError('Server database is not configured yet. Configure api/config.php first.', 503, 'DB_NOT_CONFIGURED');
}

try {
    $pdo = connectDatabase($config);
} catch (Throwable $e) {
    sendError('Could not connect to MySQL database. Check api/config.php credentials.', 503, 'DB_CONNECT_FAILED');
}

// 2. POST /api/auth/bootstrap (One-time Initial Platform Owner Setup)
if ($method === 'POST' && $route === '/auth/bootstrap') {
    $existingUsers = (int) $pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
    if ($existingUsers > 0) {
        sendError('Platform owner setup has already been completed.', 403, 'ALREADY_INITIALIZED');
    }

    $body = readJsonBody();
    $ownerName = clampStr((string) ($body['ownerName'] ?? ''), 120);
    $email = normalizeEmail((string) ($body['email'] ?? ''));
    $password = (string) ($body['password'] ?? '');
    $clinicName = clampStr((string) ($body['clinicName'] ?? 'Preetha Homeopathic Clinic'), 160, 'Preetha Homeopathic Clinic');
    $currencySymbol = clampStr((string) ($body['currencySymbol'] ?? '₹'), 8, '₹');
    $seedRecords = isset($body['seedData']) && is_array($body['seedData']) ? $body['seedData'] : null;

    if ($ownerName === '' || !isValidEmail($email)) {
        sendError('Please enter a valid owner name and email address.', 400);
    }
    if (strlen($password) < 8) {
        sendError('Master password must be at least 8 characters long.', 400);
    }

    $now = nowIso();
    $nowMsVal = nowMs();
    $durationDays = 365;
    $expiryMs = $nowMsVal + ($durationDays * 86400 * 1000);
    $expiryIso = gmdate('Y-m-d\TH:i:s.000\Z', (int) floor($expiryMs / 1000));

    $orgId = 'org_primary_clinic';
    $userId = 'usr_owner_' . bin2hex(random_bytes(6));
    $settings = defaultClinicSettings($clinicName, $ownerName, $email, $currencySymbol);
    if ($seedRecords && isset($seedRecords['clinicSettings']) && is_array($seedRecords['clinicSettings'])) {
        $settings = array_merge($settings, $seedRecords['clinicSettings'], [
            'clinicName' => $clinicName,
            'doctorName' => $ownerName,
            'email' => $email,
            'currencySymbol' => $currencySymbol,
        ]);
    }

    $passwordHash = password_hash($password, PASSWORD_DEFAULT);

    $pdo->beginTransaction();
    try {
        $orgStmt = $pdo->prepare('
            INSERT INTO organizations
            (id, name, owner_email, license_status, license_plan, license_duration_days, license_start_date, license_expiry_date, license_expiry_ms, clinic_settings_json, created_by, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ');
        $orgStmt->execute([
            $orgId,
            $clinicName,
            $email,
            'active',
            '1_year',
            $durationDays,
            $now,
            $expiryIso,
            $expiryMs,
            json_encode($settings, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            $userId,
            $now,
            $now,
        ]);

        $userStmt = $pdo->prepare('
            INSERT INTO users
            (id, org_id, email, display_name, password_hash, role, status, token_version, created_by, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ');
        $userStmt->execute([
            $userId,
            $orgId,
            $email,
            $ownerName,
            $passwordHash,
            'super_admin',
            'active',
            1,
            $userId,
            $now,
            $now,
        ]);

        // Optional starter clinical records sent by first-run wizard
        if ($seedRecords) {
            $recStmt = $pdo->prepare('
                INSERT INTO clinical_records
                (org_id, collection_name, record_id, data_json, created_by, created_by_name, created_by_role, updated_by, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ');
            foreach (ALLOWED_COLLECTIONS as $col) {
                if (isset($seedRecords[$col]) && is_array($seedRecords[$col])) {
                    foreach ($seedRecords[$col] as $item) {
                        if (!is_array($item)) continue;
                        $recId = sanitizeId((string) ($item['id'] ?? ''), substr($col, 0, 3));
                        $item['id'] = $recId;
                        $item['orgId'] = $orgId;
                        $item['createdBy'] = $userId;
                        $item['createdByName'] = $ownerName;
                        $item['createdByRole'] = 'super_admin';
                        $item['updatedBy'] = $userId;
                        $item['createdAt'] = $now;
                        $item['updatedAt'] = $now;
                        $recStmt->execute([
                            $orgId,
                            $col,
                            $recId,
                            json_encode($item, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                            $userId,
                            $ownerName,
                            'super_admin',
                            $userId,
                            $now,
                            $now,
                        ]);
                    }
                }
            }
        }

        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        sendError('Could not initialize platform owner account.', 500, 'BOOTSTRAP_FAILED');
    }

    $userFetch = $pdo->prepare('SELECT * FROM users WHERE id = ? LIMIT 1');
    $userFetch->execute([$userId]);
    $userRow = $userFetch->fetch();
    $org = fetchOrgById($pdo, $orgId);
    $token = createAuthToken($userRow, $config);

    sendJson([
        'token' => $token,
        'actor' => buildActor($userRow, $org),
        'organization' => $org,
        'allOrganizations' => [$org],
    ], 201);
}

// 3. POST /api/auth/login
if ($method === 'POST' && $route === '/auth/login') {
    $body = readJsonBody();
    $email = normalizeEmail((string) ($body['email'] ?? ''));
    $password = (string) ($body['password'] ?? '');

    if (!isValidEmail($email) || $password === '') {
        sendError('Please enter your clinic email and password.', 400);
    }

    $stmt = $pdo->prepare('SELECT * FROM users WHERE email = ? LIMIT 1');
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, (string) $user['password_hash'])) {
        sendError('Invalid email or password. Ask your Head Doctor or Platform Owner if you need a password reset.', 401, 'INVALID_CREDENTIALS');
    }

    if ($user['status'] !== 'active') {
        sendError('Your staff account is currently disabled. Please contact your Head Doctor or Platform Owner.', 403, 'ACCOUNT_DISABLED');
    }

    $isSuperAdmin = $user['role'] === 'super_admin';
    $allOrgs = $isSuperAdmin ? fetchAllOrgs($pdo) : [];
    $org = fetchOrgById($pdo, (string) $user['org_id']);
    if (!$org && $isSuperAdmin && count($allOrgs) > 0) {
        $org = $allOrgs[0];
    }
    if (!$org) {
        sendError('No clinic organization is linked to this account.', 403, 'UNASSIGNED');
    }

    if (!$isSuperAdmin && !isOrgLicenseActive($org)) {
        $reason = $org['licenseStatus'] === 'suspended'
            ? 'This clinic license has been suspended by the platform owner.'
            : 'This clinic license has expired. Please contact the platform owner to renew your license.';
        sendError($reason, 403, 'LICENSE_BLOCKED', ['organization' => $org]);
    }

    $token = createAuthToken($user, $config);
    sendJson([
        'token' => $token,
        'actor' => buildActor($user, $org),
        'organization' => $org,
        'allOrganizations' => $isSuperAdmin ? $allOrgs : [$org],
    ]);
}

// 4. GET /api/auth/me
if ($method === 'GET' && $route === '/auth/me') {
    $user = requireAuth($pdo, $config);
    $isSuperAdmin = $user['role'] === 'super_admin';
    $preferredOrgId = isset($_GET['orgId']) ? trim((string) $_GET['orgId']) : '';

    $allOrgs = $isSuperAdmin ? fetchAllOrgs($pdo) : [];
    $targetOrgId = ($isSuperAdmin && isValidId($preferredOrgId)) ? $preferredOrgId : (string) $user['org_id'];
    $org = fetchOrgById($pdo, $targetOrgId);
    if (!$org && $isSuperAdmin && count($allOrgs) > 0) {
        $org = $allOrgs[0];
    }
    if (!$org) {
        sendError('Assigned clinic organization not found.', 404, 'ORG_NOT_FOUND');
    }
    if (!$isSuperAdmin && !isOrgLicenseActive($org)) {
        $reason = $org['licenseStatus'] === 'suspended'
            ? 'This clinic license has been suspended by the platform owner.'
            : 'This clinic license has expired. Please contact the platform owner to renew your license.';
        sendError($reason, 403, 'LICENSE_BLOCKED', ['organization' => $org]);
    }

    sendJson([
        'actor' => buildActor($user, $org),
        'organization' => $org,
        'allOrganizations' => $isSuperAdmin ? $allOrgs : [$org],
    ]);
}

// 5. POST /api/auth/change-password
if ($method === 'POST' && $route === '/auth/change-password') {
    $user = requireAuth($pdo, $config);
    $body = readJsonBody();
    $currentPassword = (string) ($body['currentPassword'] ?? '');
    $newPassword = (string) ($body['newPassword'] ?? '');

    if (!password_verify($currentPassword, (string) $user['password_hash'])) {
        sendError('Current password is incorrect.', 400, 'WRONG_PASSWORD');
    }
    if (strlen($newPassword) < 8) {
        sendError('New password must be at least 8 characters long.', 400);
    }

    $nextVersion = (int) $user['token_version'] + 1;
    $newHash = password_hash($newPassword, PASSWORD_DEFAULT);
    $stmt = $pdo->prepare('UPDATE users SET password_hash = ?, token_version = ?, updated_at = ? WHERE id = ?');
    $stmt->execute([$newHash, $nextVersion, nowIso(), $user['id']]);

    $user['token_version'] = $nextVersion;
    $newToken = createAuthToken($user, $config);
    sendJson(['token' => $newToken, 'message' => 'Password updated successfully.']);
}

// 6. GET /api/orgs (Platform Owner Only)
if ($method === 'GET' && $route === '/orgs') {
    $user = requireAuth($pdo, $config);
    if ($user['role'] !== 'super_admin') {
        sendError('Only the Platform Owner can view all clinic organizations.', 403, 'OWNER_ONLY');
    }
    sendJson(['organizations' => fetchAllOrgs($pdo)]);
}

// 7. POST /api/orgs (Platform Owner Provisions New Clinic + Head Doctor)
if ($method === 'POST' && $route === '/orgs') {
    $user = requireAuth($pdo, $config);
    if ($user['role'] !== 'super_admin') {
        sendError('Only the Platform Owner can create new clinic organizations.', 403, 'OWNER_ONLY');
    }

    $body = readJsonBody();
    $name = clampStr((string) ($body['name'] ?? ''), 160);
    $ownerName = clampStr((string) ($body['ownerName'] ?? 'Head Doctor'), 120, 'Head Doctor');
    $ownerEmail = normalizeEmail((string) ($body['ownerEmail'] ?? ''));
    $ownerPassword = (string) ($body['ownerPassword'] ?? '');
    $rawPlan = (string) ($body['licensePlan'] ?? '1_year');
    $exactExpiryDate = trim((string) ($body['exactExpiryDate'] ?? ''));
    $hasExactDate = $rawPlan === 'exact_date' || $exactExpiryDate !== '';
    $licensePlan = $hasExactDate ? 'custom' : $rawPlan;
    $customDays = (int) ($body['customDays'] ?? 365);
    $currencySymbol = clampStr((string) ($body['currencySymbol'] ?? '₹'), 8, '₹');

    if (strlen($name) < 2) {
        sendError('Clinic name must be at least 2 characters.', 400);
    }
    if (!isValidEmail($ownerEmail)) {
        sendError('Please enter a valid Head Doctor email address.', 400);
    }
    if (strlen($ownerPassword) < 8) {
        sendError('Initial Head Doctor password must be at least 8 characters.', 400);
    }
    if (!in_array($licensePlan, ['6_months', '1_year', 'custom'], true)) {
        $licensePlan = '1_year';
    }

    $now = nowIso();
    $nowMsVal = nowMs();
    if ($hasExactDate) {
        $parsedExpiryMs = parseExactExpiryDateMs($exactExpiryDate, $body['tzOffsetMinutes'] ?? 0);
        if ($parsedExpiryMs === null) {
            sendError('Please select a valid calendar expiry date (YYYY-MM-DD).', 400, 'INVALID_EXPIRY_DATE');
        }
        if ($parsedExpiryMs <= $nowMsVal) {
            sendError('Expiry date for a new clinic must be today or a future calendar date.', 400, 'PAST_EXPIRY_DATE');
        }
        $expiryMs = $parsedExpiryMs;
        $durationDays = max(1, min(36500, (int) ceil(($expiryMs - $nowMsVal) / (86400 * 1000))));
    } else {
        $durationDays = $licensePlan === '6_months' ? 180 : ($licensePlan === '1_year' ? 365 : max(1, min(36500, $customDays)));
        $expiryMs = $nowMsVal + ($durationDays * 86400 * 1000);
    }

    $checkStmt = $pdo->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
    $checkStmt->execute([$ownerEmail]);
    if ($checkStmt->fetch()) {
        sendError('A user account with this email already exists. Use a unique email for the new clinic Head Doctor.', 409, 'EMAIL_EXISTS');
    }

    $expiryIso = gmdate('Y-m-d\TH:i:s.000\Z', (int) floor($expiryMs / 1000));

    $slug = strtolower(preg_replace('/[^a-z0-9]+/i', '_', $name) ?? 'clinic');
    $orgId = sanitizeId('org_' . trim($slug, '_') . '_' . bin2hex(random_bytes(3)), 'org');
    $headDocUid = 'usr_' . bin2hex(random_bytes(8));
    $settings = defaultClinicSettings($name, $ownerName, $ownerEmail, $currencySymbol);

    $pdo->beginTransaction();
    try {
        $orgStmt = $pdo->prepare('
            INSERT INTO organizations
            (id, name, owner_email, license_status, license_plan, license_duration_days, license_start_date, license_expiry_date, license_expiry_ms, clinic_settings_json, created_by, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ');
        $orgStmt->execute([
            $orgId,
            $name,
            $ownerEmail,
            'active',
            $licensePlan,
            $durationDays,
            $now,
            $expiryIso,
            $expiryMs,
            json_encode($settings, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            $user['id'],
            $now,
            $now,
        ]);

        $userStmt = $pdo->prepare('
            INSERT INTO users
            (id, org_id, email, display_name, password_hash, role, status, token_version, created_by, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ');
        $userStmt->execute([
            $headDocUid,
            $orgId,
            $ownerEmail,
            $ownerName,
            password_hash($ownerPassword, PASSWORD_DEFAULT),
            'head_doctor',
            'active',
            1,
            $user['id'],
            $now,
            $now,
        ]);

        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        sendError('Could not create clinic organization.', 500, 'ORG_CREATE_FAILED');
    }

    $org = fetchOrgById($pdo, $orgId);
    $headFetch = $pdo->prepare('SELECT * FROM users WHERE id = ? LIMIT 1');
    $headFetch->execute([$headDocUid]);
    $headDocRow = $headFetch->fetch();
    sendJson([
        'organization' => $org,
        'headDoctor' => serializeMember($headDocRow),
    ], 201);
}

// 8. PUT /api/orgs/{orgId}/license (Platform Owner Only)
if ($method === 'PUT' && preg_match('#^/orgs/([a-zA-Z0-9_\-]+)/license$#', $route, $m)) {
    $user = requireAuth($pdo, $config);
    if ($user['role'] !== 'super_admin') {
        sendError('Only the Platform Owner can modify clinic licenses.', 403, 'OWNER_ONLY');
    }
    $orgId = $m[1];
    $org = fetchOrgById($pdo, $orgId);
    if (!$org) {
        sendError('Clinic organization not found.', 404);
    }

    $body = readJsonBody();
    $status = (string) ($body['licenseStatus'] ?? $org['licenseStatus']);
    $plan = (string) ($body['licensePlan'] ?? $org['licensePlan']);
    $durationDays = max(1, min(36500, (int) ($body['durationDays'] ?? $org['licenseDurationDays'])));
    $mode = (string) ($body['mode'] ?? 'status_only');

    if (!in_array($status, ['active', 'suspended', 'expired'], true)) {
        $status = 'active';
    }
    if (!in_array($plan, ['6_months', '1_year', 'custom'], true)) {
        $plan = 'custom';
    }

    $nowMsVal = nowMs();
    $nextExpiryMs = (int) $org['licenseExpiryMs'];
    if ($mode === 'extend_current') {
        $base = max($nowMsVal, $nextExpiryMs);
        $nextExpiryMs = $base + ($durationDays * 86400 * 1000);
    } elseif ($mode === 'reset_from_today') {
        $nextExpiryMs = $nowMsVal + ($durationDays * 86400 * 1000);
    } elseif ($mode === 'set_exact_date') {
        $parsedExpiryMs = parseExactExpiryDateMs($body['exactExpiryDate'] ?? '', $body['tzOffsetMinutes'] ?? 0);
        if ($parsedExpiryMs === null) {
            sendError('Please select a valid calendar expiry date (YYYY-MM-DD).', 400, 'INVALID_EXPIRY_DATE');
        }
        $nextExpiryMs = $parsedExpiryMs;
        $plan = 'custom';
        $diffDays = (int) ceil(max(0, $nextExpiryMs - $nowMsVal) / (86400 * 1000));
        $durationDays = max(1, min(36500, $diffDays > 0 ? $diffDays : 1));
    }
    $nextExpiryIso = gmdate('Y-m-d\TH:i:s.000\Z', (int) floor($nextExpiryMs / 1000));

    $stmt = $pdo->prepare('
        UPDATE organizations
        SET license_status = ?, license_plan = ?, license_duration_days = ?, license_expiry_date = ?, license_expiry_ms = ?, updated_at = ?
        WHERE id = ?
    ');
    $stmt->execute([$status, $plan, $durationDays, $nextExpiryIso, $nextExpiryMs, nowIso(), $orgId]);

    sendJson(['organization' => fetchOrgById($pdo, $orgId)]);
}

// 9. PUT /api/orgs/{orgId}/settings (Head Doctor or Platform Owner)
if ($method === 'PUT' && preg_match('#^/orgs/([a-zA-Z0-9_\-]+)/settings$#', $route, $m)) {
    $user = requireAuth($pdo, $config);
    $orgId = $m[1];
    $org = requireOrgAccess($pdo, $user, $orgId, true);

    $body = readJsonBody();
    $settings = $body['clinicSettings'] ?? null;
    if (!is_array($settings)) {
        sendError('clinicSettings object is required.', 400);
    }
    $clinicName = clampStr((string) ($settings['clinicName'] ?? $org['name']), 160, $org['name']);
    $stmt = $pdo->prepare('UPDATE organizations SET name = ?, clinic_settings_json = ?, updated_at = ? WHERE id = ?');
    $stmt->execute([
        $clinicName,
        json_encode($settings, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
        nowIso(),
        $orgId,
    ]);

    sendJson(['organization' => fetchOrgById($pdo, $orgId)]);
}

// 10. GET /api/orgs/{orgId}/users (Head Doctor or Platform Owner)
if ($method === 'GET' && preg_match('#^/orgs/([a-zA-Z0-9_\-]+)/users$#', $route, $m)) {
    $user = requireAuth($pdo, $config);
    $orgId = $m[1];
    requireOrgAccess($pdo, $user, $orgId, true);

    $stmt = $pdo->prepare('SELECT * FROM users WHERE org_id = ? ORDER BY created_at ASC');
    $stmt->execute([$orgId]);
    $members = array_map('serializeMember', $stmt->fetchAll());
    sendJson(['users' => $members]);
}

// 11. POST /api/orgs/{orgId}/users (Create Assistant or Head Doctor with Password)
if ($method === 'POST' && preg_match('#^/orgs/([a-zA-Z0-9_\-]+)/users$#', $route, $m)) {
    $user = requireAuth($pdo, $config);
    $orgId = $m[1];
    requireOrgAccess($pdo, $user, $orgId, true);

    $body = readJsonBody();
    $displayName = clampStr((string) ($body['displayName'] ?? ''), 120);
    $email = normalizeEmail((string) ($body['email'] ?? ''));
    $password = (string) ($body['password'] ?? '');
    $requestedRole = (string) ($body['role'] ?? 'assistant');

    if ($displayName === '' || !isValidEmail($email)) {
        sendError('Please enter a valid full name and clinic email.', 400);
    }
    if (strlen($password) < 8) {
        sendError('Initial password must be at least 8 characters long.', 400);
    }

    $isSuperAdmin = $user['role'] === 'super_admin';
    $assignedRole = ($isSuperAdmin && $requestedRole === 'head_doctor') ? 'head_doctor' : 'assistant';

    $existsStmt = $pdo->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
    $existsStmt->execute([$email]);
    if ($existsStmt->fetch()) {
        sendError('A staff account with this email already exists.', 409, 'EMAIL_EXISTS');
    }

    $newUid = 'usr_' . bin2hex(random_bytes(8));
    $now = nowIso();
    $stmt = $pdo->prepare('
        INSERT INTO users (id, org_id, email, display_name, password_hash, role, status, token_version, created_by, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ');
    $stmt->execute([
        $newUid,
        $orgId,
        $email,
        $displayName,
        password_hash($password, PASSWORD_DEFAULT),
        $assignedRole,
        'active',
        1,
        $user['id'],
        $now,
        $now,
    ]);

    $rowFetch = $pdo->prepare('SELECT * FROM users WHERE id = ? LIMIT 1');
    $rowFetch->execute([$newUid]);
    $row = $rowFetch->fetch();
    sendJson(['user' => serializeMember($row)], 201);
}

// 12. PUT /api/orgs/{orgId}/users/{userId}/status
if ($method === 'PUT' && preg_match('#^/orgs/([a-zA-Z0-9_\-]+)/users/([a-zA-Z0-9_\-]+)/status$#', $route, $m)) {
    $actorUser = requireAuth($pdo, $config);
    [$_, $orgId, $targetUid] = $m;
    requireOrgAccess($pdo, $actorUser, $orgId, true);

    $stmt = $pdo->prepare('SELECT * FROM users WHERE id = ? AND org_id = ? LIMIT 1');
    $stmt->execute([$targetUid, $orgId]);
    $target = $stmt->fetch();
    if (!$target) {
        sendError('Staff profile not found in this clinic.', 404);
    }
    if ($target['id'] === $actorUser['id'] || $target['role'] === 'super_admin') {
        sendError('Cannot disable your own or the Platform Owner account.', 403);
    }
    if ($actorUser['role'] !== 'super_admin' && $target['role'] !== 'assistant') {
        sendError('Head Doctors can only manage Assistant Doctor profiles.', 403);
    }

    $body = readJsonBody();
    $status = (($body['status'] ?? '') === 'disabled') ? 'disabled' : 'active';
    $nextVersion = (int) $target['token_version'] + 1;

    $upd = $pdo->prepare('UPDATE users SET status = ?, token_version = ?, updated_at = ? WHERE id = ? AND org_id = ?');
    $upd->execute([$status, $nextVersion, nowIso(), $targetUid, $orgId]);
    sendJson(['success' => true, 'status' => $status]);
}

// 13. PUT /api/orgs/{orgId}/users/{userId}/password (Admin / Head Doctor Reset Password)
if ($method === 'PUT' && preg_match('#^/orgs/([a-zA-Z0-9_\-]+)/users/([a-zA-Z0-9_\-]+)/password$#', $route, $m)) {
    $actorUser = requireAuth($pdo, $config);
    [$_, $orgId, $targetUid] = $m;
    requireOrgAccess($pdo, $actorUser, $orgId, true);

    $stmt = $pdo->prepare('SELECT * FROM users WHERE id = ? AND org_id = ? LIMIT 1');
    $stmt->execute([$targetUid, $orgId]);
    $target = $stmt->fetch();
    if (!$target) {
        sendError('Staff profile not found in this clinic.', 404);
    }
    if ($target['role'] === 'super_admin' && $actorUser['role'] !== 'super_admin') {
        sendError('Permission denied.', 403);
    }
    if ($actorUser['role'] !== 'super_admin' && $target['role'] !== 'assistant') {
        sendError('Head Doctors can only reset passwords for Assistant Doctors.', 403);
    }

    $body = readJsonBody();
    $newPassword = (string) ($body['newPassword'] ?? '');
    if (strlen($newPassword) < 8) {
        sendError('New password must be at least 8 characters long.', 400);
    }

    $nextVersion = (int) $target['token_version'] + 1;
    $upd = $pdo->prepare('UPDATE users SET password_hash = ?, token_version = ?, updated_at = ? WHERE id = ? AND org_id = ?');
    $upd->execute([password_hash($newPassword, PASSWORD_DEFAULT), $nextVersion, nowIso(), $targetUid, $orgId]);
    sendJson(['success' => true]);
}

// 14. DELETE /api/orgs/{orgId}/users/{userId}
if ($method === 'DELETE' && preg_match('#^/orgs/([a-zA-Z0-9_\-]+)/users/([a-zA-Z0-9_\-]+)$#', $route, $m)) {
    $actorUser = requireAuth($pdo, $config);
    [$_, $orgId, $targetUid] = $m;
    requireOrgAccess($pdo, $actorUser, $orgId, true);

    $stmt = $pdo->prepare('SELECT * FROM users WHERE id = ? AND org_id = ? LIMIT 1');
    $stmt->execute([$targetUid, $orgId]);
    $target = $stmt->fetch();
    if (!$target) {
        sendError('Staff profile not found in this clinic.', 404);
    }
    if ($target['id'] === $actorUser['id'] || $target['role'] === 'super_admin') {
        sendError('Cannot remove your own or the Platform Owner account.', 403);
    }
    if ($actorUser['role'] !== 'super_admin' && $target['role'] !== 'assistant') {
        sendError('Head Doctors can only remove Assistant Doctor profiles.', 403);
    }

    $del = $pdo->prepare('DELETE FROM users WHERE id = ? AND org_id = ?');
    $del->execute([$targetUid, $orgId]);
    sendJson(['success' => true]);
}

// 15. GET /api/orgs/{orgId}/bundle (Full Org Clinical State)
if ($method === 'GET' && preg_match('#^/orgs/([a-zA-Z0-9_\-]+)/bundle$#', $route, $m)) {
    $user = requireAuth($pdo, $config);
    $orgId = $m[1];
    $org = requireOrgAccess($pdo, $user, $orgId, false);

    $bundle = [
        'organization' => $org,
        'patients' => [],
        'cases' => [],
        'appointments' => [],
        'inventory' => [],
        'invoices' => [],
        'expenses' => [],
        'serverTime' => nowIso(),
    ];

    $stmt = $pdo->prepare('SELECT collection_name, data_json FROM clinical_records WHERE org_id = ? ORDER BY created_at ASC');
    $stmt->execute([$orgId]);
    while ($row = $stmt->fetch()) {
        $col = (string) $row['collection_name'];
        if (in_array($col, ALLOWED_COLLECTIONS, true)) {
            $decoded = json_decode((string) $row['data_json'], true);
            if (is_array($decoded)) {
                $bundle[$col][] = $decoded;
            }
        }
    }

    sendJson($bundle);
}

// 16. POST /api/orgs/{orgId}/sync (Atomic Batch Offline/Online Sync Engine with Strict RBAC)
if ($method === 'POST' && preg_match('#^/orgs/([a-zA-Z0-9_\-]+)/sync$#', $route, $m)) {
    $user = requireAuth($pdo, $config);
    $orgId = $m[1];
    $org = requireOrgAccess($pdo, $user, $orgId, false);

    $body = readJsonBody();
    $operations = $body['operations'] ?? [];
    if (!is_array($operations)) {
        sendError('operations array is required.', 400);
    }

    $isSuperAdmin = $user['role'] === 'super_admin';
    $isHeadDoctor = $isSuperAdmin || $user['role'] === 'head_doctor';
    $isAssistant = !$isHeadDoctor;
    $applied = [];
    $now = nowIso();

    $pdo->beginTransaction();
    try {
        $selectExisting = $pdo->prepare('SELECT * FROM clinical_records WHERE org_id = ? AND collection_name = ? AND record_id = ? LIMIT 1');
        $insertRecord = $pdo->prepare('
            INSERT INTO clinical_records
            (org_id, collection_name, record_id, data_json, created_by, created_by_name, created_by_role, updated_by, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ');
        $updateRecord = $pdo->prepare('
            UPDATE clinical_records
            SET data_json = ?, updated_by = ?, updated_at = ?
            WHERE org_id = ? AND collection_name = ? AND record_id = ?
        ');
        $deleteRecord = $pdo->prepare('DELETE FROM clinical_records WHERE org_id = ? AND collection_name = ? AND record_id = ?');

        foreach ($operations as $op) {
            if (!is_array($op)) continue;
            $opId = (string) ($op['id'] ?? '');
            $kind = (string) ($op['kind'] ?? '');

            if ($kind === 'settings') {
                if (!$isHeadDoctor) {
                    throw new RuntimeException('Permission denied: Only Head Doctors can modify organization settings.|403');
                }
                $settings = $op['clinicSettings'] ?? null;
                if (!is_array($settings)) continue;
                $clinicName = clampStr((string) ($settings['clinicName'] ?? $org['name']), 160, $org['name']);
                $updOrg = $pdo->prepare('UPDATE organizations SET name = ?, clinic_settings_json = ?, updated_at = ? WHERE id = ?');
                $updOrg->execute([
                    $clinicName,
                    json_encode($settings, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                    $now,
                    $orgId,
                ]);
                $applied[] = $opId;
                continue;
            }

            $col = (string) ($op['collection'] ?? '');
            if (!in_array($col, ALLOWED_COLLECTIONS, true)) {
                throw new RuntimeException('Invalid clinical collection name.|400');
            }

            if ($kind === 'delete') {
                if (!$isHeadDoctor) {
                    throw new RuntimeException('Permission denied: Only Head Doctors can delete clinic records.|403');
                }
                $recId = sanitizeId((string) ($op['recordId'] ?? ''), substr($col, 0, 3));
                $deleteRecord->execute([$orgId, $col, $recId]);
                $applied[] = $opId;
                continue;
            }

            if ($kind === 'upsert') {
                $data = $op['data'] ?? null;
                if (!is_array($data)) continue;
                $recId = sanitizeId((string) ($op['recordId'] ?? $data['id'] ?? ''), substr($col, 0, 3));

                $selectExisting->execute([$orgId, $col, $recId]);
                $existingRow = $selectExisting->fetch();

                if (!$existingRow) {
                    // CREATE: Allowed for all active clinic staff
                    $data['id'] = $recId;
                    $data['orgId'] = $orgId;
                    $data['createdBy'] = $user['id'];
                    $data['createdByName'] = $user['display_name'];
                    $data['createdByRole'] = $user['role'];
                    $data['updatedBy'] = $user['id'];
                    $data['createdAt'] = $now;
                    $data['updatedAt'] = $now;

                    $insertRecord->execute([
                        $orgId,
                        $col,
                        $recId,
                        json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                        $user['id'],
                        $user['display_name'],
                        $user['role'],
                        $user['id'],
                        $now,
                        $now,
                    ]);
                    $applied[] = $opId;
                    continue;
                }

                // UPDATE existing record
                $existingData = json_decode((string) $existingRow['data_json'], true);
                if (!is_array($existingData)) {
                    $existingData = [];
                }

                if ($isAssistant && $existingRow['created_by'] !== $user['id']) {
                    if ($col === 'cases') {
                        // Assistants may append follow-ups to any existing case without altering core case data
                        $existingData['followUps'] = isset($data['followUps']) && is_array($data['followUps'])
                            ? $data['followUps']
                            : ($existingData['followUps'] ?? []);
                        $existingData['updatedBy'] = $user['id'];
                        $existingData['updatedAt'] = $now;
                        $merged = $existingData;
                    } elseif ($col === 'appointments') {
                        // Assistants may link newly registered patients to an appointment
                        foreach (['patientId', 'patientRegNo', 'patientType', 'status'] as $allowedField) {
                            if (array_key_exists($allowedField, $data)) {
                                $existingData[$allowedField] = $data[$allowedField];
                            }
                        }
                        $existingData['updatedBy'] = $user['id'];
                        $existingData['updatedAt'] = $now;
                        $merged = $existingData;
                    } else {
                        throw new RuntimeException('Permission denied: Assistant Doctors cannot modify existing records created by another doctor.|403');
                    }
                } else {
                    // Full update (Head Doctor, Owner, or Assistant editing own record)
                    $merged = $data;
                    $merged['id'] = $recId;
                    $merged['orgId'] = $orgId;
                    $merged['createdBy'] = $existingRow['created_by'];
                    $merged['createdByName'] = $existingRow['created_by_name'];
                    $merged['createdByRole'] = $existingRow['created_by_role'];
                    $merged['createdAt'] = $existingRow['created_at'];
                    $merged['updatedBy'] = $user['id'];
                    $merged['updatedAt'] = $now;
                }

                $updateRecord->execute([
                    json_encode($merged, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                    $user['id'],
                    $now,
                    $orgId,
                    $col,
                    $recId,
                ]);
                $applied[] = $opId;
            }
        }

        $pdo->commit();
    } catch (RuntimeException $re) {
        $pdo->rollBack();
        $parts = explode('|', $re->getMessage());
        $msg = $parts[0] ?? 'Sync operation rejected.';
        $status = isset($parts[1]) ? (int) $parts[1] : 400;
        sendError($msg, $status, 'SYNC_REJECTED');
    } catch (Throwable $e) {
        $pdo->rollBack();
        sendError('Could not save clinic changes to the server database.', 500, 'SYNC_FAILED');
    }

    sendJson(['applied' => $applied, 'serverTime' => $now]);
}

// 17. POST /api/orgs/{orgId}/restore (Head Doctor / Owner Full Clinic Restore)
if ($method === 'POST' && preg_match('#^/orgs/([a-zA-Z0-9_\-]+)/restore$#', $route, $m)) {
    $user = requireAuth($pdo, $config);
    $orgId = $m[1];
    $org = requireOrgAccess($pdo, $user, $orgId, true);

    $body = readJsonBody();
    $dbData = $body['database'] ?? null;
    if (!is_array($dbData)) {
        sendError('database snapshot payload is required.', 400);
    }

    $now = nowIso();
    $pdo->beginTransaction();
    try {
        if (isset($dbData['clinicSettings']) && is_array($dbData['clinicSettings'])) {
            $clinicName = clampStr((string) ($dbData['clinicSettings']['clinicName'] ?? $org['name']), 160, $org['name']);
            $updOrg = $pdo->prepare('UPDATE organizations SET name = ?, clinic_settings_json = ?, updated_at = ? WHERE id = ?');
            $updOrg->execute([
                $clinicName,
                json_encode($dbData['clinicSettings'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                $now,
                $orgId,
            ]);
        }

        $clearStmt = $pdo->prepare('DELETE FROM clinical_records WHERE org_id = ?');
        $clearStmt->execute([$orgId]);

        $insStmt = $pdo->prepare('
            INSERT INTO clinical_records
            (org_id, collection_name, record_id, data_json, created_by, created_by_name, created_by_role, updated_by, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ');

        foreach (ALLOWED_COLLECTIONS as $col) {
            if (isset($dbData[$col]) && is_array($dbData[$col])) {
                foreach ($dbData[$col] as $item) {
                    if (!is_array($item)) continue;
                    $recId = sanitizeId((string) ($item['id'] ?? ''), substr($col, 0, 3));
                    $item['id'] = $recId;
                    $item['orgId'] = $orgId;
                    $item['createdBy'] = $user['id'];
                    $item['createdByName'] = $user['display_name'];
                    $item['createdByRole'] = $user['role'];
                    $item['updatedBy'] = $user['id'];
                    $item['createdAt'] = $now;
                    $item['updatedAt'] = $now;

                    $insStmt->execute([
                        $orgId,
                        $col,
                        $recId,
                        json_encode($item, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                        $user['id'],
                        $user['display_name'],
                        $user['role'],
                        $user['id'],
                        $now,
                        $now,
                    ]);
                }
            }
        }

        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        sendError('Could not restore clinic backup snapshot.', 500, 'RESTORE_FAILED');
    }

    sendJson(['success' => true, 'serverTime' => $now]);
}

// 18. GET /api/orgs/{orgId}/backups (Head Doctor / Owner Only)
if ($method === 'GET' && preg_match('#^/orgs/([a-zA-Z0-9_\-]+)/backups$#', $route, $m)) {
    $user = requireAuth($pdo, $config);
    $orgId = $m[1];
    requireOrgAccess($pdo, $user, $orgId, true);

    $stmt = $pdo->prepare('SELECT * FROM server_backups WHERE org_id = ? ORDER BY created_at DESC LIMIT 30');
    $stmt->execute([$orgId]);
    $backups = [];
    foreach ($stmt->fetchAll() as $row) {
        $backups[] = [
            'id' => (string) $row['id'],
            'orgId' => (string) $row['org_id'],
            'label' => (string) $row['label'],
            'snapshot' => json_decode((string) $row['snapshot_json'], true),
            'patientCount' => (int) $row['patient_count'],
            'caseCount' => (int) $row['case_count'],
            'appointmentCount' => (int) $row['appointment_count'],
            'invoiceCount' => (int) $row['invoice_count'],
            'expenseCount' => (int) $row['expense_count'],
            'approxSizeBytes' => (int) $row['approx_size_bytes'],
            'createdBy' => (string) $row['created_by'],
            'createdByName' => (string) $row['created_by_name'],
            'createdAt' => (string) $row['created_at'],
        ];
    }
    sendJson(['backups' => $backups]);
}

// 19. POST /api/orgs/{orgId}/backups (Create MySQL Server Snapshot)
if ($method === 'POST' && preg_match('#^/orgs/([a-zA-Z0-9_\-]+)/backups$#', $route, $m)) {
    $user = requireAuth($pdo, $config);
    $orgId = $m[1];
    requireOrgAccess($pdo, $user, $orgId, true);

    $body = readJsonBody();
    $snapshot = $body['snapshot'] ?? null;
    if (!is_array($snapshot)) {
        sendError('snapshot object is required.', 400);
    }
    $snapshotJson = json_encode($snapshot, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    $sizeBytes = strlen($snapshotJson);
    if ($sizeBytes > 10 * 1024 * 1024) {
        sendError('Snapshot exceeds the 10 MB server snapshot limit. Please use Local JSON Backup.', 413);
    }

    $backupId = 'bkp_' . bin2hex(random_bytes(8));
    $label = clampStr((string) ($body['label'] ?? ('Server Snapshot ' . gmdate('Y-m-d H:i'))), 160, 'Server Snapshot');
    $now = nowIso();

    $patientCount = isset($snapshot['patients']) && is_array($snapshot['patients']) ? count($snapshot['patients']) : 0;
    $caseCount = isset($snapshot['cases']) && is_array($snapshot['cases']) ? count($snapshot['cases']) : 0;
    $appointmentCount = isset($snapshot['appointments']) && is_array($snapshot['appointments']) ? count($snapshot['appointments']) : 0;
    $invoiceCount = isset($snapshot['invoices']) && is_array($snapshot['invoices']) ? count($snapshot['invoices']) : 0;
    $expenseCount = isset($snapshot['expenses']) && is_array($snapshot['expenses']) ? count($snapshot['expenses']) : 0;

    $stmt = $pdo->prepare('
        INSERT INTO server_backups
        (id, org_id, label, snapshot_json, patient_count, case_count, appointment_count, invoice_count, expense_count, approx_size_bytes, created_by, created_by_name, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ');
    $stmt->execute([
        $backupId,
        $orgId,
        $label,
        $snapshotJson,
        $patientCount,
        $caseCount,
        $appointmentCount,
        $invoiceCount,
        $expenseCount,
        $sizeBytes,
        $user['id'],
        $user['display_name'],
        $now,
    ]);

    sendJson([
        'backup' => [
            'id' => $backupId,
            'orgId' => $orgId,
            'label' => $label,
            'snapshot' => $snapshot,
            'patientCount' => $patientCount,
            'caseCount' => $caseCount,
            'appointmentCount' => $appointmentCount,
            'invoiceCount' => $invoiceCount,
            'expenseCount' => $expenseCount,
            'approxSizeBytes' => $sizeBytes,
            'createdBy' => $user['id'],
            'createdByName' => $user['display_name'],
            'createdAt' => $now,
        ],
    ], 201);
}

// 20. DELETE /api/orgs/{orgId}/backups/{backupId}
if ($method === 'DELETE' && preg_match('#^/orgs/([a-zA-Z0-9_\-]+)/backups/([a-zA-Z0-9_\-]+)$#', $route, $m)) {
    $user = requireAuth($pdo, $config);
    [$_, $orgId, $backupId] = $m;
    requireOrgAccess($pdo, $user, $orgId, true);

    $stmt = $pdo->prepare('DELETE FROM server_backups WHERE id = ? AND org_id = ?');
    $stmt->execute([$backupId, $orgId]);
    sendJson(['success' => true]);
}

sendError('API endpoint not found.', 404, 'NOT_FOUND');
