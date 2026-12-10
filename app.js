const defaultData = {
  companies: [{ id: 'c1', name: 'ABC Infrastructure Ltd' }],
  contractors: [
    { id: 'con1', companyId: 'c1', name: 'Sharma Transport' },
    { id: 'con2', companyId: 'c1', name: 'Patel Earthmovers' },
    { id: 'con3', companyId: 'c1', name: 'Verma Logistics' },
    { id: 'con4', companyId: 'c1', name: 'Rathore Fleet' }
  ],
  vehicles: [
    { id: 'v1', contractorId: 'con1', number: 'GJ-18-AT-1101' },
    { id: 'v2', contractorId: 'con1', number: 'GJ-18-AT-1102' },
    { id: 'v3', contractorId: 'con2', number: 'GJ-01-BT-5501' },
    { id: 'v4', contractorId: 'con3', number: 'GJ-27-CT-8899' }
  ],
  entries: [
    { id: 'e1', date: '2026-12-10', type: 'UDHAAR', vehicleId: 'v1', contractorId: 'con1', companyId: 'c1', fuelType: 'Diesel', liters: 100, amount: 9000, notes: 'Slip #101 - Raju', photo: '' },
    { id: 'e2', date: '2026-12-10', type: 'UDHAAR', vehicleId: 'v3', contractorId: 'con2', companyId: 'c1', fuelType: 'Diesel', liters: 150, amount: 13500, notes: 'Slip #102 - JCB', photo: '' },
    { id: 'e3', date: '2026-12-10', type: 'JAMA', vehicleId: '', contractorId: 'con1', companyId: 'c1', fuelType: '', liters: 0, amount: 4000, notes: 'UPI Received', photo: '' }
  ]
};

let db = JSON.parse(localStorage.getItem('pumpLedgerDB')) || defaultData;
let currentPhotoBase64 = '';

function saveDB() {
  localStorage.setItem('pumpLedgerDB', JSON.stringify(db));
}

function resetDemoData() {
  if (confirm('Reset all data to ABC Company demo?')) {
    localStorage.removeItem('pumpLedgerDB');
    db = JSON.parse(JSON.stringify(defaultData));
    saveDB();
    showCompanies();
  }
}

function exportBackup() {
  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(db));
  const downloadAnchor = document.createElement('a');
  downloadAnchor.setAttribute("href", dataStr);
  downloadAnchor.setAttribute("download", "pump_ledger_backup_" + new Date().toISOString().slice(0,10) + ".json");
  document.body.appendChild(downloadAnchor);
  downloadAnchor.click();
  downloadAnchor.remove();
}

function switchTab(tab) {
  ['dashboard', 'entry', 'manage'].forEach(t => {
    document.getElementById('view-' + t).classList.toggle('hidden', t !== tab);
    document.getElementById('tab-' + t).classList.toggle('active', t === tab);
  });

  if (tab === 'dashboard') showCompanies();
  if (tab === 'entry') populateEntryDropdowns();
  if (tab === 'manage') populateManageDropdowns();
}

function getContractorBalance(contractorId) {
  return db.entries
    .filter(e => e.contractorId === contractorId)
    .reduce((sum, e) => e.type === 'UDHAAR' ? sum + Number(e.amount) : sum - Number(e.amount), 0);
}

function getCompanyBalance(companyId) {
  return db.contractors
    .filter(c => c.companyId === companyId)
    .reduce((sum, c) => sum + getContractorBalance(c.id), 0);
}

function updateGrandTotal() {
  const total = db.companies.reduce((sum, c) => sum + getCompanyBalance(c.id), 0);
  document.getElementById('grand-total').innerText = '₹' + total.toLocaleString('en-IN');
}

