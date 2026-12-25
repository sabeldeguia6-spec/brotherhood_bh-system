let currentUser = null;
let currentPage = "dashboard";
let db = { rooms: [], tenants: [], payments: [], applications: [], settings: {} };
const $ = s => document.querySelector(s);


async function doLogin(e) {
  e.preventDefault();
  const err = $("#loginError");
  err.textContent = "Signing in...";

  try {
    const res = await apiPost('/auth/login', {
      username: $("#loginEmail").value.trim(),
      password: $("#loginPassword").value
    });
    
    setToken(res.token);
    currentUser = res.user;
    
    $("#loginScreen").style.display = "none";
    $("#appScreen").classList.remove("hidden");
    $("#appScreen").style.display = "grid";
    
    $("#sideName").textContent = currentUser.name;
    $("#sideRole").textContent = currentUser.role === "landlady" ? "Landlady" : "Tenant";
    $("#sideAvatar").textContent = currentUser.name[0];
    $("#topAvatar").textContent = currentUser.name[0];
    
    await refreshData();
    buildNav();
    go("dashboard");
    err.textContent = "";
  } catch (error) {
    err.textContent = error.message;
  }
}

async function refreshData() {
  try {
    const [rooms, tenants, payments, settings] = await Promise.all([
      apiGet('/rooms'), 
      apiGet('/tenants'), 
      apiGet('/payments'), 
      apiGet('/settings')
    ]);
    db.rooms = rooms;
    db.tenants = tenants;
    db.payments = payments;
    db.settings = settings;
    if (currentUser.role === 'landlady') {
      db.applications = await apiGet('/applications');
    }
  } catch(e) { console.error("Data error:", e); }
}

function buildNav() {
  const role = currentUser.role;
  let navHtml = "";

  if (role === 'landlady') {
    navHtml = `
      <p class="nav-group">Overview</p>
      <button class="nav-link" onclick="go('dashboard')">Dashboard</button>
      <p class="nav-group">Property</p>
      <button class="nav-link" onclick="go('rooms')">Rooms</button>
      <button class="nav-link" onclick="go('tenants')">Tenants</button>
      <p class="nav-group">Requests & Money</p>
      <button class="nav-link" onclick="go('applications')">Applications</button>
      <button class="nav-link" onclick="go('payments')">Payments</button>
      <p class="nav-group">System</p>
      <button class="nav-link" onclick="go('settings')">Settings</button>
    `;
  } else {
  navHtml = `
    <p class="nav-group">Home</p>
    <button class="nav-link" onclick="go('dashboard')">Dashboard</button>
    <button class="nav-link" onclick="go('myroom')">My Room</button>
    <button class="nav-link" onclick="go('mypayments')">Pay Rent</button>
  `;
}
  $("#sideNav").innerHTML = navHtml;
}

function go(page) {
  currentPage = page;
  const content = $("#pageContent");
  
  if (page === 'dashboard') content.innerHTML = currentUser.role === 'landlady' ? adminDashboard() : tenantDashboard();
  else if (page === 'rooms') content.innerHTML = roomsPage();
  else if (page === 'tenants') content.innerHTML = tenantsPage();
  else if (page === 'applications') content.innerHTML = applicationsPage();
  else if (page === 'payments') content.innerHTML = paymentsPage();
  else if (page === 'settings') content.innerHTML = settingsPage();
  else if (page === 'myroom') content.innerHTML = myRoomPage();
  else if (page === 'mypayments') content.innerHTML = myPaymentsPage();
  
  window.scrollTo(0,0);
}


function adminDashboard() {
  return `<div class="welcome-row"><h3>Good day, Landlady!</h3></div>
    <div class="stats-grid">
      <div class="stat-card"><span>Active Tenants</span><strong>${db.tenants.length}</strong></div>
      <div class="stat-card"><span>Rooms</span><strong>${db.rooms.length}</strong></div>
    </div>`;
}

function tenantDashboard() {
  const me = db.tenants.find(t => t.id == currentUser.tenant_id) || {};
  const myRoom = db.rooms.find(r => r.id == me.room_id) || {};
  return `<div class="welcome-row"><h3>Welcome home, ${currentUser.name}!</h3></div>
    <div class="stats-grid">
      <div class="stat-card"><span>My Room</span><strong>${myRoom.number || '—'}</strong></div>
      <div class="stat-card"><span>Monthly Rent</span><strong>₱${me.rent || 0}</strong></div>
    </div>`;
}

