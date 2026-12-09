import { ArrowRight, Check, CheckCircle2, Compass, PartyPopper, Sparkles, TrendingUp, X } from 'lucide-react';
import { GuideProgress, GuideStepId } from '../state/useNupciaStore';

export interface GuideStepMeta {
  id: GuideStepId;
  tab: number;
  title: string;
  hint: string;
  cta: string;
  icon: typeof TrendingUp;
}

export const GUIDE_STEPS: GuideStepMeta[] = [
  {
    id: 'budget',
    tab: 0,
    title: 'Review budget & Next Best Action',
    hint: 'Check your Readiness Index, click "Go now", or edit a category row.',
    cta: 'Open Home',
    icon: TrendingUp
  },
  {
    id: 'map',
    tab: 2,
    title: 'Explore vendors on Utah Map',
    hint: 'Filter by category or budget, inspect a pin, or send an inquiry.',
    cta: 'Open Utah Map',
    icon: Compass
  },
  {
    id: 'concierge',
    tab: 1,
    title: 'Consult AI Concierge',
    hint: 'Run a prompt and apply a deterministic budget rebalance.',
    cta: 'Open AI Concierge',
    icon: Sparkles
  },
  {
    id: 'event_hub',
    tab: 3,
    title: 'Organize Event Hub',
    hint: 'Update guests & seating, log a gift, approve stationery, or publish site.',
    cta: 'Open Event Hub',
    icon: PartyPopper
  }
];

interface GuidedTourBannerProps {
  guide: GuideProgress;
  activeTab: number;
  onStart: () => void;
  onDismiss: () => void;
  onGoToStep: (step: GuideStepId) => void;
  onCompleteStep: (step: GuideStepId) => void;
}

export function GuidedTourBanner({
  guide,
  activeTab,
  onStart,
  onDismiss,
  onGoToStep,
  onCompleteStep
}: GuidedTourBannerProps) {
  if (guide.dismissed) return null;

  const doneCount = guide.completedSteps.length;
  const totalCount = GUIDE_STEPS.length;
  const allDone = doneCount >= totalCount;
  const nextStep = GUIDE_STEPS.find((s) => !guide.completedSteps.includes(s.id)) ?? null;

  // Compact single-line contextual strip on non-Home tabs when guide is active
  if (activeTab !== 0) {
    if (!guide.started) return null;
    const currentTabStep = GUIDE_STEPS.find((s) => s.tab === activeTab);
    const currentDone = currentTabStep ? guide.completedSteps.includes(currentTabStep.id) : false;

    return (
      <div className="guide-strip">
        <div className="guide-strip-left">
          <span className="guide-pill">
            {doneCount}/{totalCount}
          </span>
          {allDone ? (
            <span className="guide-strip-text">
              <CheckCircle2 size={14} color="var(--secondary)" /> All 4 steps complete — ready to explore freely.
            </span>
          ) : currentTabStep && !currentDone ? (
            <span className="guide-strip-text">
              <strong>{currentTabStep.title}:</strong> {currentTabStep.hint}
            </span>
          ) : nextStep ? (
            <span className="guide-strip-text">
              <Check size={14} color="var(--secondary)" /> Step done. Up next: <strong>{nextStep.title}</strong>
            </span>
          ) : null}
        </div>
        <div className="guide-strip-actions">
          {!allDone && nextStep && (
            <button
              type="button"
              className="btn btn-tonal btn-sm"
              onClick={() => onGoToStep(nextStep.id)}
            >
              Next step <ArrowRight size={13} />
            </button>
          )}
          <button
            type="button"
            className="icon-btn icon-btn-sm"
            onClick={onDismiss}
            aria-label="Dismiss guide"
            title="Dismiss guide"
          >
            <X size={15} />
          </button>
        </div>
      </div>
    );
  }

  // Collapsed discrete banner on Home before clicking "Start here"
  if (!guide.started) {
    return (
      <div className="guide-banner">
        <div className="guide-banner-main">
          <div className="guide-icon-badge">
            <Sparkles size={16} />
          </div>
          <div>
            <div className="guide-banner-title">New to Nupcia? Follow 4 quick steps</div>
            <div className="guide-banner-sub">
              Budget, Utah Map, AI Concierge, and Event Hub — {doneCount}/{totalCount} completed
            </div>
          </div>
        </div>
        <div className="guide-banner-actions">
          <button type="button" className="btn btn-primary btn-sm" onClick={onStart}>
            Start here <ArrowRight size={14} />
          </button>
          <button
            type="button"
            className="icon-btn icon-btn-sm"
            onClick={onDismiss}
            aria-label="Dismiss guide"
            title="Dismiss guide"
          >
            <X size={16} />
          </button>
        </div>
      </div>
    );
  }

  // Expanded clean 4-step interactive checklist on Home
  return (
    <div className="guide-card">
      <div className="guide-card-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="guide-pill">
            {doneCount}/{totalCount}
          </span>
          <div>
            <div className="guide-banner-title">
              {allDone ? 'Studio Tour Complete' : 'Quick Start Guide'}
            </div>
            <div className="guide-banner-sub">
              {allDone
                ? 'You explored all 4 core workflows. Dismiss anytime.'
                : 'Steps check off automatically as you interact.'}
            </div>
          </div>
        </div>
        <div className="guide-banner-actions">
          {nextStep && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onGoToStep(nextStep.id)}
            >
              Next step <ArrowRight size={14} />
            </button>
          )}
          <button
            type="button"
            className="icon-btn icon-btn-sm"
            onClick={onDismiss}
            aria-label="Dismiss guide"
            title="Dismiss guide"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      <div className="guide-steps-grid">
        {GUIDE_STEPS.map((step, idx) => {
          const done = guide.completedSteps.includes(step.id);
          const isNext = nextStep?.id === step.id;
          return (
            <button
              key={step.id}
              type="button"
              className={`guide-step-item ${done ? 'done' : ''} ${isNext ? 'current' : ''}`}
              onClick={() => {
                if (step.id === 'budget' && activeTab === 0) {
                  onCompleteStep('budget');
                } else {
                  onGoToStep(step.id);
                }
              }}
            >
              <span className={`guide-step-num ${done ? 'done' : ''}`}>
                {done ? <Check size={13} /> : idx + 1}
              </span>
              <span className="guide-step-copy">
                <span className="guide-step-title">{step.title}</span>
                <span className="guide-step-hint">{step.hint}</span>
              </span>
              {!done && <ArrowRight size={14} className="guide-step-arrow" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
