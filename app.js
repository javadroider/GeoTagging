/**
 * GPS Map Camera — Simplified
 * Upload photo + enter lat/lng → overlay with location info, map, coordinates, date.
 */

// ===== DOM =====
const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');
const previewThumb = document.getElementById('previewThumb');
const previewImg = document.getElementById('previewImg');
const fileName = document.getElementById('fileName');
const clearFileBtn = document.getElementById('clearFileBtn');
const cityInput = document.getElementById('cityInput');
const stateInput = document.getElementById('stateInput');
const countryInput = document.getElementById('countryInput');
const pincodeInput = document.getElementById('pincodeInput');
const pincodeStatus = document.getElementById('pincodeStatus');
const addressInput = document.getElementById('addressInput');
const latInput = document.getElementById('latInput');
const lngInput = document.getElementById('lngInput');
const lookupBtn = document.getElementById('lookupBtn');
const lookupIcon = document.getElementById('lookupIcon');
const autoFillNotice = document.getElementById('autoFillNotice');
const dateInput = document.getElementById('dateInput');
const generateBtn = document.getElementById('generateBtn');
const inputSection = document.getElementById('inputSection');
const loadingSection = document.getElementById('loadingSection');
const resultSection = document.getElementById('resultSection');
const outputCanvas = document.getElementById('outputCanvas');
const downloadBtn = document.getElementById('downloadBtn');
const newPhotoBtn = document.getElementById('newPhotoBtn');

let currentFile = null;
let pincodeTimeout = null;

// ===== Pre-fill date/time with current =====
(function setDefaultDate() {
    const now = new Date();
    const offset = now.getTimezoneOffset();
    const local = new Date(now.getTime() - offset * 60000);
    dateInput.value = local.toISOString().slice(0, 16);
})();

// ===== Pincode Auto-Lookup =====
pincodeInput.addEventListener('input', () => {
    clearTimeout(pincodeTimeout);
    const code = pincodeInput.value.trim();
    if (code.length < 4) { pincodeStatus.textContent = ''; pincodeStatus.className = 'pincode-status'; return; }
    pincodeStatus.textContent = '\u21BB';
    pincodeStatus.className = 'pincode-status loading';
    pincodeTimeout = setTimeout(() => lookupPincode(code), 500);
});

async function lookupPincode(code) {
    const countries = ['in', 'us', 'gb', 'ca', 'au', 'de', 'fr', 'it', 'es', 'br', 'mx', 'jp', 'pk', 'bd', 'lk', 'np'];
    try {
        for (const cc of countries) {
            const resp = await fetch(`https://api.zippopotam.us/${cc}/${code}`);
            if (resp.ok) {
                const data = await resp.json();
                const place = data.places?.[0];
                if (place) {
                    cityInput.value = place['place name'] || '';
                    stateInput.value = place.state || '';
                    countryInput.value = data.country || '';
                    pincodeStatus.textContent = '\u2713';
                    pincodeStatus.className = 'pincode-status success';
                    return;
                }
            }
        }
        pincodeStatus.textContent = '\u2717';
        pincodeStatus.className = 'pincode-status error';
    } catch (e) {
        console.warn('Pincode lookup failed:', e);
        pincodeStatus.textContent = '\u2717';
        pincodeStatus.className = 'pincode-status error';
    }
}

// ===== Upload Handling =====
uploadArea.addEventListener('click', () => fileInput.click());
uploadArea.addEventListener('dragover', e => { e.preventDefault(); uploadArea.classList.add('dragover'); });
uploadArea.addEventListener('dragleave', () => uploadArea.classList.remove('dragover'));
uploadArea.addEventListener('drop', e => {
    e.preventDefault();
    uploadArea.classList.remove('dragover');
    if (e.dataTransfer.files[0]) setFile(e.dataTransfer.files[0]);
});
fileInput.addEventListener('change', e => { if (e.target.files[0]) setFile(e.target.files[0]); });

clearFileBtn.addEventListener('click', () => {
    currentFile = null;
    fileInput.value = '';
    previewThumb.classList.add('hidden');
    uploadArea.classList.remove('hidden');
    updateGenerateBtn();
});

