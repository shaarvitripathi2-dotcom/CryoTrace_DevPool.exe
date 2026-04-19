import React, { useMemo } from "react";
import { MapContainer, Marker, Polyline, TileLayer, Tooltip as LTooltip } from "react-leaflet";
import L from "leaflet";

// Fix default marker icons (Leaflet + bundlers)
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

function colorForTemp(t) {
  if (t == null) return "#0F2D52";
  if (t < 2 || t > 8) return "#DC2626";
  if (t > 7 || t < 3) return "#D97706";
  return "#0D9669";
}

export function RouteMap({ gpsPoints = [], reconstructedPoints = [] }) {
  const positions = gpsPoints.map((g) => [g.latitude, g.longitude]);
  const center = positions.length ? positions[Math.floor(positions.length / 2)] : [22.9734, 78.6569];

  // Build colored segments based on nearest reconstructed temperature
  const segments = useMemo(() => {
    const segs = [];
    for (let i = 0; i < positions.length - 1; i++) {
      const ts = new Date(gpsPoints[i].timestamp).getTime();
      let nearest = null;
      let bestDiff = Infinity;
      for (const r of reconstructedPoints) {
        const diff = Math.abs(new Date(r.timestamp).getTime() - ts);
        if (diff < bestDiff) {
          bestDiff = diff;
          nearest = r;
        }
      }
      segs.push({
        positions: [positions[i], positions[i + 1]],
        color: colorForTemp(nearest?.temperature_celsius),
      });
    }
    return segs;
  }, [gpsPoints, reconstructedPoints]);

  if (positions.length === 0) {
    return (
      <div className="flex h-full min-h-[360px] items-center justify-center rounded-lg border border-cardborder bg-white text-sm text-slate-400">
        No GPS data
      </div>
    );
  }

  return (
    <MapContainer
      center={center}
      zoom={6}
      scrollWheelZoom={false}
      style={{ height: "100%", minHeight: "360px", width: "100%", borderRadius: "0.5rem" }}
    >
      <TileLayer
        attribution='© OpenStreetMap'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {segments.map((s, i) => (
        <Polyline key={i} positions={s.positions} pathOptions={{ color: s.color, weight: 5 }} />
      ))}
      {gpsPoints.map((g, i) => (
        <Marker key={i} position={[g.latitude, g.longitude]}>
          <LTooltip>
            <div className="text-xs">
              <div className="font-semibold">Waypoint {i + 1}</div>
              <div>{new Date(g.timestamp).toLocaleString()}</div>
              {g.ambient_temp_celsius != null && (
                <div>Ambient: {g.ambient_temp_celsius.toFixed(1)}°C</div>
              )}
            </div>
          </LTooltip>
        </Marker>
      ))}
    </MapContainer>
  );
}
