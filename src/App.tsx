import { useEffect, useState } from 'react';
import {
  BookOpen,
  Compass,
  Home,
  LogOut,
  Map,
  Moon,
  PartyPopper,
  RotateCcw,
  Sparkles,
  Store,
  Sun
} from 'lucide-react';
import { AiBudgetChatScreen } from './components/AiBudgetChatScreen';
import { AuthScreen, NupciaCrest } from './components/AuthScreen';
import { CoupleHomeScreen } from './components/CoupleHomeScreen';
import { EventHubScreen } from './components/EventHubScreen';
import { FirstTimeGuideModal, GuideAudience } from './components/FirstTimeGuideModal';
import { GeospatialMapScreen } from './components/GeospatialMapScreen';
import { GuidedTourBanner } from './components/GuidedTourBanner';
import { OnboardingScreen } from './components/OnboardingScreen';
import { VendorPortalScreen } from './components/VendorPortalScreen';
import { useNupciaStore } from './state/useNupciaStore';

const FIRST_GUIDE_SEEN_KEY = 'nupcia_user_guide_seen_v1';

const COUPLE_TABS = [
  { label: 'Home', mobileLabel: 'Home', icon: Home },
  { label: 'AI Concierge', mobileLabel: 'Concierge', icon: Sparkles },
  { label: 'Utah Map', mobileLabel: 'Map', icon: Map },
  { label: 'Event Hub', mobileLabel: 'Event Hub', icon: PartyPopper }
];

function shouldShowFirstTimeGuide(): boolean {
  try {
    return localStorage.getItem(FIRST_GUIDE_SEEN_KEY) !== '1';
  } catch {
    return false;
  }
}