function setFile(file) {
    currentFile = file;
    previewImg.src = URL.createObjectURL(file);
    fileName.textContent = file.name;
    previewThumb.classList.remove('hidden');
    uploadArea.classList.add('hidden');
    updateGenerateBtn();
}

// ===== Form Validation =====
latInput.addEventListener('input', () => { updateGenerateBtn(); updateLookupBtn(); });
lngInput.addEventListener('input', () => { updateGenerateBtn(); updateLookupBtn(); });

function updateGenerateBtn() {
    const hasFile = !!currentFile;
    const hasLat = latInput.value !== '' && isFinite(parseFloat(latInput.value));
    const hasLng = lngInput.value !== '' && isFinite(parseFloat(lngInput.value));
    generateBtn.disabled = !(hasFile && hasLat && hasLng);
}

function updateLookupBtn() {
    const hasLat = latInput.value !== '' && isFinite(parseFloat(latInput.value));
    const hasLng = lngInput.value !== '' && isFinite(parseFloat(lngInput.value));
    lookupBtn.disabled = !(hasLat && hasLng);
}

// ===== Auto-fill from Coordinates =====
let coordLookupTimeout = null;
latInput.addEventListener('change', scheduleCoordLookup);
lngInput.addEventListener('change', scheduleCoordLookup);
lookupBtn.addEventListener('click', () => doCoordLookup());

function scheduleCoordLookup() {
    const lat = parseFloat(latInput.value);
    const lng = parseFloat(lngInput.value);
    if (!isFinite(lat) || !isFinite(lng)) return;
    // Only auto-lookup if city is still empty (don't overwrite user edits)
    if (cityInput.value.trim()) return;
    clearTimeout(coordLookupTimeout);
    coordLookupTimeout = setTimeout(() => doCoordLookup(), 800);
}

async function doCoordLookup() {
    const lat = parseFloat(latInput.value);
    const lng = parseFloat(lngInput.value);
    if (!isFinite(lat) || !isFinite(lng)) return;
    lookupIcon.textContent = '\u21BB';
    lookupBtn.classList.add('loading');
    autoFillNotice.classList.add('hidden');
    try {
        const result = await reverseGeocode(lat, lng);
        if (result.city || result.state || result.country) {
            cityInput.value = result.city;
            stateInput.value = result.state;
            countryInput.value = result.country;
            if (result.postcode) pincodeInput.value = result.postcode;
            if (result.fullAddress && !addressInput.value.trim()) addressInput.value = result.fullAddress;
            autoFillNotice.classList.remove('hidden');
            setTimeout(() => autoFillNotice.classList.add('hidden'), 4000);
        }
    } catch (e) {
        console.warn('Coord lookup failed:', e);
    } finally {
        lookupIcon.textContent = '\uD83D\uDD0D';
        lookupBtn.classList.remove('loading');
    }
}

// ===== Generate =====
generateBtn.addEventListener('click', () => generate());
newPhotoBtn.addEventListener('click', () => {
    resultSection.classList.add('hidden');
    inputSection.classList.remove('hidden');
});

downloadBtn.addEventListener('click', () => {
    const lat = parseFloat(latInput.value);
    const lng = parseFloat(lngInput.value);
    const jpegDataUrl = outputCanvas.toDataURL('image/jpeg', 0.95);

    // Embed GPS EXIF metadata using piexif.js
    try {
        const geoTaggedDataUrl = embedGpsExif(jpegDataUrl, lat, lng);
        const link = document.createElement('a');
        link.download = 'geotagged_photo.jpg';
        link.href = geoTaggedDataUrl;
        link.click();
    } catch (e) {
        console.warn('EXIF embedding failed, downloading without EXIF:', e);
        const link = document.createElement('a');
        link.download = 'geotagged_photo.jpg';
        link.href = jpegDataUrl;
        link.click();
    }
});

