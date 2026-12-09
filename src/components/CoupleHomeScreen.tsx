import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  Lock,
  LockOpen,
  MapPin,
  Sparkles,
  TrendingUp
} from 'lucide-react';
import { BudgetRebalancer } from '../domain/budgetRebalancer';
import { ReadinessReport } from '../domain/geoMatchEngine';
import { BudgetAllocation, ServiceRequest, ServiceRequestStatus, Wedding } from '../domain/models';
import { GuideProgress, GuideStepId } from '../state/useNupciaStore';
import { GuidedTourBanner } from './GuidedTourBanner';

interface CoupleHomeScreenProps {
  wedding: Wedding | null;
  allocations: BudgetAllocation[];
  requests: ServiceRequest[];
  readiness: ReadinessReport;
  guide: GuideProgress;
  onStartGuide: () => void;
  onDismissGuide: () => void;
  onGoToGuideStep: (step: GuideStepId) => void;
  onCompleteGuideStep: (step: GuideStepId) => void;
  onExecuteNextBestAction: () => void;
  onOptimizeWithAi: (prompt?: string) => void;
  onOpenCategoryOnMap: (category: string) => void;
  onUpdateAllocation: (id: string, allocated: number, spent: number, locked: boolean) => void;
  onRequestAction: (req: ServiceRequest, status: ServiceRequestStatus) => void;
}

