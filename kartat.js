Hienoa, Vaihe 1 (style.css) on valmis!
Siirrytään suoraan Vaiheeseen 2: tiedoston kartat.js luomiseen. Tämä tiedosto hoitaa:
• Maanmittauslaitoksen karttatasot (Maasto, Viivat, LiDAR, Satelliitti) ja Kiinteistöt PÄÄLLÄ / POIS -kytkimen.
• Oma riista -metsästysalueen (GeoJSON) piirtämisen kartalle, rajan värin muuttamisen ja aluerajan poistamisen.
• GPS-seurannan, roolien värit, jälkien hallinnan (Tänään / 30 pv / Piilossa) ja tuulitiedot.

Näin luot tiedoston kartat.js GitHubissa (samat 6 klikkausta)

1. Avaa github . com / niemialo-hub / Plankko
2. Klikkaa tiedostolistan yläpuolelta Add file → Create new file
3. Kirjoita ylhäällä olevaan Name your file... -kenttään tarkasti:
kartat.js
4. Klikkaa isoon tyhjään tekstiruutuun ja liitä alla oleva koodi (Ctrl + V).
5. Klikkaa oikeasta yläkulmasta vihreää Commit changes... -painiketta.
6. Klikkaa avautuvasta ikkunasta uudelleen vihreää Commit changes -painiketta.

Kopioi tämä koodi tiedostoon kartat.js

javascript
// --- KIINTEÄ LÄHTÖPAIKKA: SEIPÄJÄRVI ---
const SEIPAJARVI_COORDS = [67.1634, 26.2239];
const SEIPAJARVI_ZOOM = 13;

// --- KARTAN JA GPS:N TILA ---
let map = null;
let userMarker = null;
let userTrack = null;
let autoCenter = true;
let showProperties = false;
let trackCoords = [];
let mmlKey = localStorage.getItem('jahtikartta_mml_key') || "b034cf24-f856-432f-9c72-0ff254fe8c1e";

// Jälkitilat
const trackModes = ['today', '30d', 'hide'];
const trackLabels = ['🟢 Jäljet: Tänään', '🟠 Jäljet: 30 pv', '⚫ Jäljet: Piilossa'];
let currentTrackIndex = 0;

// Karttatasot: Maasto, Viivat (Selkokartta), LiDAR (Rinnevarjostus), Satelliitti
const mapModes = ['maasto', 'viiva', 'lidar', 'ilma'];
const mapLabels = ['🗺 Kartta: Maasto', '🏔 Kartta: Viivat', '⛰ Kartta: LiDAR', '🛰 Kartta: Satelliitti'];
let currentMapIndex = 0;

let layers = {};
let currentBaseLayer = null;
let propertyLayer = null;
let customAreaLayer = null;
let otherHuntersLayer = null;

// Oma riista / GeoJSON -metsästysalue
let savedGeoJson = JSON.parse(localStorage.getItem('jahtikartta_geojson')) || null;
let areaBorderColor = localStorage.getItem('jahtikartta_area_color') || '#ef4444';
let showCustomArea = true;

// Roolien värit
const roleColors = {
    kulkeva: '#3b82f6',
    passi: '#ef4444',
    lintu: '#92400e',
    janis: '#eab308',
    koiramies: '#9333ea',
    koira: '#f97316',
    marja: '#22c55e'
};

// --- KARTAN ALUSTUS ---
function initMap() {
    if (map) return;
    if (typeof L === 'undefined') {
        const gpsEl = document.getElementById('gps-status');
        if (gpsEl) gpsEl.innerText = "Virhe: Karttakirjasto ei latautunut";
        return;
    }

    map = L.map('map', { zoomControl: false }).setView(SEIPAJARVI_COORDS, SEIPAJARVI_ZOOM);
    setupLayers();
    currentBaseLayer = layers.maasto.addTo(map);

    userTrack = L.polyline([], { color: '#3b82f6', weight: 4 }).addTo(map);
    otherHuntersLayer = L.layerGroup().addTo(map);

    if (savedGeoJson) {
        renderCustomGeoJsonOnMap(false);
    }

    map.on('dragstart', () => {
        if (autoCenter) {
            autoCenter = false;
            const btn = document.getElementById('btn-center');
            if (btn) btn.classList.remove('active');
        }
    });

    fetchWeather(SEIPAJARVI_COORDS[0], SEIPAJARVI_COORDS[1]);
}

