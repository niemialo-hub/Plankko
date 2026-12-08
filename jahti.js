// --- ALOITUSPOLUN JA JAHDIN TILA ---
let mainCategory = 'metsastys';
let travelMode = 'porukka';
let selectedRole = 'kulkeva';
let selectedHuntType = 'hirvi';
let selectedActivityLabel = 'Hirvi: Kulkeva metsästäjä';
let currentGroup = groups[0] ? groups[0].id : 'ryhma1';
let quotas = { uros: 2, naaras: 2, vasa: 3 };

// --- 2-PORTAINEN ALOITUSPOLKU ---
function openSetupMenu() {
    document.getElementById('map-top-bar').style.display = 'none';
    document.getElementById('map-side-controls').style.display = 'none';
    document.getElementById('map-bottom-panel').style.display = 'none';
    backToStep1();
    document.getElementById('setup-modal').style.display = 'flex';
}

function chooseMainCategory(cat) {
    mainCategory = cat;
    document.getElementById('step-1-box').style.display = 'none';
    document.getElementById('step-2-box').style.display = 'block';
    document.getElementById('setup-heading').innerText = cat === 'samoilu' ? '🌲 Samoilen / kerään' : '🦌 Metsästän';
    document.getElementById('setup-subheading').innerText = 'Liikutko yksin vai porukassa / ryhmässä?';
}

function backToStep1() {
    document.getElementById('step-1-box').style.display = 'block';
    document.getElementById('step-2-box').style.display = 'none';
    document.getElementById('step-3-box').style.display = 'none';
    document.getElementById('setup-heading').innerText = 'Mitä lähdet tekemään?';
    document.getElementById('setup-subheading').innerText = 'Valitse päätoiminto aloittaaksesi';
}

function chooseTravelMode(mode) {
    travelMode = mode;
    document.getElementById('step-2-box').style.display = 'none';
    document.getElementById('step-3-box').style.display = 'block';

    const catTitle = mainCategory === 'samoilu' ? '🌲 Samoilen / kerään' : '🦌 Metsästän';
    const modeTitle = mode === 'yksin' ? 'Yksin' : 'Porukassa';
    document.getElementById('setup-heading').innerText = `${catTitle} (${modeTitle})`;
    document.getElementById('setup-subheading').innerText = 'Tarkenna laji ja aloita kartan katselu';

    const samoiluList = document.getElementById('samoilu-roles');
    const metsastysList = document.getElementById('metsastys-roles');

    if (mainCategory === 'samoilu') {
        samoiluList.style.display = 'flex';
        metsastysList.style.display = 'none';
        selectRoleItem(samoiluList.querySelector('.role-option'));
    } else {
        samoiluList.style.display = 'none';
        metsastysList.style.display = 'flex';
        selectRoleItem(metsastysList.querySelector('.role-option'));
    }

    document.getElementById('group-select-wrapper').style.display = (mode === 'porukka') ? 'block' : 'none';
    refreshAllGroupSelects();
}

function backToStep2() {
    document.getElementById('step-3-box').style.display = 'none';
    document.getElementById('step-2-box').style.display = 'block';
    document.getElementById('setup-heading').innerText = mainCategory === 'samoilu' ? '🌲 Samoilen / kerään' : '🦌 Metsästän';
    document.getElementById('setup-subheading').innerText = 'Liikutko yksin vai porukassa / ryhmässä?';
}

function selectRoleItem(el) {
    if (!el) return;
    el.parentElement.querySelectorAll('.role-option').forEach(opt => opt.classList.remove('selected'));
    el.classList.add('selected');
    selectedRole = el.getAttribute('data-role') || 'marja';
    selectedHuntType = el.getAttribute('data-hunt') || 'none';
    selectedActivityLabel = el.getAttribute('data-label') || 'Toiminto';
}

