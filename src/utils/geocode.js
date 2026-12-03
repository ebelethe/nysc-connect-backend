// Turns a typed address into coordinates using Nominatim (OpenStreetMap).
// Never throws: if anything fails, it returns null so the listing still saves.
export const geocodeAddress = async ({ address, LGA }) => {
  try {
    const q = encodeURIComponent(`${address}, ${LGA}, Nigeria`);
    const url = `https://nominatim.openstreetmap.org/search?q=${q}&format=json&limit=1&countrycodes=ng`;

    const response = await fetch(url, {
      headers: { "User-Agent": "NYSCConnect/1.0 (your-email@example.com)" },
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) return null;

    const results = await response.json();
    if (!results.length) return null;

    return {
      latitude: parseFloat(results[0].lat),
      longitude: parseFloat(results[0].lon),
    };
  } catch {
    return null;
  }
};
