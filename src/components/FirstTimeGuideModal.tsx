import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  ClipboardCheck,
  Compass,
  MapPin,
  Package,
  PartyPopper,
  Sparkles,
  TrendingUp,
  X
} from 'lucide-react';
import { WorkspaceMode } from '../domain/models';

export type GuideAudience = 'WELCOME' | WorkspaceMode;

interface GuideSlide {
  badge: string;
  title: string;
  summary: string;
  bullets: string[];
  icon: typeof Sparkles;
}

const WELCOME_SLIDES: GuideSlide[] = [
  {
    badge: 'Step 1 of 4 · Start',
    title: 'Welcome to Nupcia',
    summary: 'Your all-in-one Utah County wedding planning and vendor studio.',
    bullets: [
      'Choose Couple Mode to try the Emma & Liam demo or create your own wedding plan.',
      'Choose Vendor Portal if you are a wedding vendor managing bookings and packages.',
      'Switch between Light Atelier and Candlelit Dark mode anytime.'
    ],
    icon: BookOpen
  },
  {
    badge: 'Step 2 of 4 · Budget & AI',
    title: 'Smart Budget & AI Concierge',
    summary: 'Stay on budget across 8 priority categories with zero guesswork.',
    bullets: [
      'Follow Next Best Action on Home — click Go now or Optimize with AI.',
      'Click any budget category row to lock deposits, edit amounts, or find local vendors.',
      'Apply AI Concierge rebalance proposals in one click.'
    ],
    icon: Sparkles
  },
  {
    badge: 'Step 3 of 4 · Map & Event Hub',
    title: 'Utah Map & Event Hub',
    summary: 'Match local vendors and organize every guest detail in one place.',
    bullets: [
      'Filter verified Utah County vendors on Utah Map by category, distance, and budget.',
      'Track RSVPs and reception tables in Guests & Seating.',
      'Manage Registry & Funds, Stationery Studio proofs, and your Wedding Website.'
    ],
    icon: MapPin
  },
  {
    badge: 'Step 4 of 4 · Live Demo',
    title: 'Try Everything Freely',
    summary: 'All actions are live and saved in your browser while you explore.',
    bullets: [
      'Send or accept inquiries, edit budgets, log gifts, and publish your website.',
      'Follow the 4-step Quick Guide banner inside Home if you want a hands-on checklist.',
      'Click Reset Demo anytime to restore the original sample data.'
    ],
    icon: Compass
  }
];

const COUPLE_SLIDES: GuideSlide[] = [
  {
    badge: 'Step 1 of 3 · Home',
    title: 'Your Wedding Dashboard',
    summary: 'Track total budget, committed spending, and Readiness Index at a glance.',
    bullets: [
      'Click Go now in Next Best Action to jump straight to your highest-priority task.',
      'Expand any Vendor Inquiry to view details, accept counteroffers, or cancel.',
      'Click any row in Priority Budget Plan to lock amounts or open matching vendors.'
    ],
    icon: TrendingUp
  },
  {
    badge: 'Step 2 of 3 · Discover & Optimize',
    title: 'Utah Map & AI Concierge',
    summary: 'Find local matches and rebalance your budget safely.',
    bullets: [
      'Filter Utah Map by category, In budget, or Covers venue and click a pin to inquire.',
      'Ask AI Concierge to prioritize or save on any category.',
      'Click Apply budget plan to update all 8 allocations instantly.'
    ],
    icon: Sparkles
  },
  {
    badge: 'Step 3 of 3 · Event Hub',
    title: 'Guests, Registry, Stationery & Web',
    summary: 'Everything guests see and interact with lives in Event Hub.',
    bullets: [
      'Add households, toggle RSVPs, and assign tables in Seating Chart.',
      'Create cash funds or gifts, log contributions, and track thank-yous.',
      'Approve your Stationery print proof and publish your custom Wedding Website.'
    ],
    icon: PartyPopper
  }
];