function roomsPage() {
  let html = `<div class="welcome-row"><div><h3>Rooms</h3></div></div><div class="stats-grid">`;
  db.rooms.forEach(r => {
    html += `<div class="stat-card"><span>Room ${r.number}</span><strong>${r.occupied} / ${r.capacity} occupied</strong><small>₱${r.rate}/mo</small></div>`;
  });
  return html + `</div>`;
}

function tenantsPage() {
  let html = `<div class="welcome-row"><div><h3>Tenants</h3></div></div>
  <div class="panel"><table style="width:100%; text-align:left;"><tr><th>Name</th><th>Room</th><th>Rent</th><th>Status</th></tr>`;
  db.tenants.forEach(t => {
    const rm = db.rooms.find(r => r.id == t.room_id);
    html += `<tr><td style="padding:10px;">${t.name}</td><td>${rm?rm.number:'—'}</td><td>₱${t.rent}</td><td>${t.status}</td></tr>`;
  });
  return html + `</table></div>`;
}

function applicationsPage() {
  let html = `<div class="welcome-row"><h3>Registration Requests</h3></div><div class="panel">`;
  
  if (!db.applications || db.applications.length === 0) {
    html += `<p style="padding:20px;">No applications.</p>`;
  } else {
    db.applications.forEach(a => {
      html += `
        <div style="padding:20px; border-bottom:1px solid #ccc; display:flex; justify-content:space-between; align-items:center;">
          <div>
            <strong>${a.name}</strong> (${a.username}) - Status: ${a.status}
          </div>
          ${a.status === 'Pending' 
            ? `<button class="btn btn-primary" onclick="approveApp(${a.id})" style="padding:8px 15px; cursor:pointer;">Approve</button>` 
            : ''}
        </div>
      `;
    });
  }
  return html + `</div>`;
}

function approveApp(id) {
  const roomId = prompt("Enter Room ID to assign to this tenant:");
  if (!roomId) return;
  
  apiPost('/applications/approve', { id: id, roomId: roomId })
    .then(() => {
      alert("Approved successfully!");
      refreshData().then(() => go('applications'));
    })
    .catch(err => alert("Error: " + err.message));
}



function approveApp(id) {
  const roomId = prompt("Enter Room ID to assign to this tenant (Check your Rooms tab for the ID):");
  if (!roomId) return;


  apiPost('/applications/approve', { id: id, roomId: roomId })
    .then(() => {
      alert("Approved successfully! The applicant is now a tenant.");
      refreshData().then(() => go('applications'));
    })
    .catch(err => alert("Error: " + err.message));
}


window.quickApprove = function(id) {
  const roomId = prompt("Enter Room ID to assign (e.g. 1):");
  if (!roomId) return;
  
  fetch('api_all.php?route=applications/approve', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: id, roomId: roomId })
  })
  .then(r => r.json())
  .then(data => {
    if (data.error) alert("Error: " + data.error);
    else {
      alert("Approved successfully!");
      location.reload();
    }
  })
  .catch(e => alert("Fetch error: " + e.message));
};

function approveApp(id) {
  const roomId = prompt("Enter Room ID to assign to this tenant (e.g. 1):");
  if(!roomId) return;

  apiPost('/applications/approve', { id: id, roomId: roomId }).then(() => {
    alert("Approved! Tenant account created.");
    refreshData().then(() => go('applications'));
  }).catch(e => alert("Error: " + e.message));
}