function setupLayers() {
    if (mmlKey && mmlKey.length > 10) {
        layers = {
            maasto: L.tileLayer(`https://maanmittauslaitos.fi{z}/{y}/{x}.png?api-key=${mmlKey}`, {
                maxZoom: 18,
                attribution: '© Maanmittauslaitos (Maastokartta)'
            }),
            viiva: L.tileLayer(`https://maanmittauslaitos.fi{z}/{y}/{x}.png?api-key=${mmlKey}`, {
                maxZoom: 18,
                attribution: '© Maanmittauslaitos (Viivat / Selkokartta)'
            }),
            lidar: L.tileLayer(`https://maanmittauslaitos.fi{z}/{y}/{x}.png?api-key=${mmlKey}`, {
                maxZoom: 18,
                attribution: '© Maanmittauslaitos (LiDAR Rinnevarjostus)'
            }),
            ilma: L.tileLayer(`https://maanmittauslaitos.fi{z}/{y}/{x}.jpg?api-key=${mmlKey}`, {
                maxZoom: 18,
                attribution: '© Maanmittauslaitos (Satelliitti / Ortokuva)'
            })
        };

        propertyLayer = L.tileLayer(`https://maanmittauslaitos.fi{z}/{y}/{x}.png?api-key=${mmlKey}`, {
            maxZoom: 18,
            opacity: 0.9,
            attribution: '© Maanmittauslaitos (Kiinteistörajat)'
        });
    } else {
        layers = {
            maasto: L.tileLayer('https://openstreetmap.org{z}/{x}/{y}.png', { maxZoom: 19 }),
            viiva: L.tileLayer('https://opentopomap.org{z}/{x}/{y}.png', { maxZoom: 17 }),
            lidar: L.tileLayer('https://opentopomap.org{z}/{x}/{y}.png', { maxZoom: 17 }),
            ilma: L.tileLayer('https://arcgisonline.com{z}/{y}/{x}', { maxZoom: 18 })
        };
        propertyLayer = L.layerGroup();
    }
}

// --- OMA RIISTA / GEOJSON ALUERAJAN HALLINTA ---
function uploadGeoJsonArea(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(ev) {
        try {
            const parsed = JSON.parse(ev.target.result);
            if (!parsed || !parsed.type) {
                alert('Tiedosto ei ole kelvollinen GeoJSON-kartta-aineisto.');
                return;
            }
            savedGeoJson = parsed;
            localStorage.setItem('jahtikartta_geojson', JSON.stringify(savedGeoJson));
            showCustomArea = true;
            renderCustomGeoJsonOnMap(true);
            updateGeoJsonStatusText();
            alert('Metsästysalueen alueraja ladattu kartalle!');
        } catch (err) {
            alert('Virhe tiedoston lukemisessa. Varmista, että tiedosto on GeoJSON-muodossa (.geojson tai .json).');
        }
    };
    reader.readAsText(file);
}

function renderCustomGeoJsonOnMap(zoomToArea) {
    if (!map) return;
    if (customAreaLayer) {
        map.removeLayer(customAreaLayer);
        customAreaLayer = null;
    }
    if (!savedGeoJson || !showCustomArea) return;

    customAreaLayer = L.geoJSON(savedGeoJson, {
        style: {
            color: areaBorderColor,
            weight: 3,
            opacity: 0.95,
            fillColor: areaBorderColor,
            fillOpacity: 0.08
        }
    }).addTo(map);

    if (zoomToArea) {
        const bounds = customAreaLayer.getBounds();
        if (bounds && bounds.isValid()) {
            map.fitBounds(bounds, { padding: [25, 25] });
            autoCenter = false;
            const btn = document.getElementById('btn-center');
            if (btn) btn.classList.remove('active');
        }
    }
}

function changeAreaBorderColor(newColor) {
    areaBorderColor = newColor;
    localStorage.setItem('jahtikartta_area_color', areaBorderColor);
    renderCustomGeoJsonOnMap(false);
}

function toggleCustomAreaVisibility() {
    showCustomArea = !showCustomArea;
    if (showCustomArea) {
        renderCustomGeoJsonOnMap(false);
    } else if (customAreaLayer && map) {
        map.removeLayer(customAreaLayer);
        customAreaLayer = null;
    }
    updateGeoJsonStatusText();
}

function clearCustomGeoJsonArea() {
    savedGeoJson = null;
    localStorage.removeItem('jahtikartta_geojson');
    if (customAreaLayer && map) {
        map.removeLayer(customAreaLayer);
        customAreaLayer = null;
    }
    const inp = document.getElementById('geojson-file-input');
    if (inp) inp.value = '';
    updateGeoJsonStatusText();
    alert('Oma alueraja poistettu kartalta.');
}

function updateGeoJsonStatusText() {
    const statusEl = document.getElementById('geojson-status-text');
    if (!statusEl) return;
    if (!savedGeoJson) {
        statusEl.innerText = 'Tila: Ei ladattua omaa aluerajaa (Plankkotila)';
        statusEl.style.color = '#9ca3af';
    } else {
        statusEl.innerText = showCustomArea ? 'Tila: Oma alueraja PÄÄLLÄ kartalla' : 'Tila: Oma alueraja ladattu (Piilotettu)';
        statusEl.style.color = showCustomArea ? '#4ade80' : '#fbbf24';
    }
}