const VENDOR_SLIDES: GuideSlide[] = [
  {
    badge: 'Step 1 of 3 · Operations',
    title: 'Inquiries & Automated Tasks',
    summary: 'Turn incoming couple inquiries into organized workflows automatically.',
    bullets: [
      'Filter requests by All, Open, or Booked and click any row for package notes.',
      'Accepting an inquiry locks the date on your calendar and creates 4 milestone tasks.',
      'Click any task row to advance it: Pending → In Progress → Done.'
    ],
    icon: ClipboardCheck
  },
  {
    badge: 'Step 2 of 3 · Storefront',
    title: 'Catalog & Public Profile',
    summary: 'Control how engaged couples discover your studio in Utah County.',
    bullets: [
      'Click Edit profile to update your category, base city, price range, and styles.',
      'Toggle packages active/inactive or add new service packages anytime.',
      'Published changes reflect immediately in marketplace pricing and visibility.'
    ],
    icon: Package
  },
  {
    badge: 'Step 3 of 3 · Schedule & Growth',
    title: 'Unified Calendar & Analytics',
    summary: 'Avoid double-bookings and monitor real performance.',
    bullets: [
      'View booked weddings alongside manual private-event blocks in Unified Calendar.',
      'Mark accepted weddings as Completed to update conversion and fulfilled revenue.',
      'Use Reset Demo in the sidebar anytime to restore sample B2B data.'
    ],
    icon: Calendar
  }
];

interface FirstTimeGuideModalProps {
  open: boolean;
  audience: GuideAudience;
  onClose: () => void;
}

export function FirstTimeGuideModal({ open, audience, onClose }: FirstTimeGuideModalProps) {
  const [step, setStep] = useState(0);

  const slides =
    audience === 'VENDOR'
      ? VENDOR_SLIDES
      : audience === 'COUPLE'
        ? COUPLE_SLIDES
        : WELCOME_SLIDES;

  useEffect(() => {
    if (open) setStep(0);
  }, [open, audience]);

  if (!open) return null;

  const current = slides[Math.min(step, slides.length - 1)];
  const Icon = current.icon;
  const isLast = step === slides.length - 1;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ maxWidth: 490, gap: 16 }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Nupcia User Guide"
      >
        {/* Top Row */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
          <span className="badge badge-tertiary">{current.badge}</span>
          <button
            type="button"
            className="icon-btn icon-btn-sm"
            onClick={onClose}
            aria-label="Close user guide"
          >
            <X size={16} />
          </button>
        </div>

        {/* Visual Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 14,
              background: 'var(--primary-container)',
              color: 'var(--primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            <Icon size={23} />
          </div>
          <div>
            <h2 className="font-serif" style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.1 }}>
              {current.title}
            </h2>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 3 }}>
              {current.summary}
            </p>
          </div>
        </div>

        {/* Concise Bullet Steps */}
        <div className="card-subtle" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {current.bullets.map((line, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 9, fontSize: 13, lineHeight: 1.45 }}>
              <span
                style={{
                  width: 19,
                  height: 19,
                  borderRadius: '50%',
                  background: 'var(--primary)',
                  color: 'var(--on-primary)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 11,
                  fontWeight: 700,
                  flexShrink: 0,
                  marginTop: 1
                }}
              >
                {i + 1}
              </span>
              <span>{line}</span>
            </div>
          ))}
        </div>

        {/* Dots + Navigation */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, paddingTop: 2 }}>
          <div style={{ display: 'flex', gap: 6 }}>
            {slides.map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Go to slide ${idx + 1}`}
                onClick={() => setStep(idx)}
                style={{
                  width: idx === step ? 22 : 8,
                  height: 8,
                  borderRadius: 999,
                  border: 'none',
                  background: idx === step ? 'var(--primary)' : 'var(--outline)',
                  cursor: 'pointer',
                  transition: 'width 0.18s ease, background 0.18s ease'
                }}
              />
            ))}
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            {step === 0 ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
                Skip
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
              >
                <ArrowLeft size={14} /> Back
              </button>
            )}

            {isLast ? (
              <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
                <Check size={14} /> Get started
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setStep((s) => Math.min(slides.length - 1, s + 1))}
              >
                Next <ArrowRight size={14} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
