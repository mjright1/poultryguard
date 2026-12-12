export type WeatherIconKind = 'sunny' | 'partly-cloudy' | 'cloudy' | 'rain' | 'storm';

export interface LiveWeatherDay {
  day: string;
  temperature: number;
  rainfall: number;
  humidity: number;
  wind: number;
  condition: string;
  icon: WeatherIconKind;
}

export interface LiveWeatherSnapshot {
  locationName: string;
  latitude: number;
  longitude: number;
  temperatureC: number;
  humidity: number;
  windKmh: number;
  condition: string;
  icon: WeatherIconKind;
  updatedAt: string;
  source: 'live-open-meteo' | 'cached-offline';
  daily: LiveWeatherDay[];
}

const WEATHER_CACHE_KEY = 'flockora-live-weather-v1';

export function mapWmoCode(code: number): { condition: string; icon: WeatherIconKind } {
  if (code === 0) return { condition: 'Clear Sky', icon: 'sunny' };
  if (code >= 1 && code <= 3) return { condition: 'Partly Cloudy', icon: 'partly-cloudy' };
  if (code === 45 || code === 48) return { condition: 'Misty', icon: 'cloudy' };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return { condition: code >= 61 ? 'Rain Showers' : 'Light Drizzle', icon: 'rain' };
  }
  if (code >= 95) return { condition: 'Thunderstorm', icon: 'storm' };
  return { condition: 'Partly Cloudy', icon: 'partly-cloudy' };
}

export function readCachedWeather(): LiveWeatherSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(WEATHER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LiveWeatherSnapshot;
    if (typeof parsed.temperatureC !== 'number') return null;
    return { ...parsed, source: 'cached-offline' };
  } catch {
    return null;
  }
}

export async function fetchLiveWeather(
  latitude = 0.3476,
  longitude = 32.5825,
  locationName = 'Kampala',
): Promise<LiveWeatherSnapshot | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return readCachedWeather();
  }
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(String(latitude))}`
      + `&longitude=${encodeURIComponent(String(longitude))}`
      + '&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m'
      + '&daily=temperature_2m_max,precipitation_sum,relative_humidity_2m_mean,wind_speed_10m_max,weather_code'
      + '&timezone=auto&forecast_days=5';
    const res = await fetch(url);
    if (!res.ok) return readCachedWeather();
    const json = (await res.json()) as {
      current?: {
        temperature_2m?: number;
        relative_humidity_2m?: number;
        weather_code?: number;
        wind_speed_10m?: number;
      };
      daily?: {
        time?: string[];
        temperature_2m_max?: number[];
        precipitation_sum?: number[];
        relative_humidity_2m_mean?: number[];
        wind_speed_10m_max?: number[];
        weather_code?: number[];
      };
    };

    const current = json.current;
    if (!current || typeof current.temperature_2m !== 'number') return readCachedWeather();
    const mapped = mapWmoCode(current.weather_code ?? 2);
    const times = json.daily?.time ?? [];
    const daily: LiveWeatherDay[] = times.map((isoDate, index) => {
      const code = json.daily?.weather_code?.[index] ?? 2;
      const dayMapped = mapWmoCode(code);
      const dayLabel = index === 0
        ? 'Today'
        : index === 1
          ? 'Tomorrow'
          : new Date(`${isoDate}T00:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
      return {
        day: dayLabel,
        temperature: Math.round(json.daily?.temperature_2m_max?.[index] ?? current.temperature_2m ?? 25),
        rainfall: Math.round((json.daily?.precipitation_sum?.[index] ?? 0) * 10) / 10,
        humidity: Math.round(json.daily?.relative_humidity_2m_mean?.[index] ?? current.relative_humidity_2m ?? 65),
        wind: Math.round(json.daily?.wind_speed_10m_max?.[index] ?? current.wind_speed_10m ?? 10),
        condition: dayMapped.condition,
        icon: dayMapped.icon,
      };
    });

    const snapshot: LiveWeatherSnapshot = {
      locationName,
      latitude,
      longitude,
      temperatureC: Math.round(current.temperature_2m),
      humidity: Math.round(current.relative_humidity_2m ?? 65),
      windKmh: Math.round(current.wind_speed_10m ?? 10),
      condition: mapped.condition,
      icon: mapped.icon,
      updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      source: 'live-open-meteo',
      daily,
    };

    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(snapshot));
      } catch {
        // Ignore quota error
      }
    }
    return snapshot;
  } catch {
    return readCachedWeather();
  }
}