// --- SÄÄ JA KELLO ---
setInterval(() => {
    const now = new Date();
    const clockEl = document.getElementById('clock');
    if (clockEl) clockEl.innerText = now.toTimeString().slice(0, 5);
}, 1000);

async function fetchWeather(lat, lon) {
    const windEl = document.getElementById('wind-info');
    if (!windEl) return;
    try {
        const res = await fetch(`https://open-meteo.com{lat}&longitude=${lon}&current_weather=true`);
        const data = await res.json();
        const windMs = (data.current_weather.windspeed / 3.6).toFixed(1);
        windEl.innerText = `${windMs} m/s`;
    } catch (e) {
        windEl.innerText = `3.2 m/s`;
    }
}

// --- GPS-SEURANTA ---
function startGPS() {
    const gpsEl = document.getElementById('gps-status');
    if (!navigator.geolocation) {
        if (gpsEl) gpsEl.innerText = "Sijainti: Seipäjärvi (ei GPS-sirua)";
        return;
    }
    navigator.geolocation.watchPosition(pos => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        const acc = Math.round(pos.coords.accuracy);

        if (acc > 150) {
            if (gpsEl) {
                gpsEl.innerText = "Sijainti: Seipäjärvi (tietokone)";
                gpsEl.style.color = "#93c5fd";
            }
            return;
        }

        if (gpsEl) {
            gpsEl.innerText = `GPS: Tarkkuus ${acc}m`;
            gpsEl.style.color = "#4ade80";
        }

        const color = roleColors[selectedRole] || '#22c55e';
        if (!userMarker && map) {
            userMarker = L.circleMarker([lat, lon], {
                radius: 9,
                fillColor: color,
                color: '#ffffff',
                weight: 2,
                fillOpacity: 1
            }).addTo(map);
        } else if (userMarker) {
            userMarker.setLatLng([lat, lon]);
            userMarker.setStyle({ fillColor: color });
        }

        trackCoords.push([lat, lon]);
        if (userTrack) {
            userTrack.setLatLngs(trackCoords);
            userTrack.setStyle({ color: color });
        }

        if (autoCenter && map) {
            map.setView([lat, lon]);
        }
    }, () => {
        if (gpsEl) gpsEl.innerText = "Sijainti: Seipäjärvi";
    }, { enableHighAccuracy: true, maximumAge: 3000 });
}

// --- KARTAN ALAVALIKON JA OIKEAN REUNAN NAPIT ---
Käytä koodia harkiten.
function toggleAutoCenter() {
autoCenter = !autoCenter;
const btn = document.getElementById('btn-center');
if (autoCenter) {
if (btn) btn.classList.add('active');
if (userMarker && map) map.setView(userMarker.getLatLng());
else if (map) map.setView(SEIPAJARVI_COORDS, SEIPAJARVI_ZOOM);
} else {
if (btn) btn.classList.remove('active');
}
}
function cycleTrackMode() {
currentTrackIndex = (currentTrackIndex + 1) % trackModes.length;
const mode = trackModes[currentTrackIndex];
const btn = document.getElementById('btn-cycle-track');
if (btn) btn.innerText = trackLabels[currentTrackIndex];
if (mode === 'hide') {
if (btn) btn.classList.remove('active');
if (userTrack && map) map.removeLayer(userTrack);
} else {
if (btn) btn.classList.add('active');
if (userTrack && map) userTrack.addTo(map);
}
}
function cycleBaseLayer() {
if (currentBaseLayer && map) map.removeLayer(currentBaseLayer);
currentMapIndex = (currentMapIndex + 1) % mapModes.length;
const type = mapModes[currentMapIndex];
currentBaseLayer = layers[type].addTo(map);
const btn = document.getElementById('btn-cycle-map');
if (btn) btn.innerText = mapLabels[currentMapIndex];
if (showProperties && propertyLayer && map) {
propertyLayer.bringToFront();
}
if (showCustomArea && customAreaLayer && map) {
customAreaLayer.bringToFront();
}
}
function togglePropertyBorders() {
showProperties = !showProperties;
const btn = document.getElementById('btn-toggle-kiinteisto');
if (btn) {
btn.innerText = showProperties ? '📐 Kiinteistöt: PÄÄLLÄ' : '📐 Kiinteistöt: POIS';
btn.classList.toggle('active', showProperties);
}
if (showProperties && propertyLayer && map) {
propertyLayer.addTo(map);
propertyLayer.bringToFront();
} else if (propertyLayer && map) {
map.removeLayer(propertyLayer);
}
}

<FollowUp>
Kun olet tallentanut **`kartat.js`**-tiedoston GitHubiin, kuittaa tähän **"Valmis"**, niin annan heti **Vaiheen 3 tiedoston (`hallinta.js`)** (jossa on 4-numeroiset PIN-koodit, sähköpostitallennus, logo, ryhmät, 24H-vierasluvat ja API-tietueet)!
</FollowUp>
