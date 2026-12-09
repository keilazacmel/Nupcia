import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BadgeCheck,
  Check,
  Compass,
  Crosshair,
  Expand,
  ExternalLink,
  Eye,
  KeyRound,
  Landmark,
  Layers,
  LocateFixed,
  MapPin,
  Maximize2,
  Minimize2,
  Minus,
  Navigation,
  Plus,
  Search,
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
  GoogleMapsDirectionsRenderer,
  GoogleMapsDirectionsService,
  GoogleMapsInfoWindowInstance,
  GoogleMapsLatLngLiteral,
  GoogleMapsMapInstance,
  GoogleMapsMarkerInstance,
  GoogleMapsNamespace,
  GoogleMapsOverlayLayerInstance,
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

interface LabelBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface PlacedPinLabel {
  id: string;
  text: string;
  x: number;
  y: number;
  anchor: 'middle' | 'start' | 'end';
  box: LabelBox;
}

function boxesOverlap(a: LabelBox, b: LabelBox, pad = 4): boolean {
  return !(
    a.x2 + pad < b.x1 ||
    a.x1 - pad > b.x2 ||
    a.y2 + pad < b.y1 ||
    a.y1 - pad > b.y2
  );
}

function insideCanvas(box: LabelBox, w: number, h: number): boolean {
  return box.x1 >= 8 && box.x2 <= w - 8 && box.y1 >= 8 && box.y2 <= h - 8;
}

function candidateLabelPositions(
  px: number,
  py: number,
  radius: number,
  textWidth: number,
  textHeight: number,
  preferTop: boolean
): Array<{ x: number; y: number; anchor: 'middle' | 'start' | 'end'; box: LabelBox }> {
  const halfW = textWidth / 2;
  const top = {
    x: px,
    y: py - radius - 7,
    anchor: 'middle' as const,
    box: {
      x1: px - halfW,
      y1: py - radius - 7 - textHeight + 2,
      x2: px + halfW,
      y2: py - radius - 3
    }
  };
  const bottom = {
    x: px,
    y: py + radius + 13,
    anchor: 'middle' as const,
    box: {
      x1: px - halfW,
      y1: py + radius + 13 - textHeight + 2,
      x2: px + halfW,
      y2: py + radius + 17
    }
  };
  const right = {
    x: px + radius + 6,
    y: py + 4,
    anchor: 'start' as const,
    box: {
      x1: px + radius + 4,
      y1: py - textHeight / 2 - 1,
      x2: px + radius + 8 + textWidth,
      y2: py + textHeight / 2 + 2
    }
  };
  const left = {
    x: px - radius - 6,
    y: py + 4,
    anchor: 'end' as const,
    box: {
      x1: px - radius - 8 - textWidth,
      y1: py - textHeight / 2 - 1,
      x2: px - radius - 4,
      y2: py + textHeight / 2 + 2
    }
  };
  return preferTop ? [top, bottom, right, left] : [bottom, top, right, left];
}

interface ActiveRouteState {
  originName: string;
  origin: GoogleMapsLatLngLiteral;
  destinationName: string;
  destination: GoogleMapsLatLngLiteral;
  distanceText: string;
  durationText: string;
  isLiveGoogle: boolean;
}

interface MapSearchResult {
  id: string;
  kind: 'temple' | 'venue' | 'city';
  title: string;
  subtitle: string;
  lat: number;
  lng: number;
  temple?: ScoredTemple;
  vendor?: ScoredVendor;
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

function estimateDrivingStats(
  a: GoogleMapsLatLngLiteral,
  b: GoogleMapsLatLngLiteral
): { distanceText: string; durationText: string } {
  const straightMiles = GeoMatchEngine.distanceKm(a.lat, a.lng, b.lat, b.lng) * 0.621371;
  const roadMiles = Math.max(0.4, straightMiles * 1.24);
  const mins = Math.max(3, Math.round((roadMiles / 36) * 60));
  return {
    distanceText: `${roadMiles.toFixed(1)} mi`,
    durationText: `~${mins} min drive`
  };
}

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

  const maxVisible = zoom <= 9 ? 3 : zoom === 10 ? 5 : zoom === 11 ? 7 : 24;
  const minSepDeg = zoom <= 9 ? 0.075 : zoom === 10 ? 0.04 : zoom === 11 ? 0.022 : 0.004;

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
  const [hoveredPinId, setHoveredPinId] = useState<string | null>(null);
  const [inquiryTarget, setInquiryTarget] = useState<ScoredVendor | null>(null);

  // Google Maps interactive controls state
  const [apiKey, setApiKey] = useState<string>(getGoogleMapsApiKey);
  const [fallbackView, setFallbackView] = useState<'interactive' | 'embed'>('interactive');
  const [mapLayer, setMapLayer] = useState<MapLayerType>('roadmap');
  const [layersOpen, setLayersOpen] = useState(false);
  const [showTemplesLayer, setShowTemplesLayer] = useState(true);
  const [showRadiusRings, setShowRadiusRings] = useState(true);
  const [showTrafficLayer, setShowTrafficLayer] = useState(false);
  const [showTransitLayer, setShowTransitLayer] = useState(false);
  const [isExpandedMap, setIsExpandedMap] = useState(false);
  const [streetViewActive, setStreetViewActive] = useState(false);
  const [userGps, setUserGps] = useState<GoogleMapsLatLngLiteral | null>(null);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'locating' | 'error'>('idle');
  const [activeRoute, setActiveRoute] = useState<ActiveRouteState | null>(null);