// ===== Embed GPS EXIF into JPEG =====
function embedGpsExif(jpegDataUrl, lat, lng) {
    // Convert decimal degrees to DMS rationals for EXIF
    // Each EXIF rational is a pair of uint32 values (max 4294967295)
    // We maximize the seconds denominator for best precision
    function degToDms(deg) {
        const UINT32 = 4294967295;
        const abs = Math.abs(deg);
        const d = Math.floor(abs);
        const minFloat = (abs - d) * 60;
        const m = Math.floor(minFloat);
        const sFloat = (minFloat - m) * 60;
        // Maximize precision: use largest denominator where numerator stays in uint32
        let sDenom = sFloat >= 1
            ? Math.floor(UINT32 / Math.ceil(sFloat))
            : (sFloat > 0 ? UINT32 : 1);
        let sNum = Math.round(sFloat * sDenom);
        if (sNum > UINT32) { sDenom--; sNum = Math.round(sFloat * sDenom); }
        return [
            [d, 1],
            [m, 1],
            [sNum, sDenom]
        ];
    }

    const latRat = degToDms(lat);
    const lngRat = degToDms(lng);

    const latRef = lat >= 0 ? 'N' : 'S';
    const lngRef = lng >= 0 ? 'E' : 'W';

    const gpsIfd = {};
    gpsIfd[piexif.GPSIFD.GPSLatitudeRef] = latRef;
    gpsIfd[piexif.GPSIFD.GPSLatitude] = latRat;
    gpsIfd[piexif.GPSIFD.GPSLongitudeRef] = lngRef;
    gpsIfd[piexif.GPSIFD.GPSLongitude] = lngRat;
    gpsIfd[piexif.GPSIFD.GPSAltitudeRef] = 0; // above sea level
    gpsIfd[piexif.GPSIFD.GPSAltitude] = [0, 1];

    // Also set basic EXIF info
    const zerothIfd = {};
    zerothIfd[piexif.ImageIFD.Software] = 'GPS Map Camera Web';

    const exifObj = {
        '0th': zerothIfd,
        'GPS': gpsIfd
    };

    const exifBytes = piexif.dump(exifObj);
    return piexif.insert(exifBytes, jpegDataUrl);
}

// ===== Section Toggle =====
function showSection(section) {
    [inputSection, loadingSection, resultSection].forEach(s => s.classList.add('hidden'));
    section.classList.remove('hidden');
}

// ===== Main Pipeline =====
async function generate() {
    const lat = parseFloat(latInput.value);
    const lng = parseFloat(lngInput.value);
    showSection(loadingSection);

    try {
        // Load image
        const img = await loadImage(currentFile);

        // Build address from form fields
        const city = cityInput.value.trim();
        const state = stateInput.value.trim();
        const country = countryInput.value.trim();
        const fullAddr = addressInput.value.trim();
        const countryCode = getCountryCode(country);

        const address = {
            city,
            state,
            country,
            countryCode,
            fullAddress: fullAddr || [city, state, country].filter(Boolean).join(', '),
            postcode: ''
        };

        // Get map tile image + flag image in parallel
        const [mapImg, flagImg] = await Promise.all([
            getMapImage(lat, lng),
            loadFlagImage(address.countryCode)
        ]);

        // Date: use picker value if set, otherwise current date/time
        const dateVal = dateInput.value ? new Date(dateInput.value) : new Date();
        const dateStr = formatDate(dateVal);

        // Draw everything on canvas
        render(img, { lat, lng }, address, dateStr, mapImg, flagImg);

        showSection(resultSection);
    } catch (err) {
        console.error(err);
        alert('Error: ' + err.message);
        showSection(inputSection);
    }
}

// ===== Load Image =====
function loadImage(file) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Failed to load image'));
        img.src = URL.createObjectURL(file);
    });
}

