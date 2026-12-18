import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUp } from 'lucide-react';
import { BottomNav } from './components/BottomNav';
import { ErpModulesView } from './components/ErpModulesView';
import { ErpDesktopRail, ErpSidebarDrawer } from './components/ErpSidebarDrawer';
import { HomeDashboardView } from './components/HomeDashboardView';
import { PosHeader } from './components/PosHeader';
import { PosLoginScreen } from './components/PosLoginScreen';
import {
  PWAInstallButton,
  PWAUpdateAndOfflineBar,
} from './components/PWAInstallBanner';
import {
  BarcodeModal,
  CustomerModal,
  DiscountModal,
  HardwareCenterModal,
  InvoiceDetailsModal,
  MoreActionsModal,
  NotificationsModal,
  PaymentModal,
  PriceEditModal,
  ReceiptModal,
  ReturnsModal,
  StoreMenuModal,
} from './components/PosModals';
import { SalesScreen } from './components/SalesScreen';
import { ShopStorefront } from './components/ShopStorefront';
import {
  CustomersTabView,
  InventoryTabView,
  ReportsTabView,
} from './components/TabViews';
import { useHardwareBridge } from './hooks/useHardwareBridge';
import { useKeyboardAware } from './hooks/useKeyboardAware';
import { canAccessSection, usePosStore } from './hooks/usePosStore';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { AppSection, Invoice, InvoiceItem, NavTab, Product } from './types/pos';
import { isShopOnlyHost } from './utils/domainRouting';

type ActiveModal =
  | null
  | { type: 'customer' }
  | { type: 'barcode' }
  | { type: 'invoice' }
  | { type: 'discount' }
  | { type: 'payment' }
  | { type: 'returns' }
  | { type: 'more' }
  | { type: 'notifications' }
  | { type: 'menu' }
  | { type: 'hardware' }
  | { type: 'receipt'; invoice: Invoice }
  | { type: 'price'; target: { type: 'product'; product: Product } | { type: 'row'; row: InvoiceItem } };

function normalizePathname(raw: string): string {
  const cleaned = (raw || '/').replace(/\/+$/, '').toLowerCase();
  return cleaned || '/';
}

export default function App() {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? normalizePathname(window.location.pathname) : '/'
  );

  useEffect(() => {
    const handlePop = () => setPathname(normalizePathname(window.location.pathname));
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  const navigatePath = (nextPath: string) => {
    const normalizedNext = normalizePathname(nextPath);
    if (typeof window !== 'undefined' && normalizePathname(window.location.pathname) !== normalizedNext) {
      window.history.pushState({}, '', normalizedNext);
      setPathname(normalizedNext);
    }
  };

  const shopOnlyDomain =
    typeof window !== 'undefined' ? isShopOnlyHost(window.location.hostname) : false;
  const isShopRoute = shopOnlyDomain || pathname === '/shop' || pathname.startsWith('/shop/');

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (isShopRoute) {
      document.title = 'الأميرة للهاتف النقال | المتجر الإلكتروني';
    } else {
      document.title = 'الأميرة للهاتف النقال | نظام نقاط البيع وإدارة الأعمال';
    }
  }, [isShopRoute]);

  if (isShopRoute) {
    return <ShopStorefront />;
  }

  return <PosWorkspace onOpenShop={() => navigatePath('/shop')} />;
}

