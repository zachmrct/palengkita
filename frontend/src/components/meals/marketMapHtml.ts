import { ds } from '@/theme';

export type MapPoint = { latitude: number; longitude: number; name: string; grocery: boolean };

/**
 * The design's Leaflet map as a standalone HTML document, so native (WebView) and
 * web (iframe) render the exact same OpenStreetMap view. Markers are numbered in the
 * order given; `you` adds the user's position.
 */
export function marketMapHtml(markets: MapPoint[], you: { latitude: number; longitude: number } | null) {
  // `<` is escaped so a market name can't close the script tag.
  const data = JSON.stringify({ markets, you }).replace(/</g, '\\u003c');
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<style>
  * { box-sizing: border-box; }
  html, body, #map { margin: 0; width: 100%; height: 100%; }
  .market-marker span {
    width: 32px; height: 36px;
    border-radius: 18px 18px 18px 2px;
    background: ${ds.foreground}; color: ${ds.primaryForeground};
    display: grid; place-items: center;
    border: 3px solid ${ds.card};
    font: bold 14px sans-serif;
    box-shadow: 0 8px 30px rgba(12, 55, 38, 0.06);
  }
  .market-marker span.grocery { background: ${ds.orange}; }
</style>
</head>
<body>
<div id="map" aria-label="Market map centered on Quezon City"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
  var data = ${data};
  var map = L.map('map', { scrollWheelZoom: false }).setView([14.65, 121.045], 12);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    maxZoom: 19
  }).addTo(map);
  var bounds = [];
  data.markets.forEach(function (m, i) {
    var label = document.createElement('b');
    label.textContent = m.name;
    bounds.push([m.latitude, m.longitude]);
    L.marker([m.latitude, m.longitude], {
      icon: L.divIcon({ className: 'market-marker', html: '<span' + (m.grocery ? ' class="grocery"' : '') + '>' + (i + 1) + '</span>', iconSize: [32, 38] })
    }).addTo(map).bindPopup(label);
  });
  if (data.you) {
    bounds.push([data.you.latitude, data.you.longitude]);
    L.circleMarker([data.you.latitude, data.you.longitude], { radius: 8, color: '#fff', fillColor: '#1a73e8', fillOpacity: 1 })
      .addTo(map).bindPopup('You are here');
  }
  if (bounds.length) map.fitBounds(bounds, { padding: [30, 30], maxZoom: 15 });
</script>
</body>
</html>`;
}

export const MARKET_MAP_HEIGHT = 290;
