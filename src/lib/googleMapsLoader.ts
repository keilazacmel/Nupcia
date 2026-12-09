export const RUNTIME_MAPS_KEY_STORAGE = 'nupcia_gmaps_key_v1';

export interface GoogleMapsLatLngLiteral {
  lat: number;
  lng: number;
}

export interface GoogleMapsStyleRule {
  elementType?: string;
  featureType?: string;
  stylers: Array<Record<string, string | number>>;
}

export interface GoogleMapsLatLngObject {
  lat(): number;
  lng(): number;
}

export interface GoogleMapsBoundsInstance {
  extend(latLng: GoogleMapsLatLngLiteral): void;
  getNorthEast(): GoogleMapsLatLngObject;
  getSouthWest(): GoogleMapsLatLngObject;
}

export type MapLayerType = 'roadmap' | 'satellite' | 'hybrid' | 'terrain';

export interface GoogleMapsOverlayLayerInstance {
  setMap(map: GoogleMapsMapInstance | null): void;
}

export interface GoogleMapsStreetViewPanorama {
  setPosition(latLng: GoogleMapsLatLngLiteral): void;
  setPov(pov: { heading: number; pitch: number }): void;
  setVisible(visible: boolean): void;
  getVisible(): boolean;
}

export interface GoogleMapsDirectionsLeg {
  distance?: { text: string; value: number };
  duration?: { text: string; value: number };
}

export interface GoogleMapsDirectionsResult {
  routes: Array<{
    legs: GoogleMapsDirectionsLeg[];
  }>;
}

export interface GoogleMapsDirectionsService {
  route(
    request: {
      origin: GoogleMapsLatLngLiteral;
      destination: GoogleMapsLatLngLiteral;
      travelMode: string;
    },
    callback: (result: GoogleMapsDirectionsResult | null, status: string) => void
  ): void;
}

export interface GoogleMapsDirectionsRenderer {
  setMap(map: GoogleMapsMapInstance | null): void;
  setDirections(result: GoogleMapsDirectionsResult | null): void;
}

export interface GoogleMapsMapInstance {
  setCenter(latLng: GoogleMapsLatLngLiteral): void;
  setZoom(zoom: number): void;
  getZoom(): number | undefined;
  getBounds(): GoogleMapsBoundsInstance | null | undefined;
  panTo(latLng: GoogleMapsLatLngLiteral): void;
  fitBounds(bounds: GoogleMapsBoundsInstance, padding?: number): void;
  setMapTypeId(mapTypeId: MapLayerType): void;
  setOptions(options: Record<string, unknown>): void;
  getStreetView(): GoogleMapsStreetViewPanorama;
  addListener(eventName: string, handler: () => void): { remove(): void };
}

export interface GoogleMapsMarkerInstance {
  setMap(map: GoogleMapsMapInstance | null): void;
  addListener(eventName: string, handler: () => void): { remove(): void };
}

export interface GoogleMapsCircleInstance {
  setMap(map: GoogleMapsMapInstance | null): void;
}

export interface GoogleMapsInfoWindowInstance {
  setContent(content: string | Node): void;
  open(options: { anchor?: GoogleMapsMarkerInstance; map: GoogleMapsMapInstance }): void;
  close(): void;
}

export interface GoogleMapsNamespace {
  maps: {
    Map: new (el: HTMLElement, opts: Record<string, unknown>) => GoogleMapsMapInstance;
    Marker: new (opts: Record<string, unknown>) => GoogleMapsMarkerInstance;
    Circle: new (opts: Record<string, unknown>) => GoogleMapsCircleInstance;
    TrafficLayer: new () => GoogleMapsOverlayLayerInstance;
    TransitLayer: new () => GoogleMapsOverlayLayerInstance;
    DirectionsService: new () => GoogleMapsDirectionsService;
    DirectionsRenderer: new (opts?: Record<string, unknown>) => GoogleMapsDirectionsRenderer;
    InfoWindow: new (opts?: Record<string, unknown>) => GoogleMapsInfoWindowInstance;
    LatLngBounds: new () => GoogleMapsBoundsInstance;
    Size: new (width: number, height: number) => unknown;
    Point: new (x: number, y: number) => unknown;
  };
}

