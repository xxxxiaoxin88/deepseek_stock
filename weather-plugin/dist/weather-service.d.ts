import type { CurrentWeather, WeatherConfig } from "./types.js";
interface WeatherServiceOptions {
    signal?: AbortSignal;
    fetchImpl?: typeof fetch;
}
/**
 * 先通过城市名解析坐标，再查询实时天气。
 */
export declare function getWeatherByCity(city: string, config: WeatherConfig, options?: WeatherServiceOptions): Promise<CurrentWeather>;
export {};
//# sourceMappingURL=weather-service.d.ts.map