  // Floating Google-style search bar state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const [keyDraft, setKeyDraft] = useState('');
  const [mapStatus, setMapStatus] = useState<'fallback' | 'loading' | 'ready' | 'error'>(
    () => (getGoogleMapsApiKey() ? 'loading' : 'fallback')
  );
  const [mapError, setMapError] = useState<string | null>(null);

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
  const trafficLayerRef = useRef<GoogleMapsOverlayLayerInstance | null>(null);
  const transitLayerRef = useRef<GoogleMapsOverlayLayerInstance | null>(null);
  const directionsServiceRef = useRef<GoogleMapsDirectionsService | null>(null);
  const directionsRendererRef = useRef<GoogleMapsDirectionsRenderer | null>(null);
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

  // Floating Search Bar Matches (LDS Temples + Venues/Vendors + Utah Cities)
  const searchResults = useMemo<MapSearchResult[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];

    const templeMatches: MapSearchResult[] = scoredTemples
      .filter(
        (st) =>
          st.temple.name.toLowerCase().includes(q) ||
          st.temple.city.toLowerCase().includes(q) ||
          st.temple.region.toLowerCase().includes(q) ||
          'temple'.includes(q)
      )
      .map((st) => ({
        id: st.temple.id,
        kind: 'temple',
        title: st.temple.name,
        subtitle: `LDS Temple · ${st.temple.city}`,
        lat: st.temple.lat,
        lng: st.temple.lng,
        temple: st
      }));

    const vendorMatches: MapSearchResult[] = scoredVendors
      .filter(
        (sv) =>
          sv.vendor.businessName.toLowerCase().includes(q) ||
          sv.vendor.city.toLowerCase().includes(q) ||
          sv.vendor.category.toLowerCase().includes(q)
      )
      .map((sv) => ({
        id: sv.vendor.id,
        kind: 'venue',
        title: sv.vendor.businessName,
        subtitle: `${sv.vendor.category} · ${sv.vendor.city}`,
        lat: sv.vendor.lat,
        lng: sv.vendor.lng,
        vendor: sv
      }));

    const cityMatches: MapSearchResult[] = DefaultWeddingCatalog.CITIES.filter((c) =>
      c.name.toLowerCase().includes(q)
    ).map((c) => ({
      id: `city_${c.name}`,
      kind: 'city',
      title: c.name,
      subtitle: 'Utah County city',
      lat: c.lat,
      lng: c.lng
    }));

