// --- PLANKKOVERSION OLETUSRYHMÄT JA TILA ---
const DEFAULT_GROUPS = [
    { id: 'ryhma1', name: 'Ryhmä 1' },
    { id: 'ryhma2', name: 'Ryhmä 2' },
    { id: 'ryhma3', name: 'Ryhmä 3' }
];

let groups = JSON.parse(localStorage.getItem('jahtikartta_groups')) || JSON.parse(JSON.stringify(DEFAULT_GROUPS));
let guests24h = JSON.parse(localStorage.getItem('jahtikartta_guests24h')) || [];
let savedLogo = localStorage.getItem('jahtikartta_logo') || '';
let firebaseConfigData = JSON.parse(localStorage.getItem('jahtikartta_firebase_cfg')) || { apiKey: '', projectId: '', databaseURL: '' };

function openAdminWithPermissions() {
    const badge = document.getElementById('admin-access-badge');
    const isAdmin = (currentAuthRole && currentAuthRole.type === 'admin');
    document.querySelectorAll('.admin-only').forEach(el => { el.style.display = isAdmin ? '' : 'none'; });

    if (isAdmin) {
        badge.innerText = 'Pääkäyttäjä (Admin) – Täydet oikeudet';
        badge.style.background = '#14532d';
        badge.style.color = '#86efac';
        renderAdminPinEditor();
        loadApiFieldsToUI();
        if (typeof updateGeoJsonStatusText === 'function') updateGeoJsonStatusText();
    } else {
        const gObj = groups.find(g => g.id === (currentAuthRole && currentAuthRole.groupId));
        badge.innerText = `Ryhmänjohtaja (${gObj ? gObj.name : 'Ryhmä'}) – 24H-luvat ja kiintiöt`;
        badge.style.background = '#78350f';
        badge.style.color = '#fde68a';
    }
    switchAdminTab('tab-groups');
    openModal('admin-modal');
}

function switchAdminTab(tabId) {
    document.querySelectorAll('.admin-tab-content').forEach(div => { div.style.display = 'none'; });
    document.querySelectorAll('.tab-btn').forEach(btn => { btn.classList.remove('active'); });
    const target = document.getElementById(tabId);
    if (target) target.style.display = 'block';
    const activeBtn = document.querySelector(`.tab-btn[data-tab="${tabId}"]`);
    if (activeBtn) activeBtn.classList.add('active');
}

function saveGroupsStorage() {
    localStorage.setItem('jahtikartta_groups', JSON.stringify(groups));
    refreshAllGroupSelects();
    renderAdminGroups();
    if (currentAuthRole && currentAuthRole.type === 'admin') renderAdminPinEditor();
}

function refreshAllGroupSelects() {
    ['hunt-group', 'guest-from-group', 'guest-to-group'].forEach(selId => {
        const sel = document.getElementById(selId);
        if (!sel) return;
        const oldVal = sel.value;
        sel.innerHTML = '';
        groups.forEach(g => {
            const opt = document.createElement('option');
            opt.value = g.id;
            opt.text = g.name;
            sel.add(opt);
        });
        if (oldVal && groups.some(g => g.id === oldVal)) sel.value = oldVal;
    });
}

function renderAdminGroups() {
    const container = document.getElementById('admin-group-list');
    if (!container) return;
    container.innerHTML = '';
    groups.forEach((g, idx) => {
        const row = document.createElement('div');
        row.className = 'admin-row';
        row.innerHTML = `
<input id="group-name-${idx}" type="text" value="${g.name}">
<button style="background:#16a34a; color:white; border:none; padding:0 10px; border-radius:6px; cursor:pointer;"
onclick="renameGroup(${idx}, document.getElementById('group-name-${idx}').value)">
Tallenna
</button>
<button style="background:#991b1b; color:white; border:none; padding:0 10px; border-radius:6px; cursor:pointer;"
onclick="deleteGroup(${idx})">
Poista
</button>
`;
        container.appendChild(row);
    });
}

function renameGroup(idx, newName) {
    if (newName.trim()) { groups[idx].name = newName.trim(); saveGroupsStorage(); }
}

function addNewGroup() {
    const input = document.getElementById('new-group-name');
    const name = input.value.trim();
    if (!name) return;
    const newId = 'grp_' + Date.now();
    groups.push({ id: newId, name: name });
    if (authData && authData.leaderPins) {
        authData.leaderPins[newId] = String(Math.floor(1000 + Math.random() * 9000));
        localStorage.setItem('jahtikartta_auth', JSON.stringify(authData));
    }
    input.value = '';
    saveGroupsStorage();
}

function deleteGroup(idx) {
    if (groups.length <= 1) { alert('Vähintään yksi ryhmä on jäätävä.'); return; }
    const removed = groups[idx];
    groups.splice(idx, 1);
    if (authData && authData.leaderPins && removed) {
        delete authData.leaderPins[removed.id];
        localStorage.setItem('jahtikartta_auth', JSON.stringify(authData));
    }
    saveGroupsStorage();
}

function grant24hGuest() {
    const nameInput = document.getElementById('guest-hunter-name');
    const name = nameInput.value.trim();
    if (!name) return;
    const fromObj = groups.find(g => g.id === document.getElementById('guest-from-group').value);
    const toObj = groups.find(g => g.id === document.getElementById('guest-to-group').value);
    guests24h.push({
        id: Date.now(), name: name,
        fromName: fromObj ? fromObj.name : 'Ryhmä', toName: toObj ? toObj.name : 'Ryhmä',
        expiresAt: Date.now() + 24 * 60 * 60 * 1000
    });
    localStorage.setItem('jahtikartta_guests24h', JSON.stringify(guests24h));
    nameInput.value = '';
    renderGuests24h();
}

function removeGuest24h(id) {
    guests24h = guests24h.filter(g => g.id !== id);
    localStorage.setItem('jahtikartta_guests24h', JSON.stringify(guests24h));
    renderGuests24h();
}

function renderGuests24h() {
    const now = Date.now();
    guests24h = guests24h.filter(g => g.expiresAt > now);
    localStorage.setItem('jahtikartta_guests24h', JSON.stringify(guests24h));
    const container = document.getElementById('guest-24h-list');
    if (!container) return;
    container.innerHTML = '';
    guests24h.forEach(g => {
        const hrs = Math.max(1, Math.round((g.expiresAt - now) / (1000 * 60 * 60)));
        const item = document.createElement('div');
        item.className = 'member-item';
        item.innerHTML = `<span><strong>${g.name}</strong> (${g.fromName} → ${g.toName}, ~${hrs} h)</span><button style="background:#991b1b; color:white; border:none; padding:3px 7px; border-radius:4px; cursor:pointer;" onclick="removeGuest24h(${g.id})">Poista</button>`;
        container.appendChild(item);
    });
}
