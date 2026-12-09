import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Lock, MapPin, Send, Sparkles, Star } from 'lucide-react';
import { ChatTurn } from '../data/aiConcierge';
import { BudgetRebalancer, RebalanceProposal } from '../domain/budgetRebalancer';
import { ServiceRequest, VendorProfile } from '../domain/models';

interface AiBudgetChatScreenProps {
  turns: ChatTurn[];
  requests: ServiceRequest[];
  isThinking: boolean;
  onSendPrompt: (prompt: string) => void;
  onApplyProposal: (turnId: string, proposal: RebalanceProposal) => void;
  onViewVendorOnMap: (vendorId: string) => void;
  onSendInquiry: (vendor: VendorProfile, pkgTitle: string, budget: number, notes: string) => void;
}

const QUICK_PROMPTS = [
  'Match photography & florals in budget',
  'Prioritize venue & catering without overspending',
  'Save on music & stationery'
];

export function AiBudgetChatScreen({
  turns,
  requests,
  isThinking,
  onSendPrompt,
  onApplyProposal,
  onViewVendorOnMap,
  onSendInquiry
}: AiBudgetChatScreenProps) {
  const [inputText, setInputText] = useState('');
  const [expandedProposals, setExpandedProposals] = useState<Record<string, boolean>>({});
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (turns.length > 1 || isThinking) {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [turns.length, isThinking]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isThinking) return;
    onSendPrompt(inputText);
    setInputText('');
  };

  const activeVendorIds = new Set(
    requests.filter((r) => r.status !== 'CANCELLED' && r.status !== 'REJECTED').map((r) => r.vendorId)
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Clean Header */}
      <div className="section-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={19} color="var(--primary)" />
            <h1 className="font-serif" style={{ fontSize: 28, fontWeight: 700 }}>
              AI Concierge
            </h1>
          </div>
          <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
            Rebalance categories and match Utah County vendors without exceeding your total.
          </p>
        </div>
      </div>

      {/* Chat Stream */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {turns.map((turn) => {
          const showAll = Boolean(expandedProposals[turn.id]);
          const visibleRanges = turn.proposal
            ? showAll
              ? turn.proposal.ranges
              : turn.proposal.ranges.slice(0, 4)
            : [];

          return (
            <div
              key={turn.id}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: turn.fromUser ? 'flex-end' : 'flex-start',
                gap: 8
              }}
            >
              <div
                style={{
                  maxWidth: turn.fromUser ? '78%' : '90%',
                  padding: '12px 16px',
                  borderRadius: turn.fromUser ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                  background: turn.fromUser ? 'var(--primary)' : 'var(--surface)',
                  color: turn.fromUser ? 'var(--on-primary)' : 'var(--text)',
                  border: turn.fromUser ? 'none' : '1px solid var(--outline-variant)',
                  boxShadow: 'var(--shadow-sm)',
                  lineHeight: 1.5,
                  fontSize: 14
                }}
              >
                <div>{turn.text}</div>
                {turn.impactSummary && (
                  <div
                    style={{
                      marginTop: 8,
                      padding: '8px 10px',
                      borderRadius: 10,
                      background: 'var(--tertiary-container)',
                      color: 'var(--on-tertiary-container)',
                      fontSize: 12
                    }}
                  >
                    {turn.impactSummary}
                  </div>
                )}
              </div>

              {/* Compact Rebalance Proposal Card */}
              {turn.proposal && (
                <div className="card-compact" style={{ width: '100%', maxWidth: 580, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                    <span style={{ fontWeight: 700, fontSize: 14, color: 'var(--primary)' }}>
                      Budget Rebalance Proposal
                    </span>
                    <span className="badge badge-secondary">
                      {BudgetRebalancer.formatCurrency(turn.proposal.totalProposed)} /{' '}
                      {BudgetRebalancer.formatCurrency(turn.proposal.totalBudget)}
                    </span>
                  </div>

                  <div style={{ borderTop: '1px solid var(--outline-variant)', paddingTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {visibleRanges.map((r) => {
                      const sign = r.delta > 0 ? '+' : '';
                      return (
                        <div
                          key={r.category}
                          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: 13 }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>#{r.priorityRank}</span>
                            <span style={{ fontWeight: 600 }}>{r.category}</span>
                            {r.locked && <Lock size={11} color="var(--tertiary)" />}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            {r.delta !== 0 && (
                              <span
                                style={{
                                  fontSize: 11.5,
                                  fontWeight: 700,
                                  color: r.delta > 0 ? 'var(--secondary)' : 'var(--tertiary)'
                                }}
                              >
                                {sign}
                                {BudgetRebalancer.formatCurrency(r.delta)}
                              </span>
                            )}
                            <strong>{BudgetRebalancer.formatCurrency(r.suggestedIdeal)}</strong>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {turn.proposal.ranges.length > 4 && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-xs"
                      style={{ alignSelf: 'flex-start' }}
                      onClick={() =>
                        setExpandedProposals((prev) => ({ ...prev, [turn.id]: !prev[turn.id] }))
                      }
                    >
                      {showAll ? 'Show fewer categories' : `Show all ${turn.proposal.ranges.length} categories`}
                    </button>
                  )}

                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ width: '100%' }}
                    disabled={turn.proposalApplied}
                    onClick={() => onApplyProposal(turn.id, turn.proposal!)}
                  >
                    <CheckCircle2 size={15} />
                    {turn.proposalApplied ? 'Budget plan applied' : 'Apply budget plan'}
                  </button>
                </div>
              )}

              {/* Compact Vendor Match Cards */}
              {turn.recommendedVendors && turn.recommendedVendors.length > 0 && (
                <div style={{ width: '100%', maxWidth: 580, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {turn.recommendedVendors.map((sv) => {
                    const inquired = activeVendorIds.has(sv.vendor.id);
                    return (
                      <div
                        key={sv.vendor.id}
                        className="card-subtle"
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: 10
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <strong style={{ fontSize: 14 }}>{sv.vendor.businessName}</strong>
                            <span className="badge badge-secondary">{sv.affinityScore}% match</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                            <span>
                              {sv.vendor.category} · {sv.distanceMiles.toFixed(1)} mi ·{' '}
                              {BudgetRebalancer.formatCurrency(sv.vendor.minPrice)}–
                              {BudgetRebalancer.formatCurrency(sv.vendor.maxPrice)}
                            </span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, color: 'var(--tertiary)', fontWeight: 700 }}>
                              <Star size={12} fill="currentColor" /> {sv.vendor.ratingAvg}
                            </span>
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-xs"
                            onClick={() => onViewVendorOnMap(sv.vendor.id)}
                          >
                            <MapPin size={13} /> Map
                          </button>
                          <button
                            type="button"
                            className={`btn btn-xs ${inquired ? 'btn-secondary' : 'btn-tonal'}`}
                            onClick={() =>
                              onSendInquiry(
                                sv.vendor,
                                `${sv.vendor.category} Package`,
                                Math.max(sv.categoryBudgetAllocated, sv.vendor.minPrice),
                                `Matched via AI Concierge (${sv.affinityScore}% affinity).`
                              )
                            }
                          >
                            {inquired ? 'Inquired ✓' : 'Inquire'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}

        {isThinking && (
          <div className="card-compact" style={{ maxWidth: 340, fontSize: 13, color: 'var(--text-muted)' }}>
            Rebalancing budget &amp; matching local vendors…
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick Prompts */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            className="chip"
            disabled={isThinking}
            onClick={() => onSendPrompt(prompt)}
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Composer */}
      <form
        onSubmit={submit}
        className="card-compact"
        style={{ display: 'flex', gap: 8, padding: 10, alignItems: 'center' }}
      >
        <input
          className="input"
          placeholder="Ask about any category, budget shift, or vendor…"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
        />
        <button
          type="submit"
          className="btn btn-primary btn-sm"
          disabled={!inputText.trim() || isThinking}
          style={{ height: 42, paddingInline: 16 }}
        >
          <Send size={15} /> Send
        </button>
      </form>
    </div>
  );
}
