import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BadgeCheck,
  Check,
  Compass,
  Crosshair,
  ExternalLink,
  KeyRound,
  Landmark,
  Layers,
  MapPin,
  Maximize2,
  Minus,
  Plus,
  Star,
  X
} from 'lucide-react';
import { UTAH_LDS_TEMPLES } from '../data/utahLocations';
import { BudgetRebalancer } from '../domain/budgetRebalancer';
import { GeoMatchEngine, ScoredVendor } from '../domain/geoMatchEngine';
import {
  DefaultWeddingCatalog,
  ServiceRequest,
  UtahTemple,
  VendorProfile,
  Wedding
} from '../domain/models';
import {
  buildPinSvgDataUrl,
  buildTemplePinSvgDataUrl,
  getGoogleMapsApiKey,
  GoogleMapsCircleInstance,
  GoogleMapsInfoWindowInstance,
  GoogleMapsMapInstance,
  GoogleMapsMarkerInstance,
  GoogleMapsNamespace,
  GoogleMapsTrafficLayerInstance,
  loadGoogleMapsApi,
  MapLayerType,
  NUPCIA_DARK_MAP_STYLE,
  NUPCIA_LIGHT_MAP_STYLE,
  saveRuntimeGoogleMapsApiKey
} from '../lib/googleMapsLoader';

interface GeospatialMapScreenProps {
  wedding: Wedding | null;
  scoredVendors: ScoredVendor[];
  requests: ServiceRequest[];
  darkMode: boolean;
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
  highlightedVendorId: string | null;
  onClearHighlight: () => void;
  onSendInquiry: (vendor: VendorProfile, pkgTitle: string, budget: number, notes: string) => void;
  onLoadDemoVendors: () => void;
  onExploreInteraction: () => void;
}

interface ScoredTemple {
  temple: UtahTemple;
  distanceMiles: number;
}

interface GeoBounds {
  south: number;
  west: number;
  north: number;
  east: number;
}

const FIVE_MILES_METERS = 8047;
const EIGHT_MILES_METERS = 12875;
const TWELVE_MILES_METERS = 19312;

// Geographic landmarks for the interactive fallback pan/zoom canvas
const UTAH_LAKE_COORDS: Array<[number, number]> = [
  [40.355, -111.86],
  [40.35, -111.79],
  [40.29, -111.745],
  [40.225, -111.735],
  [40.165, -111.74],
  [40.095, -111.795],
  [40.075, -111.86],
  [40.145, -111.895],
  [40.245, -111.89]
];

const WASATCH_RIDGE_COORDS: Array<[number, number]> = [
  [41.8, -111.68],
  [40.82, -111.72],
  [40.55, -111.68],
  [40.4, -111.57],
  [40.25, -111.58],
  [40.08, -111.59],
  [40.08, -111.3],
  [41.8, -111.3]
];

const I15_CORRIDOR: Array<[number, number]> = [
  [40.115, -111.6549],
  [40.2338, -111.6585],
  [40.2969, -111.6946],
  [40.3916, -111.8508],
  [40.4955, -111.88],
  [40.566, -111.9],
  [40.7608, -111.891],
  [41.734, -111.835]
];

const CANYON_ROAD: Array<[number, number]> = [
  [40.2969, -111.6946],
  [40.335, -111.635],
  [40.3934, -111.5888]
];

const LAYER_OPTIONS: Array<{
  id: MapLayerType;
  label: string;
  embedCode: 'm' | 'k' | 'h' | 'p';
  swatch: string;
}> = [
  { id: 'roadmap', label: 'Map', embedCode: 'm', swatch: 'linear-gradient(135deg, #f3ede4 50%, #c8dce6 50%)' },
  { id: 'satellite', label: 'Satellite', embedCode: 'k', swatch: 'linear-gradient(135deg, #243828 50%, #163345 50%)' },
  { id: 'hybrid', label: 'Hybrid', embedCode: 'h', swatch: 'linear-gradient(135deg, #273e2d 45%, #d6b97b 55%)' },
  { id: 'terrain', label: 'Terrain', embedCode: 'p', swatch: 'linear-gradient(135deg, #d8d4be 50%, #9ab39d 50%)' }
];

const CANVAS_LAYER_THEMES: Record<
  MapLayerType,
  {
    bg: string;
    grid: string;
    gridOpacity: number;
    lakeFill: string;
    lakeStroke: string;
    ridgeFill: string;
    ridgeStroke: string;
    roadStroke: string;
    roadOpacity: number;
    showCityLabels: boolean;
    cityLabelFill: string;
    templeLabelFill: string;
  }
> = {
  roadmap: {
    bg: 'linear-gradient(180deg, var(--map-top) 0%, var(--map-bottom) 100%)',
    grid: '#4C7285',
    gridOpacity: 0.18,
    lakeFill: '#234E66',
    lakeStroke: '#42809E',
    ridgeFill: '#2D4C5C',
    ridgeStroke: '#6A94A8',
    roadStroke: '#6A94A8',
    roadOpacity: 0.62,
    showCityLabels: false,
    cityLabelFill: '#C9DDE8',
    templeLabelFill: '#FFEAB6'
  },
  satellite: {
    bg: 'radial-gradient(circle at 32% 45%, #24382B 0%, #1B2D25 50%, #14211D 100%)',
    grid: '#FFFFFF',
    gridOpacity: 0,
    lakeFill: '#122E40',
    lakeStroke: '#244F68',
    ridgeFill: '#34473B',
    ridgeStroke: '#6E7F72',
    roadStroke: '#93A398',
    roadOpacity: 0.25,
    showCityLabels: false,
    cityLabelFill: '#F4F1EA',
    templeLabelFill: '#FFF2C6'
  },
  hybrid: {
    bg: 'radial-gradient(circle at 32% 45%, #23382C 0%, #1A2B24 55%, #13201B 100%)',
    grid: '#7DA392',
    gridOpacity: 0.08,
    lakeFill: '#133144',
    lakeStroke: '#38708F',
    ridgeFill: '#364A3E',
    ridgeStroke: '#8EA395',
    roadStroke: '#E3C07B',
    roadOpacity: 0.78,
    showCityLabels: true,
    cityLabelFill: '#F8F4EF',
    templeLabelFill: '#FFF2C6'
  },
  terrain: {
    bg: 'linear-gradient(180deg, #D9D5C4 0%, #C8C9B6 55%, #B8C2B0 100%)',
    grid: '#6B7A66',
    gridOpacity: 0.18,
    lakeFill: '#7FAAC2',
    lakeStroke: '#5889A3',
    ridgeFill: '#9AA88E',
    ridgeStroke: '#69785F',
    roadStroke: '#8A6F4E',
    roadOpacity: 0.65,
    showCityLabels: true,
    cityLabelFill: '#2E2A26',
    templeLabelFill: '#3E2A06'
  }
};

const CANVAS_CITY_LABELS: Array<{ name: string; lat: number; lng: number }> = [
  { name: 'Provo', lat: 40.2338, lng: -111.6585 },
  { name: 'Lehi', lat: 40.3916, lng: -111.8508 },
  { name: 'American Fork', lat: 40.3769, lng: -111.7958 },
  { name: 'Draper', lat: 40.5247, lng: -111.8638 },
  { name: 'Salt Lake City', lat: 40.7608, lng: -111.891 }
];

function shortTempleLabel(name: string): string {
  return name
    .replace(' Utah Temple', '')
    .replace(' Temple', '')
    .replace('Provo Utah ', 'Provo ')
    .replace('Mount ', 'Mt. ');
}

/**
 * Viewport-aware anti-clutter selector:
 * Keeps LDS Temples as primary landmarks and progressively reveals Venues
 * inside the current visible bounds as the user pans or zooms in.
 */
