import { useEffect, useMemo, useState } from 'react';
import { Check, Compass, Crosshair, MapPin, Minus, Plus, Star, Store, X } from 'lucide-react';
import { BudgetRebalancer } from '../domain/budgetRebalancer';
import { ScoredVendor } from '../domain/geoMatchEngine';
import { DefaultWeddingCatalog, ServiceRequest, VendorProfile, Wedding } from '../domain/models';

interface GeospatialMapScreenProps {
  wedding: Wedding | null;
  scoredVendors: ScoredVendor[];
  requests: ServiceRequest[];
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
  highlightedVendorId: string | null;
  onClearHighlight: () => void;
  onSendInquiry: (vendor: VendorProfile, pkgTitle: string, budget: number, notes: string) => void;
  onLoadDemoVendors: () => void;
  onSwitchToVendorPortal: () => void;
  onExploreInteraction: () => void;
}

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
  [40.48, -111.61],
  [40.4, -111.57],
  [40.33, -111.6],
  [40.25, -111.58],
  [40.17, -111.56],
  [40.08, -111.59],
  [40.08, -111.35],
  [40.48, -111.35]
];

const I15_CORRIDOR: Array<[number, number]> = [
  [40.115, -111.6549],
  [40.1652, -111.6108],
  [40.2338, -111.6585],
  [40.2969, -111.6946],
  [40.3641, -111.7385],
  [40.3769, -111.7958],
  [40.3916, -111.8508]
];

const CANYON_ROAD: Array<[number, number]> = [
  [40.2969, -111.6946],
  [40.335, -111.635],
  [40.3934, -111.5888]
];

