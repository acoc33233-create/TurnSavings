const GREEN = 'linear-gradient(90deg, #8ED29B, #3E9B50 55%, #137D24)';
// Dark enough (low lightness) that white text keeps good contrast for every hue.
export const randomGradient = () => { const h = Math.floor(Math.random() * 360);
  return `linear-gradient(90deg, hsl(${h} 55% 30%), hsl(${(h + 35) % 360} 60% 18%))`; };
export const bannerStyle = (l) => l.image
  ? { backgroundImage: `linear-gradient(rgba(0,0,0,.4),rgba(0,0,0,.4)), url(${l.image})`, backgroundSize: 'cover', backgroundPosition: 'center' }
  : { background: l.background || GREEN };
export const resizeImage = (file, max = 1200) => new Promise((resolve, reject) => {
  const img = new Image(); img.onerror = reject;
  img.onload = () => { const k = Math.min(1, max / img.width), c = document.createElement('canvas');
    c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); resolve(c.toDataURL('image/jpeg', 0.8)); };
  img.src = URL.createObjectURL(file);
});
export const accentOf = (l) => l.accent || 'rgb(var(--c-brand))';
// Colour of the "Paluwagan Progress" ring: follows the room's own background (its accent / picture colour; the default green banner gets green).
export const ringColor = (l) => l.accent || (!l.image && !l.background ? '#3E9B50' : 'rgb(var(--c-brand))');
// On your own turn the ring switches to this violet and shows how many members have paid you.
export const VIOLET = '#A66BC4';
// public/ files respect the Vite base path (/TurnSavings/)
export const asset = (p) => import.meta.env.BASE_URL + p;
// random dark gradient + a matching solid color for buttons
export const randomLook = () => { const h = Math.floor(Math.random() * 360);
  return { background: `linear-gradient(90deg, hsl(${h} 55% 30%), hsl(${(h + 35) % 360} 60% 18%))`, accent: `hsl(${h} 55% 30%)`, image: null }; };
// average color of a picture, darkened so white text stays readable
export const averageColor = (src) => new Promise((resolve) => { const i = new Image();
  i.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 1, 1);
    const [r, g, b] = x.getImageData(0, 0, 1, 1).data; resolve('#' + [r, g, b].map((v) => Math.round(v * 0.55).toString(16).padStart(2, '0')).join('')); };
  i.src = src; });
// dates
export const shortDate = (iso) => { const [y, m, d] = iso.split('-'); return `${+m}-${+d}-${y.slice(2)}`; };      // 9-12-26
export const heroDate = (iso) => { const [y, m, d] = iso.split('-'); return `${m}/${d}/${y.slice(2)}`; };         // 09/12/26
export const todayLocal = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
// tells the bottom bar to re-check whether the user is in a lobby
export const notifyLobbyChanged = () => window.dispatchEvent(new Event('lobby-changed'));
// shows the "can't do that" prompt rendered by Layout
export const showNotice = (msg, ok = false) => window.dispatchEvent(new CustomEvent('notice', { detail: { msg, ok } }));

export const PROVINCES = ["Abra","Agusan del Norte","Agusan del Sur","Aklan","Albay","Antique","Apayao","Aurora","Basilan","Bataan","Batanes","Batangas","Benguet","Biliran","Bohol","Bukidnon","Bulacan","Cagayan","Camarines Norte","Camarines Sur","Camiguin","Capiz","Catanduanes","Cavite","Cebu","Cotabato","Davao de Oro","Davao del Norte","Davao del Sur","Davao Occidental","Davao Oriental","Dinagat Islands","Eastern Samar","Guimaras","Ifugao","Ilocos Norte","Ilocos Sur","Iloilo","Isabela","Kalinga","La Union","Laguna","Lanao del Norte","Lanao del Sur","Leyte","Maguindanao del Norte","Maguindanao del Sur","Marinduque","Masbate","Metro Manila (NCR)","Misamis Occidental","Misamis Oriental","Mountain Province","Negros Occidental","Negros Oriental","Northern Samar","Nueva Ecija","Nueva Vizcaya","Occidental Mindoro","Oriental Mindoro","Palawan","Pampanga","Pangasinan","Quezon","Quirino","Rizal","Romblon","Samar","Sarangani","Siquijor","Sorsogon","South Cotabato","Southern Leyte","Sultan Kudarat","Sulu","Surigao del Norte","Surigao del Sur","Tarlac","Tawi-Tawi","Zambales","Zamboanga del Norte","Zamboanga del Sur","Zamboanga Sibugay"];