    return [...templeMatches, ...vendorMatches, ...cityMatches].slice(0, 6);
  }, [searchQuery, scoredTemples, scoredVendors]);

  // Canvas dimensions & exact geo bounds
  const canvasW = 840;
  const canvasH = isExpandedMap ? 520 : 390;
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
  }, [canvasCenter, canvasScale, canvasH]);

  const activeBounds = mapStatus === 'ready' ? liveBounds : canvasBounds;
  const activeZoom = mapStatus === 'ready' ? liveZoom : Math.round(canvasZoom);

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

  // Closest reception venues to the selected LDS Temple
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

  // Closest LDS Temple to the selected Venue/Vendor
  const closestTempleForVendor = useMemo(() => {
    if (!selectedVendor) return null;
    const sorted = [...scoredTemples].sort(
      (a, b) =>
        GeoMatchEngine.distanceKm(
          selectedVendor.vendor.lat,
          selectedVendor.vendor.lng,
          a.temple.lat,
          a.temple.lng
        ) -
        GeoMatchEngine.distanceKm(
          selectedVendor.vendor.lat,
          selectedVendor.vendor.lng,
          b.temple.lat,
          b.temple.lng
        )
    );
    return sorted[0] ?? null;
  }, [selectedVendor, scoredTemples]);

  useEffect(() => {
    if (selectedCategory !== 'All') {
      setCatalogMode('vendors');
    }
  }, [selectedCategory]);

  // Close expanded map on Escape
  useEffect(() => {
    if (!isExpandedMap) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsExpandedMap(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isExpandedMap]);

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

  // Calculate Temple → Venue Route (Google Directions API when active, smart road estimate otherwise)
  const plotTempleToVenueRoute = useCallback(
    (temple: UtahTemple, venue: VendorProfile) => {
      onExploreInteraction();
      const origin = { lat: temple.lat, lng: temple.lng };
      const destination = { lat: venue.lat, lng: venue.lng };
      const est = estimateDrivingStats(origin, destination);

      // Center interactive canvas neatly between Temple & Venue
      setCanvasCenter({
        lat: (origin.lat + destination.lat) / 2,
        lng: (origin.lng + destination.lng) / 2
      });
      setCanvasZoom(11);

      if (
        mapStatus === 'ready' &&
        directionsServiceRef.current &&
        directionsRendererRef.current &&
        mapInstanceRef.current
      ) {
        directionsServiceRef.current.route(
          { origin, destination, travelMode: 'DRIVING' },
          (result, status) => {
            if (status === 'OK' && result && result.routes[0]?.legs[0]) {
              const leg = result.routes[0].legs[0];
              directionsRendererRef.current?.setMap(mapInstanceRef.current);
              directionsRendererRef.current?.setDirections(result);
              setActiveRoute({
                originName: shortTempleLabel(temple.name),
                origin,
                destinationName: venue.businessName,
                destination,
                distanceText: leg.distance?.text ?? est.distanceText,
                durationText: leg.duration?.text ? `${leg.duration.text} drive` : est.durationText,
                isLiveGoogle: true
              });
            } else {
              directionsRendererRef.current?.setMap(null);
              setActiveRoute({
                originName: shortTempleLabel(temple.name),
                origin,
                destinationName: venue.businessName,
                destination,
                distanceText: est.distanceText,
                durationText: est.durationText,
                isLiveGoogle: false
              });
            }
          }
        );
      } else {
        setActiveRoute({
          originName: shortTempleLabel(temple.name),
          origin,
          destinationName: venue.businessName,
          destination,
          distanceText: est.distanceText,
          durationText: est.durationText,
          isLiveGoogle: false
        });
      }
    },
    [mapStatus, onExploreInteraction]
  );

  const clearRoute = useCallback(() => {
    setActiveRoute(null);
    directionsRendererRef.current?.setMap(null);
  }, []);

  // Open Street View Panorama inside Google Maps JS API (or external Google Street View fallback)
  const openStreetViewAt = useCallback(
    (lat: number, lng: number) => {
      onExploreInteraction();
      if (mapStatus === 'ready' && mapInstanceRef.current) {
        const pano = mapInstanceRef.current.getStreetView();
        pano.setPosition({ lat, lng });
        pano.setPov({ heading: 34, pitch: 5 });
        pano.setVisible(true);
        setStreetViewActive(true);
      } else {
        window.open(
          `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}`,
          '_blank',
          'noopener,noreferrer'
        );
      }
    },
    [mapStatus, onExploreInteraction]
  );

  const exitStreetView = useCallback(() => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.getStreetView().setVisible(false);
    }
    setStreetViewActive(false);
  }, []);

  // "My Location" GPS button
  const locateUserGps = useCallback(() => {
    if (!navigator.geolocation) {
      setGpsStatus('error');
      return;
    }
    setGpsStatus('locating');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserGps(coords);
        setGpsStatus('idle');
        setCanvasCenter(coords);
        setCanvasZoom(11.6);
        if (mapStatus === 'ready' && mapInstanceRef.current) {
          mapInstanceRef.current.panTo(coords);
          mapInstanceRef.current.setZoom(12);
        }
      },
      () => {
        setGpsStatus('error');
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  }, [mapStatus]);

  const buildVendorInfoNode = useCallback(
    (sv: ScoredVendor) => {
      const root = document.createElement('div');
      root.style.fontFamily = 'Plus Jakarta Sans, sans-serif';
      root.style.color = '#23191B';
      root.style.maxWidth = '235px';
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

      const actions = document.createElement('div');
      actions.style.display = 'flex';
      actions.style.gap = '6px';
      actions.style.marginTop = '8px';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = 'Inquire';
      btn.style.flex = '1';
      btn.style.padding = '6px 8px';
      btn.style.borderRadius = '8px';
      btn.style.border = 'none';
      btn.style.background = '#7B2D3B';
      btn.style.color = '#FFFBF8';
      btn.style.fontWeight = '600';
      btn.style.fontSize = '11.5px';
      btn.style.cursor = 'pointer';
      btn.onclick = () => openInquiry(sv);
      actions.appendChild(btn);

      const svBtn = document.createElement('button');
      svBtn.type = 'button';
      svBtn.textContent = 'Street View';
      svBtn.style.padding = '6px 8px';
      svBtn.style.borderRadius = '8px';
      svBtn.style.border = '1px solid #D6C8BC';
      svBtn.style.background = '#FFFDF9';
      svBtn.style.color = '#23191B';
      svBtn.style.fontWeight = '600';
      svBtn.style.fontSize = '11.5px';
      svBtn.style.cursor = 'pointer';
      svBtn.onclick = () => openStreetViewAt(sv.vendor.lat, sv.vendor.lng);
      actions.appendChild(svBtn);

      root.appendChild(actions);
      return root;
    },
    [openInquiry, openStreetViewAt]
  );

  const buildTempleInfoNode = useCallback(
    (st: ScoredTemple) => {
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

      const svBtn = document.createElement('button');
      svBtn.type = 'button';
      svBtn.textContent = 'Open Street View';
      svBtn.style.marginTop = '8px';
      svBtn.style.width = '100%';
      svBtn.style.padding = '6px 8px';
      svBtn.style.borderRadius = '8px';
      svBtn.style.border = 'none';
      svBtn.style.background = '#9C762F';
      svBtn.style.color = '#FFFDF9';
      svBtn.style.fontWeight = '600';
      svBtn.style.fontSize = '11.5px';
      svBtn.style.cursor = 'pointer';
      svBtn.onclick = () => openStreetViewAt(st.temple.lat, st.temple.lng);
      root.appendChild(svBtn);

      return root;
    },
    [openStreetViewAt]
  );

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
          streetViewControl: true,
          fullscreenControl: false,
          zoomControl: true
        });

        mapInstanceRef.current = map;
        infoWindowRef.current = new google.maps.InfoWindow();
        trafficLayerRef.current = new google.maps.TrafficLayer();
        transitLayerRef.current = new google.maps.TransitLayer();
        directionsServiceRef.current = new google.maps.DirectionsService();
        directionsRendererRef.current = new google.maps.DirectionsRenderer({
          suppressMarkers: true,
          polylineOptions: {
            strokeColor: '#7B2D3B',
            strokeOpacity: 0.9,
            strokeWeight: 4
          }
        });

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

  // Sync map layer (Map / Satellite / Hybrid / Terrain) and Light/Dark styles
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

  // Sync Traffic & Transit Google Maps layers
  useEffect(() => {
    if (mapStatus !== 'ready' || !mapInstanceRef.current) return;
    trafficLayerRef.current?.setMap(showTrafficLayer ? mapInstanceRef.current : null);
  }, [showTrafficLayer, mapStatus]);

  useEffect(() => {
    if (mapStatus !== 'ready' || !mapInstanceRef.current) return;
    transitLayerRef.current?.setMap(showTransitLayer ? mapInstanceRef.current : null);
  }, [showTransitLayer, mapStatus]);

  // Render Highlighted LDS Temples, Uncluttered Viewport Venues, Radius Rings, and User GPS Dot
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

    // Optional User GPS blue dot
    if (userGps) {
      const gpsMarker = new google.maps.Marker({
        map,
        position: userGps,
        title: 'Your current location',
        zIndex: 160,
        icon: {
          url: buildPinSvgDataUrl('#2563EB', '#60A5FA', 30),
          scaledSize: new google.maps.Size(30, 30),
          anchor: new google.maps.Point(15, 15)
        }
      });
      markersRef.current.push(gpsMarker);
    }

    // 1. Highlighted LDS Temples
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

    // 2. Uncluttered Viewport-Aware Venues & Vendors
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
    userGps,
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

  const handlePickSearchResult = (res: MapSearchResult) => {
    setSearchQuery(res.title);
    setSearchFocused(false);
    if (res.temple) {
      setCatalogMode('temples');
      handleSelectTempleCard(res.temple);
    } else if (res.vendor) {
      setCatalogMode('vendors');
      handleSelectVendorCard(res.vendor);
    } else {
      setCanvasCenter({ lat: res.lat, lng: res.lng });
      setCanvasZoom(11.4);
      if (mapStatus === 'ready' && mapInstanceRef.current) {
        mapInstanceRef.current.panTo({ lat: res.lat, lng: res.lng });
        mapInstanceRef.current.setZoom(12);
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

  // Interactive fallback canvas projection & drag-to-pan
  const toXY = useCallback(
    (lat: number, lng: number): [number, number] => [
      canvasW / 2 + (lng - canvasCenter.lng) * canvasScale,
      canvasH / 2 - (lat - canvasCenter.lat) * canvasScale
    ],
    [canvasW, canvasH, canvasCenter.lng, canvasCenter.lat, canvasScale]
  );

  // Collision-free 2D label placement with UI safe zones (avoids search bar & overlapping pins)
  const { templeLabels, vendorLabels } = useMemo(() => {
    const occupied: LabelBox[] = [
      // Top-left floating search bar safe zone
      { x1: 0, y1: 0, x2: 332, y2: 64 },
      // Top-right camera controls safe zone
      { x1: canvasW - 60, y1: 0, x2: canvasW, y2: 240 },
      // Bottom-left legend & route bar safe zone
      { x1: 0, y1: canvasH - (activeRoute ? 100 : 54), x2: 350, y2: canvasH },
      // Bottom-right layers button safe zone
      { x1: canvasW - 130, y1: canvasH - 54, x2: canvasW, y2: canvasH }
    ];

    const tMap = new Map<string, PlacedPinLabel>();
    const vMap = new Map<string, PlacedPinLabel>();

    const place = (
      id: string,
      text: string,
      px: number,
      py: number,
      pinRadius: number,
      preferTop: boolean,
      forceShow: boolean,
      target: Map<string, PlacedPinLabel>
    ) => {
      if (px < 10 || px > canvasW - 10 || py < 10 || py > canvasH - 10) return;
      const textWidth = Math.max(46, text.length * 6.4 + 12);
      const textHeight = 16;
      const candidates = candidateLabelPositions(
        px,
        py,
        pinRadius,
        textWidth,
        textHeight,
        preferTop
      );

      for (const cand of candidates) {
        if (!insideCanvas(cand.box, canvasW, canvasH)) continue;
        if (!occupied.some((ob) => boxesOverlap(cand.box, ob, 3))) {
          occupied.push(cand.box);
          target.set(id, { id, text, x: cand.x, y: cand.y, anchor: cand.anchor, box: cand.box });
          return;
        }
      }

      if (forceShow) {
        const fallback = candidates.find((c) => insideCanvas(c.box, canvasW, canvasH)) ?? candidates[0];
        occupied.push(fallback.box);
        target.set(id, {
          id,
          text,
          x: fallback.x,
          y: fallback.y,
          anchor: fallback.anchor,
          box: fallback.box
        });
      }
    };

    // Reserve Temple pin circles first so venue labels never sit over temple medallions
    if (showTemplesLayer) {
      scoredTemples.forEach((st) => {
        const [tx, ty] = toXY(st.temple.lat, st.temple.lng);
        if (tx >= -20 && tx <= canvasW + 20 && ty >= -20 && ty <= canvasH + 20) {
          occupied.push({ x1: tx - 14, y1: ty - 14, x2: tx + 14, y2: ty + 14 });
        }
      });

      // Place hovered/selected temple label first, then remaining LDS temples
      const orderedTemples = [...scoredTemples].sort((a, b) => {
        const aTop =
          a.temple.id === hoveredPinId || a.temple.id === selectedTemple?.temple.id ? 1 : 0;
        const bTop =
          b.temple.id === hoveredPinId || b.temple.id === selectedTemple?.temple.id ? 1 : 0;
        return bTop - aTop;
      });

      orderedTemples.forEach((st) => {
        const [tx, ty] = toXY(st.temple.lat, st.temple.lng);
        const isFocus =
          st.temple.id === hoveredPinId || st.temple.id === selectedTemple?.temple.id;
        place(
          st.temple.id,
          shortTempleLabel(st.temple.name),
          tx,
          ty,
          isFocus ? 17 : 14,
          true,
          isFocus,
          tMap
        );
      });
    }

    // Place venue/vendor labels (selected/hovered first, then verified, avoiding all collisions)
    const orderedVendors = [...visibleMapVendors].sort((a, b) => {
      const aFocus =
        a.vendor.id === hoveredPinId || a.vendor.id === selectedVendor?.vendor.id ? 1 : 0;
      const bFocus =
        b.vendor.id === hoveredPinId || b.vendor.id === selectedVendor?.vendor.id ? 1 : 0;
      if (aFocus !== bFocus) return bFocus - aFocus;
      return (b.vendor.verified ? 1 : 0) - (a.vendor.verified ? 1 : 0);
    });

    orderedVendors.forEach((sv) => {
      const [vx, vy] = toXY(sv.vendor.lat, sv.vendor.lng);
      const isFocus =
        sv.vendor.id === hoveredPinId || sv.vendor.id === selectedVendor?.vendor.id;
      if (!isFocus && canvasZoom < 10.6) return;
      const shortName = sv.vendor.businessName.split(' ').slice(0, 2).join(' ');
      place(sv.vendor.id, shortName, vx, vy, isFocus ? 12 : 9, false, isFocus, vMap);
    });

    return { templeLabels: tMap, vendorLabels: vMap };
  }, [
    canvasW,
    canvasH,
    activeRoute,
    showTemplesLayer,
    scoredTemples,
    visibleMapVendors,
    hoveredPinId,
    selectedTemple?.temple.id,
    selectedVendor?.vendor.id,
    canvasZoom,
    toXY
  ]);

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
  const externalPlaceUrl = `https://www.google.com/maps/search/?api=1&query=${activeLat},${activeLng}`;
  const externalRouteUrl = activeRoute
    ? `https://www.google.com/maps/dir/?api=1&origin=${activeRoute.origin.lat},${activeRoute.origin.lng}&destination=${activeRoute.destination.lat},${activeRoute.destination.lng}&travelmode=driving`
    : externalPlaceUrl;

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
              Search temples &amp; venues, check drive routes, Street View, and map layers.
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

      {/* Map Viewport (Supports Fullscreen Expansion) */}
      <div
        style={{
          position: isExpandedMap ? 'fixed' : 'relative',
          inset: isExpandedMap ? 16 : undefined,
          zIndex: isExpandedMap ? 70 : undefined,
          height: isExpandedMap ? 'calc(100vh - 32px)' : 400,
          borderRadius: 20,
          overflow: 'hidden',
          border: '1px solid var(--outline)',
          background: usingInteractiveCanvas ? canvasTheme.bg : 'var(--surface-variant)',
          boxShadow: isExpandedMap ? 'var(--shadow-lg)' : 'var(--shadow-md)'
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

        {/* 2. Interactive Drag-to-Pan & Zoom Canvas */}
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
              Array.from({ length: 10 }).map((_, i) => (
                <line
                  key={`gy-${i}`}
                  x1={0}
                  y1={i * 52}
                  x2={canvasW}
                  y2={i * 52}
                  stroke={canvasTheme.grid}
                  strokeOpacity={canvasTheme.gridOpacity}
                  strokeWidth="1"
                />
              ))}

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
                        mapLayer === 'terrain'
                          ? '0 1px 2px rgba(255,255,255,0.75)'
                          : '0 1px 3px rgba(0,0,0,0.85)'
                    }}
                  >
                    {city.name}
                  </text>
                );
              })}

            {/* Active Temple → Venue Route Arc */}
            {activeRoute &&
              (() => {
                const [x1, y1] = toXY(activeRoute.origin.lat, activeRoute.origin.lng);
                const [x2, y2] = toXY(activeRoute.destination.lat, activeRoute.destination.lng);
                const mx = (x1 + x2) / 2;
                const my = (y1 + y2) / 2 - 26;
                return (
                  <g>
                    <path
                      d={`M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`}
                      fill="none"
                      stroke="#FF6B7A"
                      strokeWidth="3.2"
                      strokeDasharray="8 5"
                      strokeLinecap="round"
                    />
                  </g>
                );
              })()}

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

            {/* User GPS Blue Dot */}
            {userGps &&
              (() => {
                const [gx, gy] = toXY(userGps.lat, userGps.lng);
                return (
                  <g>
                    <circle cx={gx} cy={gy} r={16} fill="#60A5FA" fillOpacity="0.3" />
                    <circle cx={gx} cy={gy} r={7.5} fill="#FFFFFF" />
                    <circle cx={gx} cy={gy} r={5} fill="#2563EB" />
                  </g>
                );
              })()}

            {/* Uncluttered Viewport-Aware Venue Pins */}
            {visibleMapVendors.map((sv) => {
              const [vx, vy] = toXY(sv.vendor.lat, sv.vendor.lng);
              const isSelected = selectedVendor?.vendor.id === sv.vendor.id;
              const isHovered = hoveredPinId === sv.vendor.id;
              const pinColor = sv.withinCategoryBudget ? '#34D399' : '#F6C667';
              const placed = vendorLabels.get(sv.vendor.id);
              return (
                <g
                  key={sv.vendor.id}
                  onPointerDown={(e) => e.stopPropagation()}
                  onMouseEnter={() => setHoveredPinId(sv.vendor.id)}
                  onMouseLeave={() => setHoveredPinId((prev) => (prev === sv.vendor.id ? null : prev))}
                  onClick={() => handleSelectVendorCard(sv)}
                  style={{ cursor: 'pointer' }}
                >
                  {(isSelected || isHovered) && (
                    <circle cx={vx} cy={vy} r={21} fill={pinColor} fillOpacity="0.28" />
                  )}
                  <circle cx={vx} cy={vy} r={isSelected ? 11 : 8.5} fill="#142530" />
                  <circle cx={vx} cy={vy} r={isSelected ? 9.2 : 7} fill="#FFFDF9" />
                  <circle cx={vx} cy={vy} r={isSelected ? 6.8 : 5} fill={pinColor} />
                  {placed && (
                    <g style={{ pointerEvents: 'none' }}>
                      <rect
                        x={placed.box.x1}
                        y={placed.box.y1}
                        width={placed.box.x2 - placed.box.x1}
                        height={placed.box.y2 - placed.box.y1}
                        rx={5}
                        fill={mapLayer === 'terrain' ? 'rgba(255,253,249,0.88)' : 'rgba(17,32,41,0.82)'}
                      />
                      <text
                        x={placed.x}
                        y={placed.y}
                        textAnchor={placed.anchor}
                        fill={mapLayer === 'terrain' ? '#23191B' : '#F3F7FA'}
                        fontSize="10.2"
                        fontWeight="600"
                      >
                        {placed.text}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Highlighted LDS Temple Spire Medallions */}
            {showTemplesLayer &&
              scoredTemples.map((st) => {
                const [tx, ty] = toXY(st.temple.lat, st.temple.lng);
                if (tx < -40 || tx > canvasW + 40 || ty < -40 || ty > canvasH + 40) return null;
                const isSelected = selectedTemple?.temple.id === st.temple.id;
                const isHovered = hoveredPinId === st.temple.id;
                const r = isSelected ? 16 : 13;
                const placed = templeLabels.get(st.temple.id);
                return (
                  <g
                    key={st.temple.id}
                    onPointerDown={(e) => e.stopPropagation()}
                    onMouseEnter={() => setHoveredPinId(st.temple.id)}
                    onMouseLeave={() => setHoveredPinId((prev) => (prev === st.temple.id ? null : prev))}
                    onClick={() => handleSelectTempleCard(st)}
                    style={{ cursor: 'pointer' }}
                  >
                    <circle
                      cx={tx}
                      cy={ty}
                      r={isSelected || isHovered ? 26 : 20}
                      fill="#E3C07B"
                      fillOpacity={isSelected || isHovered ? 0.36 : 0.2}
                    />
                    <circle
                      cx={tx}
                      cy={ty}
                      r={r}
                      fill="#FFFBF2"
                      stroke="#C59B43"
                      strokeWidth={isSelected ? 2.6 : 2}
                    />
                    <path
                      d={`M ${tx} ${ty - 8.5} L ${tx + 2.2} ${ty - 3} L ${tx + 4.4} ${ty - 3} L ${tx + 4.4} ${ty + 6.5} L ${tx - 4.4} ${ty + 6.5} L ${tx - 4.4} ${ty - 3} L ${tx - 2.2} ${ty - 3} Z`}
                      fill="#9C762F"
                    />
                    <rect x={tx - 1.2} y={ty + 2} width={2.4} height={4.5} rx={0.8} fill="#FFFBF2" />
                    {placed && (
                      <g style={{ pointerEvents: 'none' }}>
                        <rect
                          x={placed.box.x1}
                          y={placed.box.y1}
                          width={placed.box.x2 - placed.box.x1}
                          height={placed.box.y2 - placed.box.y1}
                          rx={6}
                          fill={mapLayer === 'terrain' ? 'rgba(255,251,242,0.92)' : 'rgba(20,31,38,0.88)'}
                          stroke="rgba(227,192,123,0.45)"
                          strokeWidth="0.9"
                        />
                        <text
                          x={placed.x}
                          y={placed.y}
                          textAnchor={placed.anchor}
                          fill={canvasTheme.templeLabelFill}
                          fontSize={isSelected ? '11' : '10.2'}
                          fontWeight="700"
                        >
                          {placed.text}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
          </svg>
        )}

        {/* 3. Real Google Maps Embed Option */}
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

        {/* Top-Left Google-Maps-Style Floating Search Bar */}
        {!streetViewActive && (
          <div
            style={{
              position: 'absolute',
              top: 10,
              left: 10,
              width: 'min(290px, calc(100% - 70px))',
              zIndex: 14
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 7,
                background: 'var(--surface)',
                color: 'var(--text)',
                border: '1px solid var(--outline)',
                borderRadius: 12,
                padding: '6px 10px',
                boxShadow: 'var(--shadow-md)'
              }}
            >
              <Search size={14} color="var(--text-muted)" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 160)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search temples, venues, cities…"
                style={{
                  border: 'none',
                  outline: 'none',
                  background: 'transparent',
                  fontSize: 12.5,
                  width: '100%'
                }}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="icon-btn icon-btn-sm"
                  style={{ width: 20, height: 20 }}
                  aria-label="Clear search"
                  onClick={() => setSearchQuery('')}
                >
                  <X size={13} />
                </button>
              )}
            </div>

            {searchFocused && searchResults.length > 0 && (
              <div
                style={{
                  marginTop: 4,
                  background: 'var(--surface)',
                  color: 'var(--text)',
                  border: '1px solid var(--outline)',
                  borderRadius: 12,
                  boxShadow: 'var(--shadow-lg)',
                  overflow: 'hidden'
                }}
              >
                {searchResults.map((res) => (
                  <button
                    key={res.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handlePickSearchResult(res);
                    }}
                    style={{
                      width: '100%',
                      padding: '8px 11px',
                      border: 'none',
                      borderBottom: '1px solid var(--outline-variant)',
                      background: 'transparent',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      cursor: 'pointer',
                      textAlign: 'left'
                    }}
                  >
                    {res.kind === 'temple' ? (
                      <Landmark size={14} color="var(--tertiary)" />
                    ) : (
                      <MapPin size={14} color="var(--primary)" />
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 12.5, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {res.title}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{res.subtitle}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Exit Street View Button */}
        {streetViewActive && (
          <button
            type="button"
            className="btn btn-primary btn-xs"
            onClick={exitStreetView}
            style={{ position: 'absolute', top: 12, left: 12, zIndex: 18 }}
          >
            <X size={13} /> Exit Street View
          </button>
        )}

        {/* Bottom-Left: Active Route Banner OR Legend & Viewport Status */}
        {!streetViewActive && (mapStatus === 'ready' || usingInteractiveCanvas) && (
          <div
            style={{
              position: 'absolute',
              bottom: 10,
              left: 10,
              zIndex: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              maxWidth: 'calc(100% - 140px)'
            }}
          >
            {activeRoute && (
              <div
                style={{
                  background: 'var(--surface)',
                  color: 'var(--text)',
                  border: '1px solid var(--primary)',
                  borderRadius: 12,
                  padding: '7px 11px',
                  boxShadow: 'var(--shadow-md)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  flexWrap: 'wrap',
                  fontSize: 12
                }}
              >
                <Navigation size={13} color="var(--primary)" />
                <span>
                  <strong>{activeRoute.originName}</strong> →{' '}
                  <strong>{activeRoute.destinationName}</strong> · {activeRoute.distanceText} (
                  {activeRoute.durationText})
                </span>
                <a
                  href={externalRouteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary btn-xs"
                  style={{ textDecoration: 'none' }}
                >
                  Directions <ExternalLink size={11} />
                </a>
                <button
                  type="button"
                  className="icon-btn icon-btn-sm"
                  style={{ width: 22, height: 22 }}
                  aria-label="Clear route"
                  onClick={clearRoute}
                >
                  <X size={13} />
                </button>
              </div>
            )}

            <div
              style={{
                background: 'var(--map-scrim)',
                color: 'var(--map-text)',
                padding: '5px 11px',
                borderRadius: 10,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 10,
                fontSize: 11,
                fontWeight: 600,
                flexWrap: 'wrap',
                alignSelf: 'flex-start'
              }}
            >
              <LegendDot color="#E3C07B" label="Temple" ring />
              <LegendDot color="#34D399" label="Venue" />
              <span style={{ opacity: 0.7 }}>|</span>
              <span>
                {visibleMapVendors.length} in view
                {hiddenByDensity > 0
                  ? ` (+${hiddenByDensity} on zoom)`
                  : inViewportCount === 0
                    ? ' · Pan to Utah County'
                    : ''}
              </span>
            </div>
          </div>
        )}

        {/* API Auth Error Pill */}
        {mapStatus === 'error' && mapError && (
          <div
            style={{
              position: 'absolute',
              top: 52,
              left: 10,
              right: 54,
              background: 'var(--error-container)',
              color: 'var(--on-error-container)',
              padding: '7px 12px',
              borderRadius: 10,
              fontSize: 12,
              fontWeight: 600,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
              zIndex: 13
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

        {/* Top-Right Google-Maps-Style Control Stack */}
        {!streetViewActive && (
          <div
            style={{
              position: 'absolute',
              top: 10,
              right: 10,
              zIndex: 12,
              display: 'flex',
              flexDirection: 'column',
              gap: 5
            }}
          >
            <button
              type="button"
              className="icon-btn icon-btn-sm"
              style={{ background: 'var(--map-scrim)', color: '#F8F4EF' }}
              onClick={() => setIsExpandedMap((v) => !v)}
              title={isExpandedMap ? 'Exit fullscreen' : 'Expand map'}
              aria-label={isExpandedMap ? 'Exit fullscreen' : 'Expand map'}
            >
              {isExpandedMap ? <Minimize2 size={14} /> : <Expand size={14} />}
            </button>
            {(mapStatus === 'ready' || usingInteractiveCanvas) && (
              <>
                <button
                  type="button"
                  className="icon-btn icon-btn-sm"
                  style={{
                    background: 'var(--map-scrim)',
                    color: gpsStatus === 'locating' ? '#60A5FA' : '#F8F4EF'
                  }}
                  onClick={locateUserGps}
                  title={gpsStatus === 'error' ? 'Location permission denied' : 'My location (GPS)'}
                  aria-label="My location"
                >
                  <LocateFixed size={14} />
                </button>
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
                {usingInteractiveCanvas && (
                  <>
                    <button
                      type="button"
                      className="icon-btn icon-btn-sm"
                      style={{ background: 'var(--map-scrim)', color: '#F8F4EF' }}
                      onClick={() => setCanvasZoom((z) => Math.min(13.2, +(z + 0.6).toFixed(2)))}
                      title="Zoom in"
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
              </>
            )}
          </div>
        )}

        {/* Bottom-Right Map Layers Switcher */}
        {!streetViewActive && (
          <div
            style={{
              position: 'absolute',
              bottom: 10,
              right: mapStatus === 'ready' ? 56 : 10,
              zIndex: 14,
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
                      <>
                        <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                          <span>Live traffic</span>
                          <input
                            type="checkbox"
                            checked={showTrafficLayer}
                            onChange={(e) => setShowTrafficLayer(e.target.checked)}
                            style={{ width: 15, height: 15, accentColor: 'var(--primary)' }}
                          />
                        </label>
                        <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}>
                          <span>Transit</span>
                          <input
                            type="checkbox"
                            checked={showTransitLayer}
                            onChange={(e) => setShowTransitLayer(e.target.checked)}
                            style={{ width: 15, height: 15, accentColor: 'var(--primary)' }}
                          />
                        </label>
                      </>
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
        )}
      </div>

      {/* Selected LDS Temple Detail Panel (Route to nearby Venues + Street View) */}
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

            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-tonal btn-xs"
                onClick={() => openStreetViewAt(selectedTemple.temple.lat, selectedTemple.temple.lng)}
              >
                <Eye size={12} /> Street View
              </button>
              <a
                href={externalPlaceUrl}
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
                Route to venue:
              </span>
              {nearbyVenuesForTemple.map(({ sv, milesFromTemple }) => (
                <button
                  key={sv.vendor.id}
                  type="button"
                  className="chip"
                  style={{ fontSize: 11.5, padding: '4px 10px' }}
                  onClick={() => plotTempleToVenueRoute(selectedTemple.temple, sv.vendor)}
                >
                  <Navigation size={11} /> {sv.vendor.businessName} ({milesFromTemple.toFixed(1)} mi)
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Selected Venue/Vendor Detail Panel (Route from nearest Temple + Street View + Inquire) */}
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
            {closestTempleForVendor && (
              <button
                type="button"
                className="btn btn-tonal btn-xs"
                onClick={() =>
                  plotTempleToVenueRoute(closestTempleForVendor.temple, selectedVendor.vendor)
                }
              >
                <Navigation size={12} /> Route from {shortTempleLabel(closestTempleForVendor.temple.name)}
              </button>
            )}
            <button
              type="button"
              className="btn btn-outline btn-xs"
              onClick={() => openStreetViewAt(selectedVendor.vendor.lat, selectedVendor.vendor.lng)}
            >
              <Eye size={12} /> Street View
            </button>
            <a
              href={externalPlaceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-ghost btn-xs"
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
              Connect your key to unlock live Google Maps tiles, real Directions polylines, in-map
              Street View, and Traffic/Transit overlays. In Vercel, add{' '}
              <code>VITE_GOOGLE_MAPS_API_KEY</code> under Environment Variables.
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