function myPaymentsPage() {
  const me = db.tenants.find(t => t.id == currentUser.tenant_id) || {};
  const myId = me.id || currentUser.tenant_id;
  
  const currentMonth = new Date().toISOString().slice(0, 7);
  const paidThisMonth = db.payments
    .filter(p => p.tenant_id == myId && p.month === currentMonth && p.status === 'Paid')
    .reduce((sum, p) => sum + Number(p.amount), 0);
    
  const totalRent = Number(me.rent || 0);
  const currentBalance = totalRent - paidThisMonth;

  return `
    <div class="welcome-row"><h3>Pay Rent</h3></div>
    
    <div class="stats-grid">
      <div class="stat-card"><span>Monthly Rent</span><strong>₱${totalRent}</strong></div>
      <div class="stat-card"><span>Paid this month</span><strong>₱${paidThisMonth}</strong></div>
      <div class="stat-card"><span>Remaining Balance</span><strong style="color:${currentBalance > 0 ? 'red' : 'green'}">₱${currentBalance}</strong></div>
    </div>

    <div class="panel">
      <div class="panel-head"><h3>Payment Form</h3></div>
      <div class="panel-body">
        ${currentBalance <= 0 ? `<p>Your rent for this month is fully paid.</p>` : `
        <p>Please send your payment to GCash: <strong>${db.settings.gcash_number || 'N/A'}</strong></p>
        
        <div class="field">
          <label>Amount to Pay (₱)</label>
          <input type="text" id="payAmount" value="${currentBalance}">
        </div>

        <div class="field">
          <label>GCash Reference Number</label>
          <input type="text" id="payRef" placeholder="e.g. 1234567890">
        </div>
        
        <button class="btn btn-primary" onclick="submitPayment(${myId})">Submit Payment</button>
        `}
      </div>
    </div>
  `;
}

function settingsPage() {
  return `
    <div class="welcome-row"><h3>Settings</h3></div>
    <div class="panel">
      <div class="panel-head"><h3>GCash Information</h3></div>
      <div class="panel-body">
        <div class="field">
          <label>GCash Account Name</label>
          <input type="text" id="setGcashName" value="${db.settings.gcash_name || ''}" required>
        </div>
        <div class="field">
          <label>GCash Number</label>
          <input type="text" id="setGcashNumber" value="${db.settings.gcash_number || ''}" required>
        </div>
        <button class="btn btn-primary" onclick="saveSettings()">Save Changes</button>
      </div>
    </div>
  `;
}

function saveSettings() {
  const name = document.getElementById('setGcashName').value;
  const number = document.getElementById('setGcashNumber').value;
  
  apiPut('/settings', { gcashName: name, gcashNumber: number })
    .then(() => {
      alert("Settings saved successfully!");
      refreshData().then(() => go('settings'));
    })
    .catch(e => alert("Error: " + e.message));
}

function myRoomPage() {
  const me = db.tenants.find(t => t.id == currentUser.tenant_id) || {};
  const myRoom = db.rooms.find(r => r.id == me.room_id) || {};
  return `<div class="welcome-row"><h3>My Room</h3></div>
    <div class="panel"><div class="panel-body">
      <p><strong>Room:</strong> ${myRoom.number || '—'}</p>
      <p><strong>Rent:</strong> ₱${me.rent || 0}</p>
      <p><strong>Status:</strong> ${me.status}</p>
    </div></div>`;
}

function paymentsPage() {
  let html = `<div class="welcome-row"><h3>Payments</h3></div><div class="panel"><table style="width:100%; text-align:left;"><tr><th>Tenant</th><th>Month</th><th>Amount</th><th>Ref No.</th><th>Status</th><th>Action</th></tr>`;
  
  if (db.payments.length === 0) {
    html += `<tr><td colspan="6" style="padding:20px;">No payments yet.</td></tr>`;
  }

  db.payments.forEach(p => {
    const t = db.tenants.find(x => x.id == p.tenant_id);
    let action = '—';
    if (p.status === 'Pending Verification') {
      action = `
        <button class="btn btn-primary" style="padding:5px 10px; font-size:12px;" onclick="updatePaymentStatus(${p.id}, 'Paid')">Approve</button>
        <button class="btn btn-danger" style="padding:5px 10px; font-size:12px;" onclick="updatePaymentStatus(${p.id}, 'Rejected')">Reject</button>
      `;
    }
    
    html += `<tr>
      <td style="padding:10px;">${t?t.name:'—'}</td>
      <td>${p.month}</td>
      <td>₱${p.amount}</td>
      <td>${p.reference}</td>
      <td>${p.status}</td>
      <td>${action}</td>
    </tr>`;
  });
  
  return html + `</table></div>`;
}

function updatePaymentStatus(id, status) {
  apiPut('/payments/status', { id, status }).then(() => {
    alert("Payment status updated to: " + status);
    refreshData().then(() => go('payments'));
  }).catch(e => alert("Error: " + e.message));
}


function updatePayAmount(rent) {
  const type = document.getElementById('payType').value;
  document.getElementById('payAmount').value = (type === 'full') ? rent : (rent / 2);
}


