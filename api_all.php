<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') exit;


$host = '127.0.0.1'; $port='3307'; $db='brotherhood_bh'; $user = 'root'; $pass = '';
try {
    $pdo = new PDO("mysql:host=$host;port=$port;dbname=$db;charset=utf8mb4", $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
    ]);
} catch (PDOException $e) { die(json_encode(['error' => 'DB Error: ' . $e->getMessage()])); }


function read_input() {
    $raw = file_get_contents('php://input');
    $json = json_decode($raw, true);
    return is_array($json) ? $json : $_POST;
}
function json_out($data, $code = 200) {
    http_response_code($code);
    echo json_encode($data);
    exit;
}
function jwt_encode($user) {
    $header = json_encode(['alg' => 'HS256', 'typ' => 'JWT']);
    $payload = json_encode([
        'id' => (int)$user['id'],
        'role' => $user['role'],
        'tenant_id' => $user['tenant_id'] ? (int)$user['tenant_id'] : null,
        'exp' => time() + 86400
    ]);
    $b64H = str_replace(['+', '/', '='], ['-', '_', ''], base64_encode($header));
    $b64P = str_replace(['+', '/', '='], ['-', '_', ''], base64_encode($payload));
    $sig = hash_hmac('sha256', "$b64H.$b64P", 'SECRET_KEY', true);
    return $b64H . "." . $b64P . "." . str_replace(['+', '/', '='], ['-', '_', ''], base64_encode($sig));
}
function get_auth_user() {
    $headers = getallheaders();
    $auth = $headers['Authorization'] ?? '';
    if (!preg_match('/Bearer\s(\S+)/', $auth, $matches)) json_out(['error' => 'Missing token'], 401);
    $parts = explode('.', $matches[1]);
    if (count($parts) !== 3) json_out(['error' => 'Invalid token'], 401);
    $payload = json_decode(base64_decode(str_replace(['-', '_'], ['+', '/'], $parts[1])), true);
    return $payload;
}

$request = $_GET['route'] ?? '';


if ($request === 'auth/login' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $in = read_input();
    $key = strtolower(trim($in['username'] ?? ''));
    $pwd = (string)($in['password'] ?? '');
    
    $stmt = $pdo->prepare("SELECT * FROM users WHERE LOWER(username)=? OR LOWER(email)=? LIMIT 1");
    $stmt->execute([$key, $key]);
    $user = $stmt->fetch();
    
    if (!$user) {
        json_out(['error' => 'User not found: ' . $key], 401);
    }
    
    if (!password_verify($pwd, $user['password_hash'])) {
        json_out(['error' => 'Incorrect username or password.'], 401);
    }
    
    $token = jwt_encode($user);
    json_out([
        'token' => $token,
        'user' => [
            'id' => (int)$user['id'],
            'name' => $user['name'],
            'username' => $user['username'],
            'email' => $user['email'],
            'role' => $user['role'],
            'tenant_id' => $user['tenant_id'] ? (int)$user['tenant_id'] : null
        ]
    ]);
    exit;
}


if ($request === 'auth/register' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $in = read_input();
    $pwd = (string)($in['password'] ?? '');
    if (strlen($pwd) < 8) json_out(['error' => 'Password must be at least 8 chars'], 400);
    $hash = password_hash($pwd, PASSWORD_DEFAULT);
    $stmt = $pdo->prepare("INSERT INTO applications (name, email, phone, username, password_hash, status) VALUES (?, ?, ?, ?, ?, 'Pending')");
    $stmt->execute([$in['name'] ?? '', $in['email'] ?? '', $in['phone'] ?? '', $in['username'] ?? '', $hash]);
    json_out(['ok' => true], 201);
    exit;
}


if ($request === 'rooms' && $_SERVER['REQUEST_METHOD'] === 'GET') {
    $stmt = $pdo->query("SELECT r.*, COALESCE(SUM(CASE WHEN t.status='Active' THEN 1 ELSE 0 END),0) AS occupied FROM rooms r LEFT JOIN tenants t ON t.room_id = r.id GROUP BY r.id ORDER BY r.number");
    json_out($stmt->fetchAll());
    exit;
}


if ($request === 'tenants' && $_SERVER['REQUEST_METHOD'] === 'GET') {
    $stmt = $pdo->query("SELECT t.*, r.number AS room_number FROM tenants t LEFT JOIN rooms r ON r.id=t.room_id ORDER BY t.id DESC");
    json_out($stmt->fetchAll());
    exit;
}

if ($request === 'settings' && $_SERVER['REQUEST_METHOD'] === 'GET') {
    $stmt = $pdo->query("SELECT * FROM settings WHERE id=1");
    json_out($stmt->fetch());
    exit;
}


if ($request === 'settings' && $_SERVER['REQUEST_METHOD'] === 'PUT') {
    $in = read_input();
    $stmt = $pdo->prepare("UPDATE settings SET gcash_name=?, gcash_number=? WHERE id=1");
    $stmt->execute([$in['gcashName'] ?? '', $in['gcashNumber'] ?? '']);
    json_out(['ok' => true]);
    exit;
}


if ($request === 'applications' && $_SERVER['REQUEST_METHOD'] === 'GET') {
    $stmt = $pdo->query("SELECT * FROM applications ORDER BY id DESC");
    json_out($stmt->fetchAll());
    exit;
}