function showCompanies() {
  updateGrandTotal();
  document.getElementById('crumb-company').innerHTML = '';
  document.getElementById('crumb-contractor').innerHTML = '';

  const container = document.getElementById('hierarchy-container');
  container.innerHTML = db.companies.map(comp => {
    const bal = getCompanyBalance(comp.id);
    const subCount = db.contractors.filter(c => c.companyId === comp.id).length;
    return `
      <div onclick="showContractors('${comp.id}')" class="card card-row">
        <div>
          <div class="card-title">${comp.name}</div>
          <div class="card-sub">${subCount} Contractors • Tap to view</div>
        </div>
        <div class="amt-due">
          ₹${bal.toLocaleString('en-IN')}
          <div class="sub-hint">Net Due ›</div>
        </div>
      </div>`;
  }).join('');
}

function showContractors(companyId) {
  const comp = db.companies.find(c => c.id === companyId);
  document.getElementById('crumb-company').innerHTML = `› <button onclick="showContractors('${comp.id}')">${comp.name}</button>`;
  document.getElementById('crumb-contractor').innerHTML = '';

  const contractors = db.contractors.filter(c => c.companyId === companyId);
  const container = document.getElementById('hierarchy-container');
  container.innerHTML = contractors.map(con => {
    const bal = getContractorBalance(con.id);
    const vCount = db.vehicles.filter(v => v.contractorId === con.id).length;
    return `
      <div onclick="showContractorLedger('${con.id}')" class="card card-row">
        <div>
          <div class="card-title">${con.name}</div>
          <div class="card-sub">${vCount} Vehicles Registered</div>
        </div>
        <div class="amt-due">
          ₹${bal.toLocaleString('en-IN')}
          <div class="sub-hint-blue">View Slips ›</div>
        </div>
      </div>`;
  }).join('');
}

function showContractorLedger(contractorId) {
  const con = db.contractors.find(c => c.id === contractorId);
  document.getElementById('crumb-contractor').innerHTML = `› <strong>${con.name}</strong>`;

  const entries = db.entries.filter(e => e.contractorId === contractorId).reverse();
  const bal = getContractorBalance(contractorId);

  const container = document.getElementById('hierarchy-container');
  let html = `
    <div class="card summary-box">
      <span class="summary-label">Contractor Net Balance:</span>
      <span class="amt-due">₹${bal.toLocaleString('en-IN')}</span>
    </div>`;

  if (entries.length === 0) {
    html += `<p class="empty-msg">No transactions yet.</p>`;
  } else {
    html += entries.map(e => {
      const veh = db.vehicles.find(v => v.id === e.vehicleId);
      const isUdhaar = e.type === 'UDHAAR';
      return `
        <div class="card entry-card">
          <div>
            <div>
              <span class="tag ${isUdhaar ? 'tag-red' : 'tag-green'}">
                ${isUdhaar ? (veh ? veh.number : 'Fuel') : 'Payment Jama'}
              </span>
              <span class="entry-date">${e.date}</span>
            </div>
            ${isUdhaar ? `<div class="card-sub">${e.fuelType} • ${e.liters} Ltrs</div>` : ''}
            <div class="card-sub">${e.notes || ''}</div>
            ${e.photo ? `<button onclick="openPhoto('${e.photo}')" class="photo-link">View Slip Photo</button>` : ''}
          </div>
          <div class="${isUdhaar ? 'amt-due' : 'amt-paid'}">
            ${isUdhaar ? '+' : '-'} ₹${Number(e.amount).toLocaleString('en-IN')}
          </div>
        </div>`;
    }).join('');
  }
  container.innerHTML = html;
}

function populateEntryDropdowns() {
  document.getElementById('entryDate').valueAsDate = new Date();
  document.getElementById('entryVehicle').innerHTML = db.vehicles.map(v => {
    const con = db.contractors.find(c => c.id === v.contractorId);
    return `<option value="${v.id}">${v.number} (${con ? con.name : ''})</option>`;
  }).join('');

  document.getElementById('entryContractorOnly').innerHTML = db.contractors.map(c => {
    const comp = db.companies.find(cm => cm.id === c.companyId);
    return `<option value="${c.id}">${c.name} — [${comp ? comp.name : ''}]</option>`;
  }).join('');

  autoFillPartyInfo();
}