function submitPayment(tenantId) {
  const ref = document.getElementById('payRef').value.trim();
  const amount = Number(document.getElementById('payAmount').value);

  if (!ref) return alert("Please enter the GCash reference number.");
  if (!amount || amount <= 0) return alert("Please enter a valid amount.");

  const month = new Date().toISOString().slice(0, 7); 

  apiPost('/payments', {
    tenantId: tenantId,
    amount: amount,
    month: month,
    reference: ref
  }).then(() => {
    alert("Payment submitted! Waiting for landlady verification.");
    refreshData().then(() => go('mypayments'));
  }).catch(e => alert("Error: " + e.message));
}


function openRegister() {
  const formHTML = `
    <p class="muted" style="margin-bottom:15px;">Submit your details to request a room. Your account will be activated after the landlady approves it.</p>
    <form id="registerForm">
      <div class="form-grid">
        <div class="field"><label>Full name</label><input name="name" required></div>
        <div class="field"><label>Email address</label><input name="email" type="email" required></div>
        <div class="field"><label>Contact number</label><input name="phone" required></div>
        <div class="field"><label>Address</label><input name="address" required></div>
        <div class="field"><label>Username</label><input name="username" required></div>
        <div class="field"><label>Password</label><input name="password" type="password" required minlength="8"></div>
      </div>
    </form>
  `;


  document.getElementById("modalRoot").innerHTML = `
    <div class="modal-backdrop" onclick="if(event.target===this)closeModal()">
      <section class="modal wide">
        <header class="modal-head">
          <h3>Create tenant account</h3>
          <button class="modal-close" onclick="closeModal()">×</button>
        </header>
        <div class="modal-body">${formHTML}</div>
        <footer class="modal-foot">
          <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
          <button class="btn btn-primary" onclick="submitApplication()">Submit</button>
        </footer>
      </section>
    </div>
  `;
}

function closeModal() {
  document.getElementById("modalRoot").innerHTML = "";
}

async function submitApplication() {
  const f = document.getElementById("registerForm");
  if (!f.reportValidity()) return;
  
  const data = Object.fromEntries(new FormData(f).entries());
  
  try {
    await apiPost('/auth/register', data);
    alert("Application submitted! Please wait for the Admin to approve it.");
    closeModal();
  } catch (err) {
    alert("Error: " + err.message);
  }
}
function openRegister() {
  
  const formHTML = `
    <p style="margin-bottom:15px; color:#786656;">Fill out this form to apply as a tenant.</p>
    <form id="registerForm">
      <div class="form-grid">
        <div class="field"><label>Full name</label><input name="name" required></div>
        <div class="field"><label>Email</label><input name="email" type="email" required></div>
        <div class="field"><label>Phone</label><input name="phone" required></div>
        <div class="field"><label>Username</label><input name="username" required></div>
        <div class="field"><label>Password</label><input name="password" type="password" required minlength="8"></div>
      </div>
    </form>
  `;

  
  document.getElementById("modalRoot").innerHTML = `
    <div class="modal-backdrop" onclick="if(event.target===this)closeModal()">
      <section class="modal wide">
        <header class="modal-head">
          <h3>Create tenant account</h3>
          <button class="modal-close" onclick="closeModal()">×</button>
        </header>
        <div class="modal-body">${formHTML}</div>
        <footer class="modal-foot">
          <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
          <button class="btn btn-primary" onclick="submitApplication()">Submit</button>
        </footer>
      </section>
    </div>
  `;
}

function closeModal() {
  document.getElementById("modalRoot").innerHTML = "";
}

async function submitApplication() {
  const f = document.getElementById("registerForm");
  if (!f.reportValidity()) return;
  
  const data = Object.fromEntries(new FormData(f).entries());
  
  try {
    
    await apiPost('/auth/register', data);
    alert("Application submitted! Please wait for Admin approval.");
    closeModal();
  } catch (err) {
    alert("Error: " + err.message);
  }
}
document.addEventListener("DOMContentLoaded", () => {
  
  const loginForm = document.getElementById("loginForm");
  if (loginForm) loginForm.addEventListener("submit", doLogin);
  

  const logoutBtn = document.getElementById("logoutBtn");
  if (logoutBtn) logoutBtn.addEventListener("click", () => { setToken(null); location.reload(); });
  
  
  const regBtn = document.getElementById("openRegister");
  if (regBtn) {
    regBtn.addEventListener("click", openRegister);
  } else {
    console.error("Hindi mahanap ang button na may id='openRegister' sa index.html");
  }
});