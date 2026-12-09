import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Edit3,
  Gift,
  Globe,
  Mail,
  Plus,
  Share2,
  Trash2,
  Users,
  Verified
} from 'lucide-react';
import { BudgetRebalancer } from '../domain/budgetRebalancer';
import {
  DefaultWeddingCatalog,
  Guest,
  RegistryItem,
  RegistryItemType,
  RsvpStatus,
  StationeryDesign,
  StationeryProductType,
  Wedding
} from '../domain/models';

interface EventHubScreenProps {
  wedding: Wedding | null;
  guests: Guest[];
  registryItems: RegistryItem[];
  stationeryDesigns: StationeryDesign[];
  activeSubTab: number;
  onChangeSubTab: (tab: number) => void;
  showSeating: boolean;
  onToggleSeating: (show: boolean) => void;
  onSaveGuest: (guest: {
    id?: string;
    householdName: string;
    fullName: string;
    partySize: number;
    email: string;
    phone: string;
    postalAddress: string;
    rsvpStatus: RsvpStatus;
    mealChoice: string;
    dietaryNotes: string;
    tableNumber: number;
  }) => void;
  onDeleteGuest: (id: string) => void;
  onAddRegistryItem: (type: RegistryItemType, title: string, desc: string, target: number) => void;
  onAddContribution: (itemId: string, contributorName: string, amount: number) => void;
  onToggleThankYou: (itemId: string, sent: boolean) => void;
  onSaveStationery: (design: StationeryDesign) => void;
  onSaveWebsite: (params: {
    selectedSuiteId: string;
    websiteHeadline: string;
    websiteStory: string;
    websiteVenueName: string;
    websiteSchedule: string;
    websiteProtected: boolean;
    slug: string;
  }) => void;
  onCopyLink: (msg: string) => void;
}

export function EventHubScreen(props: EventHubScreenProps) {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [props.activeSubTab]);

  return (
    <div>
      <div className="subtabs">
        <button
          type="button"
          className={`subtab ${props.activeSubTab === 0 ? 'active' : ''}`}
          onClick={() => props.onChangeSubTab(0)}
        >
          <Users size={15} /> Guests &amp; Seating
        </button>
        <button
          type="button"
          className={`subtab ${props.activeSubTab === 1 ? 'active' : ''}`}
          onClick={() => props.onChangeSubTab(1)}
        >
          <Gift size={15} /> Registry &amp; Funds
        </button>
        <button
          type="button"
          className={`subtab ${props.activeSubTab === 2 ? 'active' : ''}`}
          onClick={() => props.onChangeSubTab(2)}
        >
          <Mail size={15} /> Stationery Studio
        </button>
        <button
          type="button"
          className={`subtab ${props.activeSubTab === 3 ? 'active' : ''}`}
          onClick={() => props.onChangeSubTab(3)}
        >
          <Globe size={15} /> Wedding Website
        </button>
      </div>

      {props.activeSubTab === 0 && (
        <GuestsTab
          wedding={props.wedding}
          guests={props.guests}
          showSeating={props.showSeating}
          onToggleSeating={props.onToggleSeating}
          onSaveGuest={props.onSaveGuest}
          onDeleteGuest={props.onDeleteGuest}
          onCopyLink={props.onCopyLink}
        />
      )}
      {props.activeSubTab === 1 && (
        <RegistryTab
          items={props.registryItems}
          onAddItem={props.onAddRegistryItem}
          onAddContribution={props.onAddContribution}
          onToggleThankYou={props.onToggleThankYou}
        />
      )}
      {props.activeSubTab === 2 && (
        <StationeryTab
          wedding={props.wedding}
          guests={props.guests}
          designs={props.stationeryDesigns}
          onSaveDesign={props.onSaveStationery}
        />
      )}
      {props.activeSubTab === 3 && (
        <WebsiteTab
          wedding={props.wedding}
          onSaveWebsite={props.onSaveWebsite}
          onCopyLink={props.onCopyLink}
        />
      )}
    </div>
  );
}