function autoFillPartyInfo() {
  const vId = document.getElementById('entryVehicle').value;
  const veh = db.vehicles.find(v => v.id === vId);
  if (veh) {
    const con = db.contractors.find(c => c.id === veh.contractorId);
    const comp = db.companies.find(cm => cm.id === con.companyId);
    document.getElementById('autoLinkDisplay').innerText = `Linked: ${con.name} -> ${comp.name}`;
  }
}

function toggleFuelFields() {
  const type = document.querySelector('input[name="entryType"]:checked').value;
  const isUdhaar = type === 'UDHAAR';
  document.getElementById('fuel-details').classList.toggle('hidden', !isUdhaar);
  document.getElementById('vehicle-select-box').classList.toggle('hidden', !isUdhaar);
  document.getElementById('contractor-select-box').classList.toggle('hidden', isUdhaar);
}

function previewImage(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = function() {
      const canvas = document.createElement('canvas');
      const scale = 600 / img.width;
      canvas.width = 600;
      canvas.height = img.height * scale;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      currentPhotoBase64 = canvas.toDataURL('image/jpeg', 0.7);
      const prev = document.getElementById('photoPreview');
      prev.src = currentPhotoBase64;
      prev.classList.remove('hidden');
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

function saveEntry(e) {
  e.preventDefault();
  const type = document.querySelector('input[name="entryType"]:checked').value;
  let vehicleId = '', contractorId = '', companyId = '';

  if (type === 'UDHAAR') {
    vehicleId = document.getElementById('entryVehicle').value;
    const veh = db.vehicles.find(v => v.id === vehicleId);
    contractorId = veh.contractorId;
    const con = db.contractors.find(c => c.id === contractorId);
    companyId = con.companyId;
  } else {
    contractorId = document.getElementById('entryContractorOnly').value;
    const con = db.contractors.find(c => c.id === contractorId);
    companyId = con.companyId;
  }

  db.entries.push({
    id: 'e' + Date.now(),
    date: document.getElementById('entryDate').value,
    type,
    vehicleId,
    contractorId,
    companyId,
    fuelType: document.getElementById('fuelType').value,
    liters: document.getElementById('liters').value || 0,
    amount: Number(document.getElementById('amount').value),
    notes: document.getElementById('notes').value,
    photo: currentPhotoBase64
  });

  saveDB();
  document.getElementById('entryForm').reset();
  document.getElementById('photoPreview').classList.add('hidden');
  currentPhotoBase64 = '';
  alert('Entry Saved!');
  switchTab('dashboard');
}

function populateManageDropdowns() {
  document.getElementById('manageCompanySelect').innerHTML = db.companies.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
  document.getElementById('manageContractorSelect').innerHTML = db.contractors.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
}

function addCompany() {
  const name = document.getElementById('newCompanyName').value.trim();
  if (!name) return;
  db.companies.push({ id: 'c' + Date.now(), name });
  saveDB();
  document.getElementById('newCompanyName').value = '';
  populateManageDropdowns();
  alert('Company Added!');
}

function addContractor() {
  const companyId = document.getElementById('manageCompanySelect').value;
  const name = document.getElementById('newContractorName').value.trim();
  if (!name) return;
  db.contractors.push({ id: 'con' + Date.now(), companyId, name });
  saveDB();
  document.getElementById('newContractorName').value = '';
  populateManageDropdowns();
  alert('Contractor Added!');
}

function addVehicle() {
  const contractorId = document.getElementById('manageContractorSelect').value;
  const number = document.getElementById('newVehicleNo').value.trim().toUpperCase();
  if (!number) return;
  db.vehicles.push({ id: 'v' + Date.now(), contractorId, number });
  saveDB();
  document.getElementById('newVehicleNo').value = '';
  alert('Vehicle Added!');
}

function openPhoto(src) {
  document.getElementById('modalImg').src = src;
  document.getElementById('photoModal').classList.remove('hidden');
}

showCompanies();