export default function App() {
  const store = useNupciaStore();
  const [userGuideOpen, setUserGuideOpen] = useState<boolean>(shouldShowFirstTimeGuide);

  const closeUserGuide = () => {
    setUserGuideOpen(false);
    try {
      localStorage.setItem(FIRST_GUIDE_SEEN_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  };

  // Scroll smoothly to top on route, workspace, or primary tab change
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [
    store.profile?.workspaceMode,
    store.profile?.onboardingDone,
    Boolean(store.profile),
    store.selectedCoupleTab
  ]);

  const guideAudience: GuideAudience = !store.profile
    ? 'WELCOME'
    : store.profile.workspaceMode;

  // 1. Welcome Screen
  if (!store.profile) {
    return (
      <>
        <AuthScreen
          darkMode={store.darkMode}
          onToggleDarkMode={store.toggleDarkMode}
          onOpenUserGuide={() => setUserGuideOpen(true)}
          onEnterCoupleDemo={() => store.enterDemoMode('COUPLE')}
          onEnterVendorDemo={() => store.enterDemoMode('VENDOR')}
          onStartOnboarding={() => store.startFreshOnboarding()}
        />
        <FirstTimeGuideModal
          open={userGuideOpen}
          audience="WELCOME"
          onClose={closeUserGuide}
        />
        {store.toast && <div className="toast">{store.toast}</div>}
      </>
    );
  }

  // 2. Bridal Onboarding Wizard (Couple role only)
  if (store.profile.workspaceMode === 'COUPLE' && !store.profile.onboardingDone) {
    return (
      <>
        <OnboardingScreen
          onBackToWelcome={store.signOut}
          onLoadQuickDemo={() => store.enterDemoMode('COUPLE')}
          onComplete={store.completeOnboarding}
        />
        {store.toast && <div className="toast">{store.toast}</div>}
      </>
    );
  }

  // 3. Vendor B2B Portal Shell (Strictly Vendor — no Couple Mode button)
  if (store.profile.workspaceMode === 'VENDOR') {
    return (
      <div className="app-shell">
        <aside className="side-rail">
          <div className="rail-brand">
            <NupciaCrest size={38} />
            <div>
              <div className="rail-brand-title">NUPCIA</div>
              <div className="rail-brand-sub">Vendor Portal</div>
            </div>
          </div>

          <button type="button" className="nav-item active">
            <Store size={17} /> Vendor Studio
          </button>

          <div className="rail-footer">
            <button
              type="button"
              className="nav-item"
              onClick={() => setUserGuideOpen(true)}
            >
              <BookOpen size={17} /> User Guide
            </button>
            <button type="button" className="nav-item" onClick={store.toggleDarkMode}>
              {store.darkMode ? <Sun size={17} /> : <Moon size={17} />}
              {store.darkMode ? 'Light Atelier' : 'Candlelit Dark'}
            </button>
            <button
              type="button"
              className="nav-item"
              onClick={() => store.enterDemoMode('VENDOR')}
            >
              <RotateCcw size={17} /> Reset Demo
            </button>
            <button type="button" className="nav-item" onClick={store.signOut}>
              <LogOut size={17} /> Welcome Screen
            </button>
          </div>
        </aside>

        <main className="main-stage">
          <TopRibbon
            mode="VENDOR"
            isDemo={store.profile.isDemo}
            darkMode={store.darkMode}
            onOpenUserGuide={() => setUserGuideOpen(true)}
            onToggleDarkMode={store.toggleDarkMode}
            onReset={() => store.enterDemoMode('VENDOR')}
            onSignOut={store.signOut}
          />
          <div className="content-container">
            <VendorPortalScreen
              key={`vendor_${store.resetVersion}`}
              vendorProfile={store.myVendorProfile}
              catalogItems={store.myCatalogItems}
              requests={store.activeVendorRequests}
              tasks={store.activeVendorTasks}
              calendarBlocks={store.activeVendorCalendarBlocks}
              onAcceptRequest={store.acceptRequestAsVendor}
              onCounterOffer={store.counterOfferAsVendor}
              onTransitionRequest={store.transitionRequestStatus}
              onCycleTask={store.cycleVendorTaskStatus}
              onSaveProfile={store.saveVendorProfile}
              onSaveCatalogItem={store.saveCatalogPackage}
              onAddManualBlock={store.addManualBlock}
              onDeleteCalendarBlock={store.deleteCalendarBlock}
            />
          </div>
        </main>

        <FirstTimeGuideModal
          open={userGuideOpen}
          audience={guideAudience}
          onClose={closeUserGuide}
        />
        {store.toast && <div className="toast">{store.toast}</div>}
      </div>
    );
  }

  // 4. Couple Portal Shell (Strictly Couple — no Vendor Portal button)
  return (
    <div className="app-shell">
      <aside className="side-rail">
        <div className="rail-brand">
          <NupciaCrest size={38} />
          <div>
            <div className="rail-brand-title">NUPCIA</div>
            <div className="rail-brand-sub">Utah County Studio</div>
          </div>
        </div>

        {COUPLE_TABS.map((tab, idx) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.label}
              type="button"
              className={`nav-item ${store.selectedCoupleTab === idx ? 'active' : ''}`}
              onClick={() => store.setSelectedCoupleTab(idx)}
            >
              <Icon size={17} /> {tab.label}
            </button>
          );
        })}

        <div className="rail-footer">
          <button
            type="button"
            className="nav-item"
            onClick={() => setUserGuideOpen(true)}
          >
            <BookOpen size={17} /> User Guide
          </button>
          {store.guide.dismissed && (
            <button
              type="button"
              className="nav-item"
              onClick={() => {
                store.reopenGuide();
                store.setSelectedCoupleTab(0);
              }}
            >
              <Compass size={17} /> Quick Guide ({store.guide.completedSteps.length}/4)
            </button>
          )}
          <button type="button" className="nav-item" onClick={store.toggleDarkMode}>
            {store.darkMode ? <Sun size={17} /> : <Moon size={17} />}
            {store.darkMode ? 'Light Atelier' : 'Candlelit Dark'}
          </button>
          <button
            type="button"
            className="nav-item"
            onClick={() => store.enterDemoMode('COUPLE')}
          >
            <RotateCcw size={17} /> Reset Demo
          </button>
          <button type="button" className="nav-item" onClick={store.signOut}>
            <LogOut size={17} /> Welcome Screen
          </button>
        </div>
      </aside>

      <main className="main-stage">
        <TopRibbon
          mode="COUPLE"
          isDemo={store.profile.isDemo}
          coupleLabel={
            store.wedding
              ? `${store.wedding.brideName} & ${store.wedding.partnerName} (${store.wedding.city})`
              : 'Emma & Liam (Provo, UT)'
          }
          darkMode={store.darkMode}
          onOpenUserGuide={() => setUserGuideOpen(true)}
          onToggleDarkMode={store.toggleDarkMode}
          onReset={() => store.enterDemoMode('COUPLE')}
          onSignOut={store.signOut}
        />

        <div className="content-container">
          {store.selectedCoupleTab !== 0 && (
            <GuidedTourBanner
              guide={store.guide}
              activeTab={store.selectedCoupleTab}
              onStart={store.startGuide}
              onDismiss={store.dismissGuide}
              onGoToStep={store.goToGuideStep}
              onCompleteStep={store.completeGuideStep}
            />
          )}

          {store.selectedCoupleTab === 0 && (
            <CoupleHomeScreen
              wedding={store.wedding}
              allocations={store.allocations}
              requests={store.coupleRequests}
              readiness={store.readinessReport}
              guide={store.guide}
              onStartGuide={store.startGuide}
              onDismissGuide={store.dismissGuide}
              onGoToGuideStep={store.goToGuideStep}
              onCompleteGuideStep={store.completeGuideStep}
              onExecuteNextBestAction={store.executeNextBestAction}
              onOptimizeWithAi={store.optimizeWithAi}
              onOpenCategoryOnMap={store.openCategoryOnMap}
              onUpdateAllocation={store.updateAllocation}
              onRequestAction={store.transitionRequestStatus}
            />
          )}
          {store.selectedCoupleTab === 1 && (
            <AiBudgetChatScreen
              turns={store.chatTurns}
              requests={store.coupleRequests}
              isThinking={store.isAiThinking}
              onSendPrompt={store.sendAiPrompt}
              onApplyProposal={store.applyProposalFromChat}
              onViewVendorOnMap={store.openVendorOnMap}
              onSendInquiry={store.sendInquiryToVendor}
            />
          )}
          {store.selectedCoupleTab === 2 && (
            <GeospatialMapScreen
              wedding={store.wedding}
              scoredVendors={store.scoredVendors}
              requests={store.coupleRequests}
              darkMode={store.darkMode}
              selectedCategory={store.mapCategoryFilter}
              onSelectCategory={store.setMapCategoryFilter}
              highlightedVendorId={store.highlightedVendorId}
              onClearHighlight={store.clearHighlightedVendor}
              onSendInquiry={store.sendInquiryToVendor}
              onLoadDemoVendors={store.loadDemoVendors}
              onExploreInteraction={() => store.completeGuideStep('map')}
            />
          )}
          {store.selectedCoupleTab === 3 && (
            <EventHubScreen
              key={`event_${store.resetVersion}`}
              wedding={store.wedding}
              guests={store.guests}
              registryItems={store.registryItems}
              stationeryDesigns={store.stationeryDesigns}
              activeSubTab={store.eventHubSubTab}
              onChangeSubTab={store.setEventHubSubTab}
              showSeating={store.eventHubShowSeating}
              onToggleSeating={store.setEventHubShowSeating}
              onSaveGuest={store.saveGuest}
              onDeleteGuest={store.deleteGuest}
              onAddRegistryItem={store.addRegistryItem}
              onAddContribution={store.addContribution}
              onToggleThankYou={store.toggleThankYou}
              onSaveStationery={store.saveStationery}
              onSaveWebsite={store.saveWeddingWebsite}
              onCopyLink={store.showToast}
            />
          )}
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-nav">
        {COUPLE_TABS.map((tab, idx) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.label}
              type="button"
              className={`mobile-nav-btn ${store.selectedCoupleTab === idx ? 'active' : ''}`}
              onClick={() => store.setSelectedCoupleTab(idx)}
            >
              <Icon size={18} />
              <span>{tab.mobileLabel}</span>
            </button>
          );
        })}
      </nav>

      <FirstTimeGuideModal
        open={userGuideOpen}
        audience={guideAudience}
        onClose={closeUserGuide}
      />
      {store.toast && <div className="toast">{store.toast}</div>}
    </div>
  );
}