/* --- Sub-tab 1: Guests & Seating Chart --- */
function GuestsTab({
  wedding,
  guests,
  showSeating,
  onToggleSeating,
  onSaveGuest,
  onDeleteGuest,
  onCopyLink
}: {
  wedding: Wedding | null;
  guests: Guest[];
  showSeating: boolean;
  onToggleSeating: (show: boolean) => void;
  onSaveGuest: EventHubScreenProps['onSaveGuest'];
  onDeleteGuest: (id: string) => void;
  onCopyLink: (msg: string) => void;
}) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Guest | null>(null);

  const [household, setHousehold] = useState('');
  const [fullName, setFullName] = useState('');
  const [partySize, setPartySize] = useState('2');
  const [tableNum, setTableNum] = useState('1');
  const [address, setAddress] = useState('');
  const [meal, setMeal] = useState('Main Course');
  const [diet, setDiet] = useState('');
  const [email, setEmail] = useState('');

  const openEditor = (guest?: Guest, defaultTable?: number) => {
    setEditing(guest ?? null);
    setHousehold(guest?.householdName ?? '');
    setFullName(guest?.fullName ?? '');
    setPartySize(String(guest?.partySize ?? 2));
    setTableNum(String(guest?.tableNumber ?? defaultTable ?? 1));
    setAddress(guest?.postalAddress ?? '');
    setMeal(guest?.mealChoice ?? 'Main Course');
    setDiet(guest?.dietaryNotes ?? '');
    setEmail(guest?.email ?? '');
    setEditorOpen(true);
  };

  const confirmedTotal = guests
    .filter((g) => g.rsvpStatus === 'CONFIRMED')
    .reduce((acc, g) => acc + g.partySize, 0);
  const pendingTotal = guests
    .filter((g) => g.rsvpStatus === 'PENDING')
    .reduce((acc, g) => acc + g.partySize, 0);
  const withAddress = guests.filter((g) => g.postalAddress.trim()).length;

  const tableNumbers = Array.from(
    new Set([0, 1, 2, 3, ...guests.map((g) => g.tableNumber).filter((t) => t > 0)])
  ).sort((a, b) => a - b);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Slim KPI Strip */}
      <div className="stat-strip">
        <div className="stat-tile">
          <span className="stat-tile-label">Confirmed seats</span>
          <span className="stat-tile-value" style={{ color: 'var(--secondary)' }}>
            {confirmedTotal}
          </span>
        </div>
        <div className="stat-tile">
          <span className="stat-tile-label">Pending seats</span>
          <span className="stat-tile-value" style={{ color: 'var(--tertiary)' }}>
            {pendingTotal}
          </span>
        </div>
        <div className="stat-tile">
          <span className="stat-tile-label">Addresses</span>
          <span className="stat-tile-value">
            {withAddress}/{guests.length}
          </span>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="section-header">
        <div className="segmented">
          <button
            type="button"
            className={`segmented-btn ${!showSeating ? 'active' : ''}`}
            onClick={() => onToggleSeating(false)}
          >
            RSVP List
          </button>
          <button
            type="button"
            className={`segmented-btn ${showSeating ? 'active' : ''}`}
            onClick={() => onToggleSeating(true)}
          >
            Seating Chart
          </button>
        </div>

        <button type="button" className="btn btn-primary btn-sm" onClick={() => openEditor()}>
          <Plus size={15} /> Add household
        </button>
      </div>

      {showSeating ? (
        <div className="grid-2">
          {tableNumbers.map((tNum) => {
            const seated = guests.filter((g) => g.rsvpStatus !== 'DECLINED' && g.tableNumber === tNum);
            const seatCount = seated.reduce((a, g) => a + g.partySize, 0);
            if (tNum > 2 && seated.length === 0) return null;
            return (
              <div key={tNum} className="card-compact" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ color: 'var(--primary)', fontSize: 14.5 }}>
                    {tNum === 0 ? 'Unassigned' : `Table #${tNum}`}
                  </strong>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span
                      className={`badge ${seatCount > 8 && tNum > 0 ? 'badge-error' : 'badge-secondary'}`}
                    >
                      {tNum === 0 ? `${seatCount} seats` : `${seatCount} / 8`}
                    </span>
                    {tNum > 0 && (
                      <button
                        type="button"
                        className="icon-btn icon-btn-sm"
                        title={`Add household to Table #${tNum}`}
                        onClick={() => openEditor(undefined, tNum)}
                      >
                        <Plus size={14} />
                      </button>
                    )}
                  </div>
                </div>

                {seated.length === 0 ? (
                  <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>No guests assigned yet.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    {seated.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => openEditor(g)}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                          fontSize: 12.5,
                          padding: '7px 10px',
                          borderRadius: 10,
                          border: 'none',
                          background: 'var(--bg)',
                          cursor: 'pointer',
                          textAlign: 'left'
                        }}
                      >
                        <span>
                          <strong>{g.fullName}</strong> ({g.partySize}) · {g.mealChoice}
                        </span>
                        {g.dietaryNotes && (
                          <span className="badge badge-tertiary">{g.dietaryNotes}</span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : guests.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 28 }}>
          <p style={{ fontSize: 13.5, color: 'var(--text-muted)', marginBottom: 12 }}>
            No households added yet.
          </p>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => openEditor()}>
            <Plus size={15} /> Add first household
          </button>
        </div>
      ) : (
        <div className="list-surface">
          {guests.map((guest) => (
            <div key={guest.id} className="list-row">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div style={{ cursor: 'pointer', minWidth: 180, flex: 1 }} onClick={() => openEditor(guest)}>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>
                    {guest.householdName}{' '}
                    <span style={{ fontWeight: 500, color: 'var(--text-muted)' }}>· {guest.fullName}</span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                    {guest.partySize} seats · {guest.tableNumber > 0 ? `Table #${guest.tableNumber}` : 'Unassigned'} ·{' '}
                    {guest.mealChoice}
                    {guest.dietaryNotes ? ` · ${guest.dietaryNotes}` : ''}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <div className="segmented" style={{ padding: 2 }}>
                    {(['CONFIRMED', 'PENDING', 'DECLINED'] as RsvpStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        className={`segmented-btn ${guest.rsvpStatus === st ? 'active' : ''}`}
                        style={{ padding: '4px 9px', fontSize: 11.5 }}
                        onClick={() => onSaveGuest({ ...guest, rsvpStatus: st })}
                      >
                        {st === 'CONFIRMED' ? 'Confirmed' : st === 'PENDING' ? 'Pending' : 'Declined'}
                      </button>
                    ))}
                  </div>

                  <div className="row-hover-actions">
                    <button
                      type="button"
                      className="icon-btn icon-btn-sm"
                      title="Edit guest"
                      onClick={() => openEditor(guest)}
                    >
                      <Edit3 size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn-sm"
                      title="Copy RSVP link"
                      onClick={() => {
                        const link = `https://nupcia-amber.vercel.app/${wedding?.slug ?? 'our-wedding'}/rsvp?token=${guest.inviteToken}`;
                        navigator.clipboard?.writeText(link).catch(() => {});
                        onCopyLink(`RSVP link copied for ${guest.fullName}`);
                      }}
                    >
                      <Share2 size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn-sm"
                      title="Delete guest"
                      onClick={() => onDeleteGuest(guest.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {editorOpen && (
        <div className="modal-backdrop" onClick={() => setEditorOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-serif" style={{ fontSize: 24, fontWeight: 700 }}>
              {editing ? 'Edit Household' : 'New Household'}
            </h3>
            <div className="grid-2">
              <div className="field">
                <label>Household</label>
                <input className="input" value={household} onChange={(e) => setHousehold(e.target.value)} />
              </div>
              <div className="field">
                <label>Primary guest</label>
                <input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </div>
            </div>
            <div className="grid-2">
              <div className="field">
                <label>Seats</label>
                <input className="input" type="number" min={1} max={20} value={partySize} onChange={(e) => setPartySize(e.target.value)} />
              </div>
              <div className="field">
                <label>Table # (0 = unassigned)</label>
                <input className="input" type="number" min={0} max={100} value={tableNum} onChange={(e) => setTableNum(e.target.value)} />
              </div>
            </div>
            <div className="grid-2">
              <div className="field">
                <label>Meal</label>
                <input className="input" value={meal} onChange={(e) => setMeal(e.target.value)} />
              </div>
              <div className="field">
                <label>Dietary notes</label>
                <input className="input" value={diet} onChange={(e) => setDiet(e.target.value)} />
              </div>
            </div>
            <div className="field">
              <label>Mailing address</label>
              <input className="input" value={address} onChange={(e) => setAddress(e.target.value)} />
            </div>
            <div className="field">
              <label>Email</label>
              <input className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditorOpen(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  onSaveGuest({
                    id: editing?.id,
                    householdName: household,
                    fullName,
                    partySize: Math.max(1, Number(partySize) || 1),
                    email,
                    phone: editing?.phone ?? '',
                    postalAddress: address,
                    rsvpStatus: editing?.rsvpStatus ?? 'CONFIRMED',
                    mealChoice: meal,
                    dietaryNotes: diet,
                    tableNumber: Math.max(0, Number(tableNum) || 0)
                  });
                  setEditorOpen(false);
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

/* --- Sub-tab 2: Registry & Funds --- */
function RegistryTab({
  items,
  onAddItem,
  onAddContribution,
  onToggleThankYou
}: {
  items: RegistryItem[];
  onAddItem: EventHubScreenProps['onAddRegistryItem'];
  onAddContribution: EventHubScreenProps['onAddContribution'];
  onToggleThankYou: EventHubScreenProps['onToggleThankYou'];
}) {
  const [showCreate, setShowCreate] = useState(false);
  const [isCashFund, setIsCashFund] = useState(true);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [target, setTarget] = useState('1500');

  const [contribItem, setContribItem] = useState<RegistryItem | null>(null);
  const [guestName, setGuestName] = useState('');
  const [amount, setAmount] = useState('200');

  const totalCollected = items.reduce((a, i) => a + i.collectedAmount, 0);
  const totalTarget = items.reduce((a, i) => a + i.targetAmount, 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div
        className="card-compact"
        style={{
          background: 'var(--tertiary-container)',
          color: 'var(--on-tertiary-container)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12
        }}
      >
        <div>
          <div style={{ fontSize: 12, fontWeight: 700 }}>Raised toward {BudgetRebalancer.formatCurrency(totalTarget)}</div>
          <div className="font-serif" style={{ fontSize: 32, fontWeight: 700, color: 'var(--primary)', lineHeight: 1.1 }}>
            {BudgetRebalancer.formatCurrency(totalCollected)}
          </div>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowCreate(true)}>
          <Plus size={15} /> New fund
        </button>
      </div>

      <div className="grid-2">
        {items.map((item) => {
          const pct = item.targetAmount > 0 ? Math.min(100, (item.collectedAmount / item.targetAmount) * 100) : 0;
          return (
            <div key={item.id} className="card-compact" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14.5 }}>{item.title}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                    {item.itemType === 'CASH_FUND' ? 'Cash fund' : 'Gift'} · {item.contributorCount} contributors
                  </div>
                </div>
                <strong style={{ fontSize: 13, whiteSpace: 'nowrap' }}>
                  {BudgetRebalancer.formatCurrency(item.collectedAmount)} /{' '}
                  {BudgetRebalancer.formatCurrency(item.targetAmount)}
                </strong>
              </div>

              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${pct}%` }} />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 2 }}>
                <button
                  type="button"
                  className="btn btn-tonal btn-xs"
                  onClick={() => {
                    setContribItem(item);
                    setGuestName('');
                    setAmount('200');
                  }}
                >
                  Log gift
                </button>
                <button
                  type="button"
                  className={`chip ${item.thankYouSent ? 'selected' : ''}`}
                  style={{ fontSize: 11.5, padding: '4px 10px' }}
                  onClick={() => onToggleThankYou(item.id, !item.thankYouSent)}
                >
                  {item.thankYouSent ? 'Thanked ✓' : 'Mark thanked'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {showCreate && (
        <div className="modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-serif" style={{ fontSize: 24, fontWeight: 700 }}>
              New Registry Item
            </h3>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className={`chip ${isCashFund ? 'selected' : ''}`} onClick={() => setIsCashFund(true)}>
                Cash fund
              </button>
              <button type="button" className={`chip ${!isCashFund ? 'selected' : ''}`} onClick={() => setIsCashFund(false)}>
                Physical gift
              </button>
            </div>
            <div className="field">
              <label>Title</label>
              <input className="input" placeholder="e.g. Honeymoon Fund" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="field">
              <label>Short note</label>
              <input className="input" value={desc} onChange={(e) => setDesc(e.target.value)} />
            </div>
            <div className="field">
              <label>Goal (USD)</label>
              <input className="input" type="number" value={target} onChange={(e) => setTarget(e.target.value)} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowCreate(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  onAddItem(isCashFund ? 'CASH_FUND' : 'PRODUCT', title, desc, Number(target) || 500);
                  setShowCreate(false);
                  setTitle('');
                  setDesc('');
                }}
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {contribItem && (
        <div className="modal-backdrop" onClick={() => setContribItem(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-serif" style={{ fontSize: 24, fontWeight: 700 }}>
              Log Gift · {contribItem.title}
            </h3>
            <div className="field">
              <label>Guest name</label>
              <input className="input" value={guestName} onChange={(e) => setGuestName(e.target.value)} />
            </div>
            <div className="field">
              <label>Amount (USD)</label>
              <input className="input" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setContribItem(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  onAddContribution(contribItem.id, guestName, Number(amount) || 100);
                  setContribItem(null);
                }}
              >
                Save gift
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* --- Sub-tab 3: Stationery Studio --- */
function StationeryTab({
  wedding,
  guests,
  designs,
  onSaveDesign
}: {
  wedding: Wedding | null;
  guests: Guest[];
  designs: StationeryDesign[];
  onSaveDesign: (d: StationeryDesign) => void;
}) {
  const existing = designs[0];
  const [productType, setProductType] = useState<StationeryProductType>(
    existing?.productType ?? 'INVITATION'
  );
  const [suite, setSuite] = useState(
    DefaultWeddingCatalog.SUITES.find((s) => s.id === (existing?.suiteId ?? wedding?.selectedSuiteId)) ??
      DefaultWeddingCatalog.SUITES[0]
  );
  const [headline, setHeadline] = useState(
    existing?.headline || `${wedding?.brideName ?? 'Emma'} & ${wedding?.partnerName ?? 'Liam'}`
  );
  const [subheadline, setSubheadline] = useState(
    existing?.subheadline || `${wedding?.weddingDate ?? '2027-06-19'} • ${wedding?.city ?? 'Provo, UT'}`
  );
  const [bodyText, setBodyText] = useState(
    existing?.bodyText ||
      'Together with our families, we joyfully invite you to celebrate our wedding.'
  );
  const [showBleed, setShowBleed] = useState(true);
  const [guestIdx, setGuestIdx] = useState(0);

  const previewGuest = guests.length > 0 ? guests[guestIdx % guests.length] : null;
  const isApproved = Boolean(existing?.proofApproved);

  const save = (approved: boolean) => {
    onSaveDesign({
      id: existing?.id ?? 'inv_main',
      suiteId: suite.id,
      productType,
      headline,
      subheadline,
      bodyText,
      bgColorHex: suite.bgHex,
      accentColorHex: suite.accentHex,
      fontStyle: 'EDITORIAL_SERIF',
      bleedValid: true,
      proofApproved: approved
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="section-header">
        <div className="segmented">
          {(
            [
              ['INVITATION', 'Invitation'],
              ['SAVE_THE_DATE', 'Save the Date'],
              ['MENU', 'Menu'],
              ['ENVELOPE', 'Envelope']
            ] as Array<[StationeryProductType, string]>
          ).map(([code, label]) => (
            <button
              key={code}
              type="button"
              className={`segmented-btn ${productType === code ? 'active' : ''}`}
              onClick={() => setProductType(code)}
            >
              {label}
            </button>
          ))}
        </div>

        <span className={`badge ${isApproved ? 'badge-secondary' : 'badge-tertiary'}`}>
          {isApproved ? 'Proof Approved ✓' : 'Draft'}
        </span>
      </div>

      {/* Live Print Proof Preview */}
      <div
        style={{
          position: 'relative',
          minHeight: 260,
          borderRadius: 18,
          background: suite.bgHex,
          border: '1px solid var(--outline)',
          padding: 34,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          boxShadow: 'var(--shadow-sm)'
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 16,
            border: `1.5px solid ${suite.accentHex}`,
            opacity: 0.5,
            borderRadius: 10,
            pointerEvents: 'none'
          }}
        />
        {showBleed && (
          <div
            style={{
              position: 'absolute',
              inset: 7,
              border: '1.5px dashed rgba(211, 47, 47, 0.6)',
              borderRadius: 13,
              pointerEvents: 'none'
            }}
          />
        )}

        <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.16em', color: suite.accentHex }}>
          {productType === 'SAVE_THE_DATE'
            ? 'SAVE THE DATE'
            : productType === 'MENU'
              ? 'RECEPTION MENU'
              : productType === 'ENVELOPE'
                ? 'MAILING RECIPIENT'
                : 'WEDDING INVITATION'}
        </div>
        <h2
          className="font-serif"
          style={{ fontSize: 34, fontWeight: 700, color: suite.accentHex, marginTop: 8 }}
        >
          {productType === 'ENVELOPE' && previewGuest ? previewGuest.householdName : headline}
        </h2>
        <div style={{ fontSize: 13.5, fontWeight: 600, color: '#3E3436', marginTop: 4 }}>
          {productType === 'ENVELOPE' && previewGuest ? previewGuest.fullName : subheadline}
        </div>
        <p style={{ fontSize: 13, color: '#4F4345', maxWidth: 400, marginTop: 8, lineHeight: 1.5 }}>
          {productType === 'ENVELOPE' && previewGuest
            ? previewGuest.postalAddress || 'Mailing address pending'
            : bodyText}
        </p>
      </div>

      <div className="section-header" style={{ fontSize: 12.5 }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 7, color: 'var(--text-muted)' }}>
          <input
            type="checkbox"
            checked={showBleed}
            onChange={(e) => setShowBleed(e.target.checked)}
            style={{ width: 15, height: 15, accentColor: 'var(--primary)' }}
          />
          Bleed guide (3mm)
        </label>
        {guests.length > 0 && (
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            onClick={() => setGuestIdx((i) => i + 1)}
          >
            Preview guest: {previewGuest?.householdName} ({(guestIdx % guests.length) + 1}/{guests.length})
          </button>
        )}
      </div>

      <div className="card-compact" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {DefaultWeddingCatalog.SUITES.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`chip ${suite.id === s.id ? 'selected' : ''}`}
              onClick={() => setSuite(s)}
            >
              {s.name}
            </button>
          ))}
        </div>

        <div className="grid-2">
          <div className="field">
            <label>Headline</label>
            <input className="input" value={headline} onChange={(e) => setHeadline(e.target.value)} />
          </div>
          <div className="field">
            <label>Date &amp; location</label>
            <input className="input" value={subheadline} onChange={(e) => setSubheadline(e.target.value)} />
          </div>
        </div>
        <div className="field">
          <label>Message</label>
          <textarea className="textarea" value={bodyText} onChange={(e) => setBodyText(e.target.value)} />
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => save(false)}>
            Save draft
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => save(true)}>
            <Verified size={15} /> Approve proof
          </button>
        </div>
      </div>
    </div>
  );
}

/* --- Sub-tab 4: Wedding Website Builder --- */
function WebsiteTab({
  wedding,
  onSaveWebsite,
  onCopyLink
}: {
  wedding: Wedding | null;
  onSaveWebsite: EventHubScreenProps['onSaveWebsite'];
  onCopyLink: (msg: string) => void;
}) {
  const [suiteId, setSuiteId] = useState(wedding?.selectedSuiteId ?? 'botanical_ivory');
  const [headline, setHeadline] = useState(wedding?.websiteHeadline ?? 'Emma & Liam');
  const [story, setStory] = useState(wedding?.websiteStory ?? '');
  const [venueName, setVenueName] = useState(wedding?.websiteVenueName ?? '');
  const [schedule, setSchedule] = useState(wedding?.websiteSchedule ?? '');
  const [slug, setSlug] = useState(wedding?.slug ?? 'emma-and-liam');
  const [protectedSite, setProtectedSite] = useState(wedding?.websiteProtected ?? false);

  const suite =
    DefaultWeddingCatalog.SUITES.find((s) => s.id === suiteId) ?? DefaultWeddingCatalog.SUITES[0];

  const liveUrl = `nupcia-amber.vercel.app/${slug || 'our-wedding'}`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Preview Clarity Notice */}
      <div
        className="card-subtle"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 8,
          padding: '10px 14px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span className="badge badge-tertiary">In-App Preview</span>
          <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
            Live studio mockup — demo URL below is for preview only (not a public guest route yet).
          </span>
        </div>
      </div>

      {/* Live Mini Preview */}
      <div
        style={{
          background: suite.bgHex,
          border: `1.5px solid ${suite.accentHex}`,
          borderRadius: 18,
          padding: 26,
          textAlign: 'center',
          color: '#23191B'
        }}
      >
        <div style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '0.1em', color: suite.accentHex }}>
          {liveUrl} {protectedSite ? '🔒' : ''}
        </div>
        <h2 className="font-serif" style={{ fontSize: 34, fontWeight: 700, color: suite.accentHex, marginTop: 6 }}>
          {headline}
        </h2>
        <div style={{ fontSize: 13.5, fontWeight: 600, marginTop: 4 }}>
          {wedding?.weddingDate ?? '2027-06-19'} • {venueName}
        </div>
        <p style={{ maxWidth: 480, margin: '10px auto 0', fontSize: 13.5, lineHeight: 1.5, color: '#4F4345' }}>
          {story}
        </p>
        <div
          style={{
            marginTop: 14,
            display: 'inline-block',
            padding: '6px 14px',
            borderRadius: 999,
            background: suite.accentHex,
            color: '#FFFDF9',
            fontSize: 12,
            fontWeight: 600
          }}
        >
          {schedule}
        </div>
      </div>

      {/* Compact Editor */}
      <div className="card-compact" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {DefaultWeddingCatalog.SUITES.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`chip ${suiteId === s.id ? 'selected' : ''}`}
              onClick={() => setSuiteId(s.id)}
            >
              {s.name}
            </button>
          ))}
        </div>

        <div className="grid-2">
          <div className="field">
            <label>Headline</label>
            <input className="input" value={headline} onChange={(e) => setHeadline(e.target.value)} />
          </div>
          <div className="field">
            <label>URL slug</label>
            <input className="input" value={slug} onChange={(e) => setSlug(e.target.value)} />
          </div>
        </div>
        <div className="grid-2">
          <div className="field">
            <label>Venue</label>
            <input className="input" value={venueName} onChange={(e) => setVenueName(e.target.value)} />
          </div>
          <div className="field">
            <label>Schedule</label>
            <input className="input" value={schedule} onChange={(e) => setSchedule(e.target.value)} />
          </div>
        </div>
        <div className="field">
          <label>Story</label>
          <textarea className="textarea" value={story} onChange={(e) => setStory(e.target.value)} />
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13 }}>
          <input
            type="checkbox"
            checked={protectedSite}
            onChange={(e) => setProtectedSite(e.target.checked)}
            style={{ width: 16, height: 16, accentColor: 'var(--primary)' }}
          />
          Require guest passcode
        </label>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() =>
              onSaveWebsite({
                selectedSuiteId: suiteId,
                websiteHeadline: headline,
                websiteStory: story,
                websiteVenueName: venueName,
                websiteSchedule: schedule,
                websiteProtected: protectedSite,
                slug
              })
            }
          >
            <CheckCircle2 size={15} /> Publish website
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              navigator.clipboard?.writeText(`https://${liveUrl}`).catch(() => {});
              onCopyLink('Preview URL copied (in-app studio mockup)');
            }}
          >
            <Copy size={14} /> Copy preview URL
          </button>
        </div>
      </div>
    </div>
  );
}
