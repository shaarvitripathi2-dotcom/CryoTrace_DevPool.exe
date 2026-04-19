// Fallback dummy data used when the backend is offline.
export const DUMMY_SHIPMENTS = [
  { shipment_code: "SHP-001", product_name: "Hepatitis B Vaccine", origin_city: "Delhi", destination_city: "Jaipur", integrity_score: 94, risk_flag: "Pass", created_at: "2024-01-15T06:00:00", excursion_minutes: 0, confidence_score: 0.92, analysis_done: true, departure_time: "2024-01-15T06:00:00", arrival_time: "2024-01-15T12:00:00" },
  { shipment_code: "SHP-002", product_name: "Influenza Vaccine", origin_city: "Mumbai", destination_city: "Pune", integrity_score: 91, risk_flag: "Pass", created_at: "2024-01-15T08:00:00", excursion_minutes: 0, confidence_score: 0.88, analysis_done: true, departure_time: "2024-01-15T08:00:00", arrival_time: "2024-01-15T13:00:00" },
  { shipment_code: "SHP-003", product_name: "MMR Vaccine", origin_city: "Chennai", destination_city: "Bangalore", integrity_score: 88, risk_flag: "Pass", created_at: "2024-01-15T07:00:00", excursion_minutes: 0, confidence_score: 0.85, analysis_done: true, departure_time: "2024-01-15T07:00:00", arrival_time: "2024-01-15T14:00:00" },
  { shipment_code: "SHP-004", product_name: "Insulin (Refrigerated)", origin_city: "Delhi", destination_city: "Ahmedabad", integrity_score: 72, risk_flag: "Warning", created_at: "2024-01-15T09:00:00", excursion_minutes: 47, confidence_score: 0.74, analysis_done: true, departure_time: "2024-01-15T09:00:00", arrival_time: "2024-01-15T20:00:00" },
  { shipment_code: "SHP-005", product_name: "BCG Vaccine", origin_city: "Kolkata", destination_city: "Patna", integrity_score: 48, risk_flag: "Fail", created_at: "2024-01-15T10:00:00", excursion_minutes: 180, confidence_score: 0.4, analysis_done: true, departure_time: "2024-01-15T10:00:00", arrival_time: "2024-01-15T18:00:00" },
  { shipment_code: "SHP-006", product_name: "Polio Vaccine", origin_city: "Hyderabad", destination_city: "Goa", integrity_score: 31, risk_flag: "Fail", created_at: "2024-01-15T11:00:00", excursion_minutes: 240, confidence_score: 0.3, analysis_done: true, departure_time: "2024-01-15T11:00:00", arrival_time: "2024-01-15T19:00:00" },
];

// 1 dummy shipment with a 24h timeline (some excursions + reconstructed gaps)
export function buildDummyDetail(code) {
  const base = DUMMY_SHIPMENTS.find((s) => s.shipment_code === code) || DUMMY_SHIPMENTS[3];
  const start = new Date("2024-01-15T00:00:00");
  const recon = [];
  for (let h = 0; h <= 24; h += 0.25) {
    const ts = new Date(start.getTime() + h * 3600 * 1000);
    let temp = 5 + Math.sin(h / 2) * 0.8;
    let source = "sensor";
    if ((h > 3 && h < 7) || (h > 12 && h < 16)) {
      source = "interpolated";
      temp += 1.5 + Math.sin(h) * 0.5;
    }
    if (h > 13 && h < 15) temp = 9 + (h - 13) * 1.2;       // heat excursion
    if (h > 18 && h < 19) temp = 1.6;                       // cold excursion
    recon.push({
      timestamp: ts.toISOString(),
      temperature_celsius: +temp.toFixed(2),
      source,
      is_excursion: temp < 2 || temp > 8,
    });
  }
  const sensors = recon
    .filter((p) => p.source === "sensor")
    .filter((_, i) => i % 4 === 0)
    .map((p) => ({
      timestamp: p.timestamp,
      temperature_celsius: p.temperature_celsius,
      sensor_id: "S1",
    }));
  const gps = [
    { timestamp: start.toISOString(), latitude: 28.6139, longitude: 77.2090, ambient_temp_celsius: 14.2 },
    { timestamp: new Date(start.getTime() + 4 * 3600000).toISOString(), latitude: 27.2, longitude: 76.5, ambient_temp_celsius: 16.1 },
    { timestamp: new Date(start.getTime() + 8 * 3600000).toISOString(), latitude: 26.9124, longitude: 75.7873, ambient_temp_celsius: 18.4 },
    { timestamp: new Date(start.getTime() + 14 * 3600000).toISOString(), latitude: 25.5, longitude: 74.6, ambient_temp_celsius: 21.7 },
    { timestamp: new Date(start.getTime() + 20 * 3600000).toISOString(), latitude: 23.0225, longitude: 72.5714, ambient_temp_celsius: 19.8 },
  ];
  return {
    ...base,
    sensor_readings: sensors,
    gps_points: gps,
    reconstructed_points: recon,
    excursion_summary: {
      total_excursion_minutes: 47,
      max_temp_recorded: 11.2,
      min_temp_recorded: 1.6,
      num_gaps_reconstructed: 3,
      largest_gap_minutes: 240,
      confidence_score: 0.74,
      score_breakdown: {
        base_score: 100,
        excursion_penalty: 37.6,
        q10_penalty: 4.8,
        confidence_bonus: 5,
        final_score: 72,
      },
    },
  };
}