// ===== Reverse Geocode (Nominatim — free, no key) =====
async function reverseGeocode(lat, lng) {
    const result = { city: '', state: '', country: '', countryCode: '', fullAddress: '', postcode: '' };
    try {
        const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=en`;
        const resp = await fetch(url, { headers: { 'User-Agent': 'GPSMapCamera/1.0' } });
        const data = await resp.json();
        if (data && data.address) {
            const a = data.address;
            result.city = a.city || a.town || a.village || a.county || '';
            result.state = a.state || a.region || '';
            result.country = a.country || '';
            result.countryCode = a.country_code || '';
            result.postcode = a.postcode || '';
            const parts = [
                a.road || a.pedestrian || '',
                a.suburb || a.neighbourhood || '',
                result.city, result.state, result.postcode, result.country
            ].filter(Boolean);
            result.fullAddress = parts.join(', ');
        }
    } catch (e) {
        console.warn('Geocoding failed:', e);
    }
    return result;
}

// ===== Map Tile Image =====
async function getMapImage(lat, lng) {
    const zoom = 17;
    const tileX = ((lng + 180) / 360) * Math.pow(2, zoom);
    const tileY = (1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2 * Math.pow(2, zoom);
    const tileXi = Math.floor(tileX);
    const tileYi = Math.floor(tileY);
    const tileSize = 256;
    const size = 300;  // higher res for better quality

    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1a1a2e';
    ctx.fillRect(0, 0, size, size);

    const offX = (tileX - tileXi) * tileSize;
    const offY = (tileY - tileYi) * tileSize;

    // Use Google satellite hybrid tiles (satellite + labels)
    const loads = [];
    for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
            const url = `https://mt1.google.com/vt/lyrs=y&x=${tileXi + dx}&y=${tileYi + dy}&z=${zoom}`;
            loads.push(
                loadCorsImage(url).then(img => {
                    const px = (dx + 1) * tileSize - offX + (size / 2 - tileSize);
                    const py = (dy + 1) * tileSize - offY + (size / 2 - tileSize);
                    ctx.drawImage(img, px, py, tileSize, tileSize);
                }).catch(() => {
                    // Fallback to OSM if Google tiles fail
                    const osmUrl = `https://tile.openstreetmap.org/${zoom}/${tileXi + dx}/${tileYi + dy}.png`;
                    return loadCorsImage(osmUrl).then(img => {
                        const px = (dx + 1) * tileSize - offX + (size / 2 - tileSize);
                        const py = (dy + 1) * tileSize - offY + (size / 2 - tileSize);
                        ctx.drawImage(img, px, py, tileSize, tileSize);
                    }).catch(() => {});
                })
            );
        }
    }
    await Promise.all(loads);

    // Red pin marker at center (larger, matching Google Maps style)
    const cx = size / 2, cy = size / 2;
    // Pin shadow
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(cx + 2, cy + 12, 8, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Pin body
    ctx.fillStyle = '#e53935';
    ctx.strokeStyle = '#b71c1c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy - 10, 10, Math.PI, 0);
    ctx.lineTo(cx, cy + 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Pin highlight
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(cx, cy - 10, 4, 0, Math.PI * 2);
    ctx.fill();

    // "Google" label at bottom-left
    ctx.font = 'bold 14px "Product Sans", Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 3;
    ctx.fillText('Google', 8, size - 10);
    ctx.shadowBlur = 0;

    return canvas;
}

// ===== Country Code Lookup =====
function getCountryCode(country) {
    if (!country) return '';
    const map = {
        'india': 'in',
        'usa': 'us', 'united states': 'us', 'united states of america': 'us',
        'uk': 'gb', 'united kingdom': 'gb', 'great britain': 'gb',
        'australia': 'au', 'canada': 'ca', 'germany': 'de',
        'france': 'fr', 'china': 'cn', 'japan': 'jp',
        'brazil': 'br', 'russia': 'ru', 'south korea': 'kr',
        'italy': 'it', 'spain': 'es', 'mexico': 'mx',
        'indonesia': 'id', 'turkey': 'tr', 'saudi arabia': 'sa',
        'south africa': 'za', 'nigeria': 'ng', 'egypt': 'eg',
        'pakistan': 'pk', 'bangladesh': 'bd', 'sri lanka': 'lk',
        'nepal': 'np', 'thailand': 'th', 'vietnam': 'vn',
        'malaysia': 'my', 'singapore': 'sg', 'philippines': 'ph',
        'uae': 'ae', 'united arab emirates': 'ae',
        'netherlands': 'nl', 'sweden': 'se', 'norway': 'no',
        'denmark': 'dk', 'finland': 'fi', 'switzerland': 'ch',
        'portugal': 'pt', 'poland': 'pl', 'ireland': 'ie',
        'new zealand': 'nz', 'argentina': 'ar', 'colombia': 'co',
        'kenya': 'ke', 'israel': 'il', 'qatar': 'qa'
    };
    return map[country.toLowerCase()] || '';
}

function loadCorsImage(url) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = url;
    });
}

// ===== Country Flag Image =====
function loadFlagImage(countryCode) {
    if (!countryCode || countryCode.length !== 2) return Promise.resolve(null);
    const url = `https://flagcdn.com/w80/${countryCode.toLowerCase()}.png`;
    return loadCorsImage(url).catch(() => null);
}