function PosWorkspace({ onOpenShop }: { onOpenShop: () => void }) {
  const {
    state,
    selectedProduct,
    selectedQty,
    stagedPrice,
    setSelectedQty,
    totals,
    financialSummary,
    smartAlerts,
    criticalAlertsCount,
    unreadNotificationsCount,
    pendingOfflineSync,
    lastSyncedAt,
    cloudStatus,
    cloudError,
    isSupabaseConfigured,
    supabaseUser,
    reloadFromServerState,
    syncNow,
    signInCloud,
    signUpCloud,
    signOutCloud,
    toast,
    showToast,
    selectProduct,
    clearSelectedProduct,
    addProductToInvoice,
    handleBarcodeMatch,
    updateInvoiceItemQuantity,
    updateInvoiceItemPrice,
    updateSelectedProductPrice,
    updateProduct,
    deleteProduct,
    toggleProductShortcut,
    removeInvoiceItem,
    setCustomer,
    addCustomer,
    updateCustomer,
    deleteCustomer,
    setDiscount,
    setPaymentMethod,
    setPaidAmount,
    resetPaidToFull,
    saveDraftInvoice,
    loadDraftIntoActive,
    deleteSavedDraft,
    startNewInvoice,
    completeSale,
    deleteCompletedInvoice,
    processReturn,
    recordMultiPurchase,
    updatePurchase,
    deletePurchase,
    addSupplier,
    deleteSupplier,
    recordDamaged,
    deleteDamaged,
    addAccountVoucher,
    updateVoucher,
    deleteVoucher,
    closeEndOfDay,
    deleteEodClosing,
    bulkAdjustPrices,
    importStateBackup,
    addUser,
    updateUser,
    deleteUser,
    switchActiveUser,
    isSessionUnlocked,
    loginWithPin,
    logoutSession,
    endShiftAndLogout,
    changeOwnPin,
    updateUserPermissions,
    addProduct,
    adjustProductStock,
    applyStocktaking,
    generateMissingBarcodesForProducts,
    updateSettings,
    markNotificationRead,
    markAllNotificationsRead,
    clearReadNotifications,
    deleteNotification,
    clearAllNotifications,
    triggerTestNotification,
    clearActiveInvoice,
    startFromZero,
    resetAllData,
  } = usePosStore();

  const hardware = useHardwareBridge({
    settings: state.settings,
    onScanBarcode: handleBarcodeMatch,
    onNotifyToast: showToast,
  });

  const [activeSection, setActiveSection] = useState<AppSection>(() => {
    if (typeof window !== 'undefined') {
      const s = new URLSearchParams(window.location.search).get('section');
      if (
        s === 'sales_invoice' ||
        s === 'inventory_cards' ||
        s === 'inventory_stocktaking' ||
        s === 'online_products' ||
        s === 'online_orders' ||
        s === 'reports' ||
        s === 'home' ||
        s === 'customers' ||
        s === 'settings'
      ) {
        return s;
      }
    }
    return 'sales_invoice';
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [modal, setModal] = useState<ActiveModal>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const mainScrollRef = useRef<HTMLElement | null>(null);
  const { isKeyboardOpen } = useKeyboardAware();
  const isOnline = useOnlineStatus();

  // Redirect cleanly if active user loses permission to the currently viewed section
  useEffect(() => {
    if (!canAccessSection(state.settings, activeSection)) {
      setActiveSection('sales_invoice');
    }
  }, [state.settings, activeSection]);

  // Refresh live server state when entering omnichannel store management or reports
  useEffect(() => {
    if (
      activeSection === 'online_products' ||
      activeSection === 'online_orders' ||
      activeSection === 'reports' ||
      activeSection === 'home'
    ) {
      void reloadFromServerState();
    }
  }, [activeSection, reloadFromServerState]);

  // Always reset scroll position cleanly to top when switching pages/sections
  useEffect(() => {
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTo({ top: 0, behavior: 'auto' });
      setShowScrollTop(false);
    }
  }, [activeSection]);

  const activeBottomTab: NavTab = useMemo(() => {
    if (activeSection === 'home') return 'home';
    if (activeSection === 'customers') return 'customers';
    if (activeSection.startsWith('sales_')) return 'sales';
    if (activeSection.startsWith('inventory_')) return 'inventory';
    return 'reports';
  }, [activeSection]);

  const cartItemsCount = useMemo(
    () => state.activeInvoice.items.reduce((sum, item) => sum + item.quantity, 0),
    [state.activeInvoice.items]
  );

  const navigateWithPermission = (section: AppSection) => {
    if (!canAccessSection(state.settings, section)) {
      showToast('هذا القسم مقيد بصلاحيات الحساب الحالي', 'error');
      return;
    }
    setActiveSection(section);
  };

  const handleBottomTabChange = (tab: NavTab) => {
    if (tab === 'home') navigateWithPermission('home');
    else if (tab === 'customers') navigateWithPermission('customers');
    else if (tab === 'sales') navigateWithPermission('sales_invoice');
    else if (tab === 'inventory') navigateWithPermission('inventory_cards');
    else navigateWithPermission('reports');
  };

  const openReturnsWithPermission = () => {
    if (!state.settings.allowReturns) {
      showToast('معالجة المرتجعات غير مسموحة بصلاحيات المستخدم الحالي', 'error');
      return;
    }
    setModal({ type: 'returns' });
  };

  const openDiscountWithPermission = () => {
    if (!state.settings.allowDiscount) {
      showToast('تطبيق الخصم غير مسموح بصلاحيات المستخدم الحالي', 'error');
      return;
    }
    setModal({ type: 'discount' });
  };

  const openPriceWithPermission = (
    target: { type: 'product'; product: Product } | { type: 'row'; row: InvoiceItem }
  ) => {
    if (!state.settings.allowPriceOverride) {
      showToast('تعديل السعر غير مسموح بصلاحيات المستخدم الحالي', 'error');
      return;
    }
    setModal({ type: 'price', target });
  };

  const handleSidebarSelect = (section: AppSection) => {
    if (section === 'sales_returns') {
      setActiveSection('sales_invoice');
      openReturnsWithPermission();
      return;
    }
    navigateWithPermission(section);
  };

  const handleCompleteAndPreview = () => {
    const completed = completeSale();
    if (completed) {
      setModal({ type: 'receipt', invoice: completed });
      if (state.settings.autoPrintOnSale && hardware.printerTransport) {
        void hardware.printInvoiceThermal(completed);
      }
    }
  };

  const handleEndShiftAction = () => {
    if (canAccessSection(state.settings, 'accounts_eod')) {
      setActiveSection('accounts_eod');
      return;
    }
    endShiftAndLogout();
  };

  if (!isSessionUnlocked) {
    return (
      <>
        {toast && (
          <div className="pointer-events-none fixed top-4 left-1/2 z-50 w-[90%] max-w-[390px] -translate-x-1/2">
            <div
              className={`rounded-2xl px-4 py-2.5 text-center text-[12.5px] font-bold text-white shadow-lg ${
                toast.type === 'error'
                  ? 'bg-[#ED4545]'
                  : toast.type === 'success'
                  ? 'bg-[#159447]'
                  : 'bg-[#211C50]'
              }`}
            >
              {toast.message}
            </div>
          </div>
        )}
        <PosLoginScreen
          users={state.users}
          settings={state.settings}
          isOnline={isOnline}
          cloudStatus={cloudStatus}
          supabaseConfigured={isSupabaseConfigured}
          onAttemptLogin={loginWithPin}
        />
      </>
    );
  }

  return (
    <div dir="rtl" className="h-[100dvh] w-full overflow-hidden bg-[#EEF0FC] flex justify-center">
      {/* Adaptive Full-Viewport POS & ERP App Shell */}
      <div className="relative flex h-full w-full max-w-[1440px] min-w-0 flex-row overflow-hidden bg-[#F3F4FE] lg:shadow-[0_14px_50px_rgba(23,27,70,0.1)] lg:border-x lg:border-[#E2E5F8]">
        {/* Persistent Desktop ERP Navigation Rail */}
        <ErpDesktopRail
          activeSection={activeSection}
          settings={state.settings}
          isOnline={isOnline}
          pendingOfflineSync={pendingOfflineSync}
          onSelectSection={handleSidebarSelect}
          onOpenShop={onOpenShop}
          onEndShift={handleEndShiftAction}
          onSwitchUserSession={() => logoutSession('اختر المستخدم الجديد وأدخل رمز الدخول')}
          onLogoutSession={() => logoutSession()}
        />

        {/* Workspace Column: Fixed Top Bar + Dedicated Scroll Viewport + Docked Mobile Nav */}
        <div className="relative flex flex-1 min-w-0 flex-col h-full overflow-hidden">
          <PosHeader
            activeSection={activeSection}
            unreadCount={unreadNotificationsCount}
            criticalAlertsCount={criticalAlertsCount}
            isOnline={isOnline}
            installSlot={<PWAInstallButton variant="header" />}
            settings={state.settings}
            onOpenNotifications={() => setModal({ type: 'notifications' })}
            onOpenMenu={() => setModal({ type: 'menu' })}
            onOpenSidebar={() => setSidebarOpen(true)}
          />

          <PWAUpdateAndOfflineBar pendingOfflineSync={pendingOfflineSync} />

          {/* Toast Feedback Banner */}
          <AnimatePresence>
            {toast && (
              <motion.div
                key="app-toast"
                initial={{ opacity: 0, y: -10, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.96 }}
                transition={{ duration: 0.16 }}
                className="pointer-events-none fixed top-[68px] left-1/2 z-50 w-[92%] max-w-[420px] -translate-x-1/2"
              >
                <div
                  className={`rounded-2xl px-4 py-2.5 text-center text-[12.5px] font-bold text-white shadow-lg ${
                    toast.type === 'error'
                      ? 'bg-[#ED4545]'
                      : toast.type === 'success'
                      ? 'bg-[#159447]'
                      : 'bg-[#211C50]'
                  }`}
                >
                  {toast.message}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Main Scrollable Content Area */}
          <main
            ref={mainScrollRef}
            onScroll={(e) => {
              const st = e.currentTarget.scrollTop;
              setShowScrollTop(st > 280);
            }}
            className="flex-1 min-h-0 min-w-0 w-full overflow-y-auto overflow-x-hidden overscroll-y-contain scroll-smooth pos-scroll"
          >
            <motion.div
              key={activeSection}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="mx-auto w-full max-w-[1280px] pb-3"
            >
              {activeSection === 'sales_invoice' && (
            <SalesScreen
              invoice={state.activeInvoice}
              totals={totals}
              products={state.products}
              selectedProduct={selectedProduct}
              selectedQty={selectedQty}
              stagedPrice={stagedPrice}
              settings={state.settings}
              onChangeSelectedQty={setSelectedQty}
              onSelectProduct={selectProduct}
              onClearSelectedProduct={clearSelectedProduct}
              onAddProductToInvoice={addProductToInvoice}
              onBarcodeScan={handleBarcodeMatch}
              onUpdateRowQty={updateInvoiceItemQuantity}
              onRemoveRow={removeInvoiceItem}
              onChangePaymentMethod={setPaymentMethod}
              onOpenInvoiceModal={() => setModal({ type: 'invoice' })}
              onOpenCustomerModal={() => setModal({ type: 'customer' })}
              onOpenBarcodeModal={() => setModal({ type: 'barcode' })}
              onOpenPriceModal={openPriceWithPermission}
              onOpenDiscountModal={openDiscountWithPermission}
              onOpenPaymentModal={() => setModal({ type: 'payment' })}
              onCompleteSale={handleCompleteAndPreview}
              onSaveDraft={saveDraftInvoice}
              onPrintInvoice={() => setModal({ type: 'receipt', invoice: state.activeInvoice })}
              onOpenReturnsModal={openReturnsWithPermission}
              onOpenMoreModal={() => setModal({ type: 'more' })}
            />
          )}

          {activeSection === 'home' && (
            <HomeDashboardView
              activeInvoice={state.activeInvoice}
              savedDrafts={state.savedDrafts}
              completedInvoices={state.completedInvoices}
              products={state.products}
              financialSummary={financialSummary}
              settings={state.settings}
              taxEnabled={state.settings.taxEnabled}
              taxRate={state.settings.taxRate}
              onNavigate={handleSidebarSelect}
              onLoadDraft={loadDraftIntoActive}
              onViewReceipt={(inv) => setModal({ type: 'receipt', invoice: inv })}
            />
          )}

          {activeSection === 'customers' && (
            <CustomersTabView
              customers={state.customers}
              completedInvoices={state.completedInvoices}
              returns={state.returns}
              vouchers={state.vouchers}
              taxEnabled={state.settings.taxEnabled}
              selectedCustomerId={state.activeInvoice.customerId}
              onAddCustomer={addCustomer}
              onUpdateCustomer={updateCustomer}
              onDeleteCustomer={deleteCustomer}
              onCollectPayment={(customer, amount, note) =>
                addAccountVoucher('receipt', amount, customer.name, note, customer.id)
              }
              onSelectForSale={(customer) => {
                setCustomer(customer);
                setActiveSection('sales_invoice');
              }}
              onViewReceipt={(inv) => setModal({ type: 'receipt', invoice: inv })}
            />
          )}

          {activeSection === 'inventory_cards' && (
            <InventoryTabView
              products={state.products}
              damagedRecords={state.damagedRecords}
              completedInvoices={state.completedInvoices}
              purchases={state.purchases}
              storeName={state.settings.storeName}
              printerConnected={Boolean(hardware.printerTransport)}
              onAdjustStock={adjustProductStock}
              onApplyStocktaking={applyStocktaking}
              onAddProduct={addProduct}
              onUpdateProduct={updateProduct}
              onDeleteProduct={deleteProduct}
              onSelectForSale={(product) => {
                selectProduct(product);
                setActiveSection('sales_invoice');
              }}
              onGenerateMissingBarcodes={generateMissingBarcodesForProducts}
              onPrintBarcodeThermal={(name, barcode, price) =>
                void hardware.printBarcodeLabelThermal(name, barcode, price)
              }
              onOpenStocktaking={() => navigateWithPermission('inventory_stocktaking')}
            />
          )}

          {activeSection === 'reports' && (
            <ReportsTabView
              fullState={state}
              financialSummary={financialSummary}
              onViewReceipt={(inv) => setModal({ type: 'receipt', invoice: inv })}
              onDeleteInvoice={deleteCompletedInvoice}
            />
          )}

          {activeSection !== 'sales_invoice' &&
            activeSection !== 'home' &&
            activeSection !== 'customers' &&
            activeSection !== 'inventory_cards' &&
            activeSection !== 'reports' && (
              <ErpModulesView
                section={activeSection}
                fullState={state}
                products={state.products}
                customers={state.customers}
                suppliers={state.suppliers}
                savedDrafts={state.savedDrafts}
                completedInvoices={state.completedInvoices}
                purchases={state.purchases}
                damagedRecords={state.damagedRecords}
                vouchers={state.vouchers}
                eodClosings={state.eodClosings}
                users={state.users}
                settings={state.settings}
                financialSummary={financialSummary}
                onBackToSales={() => setActiveSection('sales_invoice')}
                onNavigate={handleSidebarSelect}
                onToggleShortcut={toggleProductShortcut}
                onAddShortcutToInvoice={(product) => {
                  addProductToInvoice(product, 1);
                  setActiveSection('sales_invoice');
                }}
                onLoadDraft={loadDraftIntoActive}
                onDeleteDraft={deleteSavedDraft}
                onRecordMultiPurchase={recordMultiPurchase}
                onUpdatePurchase={updatePurchase}
                onDeletePurchase={deletePurchase}
                onAddSupplier={addSupplier}
                onDeleteSupplier={deleteSupplier}
                onRecordDamaged={recordDamaged}
                onDeleteDamaged={deleteDamaged}
                onUpdateProduct={updateProduct}
                onApplyStocktaking={applyStocktaking}
                onBulkAdjustPrices={bulkAdjustPrices}
                onAddVoucher={addAccountVoucher}
                onUpdateVoucher={updateVoucher}
                onDeleteVoucher={deleteVoucher}
                onCloseEod={closeEndOfDay}
                onDeleteEodClosing={deleteEodClosing}
                onAddUser={addUser}
                onUpdateUser={updateUser}
                onDeleteUser={deleteUser}
                onSwitchUser={switchActiveUser}
                onUpdateUserPermissions={updateUserPermissions}
                onUpdateSettings={updateSettings}
                onImportBackup={importStateBackup}
                onStartFromZero={startFromZero}
                onResetAllData={resetAllData}
                pendingOfflineSync={pendingOfflineSync}
                onTriggerTestNotification={triggerTestNotification}
                printerConnected={Boolean(hardware.printerTransport)}
                printerName={hardware.printerTransport?.name}
                onOpenHardware={() => setModal({ type: 'hardware' })}
                supabaseConfigured={isSupabaseConfigured}
                cloudStatus={cloudStatus}
                cloudError={cloudError}
                lastSyncedAt={lastSyncedAt}
                supabaseUserEmail={supabaseUser?.email ?? null}
                onSyncNow={syncNow}
                onSignInCloud={signInCloud}
                onSignUpCloud={signUpCloud}
                onSignOutCloud={signOutCloud}
                onEndShiftAndLogout={endShiftAndLogout}
                onOpenShop={onOpenShop}
                onReloadFromServerState={reloadFromServerState}
              />
            )}
            </motion.div>
          </main>

          {/* Floating Scroll-to-Top Helper */}
          <AnimatePresence>
            {showScrollTop && (
              <motion.button
                key="scroll-top-btn"
                type="button"
                initial={{ opacity: 0, scale: 0.85, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.85, y: 10 }}
                transition={{ duration: 0.15 }}
                onClick={() => mainScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
                aria-label="العودة لأعلى الصفحة"
                className="absolute bottom-[74px] lg:bottom-6 left-4 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-[#211C50]/90 text-white shadow-lg backdrop-blur-xs hover:bg-[#633BFA] active:scale-95 transition-colors"
              >
                <ArrowUp className="h-4.5 w-4.5" />
              </motion.button>
            )}
          </AnimatePresence>

          {!isKeyboardOpen && (
            <BottomNav
              activeTab={activeBottomTab}
              cartCount={cartItemsCount}
              onChangeTab={handleBottomTabChange}
            />
          )}
        </div>

        {/* Hierarchical ERP Sidebar Drawer */}
        <ErpSidebarDrawer
          open={sidebarOpen}
          activeSection={activeSection}
          settings={state.settings}
          isOnline={isOnline}
          pendingOfflineSync={pendingOfflineSync}
          onSelectSection={handleSidebarSelect}
          onOpenShop={onOpenShop}
          onEndShift={handleEndShiftAction}
          onSwitchUserSession={() => logoutSession('اختر المستخدم الجديد وأدخل رمز الدخول')}
          onLogoutSession={() => logoutSession()}
          onClose={() => setSidebarOpen(false)}
        />

        {/* Interactive Modals */}
        {modal?.type === 'customer' && (
          <CustomerModal
            customers={state.customers}
            selectedCustomerId={state.activeInvoice.customerId}
            onSelect={setCustomer}
            onAddCustomer={addCustomer}
            onClose={() => setModal(null)}
          />
        )}

        {modal?.type === 'barcode' && (
          <BarcodeModal
            products={state.products}
            externalScannerName={hardware.externalScannerName}
            onScanCode={handleBarcodeMatch}
            onStageProduct={selectProduct}
            onOpenHardware={() => setModal({ type: 'hardware' })}
            onClose={() => setModal(null)}
          />
        )}

        {modal?.type === 'invoice' && (
          <InvoiceDetailsModal
            activeInvoice={state.activeInvoice}
            savedDrafts={state.savedDrafts}
            completedInvoices={state.completedInvoices}
            taxEnabled={state.settings.taxEnabled}
            onLoadDraft={loadDraftIntoActive}
            onDeleteDraft={deleteSavedDraft}
            onNewInvoice={startNewInvoice}
            onViewReceipt={(inv) => setModal({ type: 'receipt', invoice: inv })}
            onClose={() => setModal(null)}
          />
        )}

        {modal?.type === 'discount' && (
          <DiscountModal
            discountType={state.activeInvoice.discountType}
            discountValue={state.activeInvoice.discountValue}
            subtotal={totals.subtotal}
            taxEnabled={state.settings.taxEnabled}
            taxRate={state.settings.taxRate}
            onApply={setDiscount}
            onClose={() => setModal(null)}
          />
        )}

        {modal?.type === 'price' && (
          <PriceEditModal
            target={modal.target}
            products={state.products}
            onUpdateProductPrice={updateSelectedProductPrice}
            onUpdateRowPrice={updateInvoiceItemPrice}
            onClose={() => setModal(null)}
          />
        )}

        {modal?.type === 'payment' && (
          <PaymentModal
            grandTotal={totals.grandTotal}
            paidAmount={totals.paidAmount}
            paymentMethod={state.activeInvoice.paymentMethod}
            hasCustomer={Boolean(state.activeInvoice.customerId)}
            onSetPaidAmount={setPaidAmount}
            onResetFull={resetPaidToFull}
            onClose={() => setModal(null)}
          />
        )}

        {modal?.type === 'receipt' && (
          <ReceiptModal
            invoice={modal.invoice}
            taxEnabled={state.settings.taxEnabled}
            storeName={state.settings.storeName}
            storeSubtitle={state.settings.storeSubtitle}
            storePhone={state.settings.storePhone}
            storeAddress={state.settings.storeAddress}
            invoiceFooterNote={state.settings.invoiceFooterNote}
            cashierName={state.settings.cashierName}
            defaultPaperWidth={state.settings.printerPaperWidth}
            printerConnected={Boolean(hardware.printerTransport)}
            printerName={hardware.printerTransport?.name}
            printingThermal={hardware.printingNow}
            onPrintThermal={hardware.printInvoiceThermal}
            onOpenHardware={() => setModal({ type: 'hardware' })}
            onClose={() => setModal(null)}
          />
        )}

        {modal?.type === 'returns' && (
          <ReturnsModal
            completedInvoices={state.completedInvoices}
            taxEnabled={state.settings.taxEnabled}
            onProcessReturn={processReturn}
            onClose={() => setModal(null)}
          />
        )}

        {modal?.type === 'more' && (
          <MoreActionsModal
            onOpenDiscount={openDiscountWithPermission}
            onNewInvoice={startNewInvoice}
            onClearInvoice={clearActiveInvoice}
            onOpenSettings={() => setModal({ type: 'menu' })}
            onClose={() => setModal(null)}
          />
        )}

        {modal?.type === 'notifications' && (
          <NotificationsModal
            notifications={state.notifications}
            smartAlerts={smartAlerts}
            products={state.products}
            settings={state.settings}
            onUpdateSettings={updateSettings}
            onNavigate={handleSidebarSelect}
            onMarkRead={markNotificationRead}
            onMarkAllRead={markAllNotificationsRead}
            onClearRead={clearReadNotifications}
            onDeleteNotification={deleteNotification}
            onClearAll={clearAllNotifications}
            onTriggerTest={triggerTestNotification}
            onClose={() => setModal(null)}
          />
        )}

        {modal?.type === 'menu' && (
          <StoreMenuModal
            settings={state.settings}
            onUpdateSettings={updateSettings}
            onNavigate={handleSidebarSelect}
            onEndShift={handleEndShiftAction}
            onSwitchUserSession={() => logoutSession('اختر المستخدم الجديد وأدخل رمز الدخول')}
            onLogoutSession={() => logoutSession()}
            onChangeOwnPin={changeOwnPin}
            onClose={() => setModal(null)}
          />
        )}

        {modal?.type === 'hardware' && (
          <HardwareCenterModal
            capabilities={hardware.capabilities}
            settings={state.settings}
            printerTransport={hardware.printerTransport}
            connectingPrinter={hardware.connectingPrinter}
            printingNow={hardware.printingNow}
            externalScannerName={hardware.externalScannerName}
            scanLogs={hardware.scanLogs}
            onPairBluetoothPrinter={hardware.pairBluetoothPrinter}
            onPairSerialPrinter={() => hardware.pairSerialPrinter()}
            onDisconnectPrinter={hardware.disconnectPrinter}
            onPrintTestPage={hardware.printTestPage}
            onKickCashDrawer={hardware.kickCashDrawer}
            onPairBleScanner={hardware.pairBleScanner}
            onPairSerialScanner={() => hardware.pairSerialScanner()}
            onDisconnectScanner={hardware.disconnectExternalScanner}
            onSimulateScan={hardware.simulateHardwareScan}
            onUpdateSettings={updateSettings}
            onClose={() => setModal(null)}
          />
        )}
      </div>
    </div>
  );
}