// --- KARTTANÄKYMÄN KÄYNNISTYS ---
function startMapView() {
    const fullName = document.getElementById('user-fullname').value.trim() || 'Käyttäjä';
    const nickName = document.getElementById('user-nickname').value.trim() || fullName;
    currentGroup = document.getElementById('hunt-group').value;

    ['setup-modal', 'admin-modal', 'kill-modal', 'pin-login-modal'].forEach(id => closeModal(id));

    document.getElementById('map-top-bar').style.display = 'flex';
    document.getElementById('map-side-controls').style.display = 'flex';
    document.getElementById('map-bottom-panel').style.display = 'flex';

    const groupObj = groups.find(g => g.id === currentGroup);
    const groupName = groupObj ? groupObj.name : 'Ryhmä';

    if (travelMode === 'porukka') {
        document.getElementById('header-title').innerText = `${groupName} • ${selectedActivityLabel}`;
        document.getElementById('active-role-badge').innerText = `${fullName} [${nickName}]`;
    } else {
        document.getElementById('header-title').innerText = `${selectedActivityLabel} (Yksin)`;
        document.getElementById('active-role-badge').innerText = fullName;
    }

    const isHirviHunt = (mainCategory === 'metsastys' && selectedHuntType === 'hirvi');
    document.getElementById('quota-bar').style.display = isHirviHunt ? 'flex' : 'none';
    document.getElementById('btn-kill').style.display = isHirviHunt ? 'flex' : 'none';
    if (isHirviHunt) renderQuotas();

    if (!map) initMap();
    setTimeout(() => {
        if (map) {
            map.invalidateSize(true);
            if (!userMarker) map.setView(SEIPAJARVI_COORDS, SEIPAJARVI_ZOOM);
        }
    }, 80);

    startGPS();
}

// --- KIINTIÖT JA HIRVI NURIN ---
function renderQuotas() {
    ['uros', 'naaras', 'vasa'].forEach(type => {
        const count = quotas[type];
        const el = document.getElementById('q-' + type);
        const span = document.getElementById('count-' + type);
        if (count <= 0) {
            span.innerText = "0 ❌";
            el.classList.add('quota-empty');
        } else {
            span.innerText = count;
            el.classList.remove('quota-empty');
        }
    });
}

function updateQuotasFromAdmin() {
    quotas.uros = parseInt(document.getElementById('edit-uros').value) || 0;
    quotas.naaras = parseInt(document.getElementById('edit-naaras').value) || 0;
    quotas.vasa = parseInt(document.getElementById('edit-vasa').value) || 0;
    renderQuotas();
    alert('Kiintiöt päivitetty!');
}

function registerKill(type) {
    closeModal('kill-modal');
    if (quotas[type] > 0) quotas[type]--;
    renderQuotas();

    const labels = { uros: 'ISO UROS', naaras: 'ISO NAARAS', vasa: 'VASA' };
    const remaining = quotas[type];
    const warningText = remaining === 0 ? `<br><strong>HUOM! ${labels[type]} -LUVAT OVAT NYT TÄYNNÄ (❌)!</strong>` : '';

    const pos = userMarker ? userMarker.getLatLng() : (map ? map.getCenter() : SEIPAJARVI_COORDS);
    if (map) {
        L.marker(pos).addTo(map).bindPopup(`<strong>🚨 KAATO: ${labels[type]}</strong><br>Aika: ${new Date().toTimeString().slice(0,5)}`).openPopup();
    }
    if (navigator.vibrate) navigator.vibrate([500, 200, 500, 200, 800]);

    document.getElementById('flash-details').innerHTML =
        `Kaadettu: <strong>${labels[type]}</strong><br>` +
        `Jäljellä: Uros ${quotas.uros} | Naaras ${quotas.naaras} | Vasa ${quotas.vasa}` + warningText;
    document.getElementById('flash-overlay').style.display = 'flex';
}

function dismissAlert() {
    document.getElementById('flash-overlay').style.display = 'none';
    if (navigator.vibrate) navigator.vibrate(0);
}

function openModal(id) {
    if (id === 'admin-modal') {
        renderAdminGroups();
        renderGuests24h();
    }
    const el = document.getElementById(id);
    if (el) el.style.display = 'flex';
}

function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
}

// --- SOVELLUKSEN ALUSTUS LATAUKSEN YHTEYDESSÄ ---
window.addEventListener('load', () => {
    applyLogoToHeader();
    refreshAllGroupSelects();
    renderAdminGroups();
    renderGuests24h();
    initMap();
    if (!authData || !authData.initialized) {
        initFirstSetupUI();
    }
});