function selectUnclutteredVendors(
  vendors: ScoredVendor[],
  bounds: GeoBounds | null,
  zoom: number,
  selectedVendorId: string | null
): { visible: ScoredVendor[]; inViewportCount: number; hiddenByDensity: number } {
  const inBounds = bounds
    ? vendors.filter((sv) => {
        const latPad = Math.max(0.015, (bounds.north - bounds.south) * 0.08);
        const lngPad = Math.max(0.015, (bounds.east - bounds.west) * 0.08);
        return (
          sv.vendor.lat >= bounds.south - latPad &&
          sv.vendor.lat <= bounds.north + latPad &&
          sv.vendor.lng >= bounds.west - lngPad &&
          sv.vendor.lng <= bounds.east + lngPad
        );
      })
    : vendors;

  // Adaptive density cap + minimum angular separation by zoom level
  const maxVisible = zoom <= 9 ? 3 : zoom === 10 ? 5 : zoom === 11 ? 7 : 24;
  const minSepDeg = zoom <= 9 ? 0.075 : zoom === 10 ? 0.04 : zoom === 11 ? 0.022 : 0.004;

  // Prioritize selected vendor, then verified Utah venues, then affinity score
  const prioritized = [...inBounds].sort((a, b) => {
    if (a.vendor.id === selectedVendorId) return -1;
    if (b.vendor.id === selectedVendorId) return 1;
    const aVer = a.vendor.verified ? 1 : 0;
    const bVer = b.vendor.verified ? 1 : 0;
    if (aVer !== bVer) return bVer - aVer;
    return b.affinityScore - a.affinityScore;
  });

  const visible: ScoredVendor[] = [];
  for (const sv of prioritized) {
    if (visible.length >= maxVisible) break;
    const isSelected = sv.vendor.id === selectedVendorId;
    const tooClose =
      !isSelected &&
      visible.some(
        (existing) =>
          Math.hypot(
            existing.vendor.lat - sv.vendor.lat,
            existing.vendor.lng - sv.vendor.lng
          ) < minSepDeg
      );
    if (!tooClose) {
      visible.push(sv);
    }
  }

  return {
    visible,
    inViewportCount: inBounds.length,
    hiddenByDensity: Math.max(0, inBounds.length - visible.length)
  };
}

