// --- LOGO, PIN-PÄIVITYS, API-TIETUEET JA PLANKKOPALAUTUS ---
function applyLogoToHeader() {
    const img = document.getElementById('header-logo');
    if (!img) return;
    if (savedLogo) {
        img.src = savedLogo;
        img.style.display = 'block';
    } else {
        img.src = '';
        img.style.display = 'none';
    }
}

function uploadLogoFile(e) {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
        alert('Logo on liian suuri! Enimmäiskoko on 2 Mt.');
        return;
    }
    const reader = new FileReader();
    reader.onload = function(ev) {
        savedLogo = ev.target.result;
        localStorage.setItem('jahtikartta_logo', savedLogo);
        applyLogoToHeader();
        alert('Logo ladattu ja tallennettu!');
    };
    reader.readAsDataURL(file);
}

function clearLogoFile() {
    savedLogo = '';
    localStorage.removeItem('jahtikartta_logo');
    const inp = document.getElementById('logo-file-input');
    if (inp) inp.value = '';
    applyLogoToHeader();
    alert('Logo poistettu (plankkotila).');
}

function renderAdminPinEditor() {
    if (!authData) return;
    document.getElementById('admin-edit-pin').value = authData.adminPin || '';
    document.getElementById('admin-recovery-email').value = authData.email || '';

    const listEl = document.getElementById('admin-leader-pins-list');
    listEl.innerHTML = '';
    groups.forEach(g => {
        const currentPin = (authData.leaderPins && authData.leaderPins[g.id]) || '';
        const row = document.createElement('div');
        row.className = 'admin-row';
        row.innerHTML = `
            <span style="font-size:12px; min-width:130px;">${g.name} johtaja:</span>
            <input type="text" class="admin-leader-pin-edit" data-group-id="${g.id}" value="${currentPin}" maxlength="4" inputmode="numeric" pattern="[0-9]*" style="text-align:center; font-weight:bold;">
        `;
        listEl.appendChild(row);
    });
}

function saveUpdatedPinsAndSendEmail() {
    const newAdminPin = document.getElementById('admin-edit-pin').value.trim();
    const newEmail = document.getElementById('admin-recovery-email').value.trim();

    if (!isValidPin(newAdminPin)) {
        alert('Pääkäyttäjän PIN-koodin on oltava 4 numeroa.');
        return;
    }

    const updatedLeaderPins = {};
    const inputs = document.querySelectorAll('.admin-leader-pin-edit');
    for (let i = 0; i < inputs.length; i++) {
        const gId = inputs[i].getAttribute('data-group-id');
        const val = inputs[i].value.trim();
        if (!isValidPin(val)) {
            alert('Jokaisen ryhmänjohtajan PIN-koodin on oltava 4 numeroa.');
            return;
        }
        updatedLeaderPins[gId] = val;
    }

    authData = { initialized: true, adminPin: newAdminPin, leaderPins: updatedLeaderPins, email: newEmail };
    localStorage.setItem('jahtikartta_auth', JSON.stringify(authData));

    if (newEmail && newEmail.includes('@')) {
        triggerEmailWithPins(newEmail, newAdminPin, updatedLeaderPins);
    } else {
        alert('PIN-koodit tallennettu!');
    }
}

function loadApiFieldsToUI() {
    const mmlInp = document.getElementById('mml-api-key');
    if (mmlInp) mmlInp.value = mmlKey;
    const fbKey = document.getElementById('fb-api-key');
    const fbProj = document.getElementById('fb-project-id');
    const fbUrl = document.getElementById('fb-database-url');
    if (fbKey) fbKey.value = firebaseConfigData.apiKey || '';
    if (fbProj) fbProj.value = firebaseConfigData.projectId || '';
    if (fbUrl) fbUrl.value = firebaseConfigData.databaseURL || '';
}

function applyMmlApiKey() {
    const keyInput = document.getElementById('mml-api-key').value.trim();
    if (!keyInput) return;
    mmlKey = keyInput;
    localStorage.setItem('jahtikartta_mml_key', mmlKey);
    if (currentBaseLayer && map) map.removeLayer(currentBaseLayer);
    if (showProperties && propertyLayer && map) map.removeLayer(propertyLayer);
    setupLayers();
    if (map) {
        currentBaseLayer = layers[mapModes[currentMapIndex]].addTo(map);
        if (showProperties) propertyLayer.addTo(map);
    }
    alert('Maanmittauslaitoksen kartta- ja kiinteistörajapinta päivitetty!');
}

function saveFirebaseApiRecords() {
    firebaseConfigData = {
        apiKey: document.getElementById('fb-api-key').value.trim(),
        projectId: document.getElementById('fb-project-id').value.trim(),
        databaseURL: document.getElementById('fb-database-url').value.trim()
    };
    localStorage.setItem('jahtikartta_firebase_cfg', JSON.stringify(firebaseConfigData));
    alert('Google Firebase -API-tietueet tallennettu!');
}

function resetPlankkoVersion() {
    if (confirm('Palautetaanko täysi plankkoversio (Ryhmä 1–3, ei logoa, ei aluerajoja ja tunnusten uudelleenluonti)?')) {
        groups = JSON.parse(JSON.stringify(DEFAULT_GROUPS));
        guests24h = [];
        savedLogo = '';
        authData = null;
        currentAuthRole = null;
        localStorage.removeItem('jahtikartta_logo');
        localStorage.removeItem('jahtikartta_guests24h');
        localStorage.removeItem('jahtikartta_auth');
        savedGeoJson = null;
        localStorage.removeItem('jahtikartta_geojson');
        if (customAreaLayer && map) { map.removeLayer(customAreaLayer); customAreaLayer = null; }
        saveGroupsStorage();
        renderGuests24h();
        applyLogoToHeader();
        closeModal('admin-modal');
        initFirstSetupUI();
    }
}