function TopRibbon({
  mode,
  isDemo,
  coupleLabel,
  darkMode,
  onOpenUserGuide,
  onToggleDarkMode,
  onReset,
  onSignOut
}: {
  mode: 'COUPLE' | 'VENDOR';
  isDemo: boolean;
  coupleLabel?: string;
  darkMode: boolean;
  onOpenUserGuide: () => void;
  onToggleDarkMode: () => void;
  onReset: () => void;
  onSignOut: () => void;
}) {
  return (
    <header className={`top-ribbon ${isDemo ? 'is-demo' : ''}`}>
      <div className="top-ribbon-left">
        <Sparkles size={14} />
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {isDemo ? 'Demo' : 'Studio'} —{' '}
          {mode === 'COUPLE' ? coupleLabel ?? 'Emma & Liam' : 'Vendor Portal B2B'}
        </span>
      </div>
      <div className="top-ribbon-actions">
        <button type="button" className="btn btn-ghost btn-xs" onClick={onOpenUserGuide}>
          <BookOpen size={13} /> Guide
        </button>
        <button type="button" className="btn btn-ghost btn-xs" onClick={onReset} title="Reset demo data">
          <RotateCcw size={13} /> Reset Demo
        </button>
        <button
          type="button"
          className="icon-btn icon-btn-sm mobile-only"
          onClick={onToggleDarkMode}
          aria-label="Toggle theme"
          title={darkMode ? 'Light Atelier' : 'Candlelit Dark'}
        >
          {darkMode ? <Sun size={15} /> : <Moon size={15} />}
        </button>
        <button
          type="button"
          className="icon-btn icon-btn-sm mobile-only"
          onClick={onSignOut}
          aria-label="Welcome Screen"
          title="Welcome Screen"
        >
          <LogOut size={15} />
        </button>
      </div>
    </header>
  );
}
