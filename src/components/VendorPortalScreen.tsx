import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Edit3,
  Heart,
  Lock,
  Package,
  Plus,
  Trash2
} from 'lucide-react';
import { BudgetRebalancer } from '../domain/budgetRebalancer';
import {
  DefaultWeddingCatalog,
  ServiceRequest,
  ServiceRequestStatus,
  VendorCalendarBlock,
  VendorCatalogItem,
  VendorProfile,
  VendorTask
} from '../domain/models';
import { StatusBadge } from './CoupleHomeScreen';

interface VendorPortalScreenProps {
  vendorProfile: VendorProfile | null;
  catalogItems: VendorCatalogItem[];
  requests: ServiceRequest[];
  tasks: VendorTask[];
  calendarBlocks: VendorCalendarBlock[];
  onAcceptRequest: (req: ServiceRequest) => void;
  onCounterOffer: (reqId: string, amount: number, notes: string) => void;
  onTransitionRequest: (req: ServiceRequest, status: ServiceRequestStatus) => void;
  onCycleTask: (task: VendorTask) => void;
  onSaveProfile: (
    profile: Omit<VendorProfile, 'id' | 'ownerId' | 'ratingAvg' | 'completedEventsCount'>
  ) => void;
  onSaveCatalogItem: (item: {
    id?: string;
    title: string;
    description: string;
    basePrice: number;
    pricingUnit: string;
    active: boolean;
  }) => void;
  onAddManualBlock: (title: string, date: string) => void;
  onDeleteCalendarBlock: (blockId: string) => void;
}

export function VendorPortalScreen(props: VendorPortalScreenProps) {
  const [tab, setTab] = useState(0);

  // Strictly scope all inquiries, tasks, and booked calendar dates to the active vendor studio
  const scopedRequests = useMemo(() => {
    if (!props.vendorProfile) return props.requests;
    return props.requests.filter((r) => r.vendorId === props.vendorProfile!.id);
  }, [props.requests, props.vendorProfile]);

  const scopedRequestIds = useMemo(
    () => new Set(scopedRequests.map((r) => r.id)),
    [scopedRequests]
  );

  const scopedTasks = useMemo(() => {
    if (!props.vendorProfile) return props.tasks;
    return props.tasks.filter(
      (t) =>
        scopedRequestIds.has(t.serviceRequestId) ||
        t.category.toLowerCase() === props.vendorProfile!.category.toLowerCase()
    );
  }, [props.tasks, props.vendorProfile, scopedRequestIds]);

  const scopedCalendarBlocks = useMemo(() => {
    if (!props.vendorProfile) return props.calendarBlocks;
    return props.calendarBlocks.filter(
      (b) => b.blockType === 'MANUAL_BLOCK' || scopedRequestIds.has(b.serviceRequestId)
    );
  }, [props.calendarBlocks, props.vendorProfile, scopedRequestIds]);

  const pendingCount = scopedRequests.filter(
    (r) => r.status === 'PENDING' || r.status === 'COUNTERED'
  ).length;
  const activeTaskCount = scopedTasks.filter(
    (t) => t.status !== 'COMPLETED' && t.status !== 'CANCELLED'
  ).length;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [tab]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Clean Vendor Banner */}
      <div
        className="hero-card"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12
        }}
      >
        <div>
          <span style={{ fontSize: 11, fontWeight: 700, opacity: 0.85, letterSpacing: '0.09em' }}>
            VENDOR PORTAL B2B · {(props.vendorProfile?.category || 'Photography').toUpperCase()}
          </span>
          <h1 className="font-serif" style={{ fontSize: 32, fontWeight: 700, marginTop: 2, lineHeight: 1.1 }}>
            {props.vendorProfile?.businessName || 'Wasatch Light & Film Co.'}
          </h1>
          <p style={{ fontSize: 13, opacity: 0.88, marginTop: 4 }}>
            {pendingCount} open inquir{pendingCount === 1 ? 'y' : 'ies'} · {activeTaskCount} active tasks
          </p>
        </div>
      </div>

      <div className="subtabs">
        <button type="button" className={`subtab ${tab === 0 ? 'active' : ''}`} onClick={() => setTab(0)}>
          <ClipboardCheck size={15} /> Inquiries &amp; Tasks
        </button>
        <button type="button" className={`subtab ${tab === 1 ? 'active' : ''}`} onClick={() => setTab(1)}>
          <Package size={15} /> Catalog &amp; Profile
        </button>
        <button type="button" className={`subtab ${tab === 2 ? 'active' : ''}`} onClick={() => setTab(2)}>
          <Calendar size={15} /> Unified Calendar
        </button>
        <button type="button" className={`subtab ${tab === 3 ? 'active' : ''}`} onClick={() => setTab(3)}>
          <BarChart3 size={15} /> Analytics
        </button>
      </div>

      {tab === 0 && (
        <InquiriesAndTasksTab
          vendorName={props.vendorProfile?.businessName || 'Wasatch Light & Film Co.'}
          vendorCategory={props.vendorProfile?.category || 'Photography'}
          requests={scopedRequests}
          tasks={scopedTasks}
          onAccept={props.onAcceptRequest}
          onCounterOffer={props.onCounterOffer}
          onTransition={props.onTransitionRequest}
          onCycleTask={props.onCycleTask}
        />
      )}
      {tab === 1 && (
        <CatalogTab
          profile={props.vendorProfile}
          catalogItems={props.catalogItems}
          onSaveProfile={props.onSaveProfile}
          onSaveCatalogItem={props.onSaveCatalogItem}
        />
      )}
      {tab === 2 && (
        <CalendarTab
          vendorName={props.vendorProfile?.businessName || 'Wasatch Light & Film Co.'}
          blocks={scopedCalendarBlocks}
          tasks={scopedTasks}
          onAddBlock={props.onAddManualBlock}
          onDeleteBlock={props.onDeleteCalendarBlock}
        />
      )}
      {tab === 3 && (
        <AnalyticsTab
          profile={props.vendorProfile}
          requests={scopedRequests}
          tasks={scopedTasks}
        />
      )}
    </div>
  );
}

