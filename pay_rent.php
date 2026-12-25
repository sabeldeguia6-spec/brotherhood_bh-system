<?php
session_start();
$host = '127.0.0.1'; $port = '3307'; $db = 'brotherhood_bh'; $user = 'root'; $pass = '';

try {
    $pdo = new PDO("mysql:host=$host;port=$port;dbname=$db;charset=utf8mb4", $user, $pass, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
    ]);
} catch (PDOException $e) {
    die("DB Error: " . $e->getMessage());
}

$message = "";
$tenant_id = isset($_GET['tenant_id']) ? (int)$_GET['tenant_id'] : 0;

// Kunin ang tenant details
$tenant = null;
if ($tenant_id > 0) {
    $stmt = $pdo->prepare("SELECT t.*, r.number AS room_number FROM tenants t LEFT JOIN rooms r ON r.id = t.room_id WHERE t.id = ?");
    $stmt->execute([$tenant_id]);
    $tenant = $stmt->fetch();
}

// Kung nag-submit ng form
if ($_SERVER['REQUEST_METHOD'] === 'POST' && $tenant) {
    $amount = (float)($_POST['amount'] ?? 0);
    $ref = trim($_POST['reference'] ?? '');
    $month = date('Y-m');

    if ($amount <= 0 || $ref === '') {
        $message = "<div style='color:red; padding:10px; background:#fee; border-radius:8px; margin-bottom:15px;'>Please enter valid amount and reference number.</div>";
    } else {
        try {
            $stmt = $pdo->prepare("INSERT INTO payments (tenant_id, room_id, month, amount, status, reference, submitted_at) VALUES (?, ?, ?, ?, 'Pending Verification', ?, ?)");
            $stmt->execute([$tenant['id'], $tenant['room_id'], $month, $amount, $ref, date('Y-m-d')]);
            $message = "<div style='color:green; padding:10px; background:#efe; border-radius:8px; margin-bottom:15px;'>Payment submitted successfully! Waiting for Admin verification.</div>";
        } catch (Exception $e) {
            $message = "<div style='color:red; padding:10px; background:#fee; border-radius:8px;'>Error: " . $e->getMessage() . "</div>";
        }
    }
}

// Kunin ang settings
$settings = $pdo->query("SELECT * FROM settings WHERE id=1")->fetch();
?>
<!DOCTYPE html>
<html>
<head>
    <title>Pay Rent - BrotherHood BH</title>
    <link rel="stylesheet" href="css/style.css">
    <style>
        body { background: #e9dfd0; display: grid; place-items: center; min-height: 100vh; font-family: "DM Sans", sans-serif; }
        .card { background: #f7f0e5; padding: 30px; border-radius: 16px; width: 100%; max-width: 500px; box-shadow: 0 4px 15px rgba(0,0,0,0.1); }
        .card h2 { margin-bottom: 10px; color: #38291f; }
        .field { margin-bottom: 15px; }
        .field label { display: block; font-size: 13px; font-weight: bold; margin-bottom: 5px; color: #70482b; }
        .field input { width: 100%; padding: 10px; border: 1px solid #d4c2aa; border-radius: 8px; background: #fff9f0; box-sizing: border-box; }
        .btn { width: 100%; padding: 12px; background: #69462e; color: white; border: none; border-radius: 8px; cursor: pointer; font-weight: bold; font-size: 15px; }
        .btn:hover { background: #503521; }
        .back-link { display: block; text-align: center; margin-top: 15px; color: #69462e; text-decoration: none; font-size: 14px; }
        .info { background: #fff9f0; padding: 15px; border-radius: 8px; margin-bottom: 20px; border: 1px solid #d4c2aa; }
    </style>
</head>
<body>
    <div class="card">
        <h2>Pay Rent</h2>
        <?= $message ?>

        <?php if (!$tenant): ?>
            <p style="color:#a84e3c;">Tenant not found. Please enter your Tenant ID below.</p>
            <form method="GET">
                <div class="field">
                    <label>Tenant ID</label>
                    <input type="number" name="tenant_id" required placeholder="e.g. 6">
                </div>
                <button type="submit" class="btn">Continue</button>
            </form>
        <?php else: ?>
            <div class="info">
                <p><strong>Tenant:</strong> <?= htmlspecialchars($tenant['name']) ?></p>
                <p><strong>Room:</strong> <?= htmlspecialchars($tenant['room_number'] ?? '—') ?></p>
                <p><strong>Monthly Rent:</strong> ₱<?= number_format($tenant['rent'], 2) ?></p>
                <p><strong>GCash Name:</strong> <?= htmlspecialchars($settings['gcash_name'] ?? 'N/A') ?></p>
                <p><strong>GCash Number:</strong> <?= htmlspecialchars($settings['gcash_number'] ?? 'N/A') ?></p>
            </div>

            <form method="POST">
                <div class="field">
                    <label>Amount to Pay (₱)</label>
                    <input type="number" name="amount" value="<?= $tenant['rent'] ?>" step="0.01" required>
                </div>
                <div class="field">
                    <label>GCash Reference Number</label>
                    <input type="text" name="reference" required placeholder="e.g. 1234567890">
                </div>
                <button type="submit" class="btn">Submit Payment</button>
            </form>
        <?php endif; ?>

        <a href="index.html" class="back-link">&larr; Back to Dashboard</a>
    </div>
</body>
</html>