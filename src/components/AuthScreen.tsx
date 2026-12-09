import { BookOpen, MapPin, Moon, Play, Sparkles, Store, Sun, Wand2 } from 'lucide-react';

interface AuthScreenProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onOpenUserGuide: () => void;
  onEnterCoupleDemo: () => void;
  onEnterVendorDemo: () => void;
  onStartOnboarding: () => void;
}

export function NupciaCrest({ size = 96 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 112 112" aria-label="Nupcia monogram crest">
      <circle cx="56" cy="56" r="52" fill="var(--primary)" fillOpacity="0.12" />
      <circle
        cx="43"
        cy="60"
        r="24"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="4.2"
      />
      <circle
        cx="69"
        cy="60"
        r="24"
        fill="none"
        stroke="var(--tertiary)"
        strokeWidth="4.2"
      />
      <circle cx="56" cy="30" r="5.5" fill="var(--primary)" />
    </svg>
  );
}

export function AuthScreen({
  darkMode,
  onToggleDarkMode,
  onOpenUserGuide,
  onEnterCoupleDemo,
  onEnterVendorDemo,
  onStartOnboarding
}: AuthScreenProps) {
  return (
    <div
      style={{
        minHeight: '100vh',
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '32px 20px',
        background:
          'radial-gradient(circle at top, var(--primary-container) 0%, var(--bg) 52%, var(--bg) 100%)'
      }}
    >
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        onClick={onOpenUserGuide}
        style={{ position: 'absolute', top: 18, left: 18 }}
      >
        <BookOpen size={15} />
        User Guide
      </button>

      <button
        type="button"
        className="btn btn-ghost btn-sm"
        onClick={onToggleDarkMode}
        style={{ position: 'absolute', top: 18, right: 18 }}
      >
        {darkMode ? <Sun size={15} /> : <Moon size={15} />}
        {darkMode ? 'Light Atelier' : 'Candlelit Dark'}
      </button>

      <div
        style={{
          width: '100%',
          maxWidth: 500,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 24
        }}
      >
        {/* Editorial Monogram Header */}
        <div
          style={{
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 8
          }}
        >
          <NupciaCrest size={92} />
          <h1
            className="font-serif"
            style={{
              fontSize: 48,
              fontWeight: 700,
              letterSpacing: '0.1em',
              color: 'var(--primary)',
              lineHeight: 1.02
            }}
          >
            NUPCIA
          </h1>
          <p
            style={{
              fontSize: 12.5,
              fontWeight: 700,
              letterSpacing: '0.09em',
              textTransform: 'uppercase',
              color: 'var(--tertiary)'
            }}
          >
            Utah County Wedding Planning Studio
          </p>
          <p style={{ color: 'var(--text-muted)', fontSize: 14.5, maxWidth: 390, lineHeight: 1.5, marginTop: 4 }}>
            Smart budget rebalancing, local Utah County vendors, Event Hub, and a B2B Vendor Portal
            in one workspace.
          </p>
        </div>

        {/* Concise Feature Pills */}
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
          <span className="badge badge-primary" style={{ padding: '6px 12px', fontSize: 12 }}>
            <Sparkles size={13} /> AI Budget Concierge
          </span>
          <span className="badge badge-secondary" style={{ padding: '6px 12px', fontSize: 12 }}>
            <MapPin size={13} /> Utah County Map
          </span>
          <span className="badge badge-tertiary" style={{ padding: '6px 12px', fontSize: 12 }}>
            <Store size={13} /> Event Hub &amp; Vendor B2B
          </span>
        </div>

        {/* Primary & Secondary Actions */}
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button
            type="button"
            className="btn btn-demo"
            style={{ width: '100%', height: 54, fontSize: 15.5 }}
            onClick={onEnterCoupleDemo}
          >
            <Play size={17} fill="currentColor" />
            Try Interactive Demo (Emma &amp; Liam)
          </button>

          <div className="grid-2" style={{ gap: 10 }}>
            <button
              type="button"
              className="btn btn-primary"
              style={{ height: 46 }}
              onClick={onStartOnboarding}
            >
              <Wand2 size={16} />
              Plan My Wedding
            </button>
            <button
              type="button"
              className="btn btn-outline"
              style={{ height: 46 }}
              onClick={onEnterVendorDemo}
            >
              <Store size={16} />
              Vendor Portal Demo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