// ===== Format Date =====
function formatDate(d) {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const h = d.getHours();
    const min = String(d.getMinutes()).padStart(2, '0');
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = String(h % 12 || 12).padStart(2, '0');
    const off = -d.getTimezoneOffset();
    const sign = off >= 0 ? '+' : '-';
    const oh = String(Math.floor(Math.abs(off) / 60));
    const om = String(Math.abs(off) % 60).padStart(2, '0');
    return `${days[d.getDay()]}, ${dd}/${mm}/${yyyy} ${h12}.${min} ${ampm} GMT ${sign}${oh}.${om}`;
}

// ===== Canvas Rendering =====
function render(img, gps, address, dateStr, mapImg, flagImg) {
    const canvas = outputCanvas;
    const ctx = canvas.getContext('2d');
    const W = img.naturalWidth;
    const H = img.naturalHeight;
    canvas.width = W;
    canvas.height = H;

    // Draw photo
    ctx.drawImage(img, 0, 0);

    // Scale factor based on image size
    const S = Math.max(W, H) / 1200;
    const radius = 12 * S;
    const gap = 12 * S;
    const margin = 20 * S;

    // --- Font sizes (bigger) ---
    const headerSize = Math.round(38 * S);
    const addrSize = Math.round(26 * S);
    const addrLineH = Math.round(34 * S);
    const coordSize = Math.round(26 * S);
    const dateSize = Math.round(24 * S);
    const innerPad = 22 * S;

    // Calculate map box size
    const mapBoxSize = Math.round(Math.min(240 * S, H * 0.28, W * 0.30));

    // Info box width = total width minus map, gap, and margins on both sides
    const totalContentW = W - margin * 2;
    const infoBoxW = totalContentW - mapBoxSize - gap;

    // Pre-measure address wrapping to get line count
    ctx.font = `${addrSize}px Arial, sans-serif`;
    const fullAddr = address.fullAddress || `${gps.lat}, ${gps.lng}`;
    const addrLineCount = measureWrapLines(ctx, fullAddr, infoBoxW - innerPad * 2);

    // Calculate info box height based on content
    const infoBoxH = innerPad
        + headerSize + 10 * S         // city line + gap
        + addrSize + (addrLineCount - 1) * addrLineH + 10 * S  // address lines + gap
        + coordSize + 8 * S           // lat/long + gap
        + dateSize                     // date
        + innerPad;

    // Use the taller of map or info box
    const boxH = Math.max(mapBoxSize, infoBoxH);
    const boxY = H - margin - boxH;

    // Center both boxes horizontally
    const totalBoxesW = mapBoxSize + gap + infoBoxW;
    const startX = (W - totalBoxesW) / 2;

    // ====== BOX 1: Map ======
    const mapX = startX;
    const mapY = boxY;
    if (mapImg) {
        ctx.save();
        roundRect(ctx, mapX, mapY, mapBoxSize, boxH, radius);
        ctx.clip();
        // Center the map image in the box
        ctx.drawImage(mapImg, mapX, mapY + (boxH - mapBoxSize) / 2, mapBoxSize, mapBoxSize);
        ctx.restore();
        // Border
        ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx.lineWidth = 2 * S;
        roundRect(ctx, mapX, mapY, mapBoxSize, boxH, radius);
        ctx.stroke();
    }

    // ====== BOX 2: Location Info ======
    const infoX = mapX + mapBoxSize + gap;
    const infoY = boxY;

    // Semi-transparent dark background
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    roundRect(ctx, infoX, infoY, infoBoxW, boxH, radius);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 1.5 * S;
    roundRect(ctx, infoX, infoY, infoBoxW, boxH, radius);
    ctx.stroke();
    ctx.restore();

    // --- GPS Map Camera badge (top-right corner of info box) ---
    const badgeFontSize = Math.round(16 * S);
    ctx.font = `bold ${badgeFontSize}px Arial, sans-serif`;
    const badgeTextW = ctx.measureText('GPS Map Camera').width;
    const badgeW = badgeTextW + 42 * S;
    const badgeH = 32 * S;
    const badgeX = infoX + infoBoxW - badgeW - 6 * S;
    const badgeY = infoY - badgeH - 4 * S;

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 6 * S);
    ctx.fill();
    // Globe icon
    ctx.strokeStyle = '#4CAF50';
    ctx.lineWidth = 1.5 * S;
    const iconR = 9 * S;
    const gc = badgeX + 16 * S;
    const gy = badgeY + badgeH / 2;
    ctx.beginPath(); ctx.arc(gc, gy, iconR, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(gc, gy, iconR * 0.5, iconR, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(gc - iconR, gy); ctx.lineTo(gc + iconR, gy); ctx.stroke();
    // Label
    ctx.font = `bold ${badgeFontSize}px Arial, sans-serif`;
    ctx.fillStyle = '#fff';
    ctx.textBaseline = 'middle';
    ctx.fillText('GPS Map Camera', badgeX + 28 * S, gy);
    ctx.textBaseline = 'alphabetic';
    ctx.restore();

    // --- Text content inside info box ---
    const textX = infoX + innerPad;
    const maxTextW = infoBoxW - innerPad * 2;
    let ty = infoY + innerPad;

    // Line 1: City, State, Country + flag
    const cityParts = [address.city, address.state, address.country].filter(Boolean);
    const cityLine = cityParts.join(', ');

    ctx.save();
    ctx.font = `bold ${headerSize}px Arial, sans-serif`;
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 3 * S;
    ctx.fillText(cityLine, textX, ty + headerSize);
    // Draw flag image after city text
    if (flagImg) {
        const flagH = Math.round(headerSize * 0.85);
        const flagW = Math.round(flagH * 1.5);
        const flagX = textX + ctx.measureText(cityLine).width + 10 * S;
        const flagY = ty + headerSize - flagH + 2 * S;
        ctx.shadowBlur = 0;
        ctx.drawImage(flagImg, flagX, flagY, flagW, flagH);
    }
    ty += headerSize + 10 * S;
    ctx.restore();

    // Line 2-3: Full address (wrapping)
    ctx.save();
    ctx.font = `${addrSize}px Arial, sans-serif`;
    ctx.fillStyle = '#d0d0d0';
    ctx.shadowColor = 'rgba(0,0,0,0.4)';
    ctx.shadowBlur = 2 * S;
    const drawnLines = wrapText(ctx, fullAddr, textX, ty + addrSize, maxTextW, addrLineH);
    ty += addrSize + (drawnLines - 1) * addrLineH + 10 * S;
    ctx.restore();

    // Line 4: Lat Long
    ctx.save();
    ctx.font = `${coordSize}px Consolas, 'Courier New', monospace`;
    ctx.fillStyle = '#b8c4ce';
    ctx.shadowColor = 'rgba(0,0,0,0.4)';
    ctx.shadowBlur = 2 * S;
    ctx.fillText(`Lat ${gps.lat.toFixed(7)}\u00B0  Long ${gps.lng.toFixed(7)}\u00B0`, textX, ty + coordSize);
    ty += coordSize + 8 * S;
    ctx.restore();

    // Line 5: Date/Time
    ctx.save();
    ctx.font = `${dateSize}px Arial, sans-serif`;
    ctx.fillStyle = '#b8c4ce';
    ctx.shadowColor = 'rgba(0,0,0,0.4)';
    ctx.shadowBlur = 2 * S;
    ctx.fillText(dateStr, textX, ty + dateSize);
    ctx.restore();
}

// ===== Helpers =====
function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}

function wrapText(ctx, text, x, y, maxW, lineH) {
    const words = text.split(' ');
    let line = '';
    let lines = 0;
    for (const word of words) {
        const test = line + word + ' ';
        if (ctx.measureText(test).width > maxW && line) {
            ctx.fillText(line.trim(), x, y + lines * lineH);
            line = word + ' ';
            lines++;
        } else {
            line = test;
        }
    }
    if (line.trim()) {
        ctx.fillText(line.trim(), x, y + lines * lineH);
        lines++;
    }
    return lines;
}

function measureWrapLines(ctx, text, maxW) {
    const words = text.split(' ');
    let line = '';
    let lines = 0;
    for (const word of words) {
        const test = line + word + ' ';
        if (ctx.measureText(test).width > maxW && line) {
            line = word + ' ';
            lines++;
        } else {
            line = test;
        }
    }
    if (line.trim()) lines++;
    return lines;
}
