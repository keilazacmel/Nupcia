import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Compass,
  Crosshair,
  ExternalLink,
  KeyRound,
  Maximize2,
  Star,
  X
} from 'lucide-react';
import { BudgetRebalancer } from '../domain/budgetRebalancer';
import { ScoredVendor } from '../domain/geoMatchEngine';
import { DefaultWeddingCatalog, ServiceRequest, VendorProfile, Wedding } from '../domain/models';
import {
  buildPinSvgDataUrl,
  getGoogleMapsApiKey,
  GoogleMapsCircleInstance,
  GoogleMapsInfoWindowInstance,
  GoogleMapsMapInstance,
  GoogleMapsMarkerInstance,
  GoogleMapsNamespace,
  loadGoogleMapsApi,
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

const FIVE_MILES_METERS = 8047;
const TWELVE_MILES_METERS = 19312;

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
  const [onlyInBudget, setOnlyInBudget] = useState(false);
  const [onlyInRadius, setOnlyInRadius] = useState(false);
  const [selectedVendor, setSelectedVendor] = useState<ScoredVendor | null>(null);
  const [inquiryTarget, setInquiryTarget] = useState<ScoredVendor | null>(null);

  const [apiKey, setApiKey] = useState<string>(getGoogleMapsApiKey);
  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const [keyDraft, setKeyDraft] = useState('');
  const [mapStatus, setMapStatus] = useState<'embed' | 'loading' | 'ready' | 'error'>(
    () => (getGoogleMapsApiKey() ? 'loading' : 'embed')
  );
  const [mapError, setMapError] = useState<string | null>(null);

  const [pkgTitle, setPkgTitle] = useState('');
  const [budgetText, setBudgetText] = useState('');
  const [notes, setNotes] = useState('');

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const gmapsRef = useRef<GoogleMapsNamespace | null>(null);
  const mapInstanceRef = useRef<GoogleMapsMapInstance | null>(null);
  const infoWindowRef = useRef<GoogleMapsInfoWindowInstance | null>(null);
  const markersRef = useRef<GoogleMapsMarkerInstance[]>([]);
  const circlesRef = useRef<GoogleMapsCircleInstance[]>([]);
  const vendorMarkerMapRef = useRef<Map<string, GoogleMapsMarkerInstance>>(new Map());

  const centerLat = wedding?.lat ?? 40.2338;
  const centerLng = wedding?.lng ?? -111.6585;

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

  const activeVendorIds = useMemo(
    () =>
      new Set(
        requests
          .filter((r) => r.status !== 'CANCELLED' && r.status !== 'REJECTED')
          .map((r) => r.vendorId)
      ),
    [requests]
  );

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

  const buildInfoWindowNode = useCallback(
    (sv: ScoredVendor) => {
      const root = document.createElement('div');
      root.style.fontFamily = 'Plus Jakarta Sans, sans-serif';
      root.style.color = '#23191B';
      root.style.minWidth = '195px';
      root.style.padding = '2px 2px 4px';

      const title = document.createElement('div');
      title.textContent = sv.vendor.businessName;
      title.style.fontWeight = '700';
      title.style.fontSize = '13.5px';
      root.appendChild(title);

      const meta = document.createElement('div');
      meta.textContent = `${sv.vendor.category} · ${sv.distanceMiles.toFixed(1)} mi · ${sv.affinityScore}% match`;
      meta.style.fontSize = '11.5px';
      meta.style.color = '#5D4D50';
      meta.style.marginTop = '2px';
      root.appendChild(meta);

      const price = document.createElement('div');
      price.textContent = `${BudgetRebalancer.formatCurrency(sv.vendor.minPrice)}–${BudgetRebalancer.formatCurrency(sv.vendor.maxPrice)}`;
      price.style.fontSize = '12px';
      price.style.fontWeight = '700';
      price.style.color = '#7B2D3B';
      price.style.marginTop = '4px';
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

  // Load Google Maps JavaScript API when an API key is configured
  useEffect(() => {
    if (!apiKey) {
      setMapStatus('embed');
      setMapError(null);
      mapInstanceRef.current = null;
      return;
    }

    let cancelled = false;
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
          center: { lat: centerLat, lng: centerLng },
          zoom: 11,
          styles: darkMode ? NUPCIA_DARK_MAP_STYLE : NUPCIA_LIGHT_MAP_STYLE,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          zoomControl: true
        });

        mapInstanceRef.current = map;
        infoWindowRef.current = new google.maps.InfoWindow();
        setMapStatus('ready');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setMapError(err instanceof Error ? err.message : 'Unable to load Google Maps API');
        setMapStatus('error');
      });

    return () => {
      cancelled = true;
      window.gm_authFailure = prevAuthFailure;
    };
  }, [apiKey, centerLat, centerLng]);

  // Sync Light Atelier / Candlelit Dark theme styles on live Google Map
  useEffect(() => {
    if (mapStatus !== 'ready' || !mapInstanceRef.current) return;
    mapInstanceRef.current.setOptions({
      styles: darkMode ? NUPCIA_DARK_MAP_STYLE : NUPCIA_LIGHT_MAP_STYLE
    });
  }, [darkMode, mapStatus]);

  // Render Venue Marker, Distance Circles, and Filtered Vendor Markers
  useEffect(() => {
    if (mapStatus !== 'ready' || !mapInstanceRef.current || !gmapsRef.current) return;

    const google = gmapsRef.current;
    const map = mapInstanceRef.current;

    markersRef.current.forEach((m) => m.setMap(null));
    circlesRef.current.forEach((c) => c.setMap(null));
    markersRef.current = [];
    circlesRef.current = [];
    vendorMarkerMapRef.current.clear();

    // 5 mi & 12 mi radius circles around wedding venue
    const circleStroke = darkMode ? '#F0B2BC' : '#7B2D3B';
    [FIVE_MILES_METERS, TWELVE_MILES_METERS].forEach((radius, idx) => {
      const circle = new google.maps.Circle({
        map,
        center: { lat: centerLat, lng: centerLng },
        radius,
        strokeColor: circleStroke,
        strokeOpacity: idx === 0 ? 0.35 : 0.2,
        strokeWeight: 1.5,
        fillColor: circleStroke,
        fillOpacity: idx === 0 ? 0.05 : 0.02,
        clickable: false
      });
      circlesRef.current.push(circle);
    });

    // Wedding venue marker
    const venueMarker = new google.maps.Marker({
      map,
      position: { lat: centerLat, lng: centerLng },
      title: `Wedding Venue · ${wedding?.city ?? 'Provo, UT'}`,
      zIndex: 100,
      icon: {
        url: buildPinSvgDataUrl('#FF4D6A', '#FF4D6A', 36),
        scaledSize: new google.maps.Size(36, 36),
        anchor: new google.maps.Point(18, 18)
      }
    });
    markersRef.current.push(venueMarker);

    // Filtered Utah County vendor markers
    filtered.forEach((sv) => {
      const isSelected = selectedVendor?.vendor.id === sv.vendor.id;
      const color = sv.withinCategoryBudget ? '#10B981' : '#D97706';
      const size = isSelected ? 40 : 32;

      const marker = new google.maps.Marker({
        map,
        position: { lat: sv.vendor.lat, lng: sv.vendor.lng },
        title: `${sv.vendor.businessName} (${sv.affinityScore}% match)`,
        zIndex: isSelected ? 90 : 50,
        icon: {
          url: buildPinSvgDataUrl(color, color, size),
          scaledSize: new google.maps.Size(size, size),
          anchor: new google.maps.Point(size / 2, size / 2)
        }
      });

      marker.addListener('click', () => {
        setSelectedVendor(sv);
        onExploreInteraction();
        if (infoWindowRef.current) {
          infoWindowRef.current.setContent(buildInfoWindowNode(sv));
          infoWindowRef.current.open({ anchor: marker, map });
        }
      });

      markersRef.current.push(marker);
      vendorMarkerMapRef.current.set(sv.vendor.id, marker);
    });
  }, [
    mapStatus,
    filtered,
    selectedVendor,
    centerLat,
    centerLng,
    wedding?.city,
    darkMode,
    buildInfoWindowNode,
    onExploreInteraction
  ]);

  // Focus vendor when coming from AI Concierge "Map" button
  useEffect(() => {
    if (!highlightedVendorId) return;
    const match = scoredVendors.find((sv) => sv.vendor.id === highlightedVendorId) ?? null;
    setSelectedVendor(match);
    onClearHighlight();

    if (match && mapStatus === 'ready' && mapInstanceRef.current) {
      mapInstanceRef.current.panTo({ lat: match.vendor.lat, lng: match.vendor.lng });
      mapInstanceRef.current.setZoom(12);
      const marker = vendorMarkerMapRef.current.get(match.vendor.id);
      if (marker && infoWindowRef.current) {
        infoWindowRef.current.setContent(buildInfoWindowNode(match));
        infoWindowRef.current.open({ anchor: marker, map: mapInstanceRef.current });
      }
    }
  }, [highlightedVendorId, scoredVendors, onClearHighlight, mapStatus, buildInfoWindowNode]);

  const handleSelectVendorCard = (sv: ScoredVendor) => {
    setSelectedVendor(sv);
    onExploreInteraction();
    if (mapStatus === 'ready' && mapInstanceRef.current) {
      mapInstanceRef.current.panTo({ lat: sv.vendor.lat, lng: sv.vendor.lng });
      mapInstanceRef.current.setZoom(12);
      const marker = vendorMarkerMapRef.current.get(sv.vendor.id);
      if (marker && infoWindowRef.current) {
        infoWindowRef.current.setContent(buildInfoWindowNode(sv));
        infoWindowRef.current.open({ anchor: marker, map: mapInstanceRef.current });
      }
    }
  };

  const recenterOnVenue = () => {
    if (!mapInstanceRef.current) return;
    mapInstanceRef.current.panTo({ lat: centerLat, lng: centerLng });
    mapInstanceRef.current.setZoom(11);
    infoWindowRef.current?.close();
  };

  const fitAllVendors = () => {
    if (!mapInstanceRef.current || !gmapsRef.current) return;
    const bounds = new gmapsRef.current.maps.LatLngBounds();
    bounds.extend({ lat: centerLat, lng: centerLng });
    filtered.forEach((sv) => bounds.extend({ lat: sv.vendor.lat, lng: sv.vendor.lng }));
    mapInstanceRef.current.fitBounds(bounds, 48);
  };

  const hasActiveFilter = selectedCategory !== 'All' || onlyInBudget || onlyInRadius;
  const hasEnvKey = Boolean((import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim());

  // Live Google Maps Embed URL used gracefully until a JS API key is added
  const embedFocusLat = selectedVendor?.vendor.lat ?? centerLat;
  const embedFocusLng = selectedVendor?.vendor.lng ?? centerLng;
  const embedQuery = selectedVendor
    ? `${selectedVendor.vendor.lat},${selectedVendor.vendor.lng} (${selectedVendor.vendor.businessName})`
    : `${centerLat},${centerLng} (${wedding?.city ?? 'Provo, UT'})`;
  const embedZoom = selectedVendor ? 13 : 11;
  const googleMapsEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(embedQuery)}&ll=${embedFocusLat},${embedFocusLng}&z=${embedZoom}&output=embed`;

  const externalDirectionsUrl = selectedVendor
    ? `https://www.google.com/maps/search/?api=1&query=${selectedVendor.vendor.lat},${selectedVendor.vendor.lng}`
    : `https://www.google.com/maps/search/?api=1&query=${centerLat},${centerLng}`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Clean Header & Filters */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="section-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h1 className="font-serif" style={{ fontSize: 28, fontWeight: 700 }}>
                Utah Map
              </h1>
              <span className={`badge ${mapStatus === 'ready' ? 'badge-secondary' : 'badge-muted'}`}>
                {mapStatus === 'ready' ? 'Google Maps API' : 'Google Maps'}
              </span>
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              {filtered.length} local vendor{filtered.length === 1 ? '' : 's'} near{' '}
              {wedding?.city ?? 'Provo, UT'}
            </p>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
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
                <X size={13} /> Clear filters
              </button>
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
                <KeyRound size={12} /> {apiKey ? 'API Key' : 'Connect Maps API'}
              </button>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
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
        </div>
      </div>

      {/* Google Maps Viewport */}
      <div
        style={{
          position: 'relative',
          height: 360,
          borderRadius: 20,
          overflow: 'hidden',
          border: '1px solid var(--outline)',
          background: 'var(--surface-variant)',
          boxShadow: 'var(--shadow-md)'
        }}
      >
        {/* Interactive Google Maps JS API Container */}
        {apiKey && mapStatus !== 'error' && (
          <div ref={mapContainerRef} style={{ width: '100%', height: '100%' }} />
        )}

        {/* Loading Overlay */}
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

        {/* Real Google Maps Embed Fallback (active before API key is set or if key fails) */}
        {(mapStatus === 'embed' || mapStatus === 'error') && (
          <iframe
            title="Utah County Google Map"
            src={googleMapsEmbedUrl}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            style={{
              width: '100%',
              height: '100%',
              border: 0,
              filter: darkMode ? 'invert(90%) hue-rotate(180deg) contrast(95%)' : 'none'
            }}
          />
        )}

        {/* Top-Left Legend (when JS API multi-pin mode is active) */}
        {mapStatus === 'ready' && (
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
              fontWeight: 600
            }}
          >
            <LegendDot color="#FF4D6A" label="Venue" />
            <LegendDot color="#10B981" label="In budget" />
            <LegendDot color="#D97706" label="Premium" />
          </div>
        )}

        {/* API Auth Error Pill */}
        {mapStatus === 'error' && mapError && (
          <div
            style={{
              position: 'absolute',
              top: 10,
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

        {/* Selected Vendor Quick Callout */}
        {selectedVendor && (
          <div
            style={{
              position: 'absolute',
              bottom: 12,
              left: 12,
              background: 'var(--map-scrim)',
              color: 'var(--map-text)',
              border: '1px solid rgba(255,255,255,0.16)',
              borderRadius: 12,
              padding: '8px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              maxWidth: 'calc(100% - 110px)'
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {selectedVendor.vendor.businessName}
              </div>
              <div style={{ fontSize: 11, color: '#6EE7B7' }}>
                {selectedVendor.distanceMiles.toFixed(1)} mi · {selectedVendor.affinityScore}% match
              </div>
            </div>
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
              className="icon-btn icon-btn-sm"
              style={{ color: '#F8F4EF' }}
              title="Open in Google Maps"
              aria-label="Open in Google Maps"
            >
              <ExternalLink size={14} />
            </a>
          </div>
        )}

        {/* Live Map Camera Controls (JS API Mode) */}
        {mapStatus === 'ready' && (
          <div
            style={{
              position: 'absolute',
              top: 10,
              right: 10,
              display: 'flex',
              gap: 6
            }}
          >
            <button
              type="button"
              className="icon-btn icon-btn-sm"
              style={{ background: 'var(--map-scrim)', color: '#F8F4EF' }}
              onClick={fitAllVendors}
              title="Fit all vendors"
              aria-label="Fit all vendors"
            >
              <Maximize2 size={14} />
            </button>
            <button
              type="button"
              className="icon-btn icon-btn-sm"
              style={{ background: 'var(--map-scrim)', color: '#FF6B7A' }}
              onClick={recenterOnVenue}
              title="Recenter on venue"
              aria-label="Recenter on venue"
            >
              <Crosshair size={15} />
            </button>
          </div>
        )}
      </div>

      {/* Matching Vendors Grid */}
      {filtered.length === 0 ? (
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
              Reload Utah vendors
            </button>
          </div>
        </div>
      ) : (
        <div className="grid-2">
          {filtered.map((sv) => {
            const v = sv.vendor;
            const active = selectedVendor?.vendor.id === v.id;
            const inquired = activeVendorIds.has(v.id);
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
                    <div style={{ fontWeight: 700, fontSize: 15 }}>{v.businessName}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {v.category} · {v.city} · {sv.distanceMiles.toFixed(1)} mi
                    </div>
                  </div>
                  <span className="badge badge-secondary">{sv.affinityScore}% match</span>
                </div>

                <p
                  style={{
                    fontSize: 12.5,
                    color: 'var(--text-muted)',
                    lineHeight: 1.4,
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden'
                  }}
                >
                  {v.description}
                </p>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 'auto', paddingTop: 4 }}>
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

      {/* Google Maps API Key Configuration Modal */}
      {keyModalOpen && (
        <div className="modal-backdrop" onClick={() => setKeyModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-serif" style={{ fontSize: 24, fontWeight: 700 }}>
              Google Maps JavaScript API
            </h3>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.45 }}>
              Add your key to enable interactive multi-vendor pins, 5 mi / 12 mi radius rings, and
              custom Light/Dark map styling. For production on Vercel, set{' '}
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

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
      <span style={{ width: 7, height: 7, borderRadius: '50%', background: color }} />
      {label}
    </span>
  );
}
