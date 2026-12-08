// --- PIN-TUNNUKSET JA KÄYTTÖÖNOTON TILA ---
let authData = JSON.parse(localStorage.getItem('jahtikartta_auth')) || null;
let currentAuthRole = null;

function isValidPin(pin) {
    return /^\d{4}$/.test(pin);
}

function initFirstSetupUI() {
    const container = document.getElementById('init-leaders-list');
    if (!container) return;
    container.innerHTML = '';
    groups.forEach((g, idx) => {
        const defaultSuggested = String(1111 + idx * 1111).slice(0, 4);
        const row = document.createElement('div');
        row.className = 'admin-row';
        row.innerHTML = `
            <span style="font-size:13px; flex:1;">${g.name} johtaja:</span>
            <input type="text" class="pin-input init-leader-pin" data-group-id="${g.id}" maxlength="4" inputmode="numeric" pattern="[0-9]*" placeholder="${defaultSuggested}" style="width:130px;">
        `;
        container.appendChild(row);
    });
    document.getElementById('first-setup-modal').style.display = 'flex';
}

function completeFirstSetup(sendEmail) {
    const adminPin = document.getElementById('init-admin-pin').value.trim();
    const email = document.getElementById('init-recovery-email').value.trim();
    const errEl = document.getElementById('first-setup-error');

    if (!isValidPin(adminPin)) {
        errEl.innerText = 'Anna pääkäyttäjälle täsmälleen 4-numeroinen PIN-koodi (0–9).';
        errEl.style.display = 'block';
        return;
    }

    const leaderPins = {};
    const leaderInputs = document.querySelectorAll('.init-leader-pin');
    for (let i = 0; i < leaderInputs.length; i++) {
        const inp = leaderInputs[i];
        const gId = inp.getAttribute('data-group-id');
        const val = inp.value.trim();
        if (!isValidPin(val)) {
            errEl.innerText = 'Anna jokaiselle ryhmänjohtajalle 4-numeroinen PIN-koodi (0–9).';
            errEl.style.display = 'block';
            return;
        }
        if (val === adminPin) {
            errEl.innerText = 'Ryhmänjohtajan PIN-koodi ei voi olla sama kuin pääkäyttäjän PIN.';
            errEl.style.display = 'block';
            return;
        }
        leaderPins[gId] = val;
    }

    if (sendEmail && (!email || !email.includes('@'))) {
        errEl.innerText = 'Kirjoita kelvollinen sähköpostiosoite tunnusten lähetystä varten.';
        errEl.style.display = 'block';
        return;
    }

    errEl.style.display = 'none';
    authData = { initialized: true, adminPin: adminPin, leaderPins: leaderPins, email: email };
    localStorage.setItem('jahtikartta_auth', JSON.stringify(authData));

    if (sendEmail && email) {
        triggerEmailWithPins(email, adminPin, leaderPins);
    }
    document.getElementById('first-setup-modal').style.display = 'none';
}

function triggerEmailWithPins(email, adminPin, leaderPins) {
    let lines = [
        'Jahtikartta - Seuran / ryhmän hallintatunnukset',
        '----------------------------------------------',
        `Pääkäyttäjä (Admin) PIN: ${adminPin}`,
        ''
    ];
    groups.forEach(g => {
        lines.push(`${g.name} johtaja PIN: ${leaderPins[g.id] || '----'}`);
    });
    lines.push('', 'Säilytä tämä viesti tallessa. Tunnuksilla avataan sovelluksen hallintapaneeli.');

    const bodyText = lines.join('\n');
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(bodyText).catch(() => {});
    }
    window.location.href = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent('Jahtikartta – Hallintapaneelin PIN-tunnukset')}&body=${encodeURIComponent(bodyText)}`;
}

function requestAdminAccess() {
    if (!authData || !authData.initialized) {
        initFirstSetupUI();
        return;
    }
    document.getElementById('login-pin-input').value = '';
    document.getElementById('pin-login-error').style.display = 'none';
    document.getElementById('pin-login-modal').style.display = 'flex';
    setTimeout(() => document.getElementById('login-pin-input').focus(), 80);
}

function verifyPinLogin() {
    const entered = document.getElementById('login-pin-input').value.trim();
    const errEl = document.getElementById('pin-login-error');
    if (!authData) return;

    if (entered === authData.adminPin) {
        currentAuthRole = { type: 'admin' };
        closeModal('pin-login-modal');
        openAdminWithPermissions();
        return;
    }

    if (authData.leaderPins) {
        for (const gId in authData.leaderPins) {
            if (authData.leaderPins[gId] === entered) {
                currentAuthRole = { type: 'leader', groupId: gId };
                closeModal('pin-login-modal');
                openAdminWithPermissions();
                return;
            }
        }
    }
    errEl.style.display = 'block';
}