export function GeospatialMapScreen({
  wedding,
  scoredVendors,
  requests,
  selectedCategory,
  onSelectCategory,
  highlightedVendorId,
  onClearHighlight,
  onSendInquiry,
  onLoadDemoVendors,
  onSwitchToVendorPortal,
  onExploreInteraction
}: GeospatialMapScreenProps) {
  const [onlyInBudget, setOnlyInBudget] = useState(false);
  const [onlyInRadius, setOnlyInRadius] = useState(false);
  const [selectedVendor, setSelectedVendor] = useState<ScoredVendor | null>(null);
  const [inquiryTarget, setInquiryTarget] = useState<ScoredVendor | null>(null);
  const [zoom, setZoom] = useState(1);

  const [pkgTitle, setPkgTitle] = useState('');
  const [budgetText, setBudgetText] = useState('');
  const [notes, setNotes] = useState('');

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

  useEffect(() => {
    if (highlightedVendorId) {
      const match = scoredVendors.find((sv) => sv.vendor.id === highlightedVendorId) ?? null;
      setSelectedVendor(match);
      onClearHighlight();
    }
  }, [highlightedVendorId, scoredVendors, onClearHighlight]);

  const hasActiveFilter = selectedCategory !== 'All' || onlyInBudget || onlyInRadius;

  const openInquiry = (sv: ScoredVendor) => {
    onExploreInteraction();
    setInquiryTarget(sv);
    setPkgTitle(`Full ${sv.vendor.category} Package`);
    const clamped = Math.min(
      Math.max(sv.vendor.minPrice, sv.categoryBudgetAllocated),
      Math.max(sv.vendor.minPrice, sv.vendor.maxPrice)
    );
    setBudgetText(String(Math.round(clamped)));
    setNotes('Are you available on our wedding date in Utah County?');
  };

  const handleSelectVendor = (sv: ScoredVendor) => {
    setSelectedVendor(sv);
    onExploreInteraction();
  };

  const centerLat = wedding?.lat ?? 40.2338;
  const centerLng = wedding?.lng ?? -111.6585;

  const width = 820;
  const height = 320;
  const cx = width / 2;
  const cy = height / 2 + 20;
  const scale = 1080 * zoom;

  const toXY = (lat: number, lng: number): [number, number] => [
    cx + (lng - centerLng) * scale,
    cy - (lat - centerLat) * scale
  ];

  const toPoints = (coords: Array<[number, number]>) =>
    coords.map(([lat, lng]) => toXY(lat, lng).join(',')).join(' ');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Clean Header & Filters */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="section-header">
          <div>
            <h1 className="font-serif" style={{ fontSize: 28, fontWeight: 700 }}>
              Utah Map
            </h1>
            <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              {filtered.length} local vendor{filtered.length === 1 ? '' : 's'} near{' '}
              {wedding?.city ?? 'Provo, UT'}
            </p>
          </div>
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

      {/* Cartographic Map Canvas */}
      <div
        style={{
          position: 'relative',
          borderRadius: 20,
          overflow: 'hidden',
          border: '1.5px solid rgba(156, 118, 47, 0.45)',
          background: 'linear-gradient(180deg, var(--map-top) 0%, var(--map-bottom) 100%)',
          boxShadow: 'var(--shadow-md)'
        }}
      >
        <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 300, display: 'block' }}>
          {Array.from({ length: 16 }).map((_, i) => (
            <line
              key={`gx-${i}`}
              x1={i * 54}
              y1={0}
              x2={i * 54}
              y2={height}
              stroke="#4C7285"
              strokeOpacity="0.2"
              strokeWidth="1"
            />
          ))}
          {Array.from({ length: 8 }).map((_, i) => (
            <line
              key={`gy-${i}`}
              x1={0}
              y1={i * 44}
              x2={width}
              y2={i * 44}
              stroke="#4C7285"
              strokeOpacity="0.2"
              strokeWidth="1"
            />
          ))}

          <polygon
            points={toPoints(UTAH_LAKE_COORDS)}
            fill="#234E66"
            stroke="#42809E"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <polygon
            points={toPoints(WASATCH_RIDGE_COORDS)}
            fill="#2D4C5C"
            fillOpacity="0.56"
            stroke="#6A94A8"
            strokeOpacity="0.38"
            strokeDasharray="10 6"
            strokeWidth="1.5"
          />
          <polyline
            points={toPoints(I15_CORRIDOR)}
            fill="none"
            stroke="#6A94A8"
            strokeOpacity="0.68"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polyline
            points={toPoints(CANYON_ROAD)}
            fill="none"
            stroke="#6A94A8"
            strokeOpacity="0.5"
            strokeWidth="1.6"
            strokeLinecap="round"
          />

          {[0.0725 * scale, 0.174 * scale].map((r, idx) => (
            <circle
              key={idx}
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke="#F8F4EF"
              strokeOpacity="0.24"
              strokeDasharray="8 6"
              strokeWidth="1.3"
            />
          ))}

          {/* Venue Pin */}
          <g>
            <circle cx={cx} cy={cy} r={20} fill="#FF6B7A" fillOpacity="0.24" />
            <circle cx={cx} cy={cy} r={10} fill="#F8F4EF" />
            <circle cx={cx} cy={cy} r={7.5} fill="#FF6B7A" />
            <circle cx={cx} cy={cy} r={2.5} fill="#F8F4EF" />
          </g>

          {/* Vendor Pins */}
          {filtered.map((sv) => {
            const [px, py] = toXY(sv.vendor.lat, sv.vendor.lng);
            const isSelected = selectedVendor?.vendor.id === sv.vendor.id;
            const pinColor = sv.withinCategoryBudget ? '#6EE7B7' : '#F6C667';
            return (
              <g
                key={sv.vendor.id}
                onClick={() => handleSelectVendor(sv)}
                style={{ cursor: 'pointer' }}
              >
                {isSelected && <circle cx={px} cy={py} r={26} fill={pinColor} fillOpacity="0.28" />}
                <circle cx={px} cy={py} r={isSelected ? 13 : 10.5} fill="#142530" />
                <circle cx={px} cy={py} r={isSelected ? 11 : 9} fill="#F8F4EF" />
                <circle cx={px} cy={py} r={isSelected ? 8.5 : 6.5} fill={pinColor} />
                <text
                  x={px}
                  y={py - 15}
                  textAnchor="middle"
                  fill="#F8F4EF"
                  fontSize="11"
                  fontWeight="600"
                  style={{ pointerEvents: 'none', textShadow: '0 1px 4px rgba(0,0,0,0.85)' }}
                >
                  {sv.vendor.businessName.split(' ').slice(0, 2).join(' ')}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Legend */}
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
          <LegendDot color="#FF6B7A" label="Venue" />
          <LegendDot color="#6EE7B7" label="In budget" />
          <LegendDot color="#F6C667" label="Premium" />
        </div>

        <div
          style={{
            position: 'absolute',
            top: 10,
            right: 10,
            background: 'var(--map-scrim)',
            color: 'var(--map-text)',
            padding: '5px 10px',
            borderRadius: 10,
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            fontSize: 11,
            fontWeight: 700
          }}
        >
          <MapPin size={12} color="#6EE7B7" /> Utah County
        </div>

        {/* Selected Pin Callout */}
        {selectedVendor && (
          <button
            type="button"
            onClick={() => openInquiry(selectedVendor)}
            style={{
              position: 'absolute',
              bottom: 10,
              left: 10,
              background: 'var(--map-scrim)',
              color: 'var(--map-text)',
              border: '1px solid rgba(255,255,255,0.16)',
              borderRadius: 12,
              padding: '8px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: 9,
              cursor: 'pointer',
              textAlign: 'left'
            }}
          >
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: '50%',
                background: selectedVendor.withinCategoryBudget ? '#6EE7B7' : '#F6C667'
              }}
            />
            <div>
              <div style={{ fontWeight: 700, fontSize: 12.5 }}>{selectedVendor.vendor.businessName}</div>
              <div style={{ fontSize: 11, color: '#6EE7B7' }}>
                {selectedVendor.distanceMiles.toFixed(1)} mi · {selectedVendor.affinityScore}% match · Inquire
              </div>
            </div>
          </button>
        )}

        {/* Zoom Controls */}
        <div
          style={{
            position: 'absolute',
            bottom: 10,
            right: 10,
            display: 'flex',
            flexDirection: 'column',
            gap: 5
          }}
        >
          <button
            type="button"
            className="icon-btn icon-btn-sm"
            style={{ background: 'var(--map-scrim)', color: '#F8F4EF' }}
            onClick={() => setZoom((z) => Math.min(2.2, +(z + 0.25).toFixed(2)))}
            aria-label="Zoom in"
          >
            <Plus size={15} />
          </button>
          <button
            type="button"
            className="icon-btn icon-btn-sm"
            style={{ background: 'var(--map-scrim)', color: '#F8F4EF' }}
            onClick={() => setZoom((z) => Math.max(0.65, +(z - 0.25).toFixed(2)))}
            aria-label="Zoom out"
          >
            <Minus size={15} />
          </button>
          <button
            type="button"
            className="icon-btn icon-btn-sm"
            style={{ background: 'var(--map-scrim)', color: '#FF6B7A' }}
            onClick={() => setZoom(1)}
            aria-label="Recenter map"
          >
            <Crosshair size={15} />
          </button>
        </div>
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
            <button type="button" className="btn btn-ghost btn-sm" onClick={onSwitchToVendorPortal}>
              <Store size={14} /> Vendor Portal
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
                onClick={() => handleSelectVendor(sv)}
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