function InquiriesAndTasksTab({
  vendorName,
  vendorCategory,
  requests,
  tasks,
  onAccept,
  onCounterOffer,
  onTransition,
  onCycleTask
}: {
  vendorName: string;
  vendorCategory: string;
  requests: ServiceRequest[];
  tasks: VendorTask[];
  onAccept: (r: ServiceRequest) => void;
  onCounterOffer: (id: string, amount: number, notes: string) => void;
  onTransition: (r: ServiceRequest, st: ServiceRequestStatus) => void;
  onCycleTask: (t: VendorTask) => void;
}) {
  const [filter, setFilter] = useState<'ALL' | 'OPEN' | 'BOOKED'>('ALL');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [counterTarget, setCounterTarget] = useState<ServiceRequest | null>(null);
  const [counterAmount, setCounterAmount] = useState('');
  const [counterNotes, setCounterNotes] = useState('');

  const activeTasks = tasks.filter((t) => t.status !== 'CANCELLED');
  const visibleRequests = requests.filter((r) => {
    if (filter === 'OPEN') return r.status === 'PENDING' || r.status === 'COUNTERED';
    if (filter === 'BOOKED') return r.status === 'ACCEPTED' || r.status === 'COMPLETED';
    return true;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Incoming Inquiries */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="section-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h2 className="font-serif" style={{ fontSize: 22, fontWeight: 700 }}>
                Inquiries ({visibleRequests.length})
              </h2>
              <span className="badge badge-muted">{vendorCategory}</span>
            </div>
            <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              {vendorName} inquiries · Accepting locks the date and creates 4 tasks.
            </p>
          </div>
          <div className="segmented">
            {([
              ['ALL', 'All'],
              ['OPEN', 'Open'],
              ['BOOKED', 'Booked']
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`segmented-btn ${filter === key ? 'active' : ''}`}
                onClick={() => setFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="list-surface">
          {visibleRequests.length === 0 ? (
            <div style={{ padding: 20, textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
              No inquiries in this filter.
            </div>
          ) : (
            visibleRequests.map((req) => {
              const isOpen = expandedId === req.id;
              return (
                <div key={req.id} className={`list-row ${isOpen ? 'expanded' : ''}`}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 10,
                      cursor: 'pointer'
                    }}
                    onClick={() => setExpandedId(isOpen ? null : req.id)}
                  >
                    <div style={{ minWidth: 180, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 700, fontSize: 14.5 }}>{req.coupleName}</span>
                        <StatusBadge status={req.status} />
                      </div>
                      <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                        {req.eventDate} · <strong style={{ color: 'var(--primary)' }}>{BudgetRebalancer.formatCurrency(req.proposedBudget)}</strong>
                        {req.counterOfferBudget > 0 &&
                          ` → ${BudgetRebalancer.formatCurrency(req.counterOfferBudget)}`}
                      </div>
                    </div>

                    <div
                      style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      {(req.status === 'PENDING' || req.status === 'COUNTERED') && (
                        <>
                          <button type="button" className="btn btn-primary btn-xs" onClick={() => onAccept(req)}>
                            <CheckCircle2 size={13} /> Accept
                          </button>
                          {req.status === 'PENDING' && (
                            <button
                              type="button"
                              className="btn btn-tonal btn-xs"
                              onClick={() => {
                                setCounterTarget(req);
                                setCounterAmount(String(Math.round(req.proposedBudget)));
                                setCounterNotes('Extended coverage included at this rate.');
                              }}
                            >
                              Counter
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs"
                            onClick={() => onTransition(req, 'REJECTED')}
                          >
                            Decline
                          </button>
                        </>
                      )}

                      {req.status === 'ACCEPTED' && (
                        <>
                          <button
                            type="button"
                            className="btn btn-primary btn-xs"
                            onClick={() => onTransition(req, 'COMPLETED')}
                          >
                            Complete
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs"
                            onClick={() => onTransition(req, 'CANCELLED')}
                          >
                            Cancel
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        className="icon-btn icon-btn-sm"
                        aria-label="Toggle inquiry details"
                        onClick={() => setExpandedId(isOpen ? null : req.id)}
                      >
                        {isOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div
                      style={{
                        marginTop: 8,
                        paddingTop: 8,
                        borderTop: '1px dashed var(--outline-variant)',
                        fontSize: 12.5,
                        color: 'var(--text-muted)'
                      }}
                    >
                      <div>
                        <strong>Package:</strong> {req.catalogItemTitle}
                      </div>
                      {req.notes && <div style={{ marginTop: 2 }}>{req.notes}</div>}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Operational Task Board */}
      <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div>
          <h2 className="font-serif" style={{ fontSize: 22, fontWeight: 700 }}>
            Operational Tasks ({activeTasks.length})
          </h2>
          <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            Click a row to cycle status: Pending → In Progress → Done.
          </p>
        </div>

        <div className="list-surface">
          {activeTasks.map((task) => (
            <div
              key={task.id}
              className="list-row"
              onClick={() => onCycleTask(task)}
              style={{
                cursor: 'pointer',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{task.title}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  <span style={{ color: 'var(--primary)', fontWeight: 600 }}>{task.coupleName}</span> · Due:{' '}
                  {task.dueDate}
                </div>
              </div>
              <span
                className={`badge ${
                  task.status === 'COMPLETED'
                    ? 'badge-secondary'
                    : task.status === 'IN_PROGRESS'
                      ? 'badge-tertiary'
                      : 'badge-muted'
                }`}
              >
                {task.status === 'COMPLETED'
                  ? 'Done ✓'
                  : task.status === 'IN_PROGRESS'
                    ? 'In Progress'
                    : 'Pending'}
              </span>
            </div>
          ))}
        </div>
      </section>

      {counterTarget && (
        <div className="modal-backdrop" onClick={() => setCounterTarget(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-serif" style={{ fontSize: 24, fontWeight: 700 }}>
              Counteroffer · {counterTarget.coupleName}
            </h3>
            <div className="field">
              <label>Suggested amount (USD)</label>
              <input className="input" type="number" value={counterAmount} onChange={(e) => setCounterAmount(e.target.value)} />
            </div>
            <div className="field">
              <label>Note</label>
              <textarea className="textarea" value={counterNotes} onChange={(e) => setCounterNotes(e.target.value)} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setCounterTarget(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  onCounterOffer(
                    counterTarget.id,
                    Number(counterAmount) || counterTarget.proposedBudget,
                    counterNotes
                  );
                  setCounterTarget(null);
                }}
              >
                Send
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CatalogTab({
  profile,
  catalogItems,
  onSaveProfile,
  onSaveCatalogItem
}: {
  profile: VendorProfile | null;
  catalogItems: VendorCatalogItem[];
  onSaveProfile: VendorPortalScreenProps['onSaveProfile'];
  onSaveCatalogItem: VendorPortalScreenProps['onSaveCatalogItem'];
}) {
  const [editingProfile, setEditingProfile] = useState(false);

  const [businessName, setBusinessName] = useState(profile?.businessName ?? 'Wasatch Bridal Studio');
  const [category, setCategory] = useState(profile?.category ?? 'Photography');
  const [description, setDescription] = useState(
    profile?.description ??
      'Editorial Utah County wedding coverage with digital gallery and linen album.'
  );
  const [city, setCity] = useState(
    DefaultWeddingCatalog.CITIES.find((c) => c.name === profile?.city) ??
      DefaultWeddingCatalog.CITIES[0]
  );
  const [minPrice, setMinPrice] = useState(String(Math.round(profile?.minPrice ?? 2200)));
  const [maxPrice, setMaxPrice] = useState(String(Math.round(profile?.maxPrice ?? 5500)));
  const [radiusMi, setRadiusMi] = useState(
    String(Math.round((profile?.coverageRadiusKm ?? 48) * 0.621371))
  );
  const [styles, setStyles] = useState<string[]>(profile?.styleTags ?? ['Editorial', 'Classic']);
  const [published, setPublished] = useState(profile?.published ?? true);

  const [showPkgModal, setShowPkgModal] = useState(false);
  const [pkgTitle, setPkgTitle] = useState('');
  const [pkgDesc, setPkgDesc] = useState('');
  const [pkgPrice, setPkgPrice] = useState('3200');
  const [pkgUnit, setPkgUnit] = useState('Per event');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Clean Profile Summary Card (Expandable Editor) */}
      <div className="card-compact" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="section-header">
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h2 className="font-serif" style={{ fontSize: 22, fontWeight: 700 }}>
                {businessName}
              </h2>
              <span className={`badge ${published ? 'badge-secondary' : 'badge-muted'}`}>
                {published ? 'Live on Map' : 'Hidden'}
              </span>
            </div>
            <p style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
              {category} · {city.name} ({radiusMi} mi) ·{' '}
              {BudgetRebalancer.formatCurrency(Number(minPrice) || 0)}–
              {BudgetRebalancer.formatCurrency(Number(maxPrice) || 0)}
            </p>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setEditingProfile((v) => !v)}
          >
            <Edit3 size={14} /> {editingProfile ? 'Close editor' : 'Edit profile'}
          </button>
        </div>

        {!editingProfile ? (
          <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.45 }}>
            {description}
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 8, borderTop: '1px solid var(--outline-variant)' }}>
            <div className="grid-2">
              <div className="field">
                <label>Business name</label>
                <input className="input" value={businessName} onChange={(e) => setBusinessName(e.target.value)} />
              </div>
              <div className="field">
                <label>Category</label>
                <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
                  {DefaultWeddingCatalog.CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field">
              <label>Description</label>
              <textarea className="textarea" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>

            <div className="grid-2">
              <div className="field">
                <label>Base city</label>
                <select
                  className="select"
                  value={city.name}
                  onChange={(e) => {
                    const found = DefaultWeddingCatalog.CITIES.find((c) => c.name === e.target.value);
                    if (found) setCity(found);
                  }}
                >
                  {DefaultWeddingCatalog.CITIES.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Radius (miles)</label>
                <input className="input" type="number" value={radiusMi} onChange={(e) => setRadiusMi(e.target.value)} />
              </div>
            </div>

            <div className="grid-2">
              <div className="field">
                <label>Min price (USD)</label>
                <input className="input" type="number" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} />
              </div>
              <div className="field">
                <label>Max price (USD)</label>
                <input className="input" type="number" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} />
              </div>
            </div>

            <div className="field">
              <label>Styles (up to 4)</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {DefaultWeddingCatalog.STYLE_TAGS.map((tag) => {
                  const active = styles.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      className={`chip ${active ? 'selected' : ''}`}
                      onClick={() =>
                        setStyles((prev) =>
                          prev.includes(tag)
                            ? prev.length > 1
                              ? prev.filter((t) => t !== tag)
                              : prev
                            : prev.length < 4
                              ? [...prev, tag]
                              : prev
                        )
                      }
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13 }}>
              <input
                type="checkbox"
                checked={published}
                onChange={(e) => setPublished(e.target.checked)}
                style={{ width: 16, height: 16, accentColor: 'var(--primary)' }}
              />
              Visible on Utah Map &amp; AI Concierge
            </label>

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  onSaveProfile({
                    businessName,
                    category,
                    description,
                    city: city.name,
                    lat: city.lat,
                    lng: city.lng,
                    coverageRadiusKm: Math.max(5, (Number(radiusMi) || 30) * 1.60934),
                    minPrice: Number(minPrice) || 2200,
                    maxPrice: Number(maxPrice) || 5500,
                    styleTags: styles,
                    published
                  });
                  setEditingProfile(false);
                }}
              >
                Save profile
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditingProfile(false)}>
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Service Packages */}
      <div className="section-header">
        <h2 className="font-serif" style={{ fontSize: 22, fontWeight: 700 }}>
          Service Packages ({catalogItems.length})
        </h2>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowPkgModal(true)}>
          <Plus size={14} /> New package
        </button>
      </div>

      <div className="grid-2">
        {catalogItems.map((item) => (
          <div
            key={item.id}
            className="card-compact"
            style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}
          >
            <div>
              <div style={{ fontWeight: 700, fontSize: 14.5 }}>{item.title}</div>
              <div style={{ fontSize: 12.5, color: 'var(--primary)', fontWeight: 600, marginTop: 2 }}>
                {BudgetRebalancer.formatCurrency(item.basePrice)} · {item.pricingUnit}
              </div>
              <p style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 4, lineHeight: 1.4 }}>
                {item.description}
              </p>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: 'var(--text-muted)', flexShrink: 0 }}>
              <input
                type="checkbox"
                checked={item.active}
                onChange={(e) => onSaveCatalogItem({ ...item, active: e.target.checked })}
                style={{ width: 17, height: 17, accentColor: 'var(--primary)' }}
              />
              Active
            </label>
          </div>
        ))}
      </div>

      {showPkgModal && (
        <div className="modal-backdrop" onClick={() => setShowPkgModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-serif" style={{ fontSize: 24, fontWeight: 700 }}>
              New Service Package
            </h3>
            <div className="field">
              <label>Title</label>
              <input className="input" value={pkgTitle} onChange={(e) => setPkgTitle(e.target.value)} />
            </div>
            <div className="field">
              <label>Includes</label>
              <textarea className="textarea" value={pkgDesc} onChange={(e) => setPkgDesc(e.target.value)} />
            </div>
            <div className="grid-2">
              <div className="field">
                <label>Base price (USD)</label>
                <input className="input" type="number" value={pkgPrice} onChange={(e) => setPkgPrice(e.target.value)} />
              </div>
              <div className="field">
                <label>Unit</label>
                <input className="input" value={pkgUnit} onChange={(e) => setPkgUnit(e.target.value)} />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowPkgModal(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  onSaveCatalogItem({
                    title: pkgTitle,
                    description: pkgDesc,
                    basePrice: Number(pkgPrice) || 1800,
                    pricingUnit: pkgUnit,
                    active: true
                  });
                  setShowPkgModal(false);
                  setPkgTitle('');
                  setPkgDesc('');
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

function CalendarTab({
  vendorName,
  blocks,
  tasks,
  onAddBlock,
  onDeleteBlock
}: {
  vendorName: string;
  blocks: VendorCalendarBlock[];
  tasks: VendorTask[];
  onAddBlock: (title: string, date: string) => void;
  onDeleteBlock: (id: string) => void;
}) {
  const [viewFilter, setViewFilter] = useState<'ALL' | 'WEDDINGS' | 'BLOCKED' | 'DEADLINES'>('ALL');
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('Private event block');
  const [date, setDate] = useState('2027-07-10');

  const bookedWeddings = blocks.filter((b) => b.blockType === 'BOOKED');
  const manualBlocks = blocks.filter((b) => b.blockType === 'MANUAL_BLOCK');
  const upcomingTasks = tasks.filter((t) => t.status !== 'COMPLETED' && t.status !== 'CANCELLED');

  const showWeddings = viewFilter === 'ALL' || viewFilter === 'WEDDINGS';
  const showManual = viewFilter === 'ALL' || viewFilter === 'BLOCKED';
  const showDeadlines = viewFilter === 'ALL' || viewFilter === 'DEADLINES';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="section-header">
        <div>
          <h2 className="font-serif" style={{ fontSize: 22, fontWeight: 700 }}>
            Unified Calendar
          </h2>
          <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            {vendorName} · Confirmed weddings, manual date blocks, and task deadlines.
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowAdd(true)}>
          <Plus size={14} /> Block date
        </button>
      </div>

      {/* Category Filter Strip */}
      <div className="segmented" style={{ alignSelf: 'flex-start', flexWrap: 'wrap' }}>
        {([
          ['ALL', `All (${bookedWeddings.length + manualBlocks.length + upcomingTasks.length})`],
          ['WEDDINGS', `Weddings (${bookedWeddings.length})`],
          ['BLOCKED', `Blocked (${manualBlocks.length})`],
          ['DEADLINES', `Deadlines (${upcomingTasks.length})`]
        ] as const).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`segmented-btn ${viewFilter === key ? 'active' : ''}`}
            onClick={() => setViewFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 1. Confirmed Weddings */}
      {showWeddings && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: 'var(--secondary)' }}>
            <Heart size={14} /> Confirmed Weddings ({bookedWeddings.length})
          </div>
          {bookedWeddings.length === 0 ? (
            <div className="card-subtle" style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              No confirmed weddings on the calendar yet.
            </div>
          ) : (
            <div className="grid-2">
              {bookedWeddings.map((b) => (
                <div
                  key={b.id}
                  className="card-compact"
                  style={{
                    borderLeft: '4px solid var(--secondary)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>{b.title}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                      {b.startDate}
                    </div>
                  </div>
                  <span className="badge badge-secondary">Confirmed Wedding</span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 2. Manual Date Blocks */}
      {showManual && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: 'var(--tertiary)' }}>
            <Lock size={14} /> Manual Date Blocks ({manualBlocks.length})
          </div>
          {manualBlocks.length === 0 ? (
            <div className="card-subtle" style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              No manual date blocks added.
            </div>
          ) : (
            <div className="grid-2">
              {manualBlocks.map((b) => (
                <div
                  key={b.id}
                  className="card-compact"
                  style={{
                    borderLeft: '4px solid var(--tertiary)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>{b.title}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                      {b.startDate}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span className="badge badge-tertiary">Blocked Date</span>
                    <button
                      type="button"
                      className="icon-btn icon-btn-sm"
                      aria-label="Remove block"
                      title="Remove block"
                      onClick={() => onDeleteBlock(b.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 3. Upcoming Task Deadlines */}
      {showDeadlines && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: 'var(--primary)' }}>
            <Clock size={14} /> Milestone Deadlines ({upcomingTasks.length})
          </div>
          {upcomingTasks.length === 0 ? (
            <div className="card-subtle" style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              All operational milestones are complete.
            </div>
          ) : (
            <div className="list-surface">
              {upcomingTasks.map((t) => (
                <div
                  key={t.id}
                  className="list-row"
                  style={{
                    borderLeft: '4px solid var(--primary)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                    flexWrap: 'wrap'
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>{t.title}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {t.coupleName} · Event {t.eventDate}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="badge badge-primary">Due: {t.dueDate}</span>
                    <span className={`badge ${t.status === 'IN_PROGRESS' ? 'badge-tertiary' : 'badge-muted'}`}>
                      {t.status === 'IN_PROGRESS' ? 'In Progress' : 'Pending'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {showAdd && (
        <div className="modal-backdrop" onClick={() => setShowAdd(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-serif" style={{ fontSize: 24, fontWeight: 700 }}>
              Block Date
            </h3>
            <div className="field">
              <label>Reason</label>
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="field">
              <label>Date</label>
              <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowAdd(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  onAddBlock(title, date);
                  setShowAdd(false);
                }}
              >
                Block
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AnalyticsTab({
  profile,
  requests,
  tasks
}: {
  profile: VendorProfile | null;
  requests: ServiceRequest[];
  tasks: VendorTask[];
}) {
  const [hoveredBar, setHoveredBar] = useState<string | null>(null);

  const requestValue = (r: ServiceRequest) =>
    r.counterOfferBudget > 0 ? r.counterOfferBudget : r.proposedBudget;

  const openRequests = requests.filter((r) => r.status === 'PENDING' || r.status === 'COUNTERED');
  const acceptedRequests = requests.filter((r) => r.status === 'ACCEPTED');
  const completedRequests = requests.filter((r) => r.status === 'COMPLETED');
  const acceptedOrCompleted = [...acceptedRequests, ...completedRequests];
  const conversionRate =
    requests.length > 0 ? Math.round((acceptedOrCompleted.length / requests.length) * 100) : 0;

  const openRevenue = openRequests.reduce((acc, r) => acc + requestValue(r), 0);
  const pipelineRevenue = acceptedRequests.reduce((acc, r) => acc + requestValue(r), 0);
  const fulfilledRevenue = completedRequests.reduce((acc, r) => acc + requestValue(r), 0);

  const activeTasks = tasks.filter((t) => t.status !== 'CANCELLED');
  const doneTasks = tasks.filter((t) => t.status === 'COMPLETED');

  const bars = [
    {
      label: 'Open Inquiries',
      value: openRequests.length,
      detail: `${openRequests.length} open (${BudgetRebalancer.formatCurrency(openRevenue)} potential)`,
      color: 'var(--tertiary)'
    },
    {
      label: 'Accepted',
      value: acceptedRequests.length,
      detail: `${acceptedRequests.length} booked (${BudgetRebalancer.formatCurrency(pipelineRevenue)} pipeline)`,
      color: 'var(--primary)'
    },
    {
      label: 'Completed',
      value: completedRequests.length,
      detail: `${completedRequests.length} fulfilled (${BudgetRebalancer.formatCurrency(fulfilledRevenue)} revenue)`,
      color: 'var(--secondary)'
    },
    {
      label: 'Tasks Done',
      value: doneTasks.length,
      detail: `${doneTasks.length} of ${activeTasks.length} milestones completed`,
      color: 'var(--primary)'
    }
  ];
  const maxVal = Math.max(1, ...bars.map((b) => b.value));
  const activeTooltip = bars.find((b) => b.label === hoveredBar) ?? null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="section-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <h2 className="font-serif" style={{ fontSize: 22, fontWeight: 700 }}>
              Performance Overview
            </h2>
            <span className="badge badge-muted">
              {profile?.businessName ?? 'Wasatch Light & Film Co.'} · {profile?.category ?? 'Photography'}
            </span>
          </div>
          <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            Scoped strictly to your {profile?.category ?? 'Photography'} inquiries, bookings, and milestones.
          </p>
        </div>
      </div>

      <div className="stat-strip">
        <div className="stat-tile">
          <span className="stat-tile-label">Completed</span>
          <span className="stat-tile-value">{completedRequests.length}</span>
        </div>
        <div className="stat-tile">
          <span className="stat-tile-label">Conversion</span>
          <span className="stat-tile-value" style={{ color: 'var(--secondary)' }}>
            {conversionRate}%
          </span>
        </div>
        <div className="stat-tile">
          <span className="stat-tile-label">Rating</span>
          <span className="stat-tile-value" style={{ color: 'var(--tertiary)' }}>
            {profile?.ratingAvg ?? 4.9} ★
          </span>
        </div>
      </div>

      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Completed {profile?.category ?? 'Photography'} revenue
            </div>
            <div className="font-serif" style={{ fontSize: 28, fontWeight: 700, color: 'var(--secondary)' }}>
              {BudgetRebalancer.formatCurrency(fulfilledRevenue)}
            </div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              Booked {profile?.category ?? 'Photography'} pipeline
            </div>
            <div className="font-serif" style={{ fontSize: 28, fontWeight: 700, color: 'var(--primary)' }}>
              {BudgetRebalancer.formatCurrency(pipelineRevenue)}
            </div>
          </div>
        </div>

        {/* Hover / Selection Detail Strip */}
        <div
          style={{
            minHeight: 26,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 12,
            color: 'var(--text-muted)',
            background: 'var(--bg)',
            padding: '5px 10px',
            borderRadius: 9
          }}
        >
          <span>
            {activeTooltip
              ? `${activeTooltip.label}: ${activeTooltip.detail}`
              : 'Hover or tap any bar to inspect details'}
          </span>
          <span style={{ fontWeight: 700, color: 'var(--text)' }}>
            {requests.length} total inquir{requests.length === 1 ? 'y' : 'ies'}
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, alignItems: 'end', height: 156, paddingTop: 6 }}>
          {bars.map((bar) => {
            const pct = bar.value === 0 ? 8 : Math.max(18, (bar.value / maxVal) * 100);
            const isActive = hoveredBar === bar.label;
            return (
              <div
                key={bar.label}
                title={bar.detail}
                onMouseEnter={() => setHoveredBar(bar.label)}
                onMouseLeave={() => setHoveredBar(null)}
                onClick={() => setHoveredBar((prev) => (prev === bar.label ? null : bar.label))}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 6,
                  height: '100%',
                  justifyContent: 'flex-end',
                  cursor: 'pointer'
                }}
              >
                <span
                  style={{
                    fontSize: 13,
                    fontWeight: 700,
                    color: isActive ? 'var(--primary)' : 'var(--text)'
                  }}
                >
                  {bar.value}
                </span>
                <div
                  style={{
                    width: '50%',
                    height: `${pct}%`,
                    background: bar.color,
                    opacity: bar.value === 0 ? 0.28 : isActive ? 1 : 0.88,
                    borderRadius: '8px 8px 3px 3px',
                    transition: 'height 0.25s ease, opacity 0.15s ease',
                    boxShadow: isActive ? '0 4px 12px rgba(35, 25, 27, 0.16)' : undefined
                  }}
                />
                <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-muted)', textAlign: 'center' }}>
                  {bar.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
