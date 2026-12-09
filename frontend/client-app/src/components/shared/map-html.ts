import type { Coordinates } from "@/types/auth";
import { OSM_ATTRIBUTION, OSM_TILE_URL } from "@/lib/map-config";

/**
 * Self-contained Leaflet document rendered inside a WebView. Keeping the map
 * in a WebView avoids a second native map SDK and works in Expo Go on both
 * platforms while still using OpenStreetMap tiles.
 */
export function buildMapHtml(
  center: Coordinates,
  zoom = 16
): string {
  const tileUrl = JSON.stringify(OSM_TILE_URL);
  const attribution = JSON.stringify(OSM_ATTRIBUTION);

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { height: 100%; width: 100%; margin: 0; padding: 0; background: #F2F3F2; }
    .leaflet-container { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
    .leaflet-control-attribution { display: none; }
    .leaflet-tile { will-change: auto; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    function mapPost(payload) {
      try { window.ReactNativeWebView.postMessage(JSON.stringify(payload)); } catch (e) {}
    }
    window.onerror = function (message) {
      mapPost({ type: 'scriptError', message: String(message || 'Map error') });
    };
  </script>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
    onerror="mapPost({ type: 'scriptError', message: 'Leaflet failed to load' })"></script>
  <script>
    (function () {
      var TILE_URL = ${tileUrl};
      var ATTRIBUTION = ${attribution};
      var center = [${center.latitude}, ${center.longitude}];
      var map = L.map('map', {
        zoomControl: false,
        attributionControl: false,
        preferCanvas: true,
        fadeAnimation: true,
        zoomAnimation: true
      }).setView(center, ${zoom});

      var tiles = L.tileLayer(TILE_URL, {
        maxZoom: 19,
        maxNativeZoom: 19,
        attribution: ATTRIBUTION,
        updateWhenIdle: true,
        keepBuffer: 4
      }).addTo(map);

      var tileErrorSent = false;
      tiles.on('tileerror', function () {
        if (tileErrorSent) return;
        tileErrorSent = true;
        post({ type: 'tileError' });
      });
      tiles.on('load', function () {
        post({ type: 'tilesReady' });
      });

      function post(payload) {
        try {
          window.ReactNativeWebView.postMessage(JSON.stringify(payload));
        } catch (e) {}
      }

      function sendCenter(reason) {
        var c = map.getCenter();
        post({
          type: 'center',
          latitude: c.lat,
          longitude: c.lng,
          zoom: map.getZoom(),
          reason: reason || 'move'
        });
      }

      map.on('moveend', function () { sendCenter('move'); });
      map.on('click', function (event) { map.panTo(event.latlng); });

      function handleMessage(raw) {
        var payload;
        try {
          payload = typeof raw === 'string' ? JSON.parse(raw) : raw;
        } catch (e) {
          return;
        }
        if (!payload || !payload.type) return;
        if (payload.type === 'flyTo' && Number.isFinite(payload.latitude) && Number.isFinite(payload.longitude)) {
          map.flyTo([payload.latitude, payload.longitude], payload.zoom || map.getZoom(), { duration: 0.6 });
        } else if (payload.type === 'zoomIn') {
          map.zoomIn();
        } else if (payload.type === 'zoomOut') {
          map.zoomOut();
        } else if (payload.type === 'invalidate') {
          map.invalidateSize();
        }
      }

      document.addEventListener('message', function (event) { handleMessage(event.data); });
      window.addEventListener('message', function (event) { handleMessage(event.data); });

      setTimeout(function () {
        map.invalidateSize();
        post({ type: 'ready' });
        sendCenter('initial');
      }, 60);
    })();
  </script>
</body>
</html>`;
}