export function CoupleHomeScreen({
  wedding,
  allocations,
  requests,
  readiness,
  guide,
  onStartGuide,
  onDismissGuide,
  onGoToGuideStep,
  onCompleteGuideStep,
  onExecuteNextBestAction,
  onOptimizeWithAi,
  onOpenCategoryOnMap,
  onUpdateAllocation,
  onRequestAction
}: CoupleHomeScreenProps) {
  const [editing, setEditing] = useState<BudgetAllocation | null>(null);
  const [allocInput, setAllocInput] = useState('');
  const [spentInput, setSpentInput] = useState('');
  const [lockedInput, setLockedInput] = useState(false);

  const [expandedInquiryId, setExpandedInquiryId] = useState<string | null>(null);
  const [expandedBudgetId, setExpandedBudgetId] = useState<string | null>(null);

  const totalBudget = wedding?.totalBudget ?? 35000;
  const totalAllocated = allocations.reduce((acc, a) => acc + a.allocatedAmount, 0);
  const totalSpent = allocations.reduce((acc, a) => acc + a.spentAmount, 0);

  const openEdit = (alloc: BudgetAllocation) => {
    setEditing(alloc);
    setAllocInput(String(Math.round(alloc.allocatedAmount)));
    setSpentInput(String(Math.round(alloc.spentAmount)));
    setLockedInput(alloc.locked);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Editorial Couple Hero Card */}
      <div className="hero-card">
        <span
          style={{
            display: 'inline-block',
            background: 'rgba(255,255,255,0.16)',
            padding: '4px 12px',
            borderRadius: 999,
            fontSize: 12,
            fontWeight: 600
          }}
        >
          {wedding?.weddingDate ?? 'Date TBD'} • {wedding?.city ?? 'Provo, UT'}
        </span>

        <h1 className="font-serif" style={{ fontSize: 38, fontWeight: 700, marginTop: 10, lineHeight: 1.08 }}>
          {wedding?.brideName ?? 'Emma'} &amp; {wedding?.partnerName ?? 'Liam'}
        </h1>

        {wedding && (
          <p style={{ fontSize: 13, opacity: 0.86, marginTop: 4 }}>
            {wedding.styleTags.slice(0, 3).join(' · ')} • {wedding.estimatedGuests} guests •{' '}
            {wedding.ceremonyType}
          </p>
        )}

        <div className="grid-3" style={{ marginTop: 16 }}>
          <MetricPill label="Total Budget" value={BudgetRebalancer.formatCurrency(totalBudget)} />
          <MetricPill label="Committed" value={BudgetRebalancer.formatCurrency(totalSpent)} />
          <MetricPill label="Readiness Index" value={`${readiness.score}%`} />
        </div>
      </div>

      {/* Discrete 4-Step Guided Onboarding Banner / Checklist */}
      <GuidedTourBanner
        guide={guide}
        activeTab={0}
        onStart={onStartGuide}
        onDismiss={onDismissGuide}
        onGoToStep={onGoToGuideStep}
        onCompleteStep={onCompleteGuideStep}
      />

      {/* Next Best Action */}
      <div
        className="card"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 14
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 220 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <TrendingUp size={16} color="var(--secondary)" />
            <span style={{ fontSize: 12, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
              Next Best Action
            </span>
            <span className="badge badge-secondary">Health {readiness.budgetHealth}/100</span>
          </div>
          <div style={{ fontWeight: 700, fontSize: 16, color: 'var(--primary)' }}>
            {readiness.nextBestActionTitle}
          </div>
          <p style={{ color: 'var(--text-muted)', fontSize: 13, lineHeight: 1.4 }}>
            {readiness.nextBestActionSubtitle}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onExecuteNextBestAction}
          >
            Go now <ArrowRight size={14} />
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => onOptimizeWithAi()}
          >
            <Sparkles size={14} /> Optimize with AI
          </button>
        </div>
      </div>

      {/* Compact Vendor Inquiries (Progressive Disclosure) */}
      {requests.length > 0 && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="section-header">
            <h2 className="font-serif" style={{ fontSize: 22, fontWeight: 700 }}>
              Vendor Inquiries ({requests.length})
            </h2>
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              onClick={() => onGoToGuideStep('map')}
            >
              Browse Utah Map <ArrowRight size={13} />
            </button>
          </div>

          <div className="list-surface">
            {requests.slice(0, 6).map((req) => {
              const isOpen = expandedInquiryId === req.id;
              return (
                <div key={req.id} className={`list-row ${isOpen ? 'expanded' : ''}`}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      cursor: 'pointer'
                    }}
                    onClick={() => setExpandedInquiryId(isOpen ? null : req.id)}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 700, fontSize: 14 }}>{req.vendorName}</span>
                        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {req.category}
                        </span>
                        <StatusBadge status={req.status} />
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--primary)', fontWeight: 600, marginTop: 2 }}>
                        {req.status === 'COUNTERED' && req.counterOfferBudget > 0
                          ? `${BudgetRebalancer.formatCurrency(req.proposedBudget)} → Counteroffer ${BudgetRebalancer.formatCurrency(req.counterOfferBudget)}`
                          : BudgetRebalancer.formatCurrency(req.proposedBudget)}
                      </div>
                    </div>

                    <div
                      style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      {req.status === 'COUNTERED' && (
                        <button
                          type="button"
                          className="btn btn-primary btn-xs"
                          onClick={() => onRequestAction(req, 'ACCEPTED')}
                        >
                          <CheckCircle2 size={13} /> Accept
                        </button>
                      )}
                      <button
                        type="button"
                        className="icon-btn icon-btn-sm"
                        aria-label="Toggle inquiry details"
                        onClick={() => setExpandedInquiryId(isOpen ? null : req.id)}
                      >
                        {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div
                      style={{
                        marginTop: 10,
                        paddingTop: 10,
                        borderTop: '1px dashed var(--outline-variant)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-end',
                        flexWrap: 'wrap',
                        gap: 10
                      }}
                    >
                      <div style={{ fontSize: 12.5, color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: 3 }}>
                        <div>
                          <strong>Package:</strong> {req.catalogItemTitle} • {req.eventDate}
                        </div>
                        {req.notes && <div>{req.notes}</div>}
                      </div>

                      {(req.status === 'COUNTERED' || req.status === 'PENDING' || req.status === 'ACCEPTED') && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs"
                          style={{ color: 'var(--error)' }}
                          onClick={() => onRequestAction(req, 'CANCELLED')}
                        >
                          Cancel inquiry
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Compact Priority Budget Plan (8 Categories) */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="section-header">
          <div>
            <h2 className="font-serif" style={{ fontSize: 22, fontWeight: 700 }}>
              Priority Budget Plan
            </h2>
            <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              {BudgetRebalancer.formatCurrency(totalAllocated)} allocated of{' '}
              {BudgetRebalancer.formatCurrency(totalBudget)} • Click any row to edit or match vendors
            </p>
          </div>
          <button
            type="button"
            className="btn btn-tonal btn-sm"
            onClick={() => onOptimizeWithAi()}
          >
            <Sparkles size={14} /> AI Rebalance
          </button>
        </div>

        <div className="list-surface">
          {allocations.map((alloc) => {
            const pct =
              alloc.allocatedAmount > 0
                ? Math.min(100, (alloc.spentAmount / alloc.allocatedAmount) * 100)
                : 0;
            const isOver = alloc.spentAmount > alloc.allocatedAmount && alloc.allocatedAmount > 0;
            const isExpanded = expandedBudgetId === alloc.id;

            return (
              <div
                key={alloc.id}
                className={`list-row ${isExpanded ? 'expanded' : ''}`}
                style={{ cursor: 'pointer' }}
                onClick={() => setExpandedBudgetId(isExpanded ? null : alloc.id)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: '50%',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 11.5,
                      fontWeight: 700,
                      flexShrink: 0,
                      background:
                        alloc.priorityRank <= 2 ? 'var(--primary-container)' : 'var(--surface-variant)',
                      color: alloc.priorityRank <= 2 ? 'var(--primary)' : 'var(--text-muted)'
                    }}
                  >
                    #{alloc.priorityRank}
                  </span>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontWeight: 700, fontSize: 14 }}>{alloc.category}</span>
                        {alloc.locked && (
                          <Lock size={12} color="var(--tertiary)" aria-label="Locked" />
                        )}
                      </div>
                      <span
                        style={{
                          fontSize: 12.5,
                          fontWeight: 600,
                          color: isOver ? 'var(--error)' : 'var(--text-muted)',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        <strong style={{ color: isOver ? 'var(--error)' : 'var(--text)' }}>
                          {BudgetRebalancer.formatCurrency(alloc.spentAmount)}
                        </strong>{' '}
                        / {BudgetRebalancer.formatCurrency(alloc.allocatedAmount)}
                      </span>
                    </div>

                    <div className="progress-track" style={{ marginTop: 6, height: 5 }}>
                      <div
                        className={`progress-fill ${isOver ? 'over' : ''}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {/* Quick controls revealed cleanly on hover or expansion */}
                  <div
                    className="row-hover-actions"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      className="icon-btn icon-btn-sm"
                      title={alloc.locked ? 'Unlock during AI rebalance' : 'Lock during AI rebalance'}
                      onClick={() =>
                        onUpdateAllocation(
                          alloc.id,
                          alloc.allocatedAmount,
                          alloc.spentAmount,
                          !alloc.locked
                        )
                      }
                      style={{ color: alloc.locked ? 'var(--tertiary)' : 'var(--text-muted)' }}
                    >
                      {alloc.locked ? <Lock size={15} /> : <LockOpen size={15} />}
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn-sm"
                      title="Edit category"
                      onClick={() => openEdit(alloc)}
                    >
                      <Edit3 size={15} />
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div
                    style={{
                      marginTop: 10,
                      paddingTop: 10,
                      paddingLeft: 38,
                      borderTop: '1px dashed var(--outline-variant)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 8
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {alloc.notes || `Priority #${alloc.priorityRank}`} •{' '}
                      {Math.round(pct)}% committed
                    </span>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-xs"
                        onClick={() => onOpenCategoryOnMap(alloc.category)}
                      >
                        <MapPin size={12} /> Find vendors
                      </button>
                      <button
                        type="button"
                        className="btn btn-tonal btn-xs"
                        onClick={() => openEdit(alloc)}
                      >
                        <Edit3 size={12} /> Edit amount
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Edit Allocation Modal */}
      {editing && (
        <div className="modal-backdrop" onClick={() => setEditing(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-serif" style={{ fontSize: 24, fontWeight: 700 }}>
              Edit {editing.category}
            </h3>
            <div className="field">
              <label>Allocated budget (USD)</label>
              <input
                className="input"
                type="number"
                value={allocInput}
                onChange={(e) => setAllocInput(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Committed / spent (USD)</label>
              <input
                className="input"
                type="number"
                value={spentInput}
                onChange={(e) => setSpentInput(e.target.value)}
              />
            </div>
            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 13 }}>
              <span>Lock during AI rebalance</span>
              <input
                type="checkbox"
                checked={lockedInput}
                onChange={(e) => setLockedInput(e.target.checked)}
                style={{ width: 17, height: 17, accentColor: 'var(--primary)' }}
              />
            </label>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  onUpdateAllocation(
                    editing.id,
                    Number(allocInput) || editing.allocatedAmount,
                    Number(spentInput) || 0,
                    lockedInput
                  );
                  setEditing(null);
                }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MetricPill({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ background: 'rgba(255,255,255,0.14)', borderRadius: 14, padding: '10px 14px' }}>
      <div style={{ fontSize: 11, opacity: 0.82 }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 700, marginTop: 1 }}>{value}</div>
    </div>
  );
}

export function StatusBadge({ status }: { status: ServiceRequestStatus }) {
  const map: Record<ServiceRequestStatus, { label: string; cls: string }> = {
    ACCEPTED: { label: 'Accepted', cls: 'badge-secondary' },
    COUNTERED: { label: 'Counteroffer', cls: 'badge-tertiary' },
    COMPLETED: { label: 'Completed', cls: 'badge-secondary' },
    REJECTED: { label: 'Declined', cls: 'badge-error' },
    CANCELLED: { label: 'Cancelled', cls: 'badge-muted' },
    PENDING: { label: 'Pending', cls: 'badge-primary' }
  };
  const info = map[status];
  return <span className={`badge ${info.cls}`}>{info.label}</span>;
}