export function GeospatialMapScreen({
  wedding,
  scoredVendors,
  requests,
  darkMode,
  selectedCategory,
  onSelectCategory,
  highlightedVendorId,
  onClearHighlight,
  onSendInquiry,
  onLoadDemoVendors,
  onExploreInteraction
}: GeospatialMapScreenProps) {
  const [catalogMode, setCatalogMode] = useState<'vendors' | 'temples'>('vendors');
  const [onlyInBudget, setOnlyInBudget] = useState(false);
  const [onlyInRadius, setOnlyInRadius] = useState(false);
  const [selectedVendor, setSelectedVendor] = useState<ScoredVendor | null>(null);
  const [selectedTemple, setSelectedTemple] = useState<ScoredTemple | null>(null);
  const [inquiryTarget, setInquiryTarget] = useState<ScoredVendor | null>(null);

  const [apiKey, setApiKey] = useState<string>(getGoogleMapsApiKey);
  const [fallbackView, setFallbackView] = useState<'interactive' | 'embed'>('interactive');
  const [mapLayer, setMapLayer] = useState<MapLayerType>('roadmap');
  const [layersOpen, setLayersOpen] = useState(false);
  const [showTemplesLayer, setShowTemplesLayer] = useState(true);
  const [showRadiusRings, setShowRadiusRings] = useState(true);
  const [showTrafficLayer, setShowTrafficLayer] = useState(false);
  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const [keyDraft, setKeyDraft] = useState('');
  const [mapStatus, setMapStatus] = useState<'fallback' | 'loading' | 'ready' | 'error'>(
    () => (getGoogleMapsApiKey() ? 'loading' : 'fallback')
  );
  const [mapError, setMapError] = useState<string | null>(null);

  // Live viewport state for progressive venue reveal (used by both Google Maps JS API & Interactive Canvas)
  const centerLat = wedding?.lat ?? 40.2338;
  const centerLng = wedding?.lng ?? -111.6585;

  const [liveZoom, setLiveZoom] = useState<number>(11);
  const [liveBounds, setLiveBounds] = useState<GeoBounds | null>(null);

  // Interactive fallback canvas pan/zoom camera
  const [canvasCenter, setCanvasCenter] = useState<{ lat: number; lng: number }>({
    lat: 40.35,
    lng: -111.76
  });
  const [canvasZoom, setCanvasZoom] = useState<number>(10.6);
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origLat: number;
    origLng: number;
  } | null>(null);

  const [pkgTitle, setPkgTitle] = useState('');
  const [budgetText, setBudgetText] = useState('');
  const [notes, setNotes] = useState('');

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const gmapsRef = useRef<GoogleMapsNamespace | null>(null);
  const mapInstanceRef = useRef<GoogleMapsMapInstance | null>(null);
  const trafficLayerRef = useRef<GoogleMapsTrafficLayerInstance | null>(null);
  const infoWindowRef = useRef<GoogleMapsInfoWindowInstance | null>(null);
  const markersRef = useRef<GoogleMapsMarkerInstance[]>([]);
  const circlesRef = useRef<GoogleMapsCircleInstance[]>([]);
  const vendorMarkerMapRef = useRef<Map<string, GoogleMapsMarkerInstance>>(new Map());
  const templeMarkerMapRef = useRef<Map<string, GoogleMapsMarkerInstance>>(new Map());

  const filtered = useMemo(
    () =>
      scoredVendors.filter((sv) => {
        const catOk =
          selectedCategory === 'All' ||
          sv.vendor.category.toLowerCase() === selectedCategory.toLowerCase();
        const budgetOk = !onlyInBudget || sv.withinCategoryBudget;
        const radiusOk = !onlyInRadius || sv.coversWeddingLocation;
        return catOk && budgetOk && radiusOk;
      }),
    [scoredVendors, selectedCategory, onlyInBudget, onlyInRadius]
  );

  const scoredTemples = useMemo<ScoredTemple[]>(() => {
    return UTAH_LDS_TEMPLES.map((temple) => {
      const km = GeoMatchEngine.distanceKm(centerLat, centerLng, temple.lat, temple.lng);
      return { temple, distanceMiles: km * 0.621371 };
    }).sort((a, b) => a.distanceMiles - b.distanceMiles);
  }, [centerLat, centerLng]);

  const activeVendorIds = useMemo(
    () =>
      new Set(
        requests
          .filter((r) => r.status !== 'CANCELLED' && r.status !== 'REJECTED')
          .map((r) => r.vendorId)
      ),
    [requests]
  );

  // Canvas dimensions & exact geo bounds for the interactive drag/zoom fallback
  const canvasW = 840;
  const canvasH = 380;
  const canvasScale = 640 * Math.pow(1.65, canvasZoom - 10);

  const canvasBounds = useMemo<GeoBounds>(() => {
    const halfLng = canvasW / 2 / canvasScale;
    const halfLat = canvasH / 2 / canvasScale;
    return {
      south: canvasCenter.lat - halfLat,
      north: canvasCenter.lat + halfLat,
      west: canvasCenter.lng - halfLng,
      east: canvasCenter.lng + halfLng
    };
  }, [canvasCenter, canvasScale]);

  const activeBounds = mapStatus === 'ready' ? liveBounds : canvasBounds;
  const activeZoom = mapStatus === 'ready' ? liveZoom : Math.round(canvasZoom);

  // Uncluttered venues currently visible in the user's map viewport
  const {
    visible: visibleMapVendors,
    inViewportCount,
    hiddenByDensity
  } = useMemo(
    () =>
      selectUnclutteredVendors(
        filtered,
        activeBounds,
        activeZoom,
        selectedVendor?.vendor.id ?? null
      ),
    [filtered, activeBounds, activeZoom, selectedVendor?.vendor.id]
  );

  const visibleVendorIdSet = useMemo(
    () => new Set(visibleMapVendors.map((sv) => sv.vendor.id)),
    [visibleMapVendors]
  );

  // Nearby venues for the currently selected LDS Temple
  const nearbyVenuesForTemple = useMemo(() => {
    if (!selectedTemple) return [];
    return scoredVendors
      .filter((sv) => sv.vendor.category === 'Venue')
      .map((sv) => ({
        sv,
        milesFromTemple:
          GeoMatchEngine.distanceKm(
            selectedTemple.temple.lat,
            selectedTemple.temple.lng,
            sv.vendor.lat,
            sv.vendor.lng
          ) * 0.621371
      }))
      .sort((a, b) => a.milesFromTemple - b.milesFromTemple)
      .slice(0, 3);
  }, [selectedTemple, scoredVendors]);

  // Switch back to Vendors catalog automatically if a category filter arrives from Home deep-link
  useEffect(() => {
    if (selectedCategory !== 'All') {
      setCatalogMode('vendors');
    }
  }, [selectedCategory]);

  const openInquiry = useCallback(
    (sv: ScoredVendor) => {
      onExploreInteraction();
      setInquiryTarget(sv);
      setPkgTitle(`Full ${sv.vendor.category} Package`);
      const clamped = Math.min(
        Math.max(sv.vendor.minPrice, sv.categoryBudgetAllocated),
        Math.max(sv.vendor.minPrice, sv.vendor.maxPrice)
      );
      setBudgetText(String(Math.round(clamped)));
      setNotes('Are you available on our wedding date in Utah County?');
    },
    [onExploreInteraction]
  );

  const buildVendorInfoNode = useCallback(
    (sv: ScoredVendor) => {
      const root = document.createElement('div');
      root.style.fontFamily = 'Plus Jakarta Sans, sans-serif';
      root.style.color = '#23191B';
      root.style.maxWidth = '230px';
      root.style.padding = '2px 2px 4px';

      const title = document.createElement('div');
      title.textContent = sv.vendor.verified
        ? `${sv.vendor.businessName} ✓`
        : sv.vendor.businessName;
      title.style.fontWeight = '700';
      title.style.fontSize = '13.5px';
      root.appendChild(title);

      const meta = document.createElement('div');
      meta.textContent = `${sv.vendor.category} · ${sv.vendor.city} · ${sv.distanceMiles.toFixed(1)} mi`;
      meta.style.fontSize = '11.5px';
      meta.style.color = '#5D4D50';
      meta.style.marginTop = '2px';
      root.appendChild(meta);

      const desc = document.createElement('div');
      desc.textContent = sv.vendor.description;
      desc.style.fontSize = '11.5px';
      desc.style.color = '#4F4345';
      desc.style.marginTop = '5px';
      desc.style.lineHeight = '1.4';
      root.appendChild(desc);

      const price = document.createElement('div');
      price.textContent = `${BudgetRebalancer.formatCurrency(sv.vendor.minPrice)}–${BudgetRebalancer.formatCurrency(sv.vendor.maxPrice)} · ${sv.affinityScore}% match`;
      price.style.fontSize = '12px';
      price.style.fontWeight = '700';
      price.style.color = '#7B2D3B';
      price.style.marginTop = '5px';
      root.appendChild(price);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = 'Send Inquiry';
      btn.style.marginTop = '8px';
      btn.style.width = '100%';
      btn.style.padding = '6px 10px';
      btn.style.borderRadius = '8px';
      btn.style.border = 'none';
      btn.style.background = '#7B2D3B';
      btn.style.color = '#FFFBF8';
      btn.style.fontWeight = '600';
      btn.style.fontSize = '12px';
      btn.style.cursor = 'pointer';
      btn.onclick = () => openInquiry(sv);
      root.appendChild(btn);

      return root;
    },
    [openInquiry]
  );

  const buildTempleInfoNode = useCallback((st: ScoredTemple) => {
    const root = document.createElement('div');
    root.style.fontFamily = 'Plus Jakarta Sans, sans-serif';
    root.style.color = '#23191B';
    root.style.maxWidth = '235px';
    root.style.padding = '2px 2px 4px';

    const badge = document.createElement('div');
    badge.textContent = `LDS Temple · ${st.temple.region}`;
    badge.style.fontSize = '10.5px';
    badge.style.fontWeight = '700';
    badge.style.color = '#9C762F';
    root.appendChild(badge);

    const title = document.createElement('div');
    title.textContent = st.temple.name;
    title.style.fontWeight = '700';
    title.style.fontSize = '13.5px';
    title.style.marginTop = '2px';
    root.appendChild(title);

    const meta = document.createElement('div');
    meta.textContent = `${st.temple.city} · ${st.distanceMiles.toFixed(1)} mi`;
    meta.style.fontSize = '11.5px';
    meta.style.color = '#5D4D50';
    meta.style.marginTop = '2px';
    root.appendChild(meta);

    const desc = document.createElement('div');
    desc.textContent = st.temple.description;
    desc.style.fontSize = '11.5px';
    desc.style.color = '#4F4345';
    desc.style.marginTop = '5px';
    desc.style.lineHeight = '1.4';
    root.appendChild(desc);

    const coords = document.createElement('div');
    coords.textContent = `${st.temple.lat.toFixed(5)}, ${st.temple.lng.toFixed(5)}`;
    coords.style.fontSize = '11px';
    coords.style.color = '#7A6B6E';
    coords.style.marginTop = '5px';
    root.appendChild(coords);

    return root;
  }, []);

  // Load Google Maps JavaScript API when an API key is configured
  useEffect(() => {
    if (!apiKey) {
      setMapStatus('fallback');
      setMapError(null);
      mapInstanceRef.current = null;
      return;
    }

    let cancelled = false;
    let idleListener: { remove(): void } | null = null;
    setMapStatus('loading');
    setMapError(null);

    const prevAuthFailure = window.gm_authFailure;
    window.gm_authFailure = () => {
      if (!cancelled) {
        setMapError('Google Maps API key was rejected. Check Maps JavaScript API & billing.');
        setMapStatus('error');
      }
    };

    loadGoogleMapsApi(apiKey)
      .then((google) => {
        if (cancelled || !mapContainerRef.current) return;
        gmapsRef.current = google;

        const map = new google.maps.Map(mapContainerRef.current, {
          center: { lat: 40.35, lng: -111.76 },
          zoom: 11,
          mapTypeId: mapLayer,
          styles:
            mapLayer === 'roadmap'
              ? darkMode
                ? NUPCIA_DARK_MAP_STYLE
                : NUPCIA_LIGHT_MAP_STYLE
              : [],
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          zoomControl: true
        });

        mapInstanceRef.current = map;
        infoWindowRef.current = new google.maps.InfoWindow();
        trafficLayerRef.current = new google.maps.TrafficLayer();

        // Update viewport bounds & zoom cleanly whenever user finishes panning/zooming
        idleListener = map.addListener('idle', () => {
          const z = map.getZoom();
          if (typeof z === 'number') setLiveZoom(z);
          const b = map.getBounds();
          if (b) {
            const ne = b.getNorthEast();
            const sw = b.getSouthWest();
            setLiveBounds({
              south: sw.lat(),
              west: sw.lng(),
              north: ne.lat(),
              east: ne.lng()
            });
          }
        });

        setMapStatus('ready');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setMapError(err instanceof Error ? err.message : 'Unable to load Google Maps API');
        setMapStatus('error');
      });

    return () => {
      cancelled = true;
      idleListener?.remove();
      window.gm_authFailure = prevAuthFailure;
    };
  }, [apiKey]);

  // Sync map layer (Map / Satellite / Hybrid / Terrain) and Light/Dark styles on live Google Map
  useEffect(() => {
    if (mapStatus !== 'ready' || !mapInstanceRef.current) return;
    mapInstanceRef.current.setMapTypeId(mapLayer);
    mapInstanceRef.current.setOptions({
      styles:
        mapLayer === 'roadmap'
          ? darkMode
            ? NUPCIA_DARK_MAP_STYLE
            : NUPCIA_LIGHT_MAP_STYLE
          : []
    });
  }, [darkMode, mapLayer, mapStatus]);

  // Sync live Google Maps Traffic Layer overlay
  useEffect(() => {
    if (mapStatus !== 'ready' || !trafficLayerRef.current || !mapInstanceRef.current) return;
    trafficLayerRef.current.setMap(showTrafficLayer ? mapInstanceRef.current : null);
  }, [showTrafficLayer, mapStatus]);

  // Render Always-Highlighted LDS Temples + Pan/Zoom-Filtered Uncluttered Venues on Google Maps JS API
  useEffect(() => {
    if (mapStatus !== 'ready' || !mapInstanceRef.current || !gmapsRef.current) return;

    const google = gmapsRef.current;
    const map = mapInstanceRef.current;

    markersRef.current.forEach((m) => m.setMap(null));
    circlesRef.current.forEach((c) => c.setMap(null));
    markersRef.current = [];
    circlesRef.current = [];
    vendorMarkerMapRef.current.clear();
    templeMarkerMapRef.current.clear();

    // Subtle distance rings around wedding hub (or golden 8 mi proximity ring around selected Temple)
    if (showRadiusRings) {
      if (selectedTemple) {
        const templeRing = new google.maps.Circle({
          map,
          center: { lat: selectedTemple.temple.lat, lng: selectedTemple.temple.lng },
          radius: EIGHT_MILES_METERS,
          strokeColor: '#9C762F',
          strokeOpacity: 0.48,
          strokeWeight: 2,
          fillColor: '#D4A64A',
          fillOpacity: 0.08,
          clickable: false
        });
        circlesRef.current.push(templeRing);
      } else {
        const circleStroke = darkMode ? '#F0B2BC' : '#7B2D3B';
        [FIVE_MILES_METERS, TWELVE_MILES_METERS].forEach((radius, idx) => {
          const circle = new google.maps.Circle({
            map,
            center: { lat: centerLat, lng: centerLng },
            radius,
            strokeColor: circleStroke,
            strokeOpacity: idx === 0 ? 0.3 : 0.16,
            strokeWeight: 1.4,
            fillColor: circleStroke,
            fillOpacity: idx === 0 ? 0.04 : 0.015,
            clickable: false
          });
          circlesRef.current.push(circle);
        });
      }
    }

    // Wedding hub pin
    const hubMarker = new google.maps.Marker({
      map,
      position: { lat: centerLat, lng: centerLng },
      title: `Wedding Hub · ${wedding?.city ?? 'Provo, UT'}`,
      zIndex: 80,
      icon: {
        url: buildPinSvgDataUrl('#FF4D6A', '#FF4D6A', 30),
        scaledSize: new google.maps.Size(30, 30),
        anchor: new google.maps.Point(15, 15)
      }
    });
    markersRef.current.push(hubMarker);

    // 1. Highlight the 7 Utah LDS Temples with Gold Spire Medallions (when Temples layer is enabled)
    if (showTemplesLayer) {
      scoredTemples.forEach((st) => {
        const isSelected = selectedTemple?.temple.id === st.temple.id;
        const size = isSelected ? 48 : 40;

        const marker = new google.maps.Marker({
          map,
          position: { lat: st.temple.lat, lng: st.temple.lng },
          title: `${st.temple.name} (${st.temple.city})`,
          zIndex: isSelected ? 150 : 120,
          icon: {
            url: buildTemplePinSvgDataUrl(isSelected),
            scaledSize: new google.maps.Size(size, size),
            anchor: new google.maps.Point(size / 2, size / 2)
          }
        });

        marker.addListener('click', () => {
          setSelectedVendor(null);
          setSelectedTemple(st);
          onExploreInteraction();
          if (infoWindowRef.current) {
            infoWindowRef.current.setContent(buildTempleInfoNode(st));
            infoWindowRef.current.open({ anchor: marker, map });
          }
        });

        markersRef.current.push(marker);
        templeMarkerMapRef.current.set(st.temple.id, marker);
      });
    }

    // 2. Progressively render uncluttered Venues & Vendors visible in the current map viewport
    const compactVenuePin = liveZoom <= 10;
    visibleMapVendors.forEach((sv) => {
      const isSelected = selectedVendor?.vendor.id === sv.vendor.id;
      const color = sv.withinCategoryBudget ? '#10B981' : '#D97706';
      const size = isSelected ? 38 : compactVenuePin ? 24 : 30;

      const marker = new google.maps.Marker({
        map,
        position: { lat: sv.vendor.lat, lng: sv.vendor.lng },
        title: `${sv.vendor.businessName} (${sv.affinityScore}% match)`,
        zIndex: isSelected ? 110 : sv.vendor.verified ? 70 : 55,
        icon: {
          url: buildPinSvgDataUrl(color, color, size),
          scaledSize: new google.maps.Size(size, size),
          anchor: new google.maps.Point(size / 2, size / 2)
        }
      });

      marker.addListener('click', () => {
        setSelectedTemple(null);
        setSelectedVendor(sv);
        onExploreInteraction();
        if (infoWindowRef.current) {
          infoWindowRef.current.setContent(buildVendorInfoNode(sv));
          infoWindowRef.current.open({ anchor: marker, map });
        }
      });

      markersRef.current.push(marker);
      vendorMarkerMapRef.current.set(sv.vendor.id, marker);
    });
  }, [
    mapStatus,
    scoredTemples,
    visibleMapVendors,
    liveZoom,
    selectedVendor,
    selectedTemple,
    centerLat,
    centerLng,
    wedding?.city,
    darkMode,
    showTemplesLayer,
    showRadiusRings,
    buildVendorInfoNode,
    buildTempleInfoNode,
    onExploreInteraction
  ]);

  // Focus vendor when coming from AI Concierge "Map" button
  useEffect(() => {
    if (!highlightedVendorId) return;
    const match = scoredVendors.find((sv) => sv.vendor.id === highlightedVendorId) ?? null;
    setCatalogMode('vendors');
    setSelectedTemple(null);
    setSelectedVendor(match);
    onClearHighlight();

    if (match) {
      setCanvasCenter({ lat: match.vendor.lat, lng: match.vendor.lng });
      setCanvasZoom(11.6);
      if (mapStatus === 'ready' && mapInstanceRef.current) {
        mapInstanceRef.current.panTo({ lat: match.vendor.lat, lng: match.vendor.lng });
        mapInstanceRef.current.setZoom(12);
        const marker = vendorMarkerMapRef.current.get(match.vendor.id);
        if (marker && infoWindowRef.current) {
          infoWindowRef.current.setContent(buildVendorInfoNode(match));
          infoWindowRef.current.open({ anchor: marker, map: mapInstanceRef.current });
        }
      }
    }
  }, [highlightedVendorId, scoredVendors, onClearHighlight, mapStatus, buildVendorInfoNode]);

  const handleSelectVendorCard = (sv: ScoredVendor) => {
    setSelectedTemple(null);
    setSelectedVendor(sv);
    onExploreInteraction();
    setCanvasCenter({ lat: sv.vendor.lat, lng: sv.vendor.lng });
    setCanvasZoom((z) => Math.max(z, 11.4));
    if (mapStatus === 'ready' && mapInstanceRef.current) {
      mapInstanceRef.current.panTo({ lat: sv.vendor.lat, lng: sv.vendor.lng });
      mapInstanceRef.current.setZoom(12);
      const marker = vendorMarkerMapRef.current.get(sv.vendor.id);
      if (marker && infoWindowRef.current) {
        infoWindowRef.current.setContent(buildVendorInfoNode(sv));
        infoWindowRef.current.open({ anchor: marker, map: mapInstanceRef.current });
      }
    }
  };

  const handleSelectTempleCard = (st: ScoredTemple) => {
    setSelectedVendor(null);
    setSelectedTemple(st);
    onExploreInteraction();
    setCanvasCenter({ lat: st.temple.lat, lng: st.temple.lng });
    setCanvasZoom((z) => Math.max(z, 11.2));
    if (mapStatus === 'ready' && mapInstanceRef.current) {
      mapInstanceRef.current.panTo({ lat: st.temple.lat, lng: st.temple.lng });
      mapInstanceRef.current.setZoom(12);
      const marker = templeMarkerMapRef.current.get(st.temple.id);
      if (marker && infoWindowRef.current) {
        infoWindowRef.current.setContent(buildTempleInfoNode(st));
        infoWindowRef.current.open({ anchor: marker, map: mapInstanceRef.current });
      }
    }
  };

  const recenterOnVenue = () => {
    setCanvasCenter({ lat: 40.35, lng: -111.76 });
    setCanvasZoom(10.6);
    if (mapInstanceRef.current) {
      mapInstanceRef.current.panTo({ lat: 40.35, lng: -111.76 });
      mapInstanceRef.current.setZoom(11);
      infoWindowRef.current?.close();
    }
  };

  const fitAllTemplesAndVenues = () => {
    setCanvasCenter({ lat: 40.5, lng: -111.8 });
    setCanvasZoom(9.2);
    if (!mapInstanceRef.current || !gmapsRef.current) return;
    const bounds = new gmapsRef.current.maps.LatLngBounds();
    bounds.extend({ lat: centerLat, lng: centerLng });
    scoredTemples
      .filter((t) => t.temple.region !== 'Cache Valley')
      .forEach((st) => bounds.extend({ lat: st.temple.lat, lng: st.temple.lng }));
    filtered.forEach((sv) => bounds.extend({ lat: sv.vendor.lat, lng: sv.vendor.lng }));
    mapInstanceRef.current.fitBounds(bounds, 48);
  };

  // Interactive fallback canvas helpers (drag-to-pan & projection)
  const toXY = (lat: number, lng: number): [number, number] => [
    canvasW / 2 + (lng - canvasCenter.lng) * canvasScale,
    canvasH / 2 - (lat - canvasCenter.lat) * canvasScale
  ];

  const toPoints = (coords: Array<[number, number]>) =>
    coords.map(([lat, lng]) => toXY(lat, lng).join(',')).join(' ');

  const onCanvasPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origLat: canvasCenter.lat,
      origLng: canvasCenter.lng
    };
  };

  const onCanvasPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current?.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = canvasW / Math.max(1, rect.width);
    const scaleY = canvasH / Math.max(1, rect.height);
    setCanvasCenter({
      lat: Math.min(41.9, Math.max(39.9, dragRef.current.origLat + (dy * scaleY) / canvasScale)),
      lng: Math.min(-111.2, Math.max(-112.4, dragRef.current.origLng - (dx * scaleX) / canvasScale))
    });
  };

  const onCanvasPointerUp = () => {
    if (dragRef.current) {
      dragRef.current.active = false;
      onExploreInteraction();
    }
  };

  const hasActiveFilter = selectedCategory !== 'All' || onlyInBudget || onlyInRadius;
  const hasEnvKey = Boolean((import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim());

  const activeLayerOption =
    LAYER_OPTIONS.find((opt) => opt.id === mapLayer) ?? LAYER_OPTIONS[0];
  const canvasTheme = CANVAS_LAYER_THEMES[mapLayer];

  const activeLat = selectedTemple?.temple.lat ?? selectedVendor?.vendor.lat ?? centerLat;
  const activeLng = selectedTemple?.temple.lng ?? selectedVendor?.vendor.lng ?? centerLng;
  const activeLabel =
    selectedTemple?.temple.name ??
    selectedVendor?.vendor.businessName ??
    (wedding?.city ?? 'Provo, UT');
  const embedZoom = selectedTemple || selectedVendor ? 13 : 11;
  const googleMapsEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(`${activeLat},${activeLng} (${activeLabel})`)}&ll=${activeLat},${activeLng}&z=${embedZoom}&t=${activeLayerOption.embedCode}&output=embed`;
  const externalDirectionsUrl = `https://www.google.com/maps/search/?api=1&query=${activeLat},${activeLng}`;

  const usingInteractiveCanvas =
    (mapStatus === 'fallback' || mapStatus === 'error') && fallbackView === 'interactive';
  const usingEmbed =
    (mapStatus === 'fallback' || mapStatus === 'error') && fallbackView === 'embed';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Clean Header & Catalog Switcher */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="section-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h1 className="font-serif" style={{ fontSize: 28, fontWeight: 700 }}>
                Utah Map
              </h1>
              <span className={`badge ${mapStatus === 'ready' ? 'badge-secondary' : 'badge-tertiary'}`}>
                {mapStatus === 'ready' ? 'Google Maps API' : 'Temples + Venues'}
              </span>
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              LDS Temples stay highlighted while nearby venues appear smoothly as you pan or zoom.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div className="segmented">
              <button
                type="button"
                className={`segmented-btn ${catalogMode === 'vendors' ? 'active' : ''}`}
                onClick={() => {
                  setCatalogMode('vendors');
                  onExploreInteraction();
                }}
              >
                Venues &amp; Vendors ({filtered.length})
              </button>
              <button
                type="button"
                className={`segmented-btn ${catalogMode === 'temples' ? 'active' : ''}`}
                onClick={() => {
                  setCatalogMode('temples');
                  onExploreInteraction();
                }}
              >
                LDS Temples ({scoredTemples.length})
              </button>
            </div>

            {mapStatus !== 'ready' && (
              <div className="segmented">
                <button
                  type="button"
                  className={`segmented-btn ${fallbackView === 'interactive' ? 'active' : ''}`}
                  onClick={() => setFallbackView('interactive')}
                >
                  Interactive
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${fallbackView === 'embed' ? 'active' : ''}`}
                  onClick={() => setFallbackView('embed')}
                >
                  Google Embed
                </button>
              </div>
            )}

            {!hasEnvKey && (
              <button
                type="button"
                className="btn btn-outline btn-xs"
                onClick={() => {
                  setKeyDraft(apiKey);
                  setKeyModalOpen(true);
                }}
              >
                <KeyRound size={12} /> {apiKey ? 'API Key' : 'Maps API'}
              </button>
            )}
          </div>
        </div>

        {/* Category & Budget Filters */}
        {catalogMode === 'vendors' && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            {['All', ...DefaultWeddingCatalog.CATEGORIES.slice(0, 6)].map((cat) => (
              <button
                key={cat}
                type="button"
                className={`chip ${selectedCategory === cat ? 'selected' : ''}`}
                onClick={() => {
                  onSelectCategory(cat);
                  onExploreInteraction();
                }}
              >
                {cat}
              </button>
            ))}
            <button
              type="button"
              className={`chip ${onlyInBudget ? 'selected' : ''}`}
              onClick={() => {
                setOnlyInBudget((v) => !v);
                onExploreInteraction();
              }}
            >
              In budget
            </button>
            <button
              type="button"
              className={`chip ${onlyInRadius ? 'selected' : ''}`}
              onClick={() => {
                setOnlyInRadius((v) => !v);
                onExploreInteraction();
              }}
            >
              Covers venue
            </button>
            {hasActiveFilter && (
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={() => {
                  onSelectCategory('All');
                  setOnlyInBudget(false);
                  setOnlyInRadius(false);
                }}
              >
                <X size={13} /> Clear
              </button>
            )}
          </div>
        )}
      </div>

      {/* Map Viewport */}
      <div
        style={{
          position: 'relative',
          height: 380,
          borderRadius: 20,
          overflow: 'hidden',
          border: '1px solid var(--outline)',
          background: usingInteractiveCanvas ? canvasTheme.bg : 'var(--surface-variant)',
          boxShadow: 'var(--shadow-md)'
        }}
      >
        {/* 1. Live Google Maps JavaScript API */}
        {apiKey && mapStatus !== 'error' && (
          <div ref={mapContainerRef} style={{ width: '100%', height: '100%' }} />
        )}

        {mapStatus === 'loading' && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: 'var(--surface-variant)',
              color: 'var(--text-muted)',
              fontSize: 13.5,
              fontWeight: 600
            }}
          >
            Loading Google Maps API…
          </div>
        )}

        {/* 2. Interactive Drag-to-Pan & Zoom Canvas (Highlights Temples + Pan-Aware Venues even before API Key) */}
        {usingInteractiveCanvas && (
          <svg
            viewBox={`0 0 ${canvasW} ${canvasH}`}
            onPointerDown={onCanvasPointerDown}
            onPointerMove={onCanvasPointerMove}
            onPointerUp={onCanvasPointerUp}
            onPointerCancel={onCanvasPointerUp}
            style={{
              width: '100%',
              height: '100%',
              display: 'block',
              cursor: 'grab',
              touchAction: 'none'
            }}
          >
            {/* Subtle topo / map grid */}
            {canvasTheme.gridOpacity > 0 &&
              Array.from({ length: 16 }).map((_, i) => (
                <line
                  key={`gx-${i}`}
                  x1={i * 56}
                  y1={0}
                  x2={i * 56}
                  y2={canvasH}
                  stroke={canvasTheme.grid}
                  strokeOpacity={canvasTheme.gridOpacity}
                  strokeWidth="1"
                />
              ))}
            {canvasTheme.gridOpacity > 0 &&
              Array.from({ length: 8 }).map((_, i) => (
                <line
                  key={`gy-${i}`}
                  x1={0}
                  y1={i * 50}
                  x2={canvasW}
                  y2={i * 50}
                  stroke={canvasTheme.grid}
                  strokeOpacity={canvasTheme.gridOpacity}
                  strokeWidth="1"
                />
              ))}

            {/* Utah Lake & Wasatch Ridge */}
            <polygon
              points={toPoints(UTAH_LAKE_COORDS)}
              fill={canvasTheme.lakeFill}
              stroke={canvasTheme.lakeStroke}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <polygon
              points={toPoints(WASATCH_RIDGE_COORDS)}
              fill={canvasTheme.ridgeFill}
              fillOpacity={mapLayer === 'terrain' ? 0.65 : 0.52}
              stroke={canvasTheme.ridgeStroke}
              strokeOpacity="0.4"
              strokeDasharray="10 6"
              strokeWidth="1.4"
            />
            <polyline
              points={toPoints(I15_CORRIDOR)}
              fill="none"
              stroke={canvasTheme.roadStroke}
              strokeOpacity={canvasTheme.roadOpacity}
              strokeWidth={mapLayer === 'hybrid' ? '2.6' : '2.2'}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <polyline
              points={toPoints(CANYON_ROAD)}
              fill="none"
              stroke={canvasTheme.roadStroke}
              strokeOpacity={Math.max(0.2, canvasTheme.roadOpacity - 0.12)}
              strokeWidth="1.6"
              strokeLinecap="round"
            />

            {/* City reference labels on Hybrid & Terrain layers */}
            {canvasTheme.showCityLabels &&
              CANVAS_CITY_LABELS.map((city) => {
                const [cx, cy] = toXY(city.lat, city.lng);
                if (cx < 20 || cx > canvasW - 20 || cy < 20 || cy > canvasH - 20) return null;
                return (
                  <text
                    key={city.name}
                    x={cx}
                    y={cy + 26}
                    textAnchor="middle"
                    fill={canvasTheme.cityLabelFill}
                    fillOpacity="0.72"
                    fontSize="10"
                    fontWeight="600"
                    letterSpacing="0.06em"
                    style={{
                      pointerEvents: 'none',
                      textTransform: 'uppercase',
                      textShadow:
                        mapLayer === 'terrain' ? '0 1px 2px rgba(255,255,255,0.75)' : '0 1px 3px rgba(0,0,0,0.85)'
                    }}
                  >
                    {city.name}
                  </text>
                );
              })}

            {/* Selected Temple golden 8-mile proximity halo */}
            {showRadiusRings &&
              selectedTemple &&
              (() => {
                const [tx, ty] = toXY(selectedTemple.temple.lat, selectedTemple.temple.lng);
                return (
                  <circle
                    cx={tx}
                    cy={ty}
                    r={0.116 * canvasScale}
                    fill="#D4A64A"
                    fillOpacity="0.12"
                    stroke="#E3C07B"
                    strokeOpacity="0.6"
                    strokeDasharray="7 5"
                    strokeWidth="1.5"
                  />
                );
              })()}

            {/* Wedding Hub Dot */}
            {(() => {
              const [hx, hy] = toXY(centerLat, centerLng);
              return (
                <g>
                  <circle cx={hx} cy={hy} r={14} fill="#FF6B7A" fillOpacity="0.22" />
                  <circle cx={hx} cy={hy} r={7.5} fill="#FFFDF9" />
                  <circle cx={hx} cy={hy} r={5} fill="#FF4D6A" />
                </g>
              );
            })()}

            {/* Uncluttered Viewport-Aware Venue & Vendor Pins */}
            {visibleMapVendors.map((sv) => {
              const [vx, vy] = toXY(sv.vendor.lat, sv.vendor.lng);
              const isSelected = selectedVendor?.vendor.id === sv.vendor.id;
              const pinColor = sv.withinCategoryBudget ? '#34D399' : '#F6C667';
              const showLabel = isSelected || canvasZoom >= 11.1;
              return (
                <g
                  key={sv.vendor.id}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => handleSelectVendorCard(sv)}
                  style={{ cursor: 'pointer' }}
                >
                  {isSelected && <circle cx={vx} cy={vy} r={22} fill={pinColor} fillOpacity="0.28" />}
                  <circle cx={vx} cy={vy} r={isSelected ? 11 : 8.5} fill="#142530" />
                  <circle cx={vx} cy={vy} r={isSelected ? 9.2 : 7} fill="#FFFDF9" />
                  <circle cx={vx} cy={vy} r={isSelected ? 6.8 : 5} fill={pinColor} />
                  {showLabel && (
                    <text
                      x={vx}
                      y={vy + 20}
                      textAnchor="middle"
                      fill="#E9F2F7"
                      fontSize="10.5"
                      fontWeight="600"
                      style={{ pointerEvents: 'none', textShadow: '0 1px 4px rgba(0,0,0,0.92)' }}
                    >
                      {sv.vendor.businessName.split(' ').slice(0, 2).join(' ')}
                    </text>
                  )}
                </g>
              );
            })}

            {/* HIGHLIGHTED LDS TEMPLE SPIRE MEDALLIONS (Always Prominent Above Venues) */}
            {showTemplesLayer &&
              scoredTemples.map((st) => {
                const [tx, ty] = toXY(st.temple.lat, st.temple.lng);
                if (tx < -40 || tx > canvasW + 40 || ty < -40 || ty > canvasH + 40) return null;
                const isSelected = selectedTemple?.temple.id === st.temple.id;
                const r = isSelected ? 16 : 13;
                return (
                  <g
                    key={st.temple.id}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => handleSelectTempleCard(st)}
                    style={{ cursor: 'pointer' }}
                  >
                    <circle
                      cx={tx}
                      cy={ty}
                      r={isSelected ? 26 : 20}
                      fill="#E3C07B"
                      fillOpacity={isSelected ? 0.34 : 0.2}
                    />
                    <circle
                      cx={tx}
                      cy={ty}
                      r={r}
                      fill="#FFFBF2"
                      stroke="#C59B43"
                      strokeWidth={isSelected ? 2.6 : 2}
                    />
                    {/* Temple Spire Silhouette */}
                    <path
                      d={`M ${tx} ${ty - 8.5} L ${tx + 2.2} ${ty - 3} L ${tx + 4.4} ${ty - 3} L ${tx + 4.4} ${ty + 6.5} L ${tx - 4.4} ${ty + 6.5} L ${tx - 4.4} ${ty - 3} L ${tx - 2.2} ${ty - 3} Z`}
                      fill="#9C762F"
                    />
                    <rect x={tx - 1.2} y={ty + 2} width={2.4} height={4.5} rx={0.8} fill="#FFFBF2" />
                    <text
                      x={tx}
                      y={ty - r - 6}
                      textAnchor="middle"
                      fill={canvasTheme.templeLabelFill}
                      fontSize={isSelected ? '11.5' : '10.5'}
                      fontWeight="700"
                      style={{
                        pointerEvents: 'none',
                        textShadow:
                          mapLayer === 'terrain'
                            ? '0 1px 3px rgba(255,255,255,0.9)'
                            : '0 1px 5px rgba(0,0,0,0.95)'
                      }}
                    >
                      {shortTempleLabel(st.temple.name)}
                    </text>
                  </g>
                );
              })}
          </svg>
        )}

        {/* 3. Real Google Maps Embed Option (supports Map, Satellite, Hybrid, Terrain!) */}
        {usingEmbed && (
          <iframe
            title="Utah County Google Map"
            src={googleMapsEmbedUrl}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            style={{
              width: '100%',
              height: '100%',
              border: 0,
              filter:
                darkMode && (mapLayer === 'roadmap' || mapLayer === 'terrain')
                  ? 'invert(90%) hue-rotate(180deg) contrast(95%)'
                  : 'none'
            }}
          />
        )}

        {/* Top-Left Legend */}
        {(mapStatus === 'ready' || usingInteractiveCanvas) && (
          <div
            style={{
              position: 'absolute',
              top: 10,
              left: 10,
              background: 'var(--map-scrim)',
              color: 'var(--map-text)',
              padding: '5px 11px',
              borderRadius: 10,
              display: 'flex',
              gap: 10,
              fontSize: 11,
              fontWeight: 600,
              flexWrap: 'wrap'
            }}
          >
            <LegendDot color="#E3C07B" label="LDS Temple" ring />
            <LegendDot color="#34D399" label="Venue (in budget)" />
            <LegendDot color="#F6C667" label="Premium" />
          </div>
        )}

        {/* Bottom-Left Progressive Viewport Indicator */}
        {(mapStatus === 'ready' || usingInteractiveCanvas) && (
          <div
            style={{
              position: 'absolute',
              bottom: 10,
              left: 10,
              background: 'var(--map-scrim)',
              color: 'var(--map-text)',
              padding: '5px 11px',
              borderRadius: 10,
              fontSize: 11,
              fontWeight: 600
            }}
          >
            {visibleMapVendors.length} venue{visibleMapVendors.length === 1 ? '' : 's'} in view
            {hiddenByDensity > 0
              ? ` · Zoom in for ${hiddenByDensity} more`
              : inViewportCount === 0
                ? ' · Pan toward Utah County'
                : ' · Drag to explore'}
          </div>
        )}

        {/* API Auth Error Pill */}
        {mapStatus === 'error' && mapError && (
          <div
            style={{
              position: 'absolute',
              top: 44,
              left: 10,
              right: 10,
              background: 'var(--error-container)',
              color: 'var(--on-error-container)',
              padding: '7px 12px',
              borderRadius: 10,
              fontSize: 12,
              fontWeight: 600,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8
            }}
          >
            <span>{mapError}</span>
            <button
              type="button"
              className="btn btn-outline btn-xs"
              onClick={() => {
                setKeyDraft(apiKey);
                setKeyModalOpen(true);
              }}
            >
              Update key
            </button>
          </div>
        )}

        {/* Map Camera Controls */}
        {(mapStatus === 'ready' || usingInteractiveCanvas) && (
          <div
            style={{
              position: 'absolute',
              top: 10,
              right: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 5
            }}
          >
            {usingInteractiveCanvas && (
              <>
                <button
                  type="button"
                  className="icon-btn icon-btn-sm"
                  style={{ background: 'var(--map-scrim)', color: '#F8F4EF' }}
                  onClick={() => setCanvasZoom((z) => Math.min(13.2, +(z + 0.6).toFixed(2)))}
                  title="Zoom in to see more venues"
                  aria-label="Zoom in"
                >
                  <Plus size={15} />
                </button>
                <button
                  type="button"
                  className="icon-btn icon-btn-sm"
                  style={{ background: 'var(--map-scrim)', color: '#F8F4EF' }}
                  onClick={() => setCanvasZoom((z) => Math.max(8.4, +(z - 0.6).toFixed(2)))}
                  title="Zoom out"
                  aria-label="Zoom out"
                >
                  <Minus size={15} />
                </button>
              </>
            )}
            <button
              type="button"
              className="icon-btn icon-btn-sm"
              style={{ background: 'var(--map-scrim)', color: '#F8F4EF' }}
              onClick={fitAllTemplesAndVenues}
              title="Fit Temples & Venues"
              aria-label="Fit Temples & Venues"
            >
              <Maximize2 size={14} />
            </button>
            <button
              type="button"
              className="icon-btn icon-btn-sm"
              style={{ background: 'var(--map-scrim)', color: '#FF6B7A' }}
              onClick={recenterOnVenue}
              title="Recenter on Utah County"
              aria-label="Recenter on Utah County"
            >
              <Crosshair size={15} />
            </button>
          </div>
        )}

        {/* Map Layers Switcher (Bottom-Right — Map, Satellite, Hybrid, Terrain + Overlays) */}
        <div
          style={{
            position: 'absolute',
            bottom: 10,
            right: mapStatus === 'ready' ? 56 : 10,
            zIndex: 10,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-end',
            gap: 8
          }}
        >
          {layersOpen && (
            <div
              style={{
                background: 'var(--surface)',
                color: 'var(--text)',
                border: '1px solid var(--outline)',
                borderRadius: 14,
                padding: 12,
                boxShadow: 'var(--shadow-lg)',
                width: 224,
                display: 'flex',
                flexDirection: 'column',
                gap: 10
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
                  Map Layers
                </span>
                <button
                  type="button"
                  className="icon-btn icon-btn-sm"
                  aria-label="Close layers"
                  onClick={() => setLayersOpen(false)}
                >
                  <X size={13} />
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 6 }}>
                {LAYER_OPTIONS.map((opt) => {
                  const active = mapLayer === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setMapLayer(opt.id);
                        onExploreInteraction();
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 7,
                        padding: '6px 8px',
                        borderRadius: 10,
                        border: active ? '1.5px solid var(--primary)' : '1px solid var(--outline-variant)',
                        background: active ? 'var(--primary-container)' : 'var(--bg)',
                        color: active ? 'var(--on-primary-container)' : 'var(--text)',
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      <span
                        style={{
                          width: 14,
                          height: 14,
                          borderRadius: 4,
                          background: opt.swatch,
                          border: '1px solid rgba(0,0,0,0.18)',
                          flexShrink: 0
                        }}
                      />
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {(mapStatus === 'ready' || usingInteractiveCanvas) && (
                <div
                  style={{
                    borderTop: '1px solid var(--outline-variant)',
                    paddingTop: 8,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                    fontSize: 12
                  }}
                >
                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                    <span>LDS Temples</span>
                    <input
                      type="checkbox"
                      checked={showTemplesLayer}
                      onChange={(e) => setShowTemplesLayer(e.target.checked)}
                      style={{ width: 15, height: 15, accentColor: 'var(--primary)' }}
                    />
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                    <span>Distance rings</span>
                    <input
                      type="checkbox"
                      checked={showRadiusRings}
                      onChange={(e) => setShowRadiusRings(e.target.checked)}
                      style={{ width: 15, height: 15, accentColor: 'var(--primary)' }}
                    />
                  </label>
                  {mapStatus === 'ready' && (
                    <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                      <span>Live traffic</span>
                      <input
                        type="checkbox"
                        checked={showTrafficLayer}
                        onChange={(e) => setShowTrafficLayer(e.target.checked)}
                        style={{ width: 15, height: 15, accentColor: 'var(--primary)' }}
                      />
                    </label>
                  )}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setLayersOpen((o) => !o)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '7px 12px',
              borderRadius: 10,
              border: '1px solid rgba(255,255,255,0.2)',
              background: 'var(--map-scrim)',
              color: 'var(--map-text)',
              fontSize: 12,
              fontWeight: 600,
              cursor: 'pointer',
              boxShadow: 'var(--shadow-sm)'
            }}
            aria-label="Toggle map layers"
          >
            <Layers size={14} /> {activeLayerOption.label}
          </button>
        </div>
      </div>

      {/* Selected LDS Temple Detail Panel (with closest reception venues) */}
      {selectedTemple && (
        <div
          className="card-compact"
          style={{
            borderColor: 'var(--tertiary)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ flex: 1, minWidth: 220 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <Landmark size={15} color="var(--tertiary)" />
                <strong style={{ fontSize: 15 }}>{selectedTemple.temple.name}</strong>
                <span className="badge badge-tertiary">{selectedTemple.temple.region}</span>
              </div>
              <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4, lineHeight: 1.45 }}>
                {selectedTemple.temple.description}
              </p>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
                <MapPin size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                {selectedTemple.temple.city} · {selectedTemple.distanceMiles.toFixed(1)} mi ·{' '}
                <code>
                  {selectedTemple.temple.lat.toFixed(5)}, {selectedTemple.temple.lng.toFixed(5)}
                </code>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <a
                href={externalDirectionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary btn-xs"
                style={{ textDecoration: 'none' }}
              >
                Google Maps <ExternalLink size={12} />
              </a>
              <button
                type="button"
                className="icon-btn icon-btn-sm"
                aria-label="Close details"
                onClick={() => setSelectedTemple(null)}
              >
                <X size={15} />
              </button>
            </div>
          </div>

          {nearbyVenuesForTemple.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', paddingTop: 8, borderTop: '1px dashed var(--outline-variant)' }}>
              <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-muted)' }}>
                Closest venues:
              </span>
              {nearbyVenuesForTemple.map(({ sv, milesFromTemple }) => (
                <button
                  key={sv.vendor.id}
                  type="button"
                  className="chip"
                  style={{ fontSize: 11.5, padding: '4px 10px' }}
                  onClick={() => handleSelectVendorCard(sv)}
                >
                  {sv.vendor.businessName} ({milesFromTemple.toFixed(1)} mi)
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Selected Venue/Vendor Detail Panel */}
      {selectedVendor && (
        <div
          className="card-compact"
          style={{
            borderColor: 'var(--primary)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: 12
          }}
        >
          <div style={{ flex: 1, minWidth: 220 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: 15 }}>{selectedVendor.vendor.businessName}</strong>
              {selectedVendor.vendor.verified && (
                <span className="badge badge-secondary">
                  <BadgeCheck size={12} /> Verified
                </span>
              )}
              <span className="badge badge-primary">{selectedVendor.affinityScore}% match</span>
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4, lineHeight: 1.45 }}>
              {selectedVendor.vendor.description}
            </p>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
              <MapPin size={12} style={{ verticalAlign: '-2px', marginRight: 4 }} />
              {selectedVendor.vendor.city} · {selectedVendor.distanceMiles.toFixed(1)} mi ·{' '}
              <code>
                {selectedVendor.vendor.lat.toFixed(4)}, {selectedVendor.vendor.lng.toFixed(4)}
              </code>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary btn-xs"
              onClick={() => openInquiry(selectedVendor)}
            >
              Inquire
            </button>
            <a
              href={externalDirectionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline btn-xs"
              style={{ textDecoration: 'none' }}
            >
              Maps <ExternalLink size={12} />
            </a>
            <button
              type="button"
              className="icon-btn icon-btn-sm"
              aria-label="Close details"
              onClick={() => setSelectedVendor(null)}
            >
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      {/* Catalog Grid */}
      {catalogMode === 'temples' ? (
        <div className="grid-2">
          {scoredTemples.map((st) => {
            const active = selectedTemple?.temple.id === st.temple.id;
            return (
              <div
                key={st.temple.id}
                className="card-compact"
                onClick={() => handleSelectTempleCard(st)}
                style={{
                  cursor: 'pointer',
                  borderColor: active ? 'var(--tertiary)' : undefined,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14.5 }}>{st.temple.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 1 }}>
                      {st.temple.city} · {st.distanceMiles.toFixed(1)} mi
                    </div>
                  </div>
                  <span className="badge badge-tertiary">{st.temple.region}</span>
                </div>
                <p
                  style={{
                    fontSize: 12.5,
                    color: 'var(--text-muted)',
                    lineHeight: 1.4,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis'
                  }}
                >
                  {st.temple.description}
                </p>
              </div>
            );
          })}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 28, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <Compass size={30} color="var(--primary)" />
          <div style={{ fontSize: 15, fontWeight: 700 }}>No vendors match these filters</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            {hasActiveFilter && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  onSelectCategory('All');
                  setOnlyInBudget(false);
                  setOnlyInRadius(false);
                }}
              >
                Show all vendors
              </button>
            )}
            <button type="button" className="btn btn-outline btn-sm" onClick={onLoadDemoVendors}>
              Reload Utah catalog
            </button>
          </div>
        </div>
      ) : (
        <div className="grid-2">
          {filtered.map((sv) => {
            const v = sv.vendor;
            const active = selectedVendor?.vendor.id === v.id;
            const inquired = activeVendorIds.has(v.id);
            const onMap = visibleVendorIdSet.has(v.id);
            return (
              <div
                key={v.id}
                className="card-compact"
                onClick={() => handleSelectVendorCard(sv)}
                style={{
                  cursor: 'pointer',
                  borderColor: active ? 'var(--primary)' : undefined,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 700, fontSize: 14.5 }}>{v.businessName}</span>
                      {v.verified && <BadgeCheck size={14} color="var(--secondary)" aria-label="Verified venue" />}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {v.category} · {v.city} · {sv.distanceMiles.toFixed(1)} mi
                      {onMap ? ' · In map view' : ''}
                    </div>
                  </div>
                  <span className="badge badge-secondary">{sv.affinityScore}% match</span>
                </div>

                <p
                  style={{
                    fontSize: 12.5,
                    color: 'var(--text-muted)',
                    lineHeight: 1.4,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis'
                  }}
                >
                  {v.description}
                </p>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 'auto', paddingTop: 2 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12.5 }}>
                    <Star size={13} color="var(--tertiary)" fill="var(--tertiary)" />
                    <span>{v.ratingAvg}</span>
                    <span style={{ color: 'var(--text-muted)' }}>·</span>
                    <strong style={{ color: 'var(--primary)' }}>
                      {BudgetRebalancer.formatCurrency(v.minPrice)}–
                      {BudgetRebalancer.formatCurrency(v.maxPrice)}
                    </strong>
                  </div>
                  <button
                    type="button"
                    className={`btn btn-xs ${inquired ? 'btn-secondary' : 'btn-primary'}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      openInquiry(sv);
                    }}
                  >
                    {inquired ? (
                      <>
                        <Check size={12} /> Inquired
                      </>
                    ) : (
                      'Inquire'
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Google Maps API Key Modal */}
      {keyModalOpen && (
        <div className="modal-backdrop" onClick={() => setKeyModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-serif" style={{ fontSize: 24, fontWeight: 700 }}>
              Google Maps JavaScript API
            </h3>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.45 }}>
              Connect your key to render highlighted LDS Temple spire pins and pan-aware Venues
              directly on live Google Maps tiles. In Vercel, set{' '}
              <code>VITE_GOOGLE_MAPS_API_KEY</code> in Environment Variables.
            </p>
            <div className="field">
              <label>Google Maps API Key (browser preview)</label>
              <input
                className="input"
                type="password"
                placeholder="AIza..."
                value={keyDraft}
                onChange={(e) => setKeyDraft(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 4 }}>
              {apiKey ? (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ color: 'var(--error)' }}
                  onClick={() => {
                    saveRuntimeGoogleMapsApiKey('');
                    setApiKey('');
                    setKeyDraft('');
                    setKeyModalOpen(false);
                  }}
                >
                  Remove key
                </button>
              ) : (
                <span />
              )}
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setKeyModalOpen(false)}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    const clean = keyDraft.trim();
                    saveRuntimeGoogleMapsApiKey(clean);
                    setApiKey(clean);
                    setKeyModalOpen(false);
                  }}
                >
                  Apply key
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Send Inquiry Modal */}
      {inquiryTarget && (
        <div className="modal-backdrop" onClick={() => setInquiryTarget(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-serif" style={{ fontSize: 24, fontWeight: 700 }}>
              Inquire · {inquiryTarget.vendor.businessName}
            </h3>
            <p style={{ fontSize: 12.5, color: 'var(--primary)', fontWeight: 600 }}>
              {inquiryTarget.vendor.category} budget:{' '}
              {BudgetRebalancer.formatCurrency(inquiryTarget.categoryBudgetAllocated)}
            </p>
            <div className="field">
              <label>Package</label>
              <input className="input" value={pkgTitle} onChange={(e) => setPkgTitle(e.target.value)} />
            </div>
            <div className="field">
              <label>Proposed budget (USD)</label>
              <input
                className="input"
                type="number"
                value={budgetText}
                onChange={(e) => setBudgetText(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Notes</label>
              <textarea className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setInquiryTarget(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  onSendInquiry(
                    inquiryTarget.vendor,
                    pkgTitle,
                    Number(budgetText) || inquiryTarget.vendor.minPrice,
                    notes
                  );
                  setInquiryTarget(null);
                }}
              >
                Send inquiry
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function LegendDot({ color, label, ring }: { color: string; label: string; ring?: boolean }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
      <span
        style={{
          width: ring ? 9 : 7,
          height: ring ? 9 : 7,
          borderRadius: '50%',
          background: color,
          boxShadow: ring ? '0 0 0 2px rgba(227, 192, 123, 0.45)' : undefined
        }}
      />
      {label}
    </span>
  );
}
