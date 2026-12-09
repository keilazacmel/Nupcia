import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, Heart, Play, Store } from 'lucide-react';
import { BudgetRebalancer } from '../domain/budgetRebalancer';
import { DefaultWeddingCatalog } from '../domain/models';

interface OnboardingScreenProps {
  onSwitchToVendor: () => void;
  onLoadQuickDemo: () => void;
  onComplete: (params: {
    brideName: string;
    partnerName: string;
    weddingDate: string;
    city: string;
    lat: number;
    lng: number;
    totalBudget: number;
    estimatedGuests: number;
    styleTags: string[];
    colorPalette: string[];
    ceremonyType: string;
    visionExpectations: string;
    priorityOrder: string[];
  }) => void;
}

export function OnboardingScreen({
  onSwitchToVendor,
  onLoadQuickDemo,
  onComplete
}: OnboardingScreenProps) {
  const [step, setStep] = useState(0);
  const [brideName, setBrideName] = useState('Emma');
  const [partnerName, setPartnerName] = useState('Liam');
  const [weddingDate, setWeddingDate] = useState('2027-06-19');
  const [selectedCity, setSelectedCity] = useState(DefaultWeddingCatalog.CITIES[0]);
  const [budgetText, setBudgetText] = useState('35000');
  const [guestsText, setGuestsText] = useState('140');

  const [selectedStyles, setSelectedStyles] = useState<string[]>(['Garden', 'Classic']);
  const [selectedPaletteName, setSelectedPaletteName] = useState(
    Object.keys(DefaultWeddingCatalog.COLOR_PALETTES)[0]
  );
  const [selectedCeremony, setSelectedCeremony] = useState(
    DefaultWeddingCatalog.CEREMONY_TYPES[0]
  );
  const [visionExpectations, setVisionExpectations] = useState(
    'Mountain-view garden celebration with seasonal dining and editorial photography.'
  );
  const [priorityOrder, setPriorityOrder] = useState<string[]>([
    ...DefaultWeddingCatalog.CATEGORIES
  ]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step]);

  const parsedBudget = Math.min(50000000, Math.max(1000, Number(budgetText) || 35000));
  const previewAllocations = useMemo(
    () => BudgetRebalancer.computeInitialAllocations(parsedBudget, priorityOrder),
    [parsedBudget, priorityOrder]
  );
  const matchedSuite = useMemo(
    () => DefaultWeddingCatalog.suiteForStyles(selectedStyles),
    [selectedStyles]
  );

  const toggleStyle = (tag: string) => {
    setSelectedStyles((prev) => {
      if (prev.includes(tag)) {
        return prev.length > 1 ? prev.filter((t) => t !== tag) : prev;
      }
      return prev.length < 4 ? [...prev, tag] : prev;
    });
  };

  const movePriority = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= priorityOrder.length) return;
    const copy = [...priorityOrder];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    setPriorityOrder(copy);
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', padding: '24px 16px 40px' }}>
      <div style={{ maxWidth: 640, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <span style={{ fontWeight: 700, fontSize: 13, color: 'var(--primary)' }}>
            Step {step + 1} of 3
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-tonal btn-sm" onClick={onLoadQuickDemo}>
              <Play size={13} /> Instant Demo
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onSwitchToVendor}>
              <Store size={14} /> Vendor Portal
            </button>
          </div>
        </div>

        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${((step + 1) / 3) * 100}%` }} />
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {step === 0 && (
            <>
              <div>
                <h2 className="font-serif" style={{ fontSize: 28, fontWeight: 700 }}>
                  Wedding basics
                </h2>
                <p style={{ color: 'var(--text-muted)', fontSize: 13.5, marginTop: 2 }}>
                  Sets your budget targets, Utah County map center, and website slug.
                </p>
              </div>

              <div className="grid-2">
                <div className="field">
                  <label>Your name</label>
                  <input className="input" value={brideName} onChange={(e) => setBrideName(e.target.value)} />
                </div>
                <div className="field">
                  <label>Partner&apos;s name</label>
                  <input className="input" value={partnerName} onChange={(e) => setPartnerName(e.target.value)} />
                </div>
              </div>

              <div className="grid-2">
                <div className="field">
                  <label>Wedding date</label>
                  <input
                    className="input"
                    type="date"
                    value={weddingDate}
                    onChange={(e) => setWeddingDate(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Estimated guests</label>
                  <input
                    className="input"
                    type="number"
                    min={2}
                    max={5000}
                    value={guestsText}
                    onChange={(e) => setGuestsText(e.target.value)}
                  />
                </div>
              </div>

              <div className="field">
                <label>Total budget (USD)</label>
                <input
                  className="input"
                  type="number"
                  min={1000}
                  step={500}
                  value={budgetText}
                  onChange={(e) => setBudgetText(e.target.value)}
                />
              </div>

              <div className="field">
                <label>Utah County location</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                  {DefaultWeddingCatalog.CITIES.map((city) => (
                    <button
                      key={city.name}
                      type="button"
                      className={`chip ${selectedCity.name === city.name ? 'selected' : ''}`}
                      onClick={() => setSelectedCity(city)}
                    >
                      {city.name}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <div>
                <h2 className="font-serif" style={{ fontSize: 28, fontWeight: 700 }}>
                  Style &amp; palette
                </h2>
                <p style={{ color: 'var(--text-muted)', fontSize: 13.5, marginTop: 2 }}>
                  Matches your stationery suite, website theme, and vendor affinity scores.
                </p>
              </div>

              <div className="field">
                <label>Styles (up to 4)</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                  {DefaultWeddingCatalog.STYLE_TAGS.map((tag) => {
                    const active = selectedStyles.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        className={`chip ${active ? 'selected' : ''}`}
                        onClick={() => toggleStyle(tag)}
                      >
                        {active && <Check size={13} />}
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="field">
                <label>Color palette</label>
                <div className="grid-2" style={{ gap: 8, marginTop: 2 }}>
                  {Object.entries(DefaultWeddingCatalog.COLOR_PALETTES).map(([name, hexes]) => {
                    const active = selectedPaletteName === name;
                    return (
                      <button
                        key={name}
                        type="button"
                        onClick={() => setSelectedPaletteName(name)}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '10px 12px',
                          borderRadius: 12,
                          border: active ? '2px solid var(--primary)' : '1px solid var(--outline-variant)',
                          background: active ? 'var(--primary-container)' : 'var(--surface)',
                          cursor: 'pointer',
                          gap: 8
                        }}
                      >
                        <span style={{ fontWeight: 600, fontSize: 13 }}>{name}</span>
                        <div style={{ display: 'flex', gap: 4 }}>
                          {hexes.map((hex) => (
                            <span
                              key={hex}
                              style={{
                                width: 16,
                                height: 16,
                                borderRadius: '50%',
                                background: hex,
                                border: '1px solid var(--outline)'
                              }}
                            />
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="field">
                <label>Ceremony setting</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 2 }}>
                  {DefaultWeddingCatalog.CEREMONY_TYPES.map((ct) => (
                    <button
                      key={ct}
                      type="button"
                      className={`chip ${selectedCeremony === ct ? 'selected' : ''}`}
                      onClick={() => setSelectedCeremony(ct)}
                    >
                      {ct}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label>Vision note (optional)</label>
                <textarea
                  className="textarea"
                  value={visionExpectations}
                  onChange={(e) => setVisionExpectations(e.target.value)}
                />
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div>
                <h2 className="font-serif" style={{ fontSize: 28, fontWeight: 700 }}>
                  Priority ranking
                </h2>
                <p style={{ color: 'var(--text-muted)', fontSize: 13.5, marginTop: 2 }}>
                  Order matters most to least. Allocations stay within{' '}
                  <strong>{BudgetRebalancer.formatCurrency(parsedBudget)}</strong>.
                </p>
              </div>

              <div
                style={{
                  background: 'var(--tertiary-container)',
                  color: 'var(--on-tertiary-container)',
                  padding: '10px 14px',
                  borderRadius: 12,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10
                }}
              >
                <Heart size={17} color="var(--primary)" />
                <div style={{ fontSize: 13 }}>
                  <strong>Matched suite:</strong> {matchedSuite.name} — {matchedSuite.subtitle}
                </div>
              </div>

              <div className="list-surface">
                {priorityOrder.map((cat, idx) => {
                  const amount =
                    previewAllocations.find((a) => a.category === cat)?.allocatedAmount ?? 0;
                  return (
                    <div
                      key={cat}
                      className="list-row"
                      style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px' }}
                    >
                      <span
                        style={{
                          width: 26,
                          height: 26,
                          borderRadius: '50%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 700,
                          fontSize: 12,
                          background: idx < 2 ? 'var(--primary)' : 'var(--surface-variant)',
                          color: idx < 2 ? 'var(--on-primary)' : 'var(--text-muted)'
                        }}
                      >
                        {idx + 1}
                      </span>
                      <div style={{ flex: 1, fontWeight: 600, fontSize: 13.5 }}>{cat}</div>
                      <span style={{ fontSize: 13, color: 'var(--primary)', fontWeight: 700 }}>
                        {BudgetRebalancer.formatCurrency(amount)}
                      </span>
                      <button
                        type="button"
                        className="icon-btn icon-btn-sm"
                        disabled={idx === 0}
                        onClick={() => movePriority(idx, -1)}
                        aria-label="Move up"
                      >
                        <ArrowUp size={15} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn icon-btn-sm"
                        disabled={idx === priorityOrder.length - 1}
                        onClick={() => movePriority(idx, 1)}
                        aria-label="Move down"
                      >
                        <ArrowDown size={15} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          {step > 0 && (
            <button
              type="button"
              className="btn btn-outline"
              style={{ flex: 1, height: 46 }}
              onClick={() => setStep((s) => s - 1)}
            >
              <ArrowLeft size={16} /> Back
            </button>
          )}
          <button
            type="button"
            className="btn btn-primary"
            style={{ flex: 1.4, height: 46 }}
            onClick={() => {
              if (step < 2) {
                setStep((s) => s + 1);
              } else {
                onComplete({
                  brideName,
                  partnerName,
                  weddingDate,
                  city: selectedCity.name,
                  lat: selectedCity.lat,
                  lng: selectedCity.lng,
                  totalBudget: parsedBudget,
                  estimatedGuests: Math.min(5000, Math.max(2, Number(guestsText) || 140)),
                  styleTags: selectedStyles,
                  colorPalette:
                    DefaultWeddingCatalog.COLOR_PALETTES[selectedPaletteName] ?? [
                      '#7B2D3B',
                      '#FAF6F1',
                      '#536B5E'
                    ],
                  ceremonyType: selectedCeremony,
                  visionExpectations,
                  priorityOrder
                });
              }
            }}
          >
            {step < 2 ? (
              <>
                Continue <ArrowRight size={16} />
              </>
            ) : (
              <>
                Create Wedding Plan <Check size={16} />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
