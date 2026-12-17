(function(){
  const routes = {
    orotava: {
      title: 'La Orotava secreta · Ruta Azul',
      desc: 'Paseo urbano autoguiado por la historia, las casas señoriales y las tradiciones de La Orotava. Mapa centrado en el casco histórico, con las calles más visibles y el trazado completo.',
      kind: 'Paseo urbano',
      gpx: 'documentos/la-orotava-ruta-azul.gpx',
      color: '#1b5e4a',
      weight: 5,
      zoomBoost: 0,
      maxZoom: 18,
      show3d: false
    },
    fortaleza: {
      title: 'Chanajiga · La Fortaleza',
      desc: 'Ruta de montaña por el entorno de Chanajiga y La Fortaleza. Antes de realizar la actividad consultaremos el estado actualizado del sendero, ya que la información sobre incidencias y restricciones se actualiza diariamente. Si fuese necesario por la caza del muflón, está prevista una alternativa similar por senderos no restringidos.',
      kind: 'Ruta de montaña',
      gpx: 'documentos/chanajiga-la-fortaleza.gpx',
      color: '#8a5a2b',
      weight: 5,
      zoomBoost: 0,
      maxZoom: 14,
      show3d: true,
      show3dHref: 'https://camilolpgc.github.io/travesia-1-dia-tenerife/'
    },
    vinatigos: {
      title: 'El bosque de los viñátigos',
      desc: 'Ruta circular por Agua García para descubrir los Viñátigos Centenarios, las Cuevas de Toledo y el monteverde húmedo del norte de Tenerife.',
      kind: 'Circular',
      gpx: 'documentos/vinatigos-centenarios.gpx',
      color: '#6a2d70',
      weight: 5,
      zoomBoost: 0,
      maxZoom: 15,
      show3d: true,
      show3dHref: 'https://camilolpgc.github.io/Travesia-dia-3/'
    }
  };

  const mapEl = document.getElementById('map');
  if (!mapEl || typeof L === 'undefined') return;

  const tabs = Array.from(document.querySelectorAll('.route-tabs [data-route]'));
  const titleEl = document.getElementById('map-title');
  const descEl = document.getElementById('map-desc');
  const lengthEl = document.getElementById('map-length');
  const kindEl = document.getElementById('map-kind');
  const downloadEl = document.getElementById('map-download');
  const orotavaGuide = document.getElementById('orotava-guide');
  const button3d = document.getElementById('map-3d');
  const iframe3d = document.getElementById('fortaleza-embed');

  const map = L.map('map', {scrollWheelZoom:false, attributionControl:true}).setView([28.39, -16.525], 14);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(map);

  let currentLayer = null;
  const cache = {};

  function parseGPX(text){
    const xml = new DOMParser().parseFromString(text, 'application/xml');
    const points = Array.from(xml.querySelectorAll('trkpt, rtept')).map(node => [
      parseFloat(node.getAttribute('lat')),
      parseFloat(node.getAttribute('lon'))
    ]).filter(pair => Number.isFinite(pair[0]) && Number.isFinite(pair[1]));
    return points;
  }

  function haversine(a,b){
    const R = 6371;
    const dLat = (b[0]-a[0]) * Math.PI/180;
    const dLon = (b[1]-a[1]) * Math.PI/180;
    const lat1 = a[0] * Math.PI/180;
    const lat2 = b[0] * Math.PI/180;
    const s1 = Math.sin(dLat/2), s2 = Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(s1*s1 + Math.cos(lat1)*Math.cos(lat2)*s2*s2), Math.sqrt(1-(s1*s1 + Math.cos(lat1)*Math.cos(lat2)*s2*s2)));
    return R * c;
  }

  function routeLengthKm(points){
    let total = 0;
    for(let i=1;i<points.length;i++) total += haversine(points[i-1], points[i]);
    return total;
  }

  function formatKm(km){
    return km.toLocaleString('es-ES', {minimumFractionDigits:1, maximumFractionDigits:1}) + ' km';
  }

  async function getTrack(key){
    if (cache[key]) return cache[key];
    const response = await fetch(routes[key].gpx);
    if (!response.ok) throw new Error('No se pudo cargar el GPX');
    const text = await response.text();
    const points = parseGPX(text);
    cache[key] = points;
    return points;
  }

  async function showRoute(key){
    const route = routes[key];
    tabs.forEach(btn => {
      const active = btn.dataset.route === key;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    titleEl.textContent = route.title;
    descEl.textContent = route.desc;
    kindEl.textContent = route.kind;
    downloadEl.href = route.gpx;
    if (orotavaGuide) {
      orotavaGuide.style.display = key === 'orotava' ? 'inline-flex' : 'none';
    }

    if (button3d) {
      if (route.show3d && route.show3dHref) {
        button3d.style.display = 'inline-flex';
        button3d.href = route.show3dHref;
      } else {
        button3d.style.display = 'none';
      }
    }

    if (iframe3d) iframe3d.hidden = true;
    mapEl.hidden = false;

    try {
      const points = await getTrack(key);
      if (currentLayer) map.removeLayer(currentLayer);
      const line = L.polyline(points, {
        color: route.color,
        weight: route.weight,
        opacity: 0.95,
        lineJoin: 'round'
      });
      const layers = [line];

      if (points.length) {
        const start = points[0];
        const end = points[points.length - 1];
        layers.push(L.circleMarker(start, {radius:6, color:route.color, fillColor:'#fff', fillOpacity:1, weight:3}));
        layers.push(L.circleMarker(end, {radius:6, color:route.color, fillColor:route.color, fillOpacity:1, weight:2}));
      }

      currentLayer = L.layerGroup(layers).addTo(map);
      const bounds = line.getBounds();
      map.fitBounds(bounds, {padding: key === 'orotava' ? [10,10] : [20,20], maxZoom: route.maxZoom || 15});
      if (key === 'orotava') map.panTo(bounds.getCenter());
      if (route.zoomBoost) {
        const target = Math.min(route.maxZoom || 18, map.getZoom() + route.zoomBoost);
        map.setZoom(target);
      }
      lengthEl.textContent = formatKm(routeLengthKm(points));
    } catch (error) {
      console.error(error);
      lengthEl.textContent = 'No disponible';
      if (currentLayer) map.removeLayer(currentLayer);
      currentLayer = null;
    }
  }

  tabs.forEach(btn => btn.addEventListener('click', () => showRoute(btn.dataset.route)));
  showRoute('orotava');

  const menuButton = document.querySelector('.menu');
  const nav = document.querySelector('.header > .nav');
  if (menuButton && nav) {
    menuButton.addEventListener('click', () => nav.classList.toggle('open'));
  }
})();