if ($request === 'applications/approve' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $in = read_input();
    $id = (int)($in['id'] ?? 0);
    $roomId = (int)($in['roomId'] ?? 0);
    $stmt = $pdo->prepare("SELECT * FROM applications WHERE id=?");
    $stmt->execute([$id]);
    $app = $stmt->fetch();
    $stmt = $pdo->prepare("SELECT rate FROM rooms WHERE id=?");
    $stmt->execute([$roomId]);
    $room = $stmt->fetch();
    if (!$app || !$room) json_out(['error' => 'Invalid ID or Room not found'], 404);
    try {
        $pdo->beginTransaction();
        $stmt = $pdo->prepare("INSERT INTO tenants (name, email, phone, room_id, move_in, rent, status) VALUES (?, ?, ?, ?, ?, ?, 'Active')");
        $stmt->execute([$app['name'], $app['email'], $app['phone'], $roomId, date('Y-m-d'), $room['rate']]);
        $tenantId = $pdo->lastInsertId();
        $stmt = $pdo->prepare("INSERT INTO users (name, username, email, password_hash, role, status, tenant_id) VALUES (?, ?, ?, ?, 'tenant', 'Active', ?)");
        $stmt->execute([$app['name'], $app['username'], $app['email'], $app['password_hash'], $tenantId]);
        $stmt = $pdo->prepare("UPDATE applications SET status='Approved', tenant_id=? WHERE id=?");
        $stmt->execute([$tenantId, $id]);
        $pdo->commit();
        json_out(['ok' => true]);
    } catch (Exception $e) {
        $pdo->rollBack();
        json_out(['error' => $e->getMessage()], 500);
    }
    exit;
}

if ($request === 'payments' && $_SERVER['REQUEST_METHOD'] === 'GET') {
    $stmt = $pdo->query("SELECT p.*, t.name AS tenant_name FROM payments p LEFT JOIN tenants t ON t.id=p.tenant_id ORDER BY p.id DESC");
    json_out($stmt->fetchAll());
    exit;
}
if ($request === 'payments' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $in = array_merge($_GET, read_input());
    $tenantId  = (int)($in['tenantId'] ?? $in['tenant_id'] ?? 0);
    $amount    = (float)($in['amount'] ?? 0);
    $month     = (string)($in['month'] ?? date('Y-m'));
    $reference = trim((string)($in['reference'] ?? ''));

    $headers = getallheaders();
    $auth = $headers['Authorization'] ?? '';
    if (preg_match('/Bearer\s(\S+)/', $auth, $m)) {
        $parts = explode('.', $m[1]);
        if (count($parts) === 3) {
            $payload = json_decode(base64_decode(str_replace(['-', '_'], ['+', '/'], $parts[1])), true);
            if (!empty($payload['tenant_id'])) $tenantId = (int)$payload['tenant_id'];
        }
    }

    if ($tenantId <= 0 || $amount <= 0 || $reference === '') {
        json_out(['error' => 'Missing fields: tenantId, amount and reference are required.'], 400);
    }
    if (!preg_match('/^\d{4}-\d{2}$/', $month)) {
        json_out(['error' => 'Invalid month.'], 400);
    }

    try {
        $stmt = $pdo->prepare("SELECT * FROM tenants WHERE id=?");
        $stmt->execute([$tenantId]);
        $tenant = $stmt->fetch();
        if (!$tenant) json_out(['error' => 'Tenant not found.'], 404);

        $stmt = $pdo->prepare("SELECT * FROM payments WHERE tenant_id=? AND month=?");
        $stmt->execute([$tenantId, $month]);
        $existing = $stmt->fetch();

        if ($existing) {
            $total = (float)$existing['amount'] + $amount;
            $stmt = $pdo->prepare("UPDATE payments SET amount=?, status='Pending Verification', reference=?, submitted_at=?, verified_at=NULL WHERE id=?");
            $stmt->execute([$total, $reference, date('Y-m-d'), $existing['id']]);
            json_out(['ok' => true, 'payment_id' => (int)$existing['id']]);
        }
        $stmt = $pdo->prepare("INSERT INTO payments (tenant_id, room_id, month, amount, status, reference, submitted_at) VALUES (?, ?, ?, ?, 'Pending Verification', ?, ?)");
        $stmt->execute([$tenantId, $tenant['room_id'], $month, $amount, $reference, date('Y-m-d')]);
        json_out(['ok' => true, 'payment_id' => $pdo->lastInsertId()], 201);
    } catch (Exception $e) {
        json_out(['error' => 'DB Error: ' . $e->getMessage()], 500);
    }
    exit;
}

if ($request === 'payments/status' && in_array($_SERVER['REQUEST_METHOD'], ['PUT', 'PATCH', 'POST'])) {
    $in = array_merge($_GET, read_input());
    $id = (int)($in['id'] ?? 0);
    $status = (string)($in['status'] ?? '');
    if ($id <= 0 || !in_array($status, ['Paid', 'Rejected', 'Pending Verification', 'Unpaid'], true)) {
        json_out(['error' => 'Invalid payment id or status.'], 400);
    }
    try {
        $sql = "UPDATE payments SET status=?, verified_at=" . ($status === 'Paid' ? "CURDATE()" : "NULL") . " WHERE id=?";
        $stmt = $pdo->prepare($sql);
        $stmt->execute([$status, $id]);
        json_out(['ok' => true]);
    } catch (Exception $e) {
        json_out(['error' => 'DB Error: ' . $e->getMessage()], 500);
    }
    exit;
}

json_out(['error' => 'API Route Not Found', 'route' => $request], 404);