declare global {
  interface Window {
    google?: GoogleMapsNamespace;
    gm_authFailure?: () => void;
  }
}

export const NUPCIA_LIGHT_MAP_STYLE: GoogleMapsStyleRule[] = [
  { elementType: 'geometry', stylers: [{ color: '#f7f3ed' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#4d3f42' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#fffdf9' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#c8dce6' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#3b6275' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#dce8df' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#ffffff' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#eadcc9' }] },
  { featureType: 'road.highway', elementType: 'geometry.stroke', stylers: [{ color: '#d6c2a8' }] },
  { featureType: 'poi.business', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] }
];

export const NUPCIA_DARK_MAP_STYLE: GoogleMapsStyleRule[] = [
  { elementType: 'geometry', stylers: [{ color: '#1b242c' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#d5c7c4' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#141c22' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#18384a' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#8ab8cf' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#21362c' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#2a3640' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#3d3336' }] },
  { featureType: 'road.highway', elementType: 'geometry.stroke', stylers: [{ color: '#6b4e1a' }] },
  { featureType: 'poi.business', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] }
];

let loadedKey: string | null = null;
let loadingPromise: Promise<GoogleMapsNamespace> | null = null;

export function getGoogleMapsApiKey(): string {
  const envKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();
  if (envKey) return envKey;
  try {
    return (localStorage.getItem(RUNTIME_MAPS_KEY_STORAGE) ?? '').trim();
  } catch {
    return '';
  }
}

export function saveRuntimeGoogleMapsApiKey(key: string): void {
  try {
    const clean = key.trim();
    if (clean) {
      localStorage.setItem(RUNTIME_MAPS_KEY_STORAGE, clean);
    } else {
      localStorage.removeItem(RUNTIME_MAPS_KEY_STORAGE);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadGoogleMapsApi(apiKey: string): Promise<GoogleMapsNamespace> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    return Promise.reject(new Error('Missing Google Maps API key'));
  }

  if (window.google?.maps && loadedKey === cleanKey) {
    return Promise.resolve(window.google);
  }

  if (loadingPromise && loadedKey === cleanKey) {
    return loadingPromise;
  }

  loadedKey = cleanKey;

  loadingPromise = new Promise<GoogleMapsNamespace>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-nupcia-gmaps="true"]');
    if (existing) {
      existing.remove();
    }

    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(cleanKey)}&v=weekly`;
    script.async = true;
    script.defer = true;
    script.dataset.nupciaGmaps = 'true';

    script.onload = () => {
      if (window.google?.maps) {
        resolve(window.google);
      } else {
        loadingPromise = null;
        reject(new Error('Google Maps API loaded without maps namespace'));
      }
    };

    script.onerror = () => {
      loadingPromise = null;
      reject(new Error('Failed to load Google Maps JavaScript API'));
    };

    document.head.appendChild(script);
  });

  return loadingPromise;
}

export function buildPinSvgDataUrl(fillHex: string, ringHex: string, size = 32): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 36 36">
    <circle cx="18" cy="18" r="15.5" fill="${ringHex}" fill-opacity="0.22"/>
    <circle cx="18" cy="18" r="10.5" fill="#FFFDF9"/>
    <circle cx="18" cy="18" r="7.5" fill="${fillHex}"/>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

/**
 * Distinct high-contrast Gold Spire medallion for Utah LDS Temples
 * so they remain unmistakably highlighted above venue pins.
 */
export function buildTemplePinSvgDataUrl(selected = false): string {
  const size = selected ? 48 : 40;
  const haloOpacity = selected ? '0.38' : '0.24';
  const strokeWidth = selected ? '2.4' : '1.8';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 44 44">
    <circle cx="22" cy="22" r="20" fill="#D4A64A" fill-opacity="${haloOpacity}"/>
    <circle cx="22" cy="22" r="14.5" fill="#FFFBF2" stroke="#9C762F" stroke-width="${strokeWidth}"/>
    <path d="M22 10.5 L24.2 17 L26.5 17 L26.5 29.5 L17.5 29.5 L17.5 17 L19.8 17 Z" fill="#9C762F"/>
    <rect x="20.7" y="24" width="2.6" height="5.5" rx="1" fill="#FFFBF2"/>
    <circle cx="22" cy="9.5" r="1.5" fill="#7B2D3B"/>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}
