export type WeatherKind = "clear" | "cloudy" | "fog" | "rain" | "snow" | "storm";
export type Weather = {
  kind: WeatherKind;
  temp: number;
  wind: number;
  city: string;
  /** unix seconds; used to place the sun */
  sunrise?: number;
  sunset?: number;
};

/** WMO weather code → one of the looks the island can show. */
function kindOf(code: number): WeatherKind {
  if (code >= 95) return "storm";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if (code === 45 || code === 48) return "fog";
  if (code >= 2) return "cloudy";
  return "clear";
}

export const weatherIcon: Record<WeatherKind, string> = {
  clear: "☀️",
  cloudy: "☁️",
  fog: "🌫️",
  rain: "🌧️",
  snow: "🌨️",
  storm: "⛈️",
};

/**
 * Current weather where the visitor is: approximate location from their IP (geojs),
 * then conditions and sunrise/sunset from Open-Meteo. Neither needs an API key.
 */
export async function fetchWeather(signal: AbortSignal): Promise<Weather> {
  const geo = await fetch("https://get.geojs.io/v1/ip/geo.json", { signal }).then((r) => r.json());
  const lat = Number(geo.latitude);
  const lon = Number(geo.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error("no location");
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}` +
    "&current=temperature_2m,weather_code,wind_speed_10m&daily=sunrise,sunset&forecast_days=1&timeformat=unixtime&timezone=auto";
  const w = await fetch(url, { signal }).then((r) => r.json());
  return {
    kind: kindOf(w.current.weather_code),
    temp: w.current.temperature_2m,
    wind: w.current.wind_speed_10m,
    city: geo.city || geo.region || geo.country || "",
    sunrise: w.daily?.sunrise?.[0] ?? undefined,
    sunset: w.daily?.sunset?.[0] ?? undefined,
  };
}
