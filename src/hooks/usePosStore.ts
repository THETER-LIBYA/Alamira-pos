import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { INITIAL_SETTINGS } from '../data/seedData';
import {
  CashierSettings,
  Customer,
  DiscountType,
  Invoice,
  PaymentMethod,
  Product,
  PurchaseRecord,
  StoreUser,
  VoucherType,
  AccountVoucher,
} from '../types/pos';
import {
  BulkPriceMode,
  PersistedState,
  buildNotification,
  calculateFinancialSummary,
  calculateInvoiceTotals,
  calculateProductProfitAnalytics,
  canAccessSection,
  createBlankInvoice,
  engineAddProductToInvoice,
  engineAddVoucher,
  engineApplyStocktaking,
  engineBulkAdjustPrices,
  engineChangeUserPin,
  engineCloseEndOfDay,
  engineCompleteSale,
  engineDeleteCompletedInvoice,
  engineDeleteCustomer,
  engineDeleteDamaged,
  engineDeleteEodClosing,
  engineDeleteProduct,
  engineDeletePurchase,
  engineDeleteVoucher,
  engineGenerateMissingBarcodes,
  engineImportBackup,
  engineProcessReturn,
  engineRecordDamaged,
  engineRecordMultiPurchase,
  engineStartFromZero,
  engineUpdateProduct,
  engineUpdatePurchase,
  engineUpdateVoucher,
  engineVerifyPinAndLogin,
  formatCurrentDate,
  formatCurrentTime,
  formatMoney,
  generateLiveSmartAlerts,
  getDefaultSeedState,
  MultiPurchasePayload,
  normalizeUserPermissions,
  resolveProductPriceForQty,
  ROLE_PERMISSION_PRESETS,
  RolePresetKey,
  StartFromZeroOptions,
  syncSettingsWithActiveUser,
} from '../utils/posEngine';
import type { User } from '@supabase/supabase-js';
import {
  getPosAuthToken,
  onPosUnauthorized,
  posFetch,
  setPosAuthToken,
} from '../utils/posAuthClient';
import { playAlertChime, sendBrowserNotification } from '../utils/pwaNotifications';
import { getSupabaseClient, isSupabaseConfigured } from '../utils/supabaseClient';
import {
  getSupabaseSessionUser,
  hydrateFromSupabase,
  resetSupabaseStoreToState,
  signInSupabaseEmail,
  signOutSupabase,
  signUpSupabaseEmail,
  subscribeToStoreRealtime,
  syncStateDiffToSupabase,
  upsertFullStateToSupabase,
} from '../utils/supabaseSync';

export {
  calculateFinancialSummary,
  calculateInvoiceTotals,
  calculateProductProfitAnalytics,
  canAccessSection,
  formatCurrentDate,
  formatCurrentTime,
  formatMoney,
  generateLiveSmartAlerts,
  getDefaultSeedState,
  resolveProductPriceForQty,
  ROLE_PERMISSION_PRESETS,
};
export type {
  BulkPriceMode,
  FinancialSummary,
  MultiPurchasePayload,
  PersistedState,
  ProductProfitStat,
  RolePresetKey,
  StartFromZeroOptions,
} from '../utils/posEngine';

const STORAGE_KEY = 'elite_pos_store_v3';

function hydratePersistedState(
  base: PersistedState,
  incoming: Partial<PersistedState>
): PersistedState {
  const users = Array.isArray(incoming.users)
    ? incoming.users.map((u) => normalizeUserPermissions(u))
    : base.users;
  const activeUser = users.find((u) => u.active) ?? users[0];
  const mergedSettings: CashierSettings = {
    ...INITIAL_SETTINGS,
    ...(incoming.settings ?? {}),
  };
  const syncedSettings = activeUser
    ? syncSettingsWithActiveUser(mergedSettings, activeUser)
    : mergedSettings;

  return {
    ...base,
    ...incoming,
    eodClosings: Array.isArray(incoming.eodClosings) ? incoming.eodClosings : [],
    users,
    settings: syncedSettings,
  };
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (parsed && Array.isArray(parsed.products) && parsed.activeInvoice) {
        return hydratePersistedState(getDefaultSeedState(), parsed);
      }
    }
  } catch {
    // Fallback to clean seed state
  }
  return getDefaultSeedState();
}

export function usePosStore() {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [selectedQty, setSelectedQty] = useState<number>(1);
  const [stagedPrice, setStagedPrice] = useState<number | null>(null);
  const [toast, setToast] = useState<{
    id: number;
    message: string;
    type: 'success' | 'error' | 'info';
  } | null>(null);

  const [pendingOfflineSync, setPendingOfflineSync] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [cloudStatus, setCloudStatus] = useState<
    'connected' | 'syncing' | 'offline' | 'unconfigured' | 'error'
  >(isSupabaseConfigured ? 'syncing' : 'unconfigured');
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [supabaseUser, setSupabaseUser] = useState<User | null>(null);
  const [isSessionUnlocked, setIsSessionUnlocked] = useState<boolean>(false);

  const hydratedFromServerRef = useRef(false);
  const syncTimerRef = useRef<number | null>(null);
  const lastNotifIdRef = useRef<string | null>(state.notifications[0]?.id ?? null);
  const latestStateRef = useRef(state);
  latestStateRef.current = state;
  const isSessionUnlockedRef = useRef(isSessionUnlocked);
  isSessionUnlockedRef.current = isSessionUnlocked;
  const prevSyncedStateRef = useRef<PersistedState | null>(null);
  const skipNextSyncRef = useRef(false);

  const showToast = useCallback(
    (message: string, type: 'success' | 'error' | 'info' = 'info') => {
      const id = Date.now();
      setToast({ id, message, type });
      window.setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 3200);
    },
    []
  );

  // Lock screen cleanly if server returns 401 (expired/revoked session token)
  useEffect(() => {
    return onPosUnauthorized(() => {
      setIsSessionUnlocked(false);
    });
  }, []);

  // Track Supabase Auth session when configured
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const client = getSupabaseClient();
    if (!client) return;

    void getSupabaseSessionUser().then((u) => setSupabaseUser(u));
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      setSupabaseUser(session?.user ?? null);
    });
    return () => {
      data.subscription.unsubscribe();
    };
  }, []);

  // Hydrate on mount: Supabase (if configured) -> else authenticated /api/pos/state or /api/pos/auth/bootstrap
  useEffect(() => {
    let active = true;

    if (isSupabaseConfigured) {
      setCloudStatus('syncing');
      hydrateFromSupabase(latestStateRef.current)
        .then(({ state: remoteState }) => {
          if (!active) return;
          lastNotifIdRef.current = remoteState.notifications?.[0]?.id ?? null;
          skipNextSyncRef.current = true;
          prevSyncedStateRef.current = remoteState;
          setState(remoteState);
          setPendingOfflineSync(false);
          setLastSyncedAt(Date.now());
          setCloudStatus('connected');
          setCloudError(null);
          if (getPosAuthToken()) {
            posFetch('/api/pos/state', {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(remoteState),
            }).catch(() => {});
          }
        })
        .catch((err) => {
          if (!active) return;
          setCloudStatus(
            typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error'
          );
          setCloudError(err instanceof Error ? err.message : 'تعذر الاتصال بـ Supabase');
        })
        .finally(() => {
          if (active) {
            hydratedFromServerRef.current = true;
          }
        });

      const unsubscribe = subscribeToStoreRealtime(
        (remoteState) => {
          if (!active) return;
          skipNextSyncRef.current = true;
          setState((prev) => {
            const merged: PersistedState = {
              ...remoteState,
              // Preserve cashier's current open cart if they are actively ringing up items
              activeInvoice:
                prev.activeInvoice.items.length > 0
                  ? prev.activeInvoice
                  : remoteState.activeInvoice,
            };
            prevSyncedStateRef.current = merged;
            return merged;
          });
          setLastSyncedAt(Date.now());
          setCloudStatus('connected');
          if (getPosAuthToken()) {
            posFetch('/api/pos/state', {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(remoteState),
            }).catch(() => {});
          }
        },
        () => latestStateRef.current
      );

      return () => {
        active = false;
        unsubscribe();
      };
    }

    const existingToken = getPosAuthToken();
    const bootstrapFallback = () =>
      fetch('/api/pos/auth/bootstrap', { credentials: 'include' })
        .then((res) => (res.ok ? res.json() : null))
        .then(
          (
            boot: {
              ok?: boolean;
              users?: StoreUser[];
              settings?: Partial<CashierSettings>;
            } | null
          ) => {
            if (!active || !boot?.ok || !Array.isArray(boot.users)) return;
            skipNextSyncRef.current = true;
            setState((prev) =>
              hydratePersistedState(prev, {
                users: boot.users,
                settings: {
                  ...prev.settings,
                  ...(boot.settings ?? {}),
                },
              })
            );
          }
        )
        .catch(() => {});

    if (existingToken) {
      posFetch('/api/pos/state', { skipUnauthorizedNotify: true })
        .then(async (res) => {
          if (res.status === 401) {
            setPosAuthToken(null);
            await bootstrapFallback();
            return null;
          }
          return res.ok ? res.json() : null;
        })
        .then((serverData: Partial<PersistedState> | null) => {
          if (!active || !serverData || !Array.isArray(serverData.products)) return;
          const nextTopId = serverData.notifications?.[0]?.id ?? null;
          lastNotifIdRef.current = nextTopId;
          skipNextSyncRef.current = true;
          setState((prev) => hydratePersistedState(prev, serverData));
          setLastSyncedAt(Date.now());
        })
        .catch(() => {
          // Offline / preview fallback gracefully keeps localStorage state
        })
        .finally(() => {
          if (active) {
            hydratedFromServerRef.current = true;
          }
        });
    } else {
      bootstrapFallback().finally(() => {
        if (active) {
          hydratedFromServerRef.current = true;
        }
      });
    }

    return () => {
      active = false;
    };
  }, []);

  // Persist to localStorage immediately & sync to Supabase or Express backend
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }

    if (!hydratedFromServerRef.current) return;

    if (skipNextSyncRef.current) {
      skipNextSyncRef.current = false;
      return;
    }

    if (!isSessionUnlockedRef.current && !getPosAuthToken()) return;

    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
    }

    syncTimerRef.current = window.setTimeout(() => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setPendingOfflineSync(true);
        if (isSupabaseConfigured) setCloudStatus('offline');
        return;
      }

      if (isSupabaseConfigured) {
        setCloudStatus('syncing');
        syncStateDiffToSupabase(prevSyncedStateRef.current, state)
          .then(() => {
            prevSyncedStateRef.current = state;
            setPendingOfflineSync(false);
            setLastSyncedAt(Date.now());
            setCloudStatus('connected');
            setCloudError(null);
            posFetch('/api/pos/state', {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(state),
            }).catch(() => {});
          })
          .catch((err) => {
            setPendingOfflineSync(true);
            setCloudStatus('error');
            setCloudError(err instanceof Error ? err.message : 'تعذر مزامنة التغييرات');
          });
        return;
      }

      posFetch('/api/pos/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state),
      })
        .then((res) => {
          if (res.ok) {
            setPendingOfflineSync(false);
            setLastSyncedAt(Date.now());
          } else {
            setPendingOfflineSync(true);
          }
        })
        .catch(() => {
          setPendingOfflineSync(true);
        });
    }, 60);

    return () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
    };
  }, [state]);

  // Flush pending offline state automatically when connectivity returns
  useEffect(() => {
    const handleOnline = () => {
      if (!pendingOfflineSync) return;
      if (!isSessionUnlockedRef.current && !getPosAuthToken()) return;

      if (isSupabaseConfigured) {
        setCloudStatus('syncing');
        upsertFullStateToSupabase(latestStateRef.current)
          .then(() => {
            prevSyncedStateRef.current = latestStateRef.current;
            setPendingOfflineSync(false);
            setLastSyncedAt(Date.now());
            setCloudStatus('connected');
            setCloudError(null);
            showToast('تمت مزامنة العمليات المحفوظة محلياً مع Supabase', 'success');
          })
          .catch((err) => {
            setCloudStatus('error');
            setCloudError(err instanceof Error ? err.message : 'فشل المزامنة');
          });
        return;
      }

      posFetch('/api/pos/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(latestStateRef.current),
      })
        .then((res) => {
          if (res.ok) {
            setPendingOfflineSync(false);
            setLastSyncedAt(Date.now());
            showToast('تمت مزامنة العمليات المحفوظة محلياً مع الخادم', 'success');
          }
        })
        .catch(() => {});
    };

    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [pendingOfflineSync, showToast]);

  // Play subtle alert chime & send native PWA notification when a brand new unread notification arrives
  useEffect(() => {
    if (!hydratedFromServerRef.current) return;
    const latest = state.notifications[0];
    if (!latest || latest.id === lastNotifIdRef.current) return;
    lastNotifIdRef.current = latest.id;

    if (!latest.read) {
      if (state.settings.soundAlerts !== false) {
        playAlertChime(latest.priority ?? 'info');
      }
      if (state.settings.pushNotifications) {
        void sendBrowserNotification(latest.title, latest.message, latest.id);
      }
    }
  }, [state.notifications, state.settings.soundAlerts, state.settings.pushNotifications]);

  const selectedProduct = useMemo(
    () =>
      selectedProductId
        ? state.products.find((p) => p.id === selectedProductId) ?? null
        : null,
    [state.products, selectedProductId]
  );

  const totals = useMemo(
    () => calculateInvoiceTotals(state.activeInvoice, state.settings.taxEnabled),
    [state.activeInvoice, state.settings.taxEnabled]
  );

  const smartAlerts = useMemo(() => generateLiveSmartAlerts(state), [state]);

  const criticalAlertsCount = useMemo(
    () => smartAlerts.filter((a) => a.severity === 'critical').length,
    [smartAlerts]
  );

  const unreadNotificationsCount = useMemo(
    () => state.notifications.filter((n) => !n.read).length,
    [state.notifications]
  );

  // Real-time Financial & Profit/Loss Calculations
  const financialSummary = useMemo(() => calculateFinancialSummary(state), [state]);

  const selectProduct = useCallback((product: Product) => {
    if (!product || product.id === 'empty') return;
    setSelectedProductId(product.id);
    setSelectedQty(1);
    setStagedPrice(null);
  }, []);

  const clearSelectedProduct = useCallback(() => {
    setSelectedProductId('');
    setSelectedQty(1);
    setStagedPrice(null);
  }, []);

  const addProductToInvoice = useCallback(
    (product: Product, qtyToAdd: number, customUnitPrice?: number) => {
      if (qtyToAdd <= 0 || product.id === 'empty') return;
      const effectiveCustomPrice =
        customUnitPrice !== undefined
          ? customUnitPrice
          : selectedProductId === product.id && stagedPrice !== null
          ? stagedPrice
          : undefined;
      setState((prev) =>
        engineAddProductToInvoice(prev, product, qtyToAdd, effectiveCustomPrice)
      );
      setSelectedProductId('');
      setSelectedQty(1);
      setStagedPrice(null);
      showToast(`تمت إضافة "${product.name}" إلى الفاتورة`, 'success');
    },
    [selectedProductId, stagedPrice, showToast]
  );

  const handleBarcodeMatch = useCallback(
    (code: string): boolean => {
      const cleaned = code.trim().toLowerCase();
      if (!cleaned) return false;
      const found = state.products.find(
        (p) =>
          p.barcode.toLowerCase() === cleaned ||
          p.sku.toLowerCase() === cleaned ||
          (p.extraBarcodes ?? []).some((eb) => eb.toLowerCase() === cleaned)
      );
      if (found) {
        setState((prev) => engineAddProductToInvoice(prev, found, 1));
        setSelectedProductId('');
        setSelectedQty(1);
        setStagedPrice(null);
        showToast(`تمت إضافة "${found.name}" إلى الفاتورة`, 'success');
        return true;
      }
      showToast(`لم يتم العثور على صنف بالباركود: ${code}`, 'error');
      return false;
    },
    [state.products, showToast]
  );

  const updateInvoiceItemQuantity = useCallback((rowId: string, newQty: number) => {
    if (newQty <= 0) {
      setState((prev) => ({
        ...prev,
        activeInvoice: {
          ...prev.activeInvoice,
          items: prev.activeInvoice.items.filter((item) => item.id !== rowId),
        },
      }));
      return;
    }

    setState((prev) => ({
      ...prev,
      activeInvoice: {
        ...prev.activeInvoice,
        items: prev.activeInvoice.items.map((item) => {
          if (item.id !== rowId) return item;
          const prod = prev.products.find((p) => p.id === item.productId);
          const nextPrice =
            prod && prod.priceTiers && prod.priceTiers.length > 0
              ? resolveProductPriceForQty(prod, newQty)
              : item.unitPrice;
          return { ...item, quantity: newQty, unitPrice: nextPrice };
        }),
      },
    }));
  }, []);

  const updateInvoiceItemPrice = useCallback(
    (rowId: string, newPrice: number) => {
      if (!state.settings.allowPriceOverride) {
        showToast('تعديل السعر غير مسموح بصلاحيات المستخدم الحالي', 'error');
        return;
      }
      if (newPrice < 0) return;

      const row = state.activeInvoice.items.find((i) => i.id === rowId);
      const prod = row ? state.products.find((p) => p.id === row.productId) : undefined;
      if (prod?.minPrice && prod.minPrice > 0 && newPrice < prod.minPrice) {
        showToast(`أقل سعر مسموح لهذا الصنف هو ${formatMoney(prod.minPrice)} د.ل`, 'error');
        return;
      }

      setState((prev) => ({
        ...prev,
        activeInvoice: {
          ...prev.activeInvoice,
          items: prev.activeInvoice.items.map((item) =>
            item.id === rowId ? { ...item, unitPrice: Number(newPrice.toFixed(2)) } : item
          ),
        },
      }));
      showToast('تم تحديث سعر الصنف في الفاتورة', 'info');
    },
    [state.settings.allowPriceOverride, state.activeInvoice.items, state.products, showToast]
  );

  const updateSelectedProductPrice = useCallback(
    (productId: string, newPrice: number) => {
      if (!state.settings.allowPriceOverride) {
        showToast('تعديل السعر غير مسموح بصلاحيات المستخدم الحالي', 'error');
        return;
      }
      if (newPrice < 0) return;
      const prod = state.products.find((p) => p.id === productId);
      if (prod?.minPrice && prod.minPrice > 0 && newPrice < prod.minPrice) {
        showToast(`أقل سعر مسموح لهذا الصنف هو ${formatMoney(prod.minPrice)} د.ل`, 'error');
        return;
      }
      setStagedPrice(Number(newPrice.toFixed(2)));
      showToast('تم تعديل سعر الصنف لهذه الفاتورة — اضغط إضافة لإنزاله للجدول', 'success');
    },
    [state.settings.allowPriceOverride, state.products, showToast]
  );

  const updateProduct = useCallback(
    (productId: string, patch: Partial<Product>) => {
      setState((prev) => engineUpdateProduct(prev, productId, patch));
      showToast('تم تحديث بيانات الصنف بنجاح', 'success');
    },
    [showToast]
  );

  const deleteProduct = useCallback(
    (productId: string) => {
      setState((prev) => {
        const next = engineDeleteProduct(prev, productId);
        if (selectedProductId === productId) {
          setSelectedProductId('');
          setSelectedQty(1);
          setStagedPrice(null);
        }
        return next;
      });
      showToast('تم حذف الصنف من المخزون', 'info');
    },
    [selectedProductId, showToast]
  );

  const toggleProductShortcut = useCallback((productId: string) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) =>
        p.id === productId ? { ...p, isShortcut: !p.isShortcut } : p
      ),
    }));
  }, []);

  const removeInvoiceItem = useCallback(
    (rowId: string) => {
      setState((prev) => ({
        ...prev,
        activeInvoice: {
          ...prev.activeInvoice,
          items: prev.activeInvoice.items.filter((item) => item.id !== rowId),
        },
      }));
      showToast('تم حذف الصنف من الفاتورة', 'info');
    },
    [showToast]
  );

  const setCustomer = useCallback((customer: Customer | null) => {
    setState((prev) => ({
      ...prev,
      activeInvoice: {
        ...prev.activeInvoice,
        customerId: customer?.id ?? null,
        customerName: customer?.name ?? null,
      },
    }));
  }, []);

  const addCustomer = useCallback(
    (name: string, phone: string, city?: string): Customer => {
      const newCustomer: Customer = {
        id: `cust-${Date.now()}`,
        name: name.trim(),
        phone: phone.trim(),
        city: city?.trim() || 'طرابلس',
        balance: 0,
        totalPurchases: 0,
        createdAt: formatCurrentDate(),
      };
      setState((prev) => ({
        ...prev,
        customers: [newCustomer, ...prev.customers],
      }));
      showToast(`تمت إضافة العميل "${newCustomer.name}"`, 'success');
      return newCustomer;
    },
    [showToast]
  );

  const updateCustomer = useCallback(
    (customerId: string, patch: Partial<Customer>) => {
      setState((prev) => ({
        ...prev,
        customers: prev.customers.map((c) => (c.id === customerId ? { ...c, ...patch } : c)),
        activeInvoice:
          prev.activeInvoice.customerId === customerId && patch.name
            ? { ...prev.activeInvoice, customerName: patch.name }
            : prev.activeInvoice,
      }));
      showToast('تم تحديث بيانات العميل', 'success');
    },
    [showToast]
  );

  const deleteCustomer = useCallback(
    (customerId: string) => {
      setState((prev) => engineDeleteCustomer(prev, customerId));
      showToast('تم حذف العميل', 'info');
    },
    [showToast]
  );

  const setDiscount = useCallback(
    (discountType: DiscountType, discountValue: number) => {
      if (!state.settings.allowDiscount && discountValue > 0) {
        showToast('تطبيق الخصم غير مسموح بصلاحيات المستخدم الحالي', 'error');
        return;
      }
      setState((prev) => ({
        ...prev,
        activeInvoice: {
          ...prev.activeInvoice,
          discountType,
          discountValue: Math.max(0, discountValue),
        },
      }));
      showToast('تم تحديث خصم الفاتورة', 'success');
    },
    [state.settings.allowDiscount, showToast]
  );

  const setPaymentMethod = useCallback((paymentMethod: PaymentMethod) => {
    setState((prev) => ({
      ...prev,
      activeInvoice: {
        ...prev.activeInvoice,
        paymentMethod,
        hasCustomPaid: paymentMethod === 'credit',
        paidAmount: paymentMethod === 'credit' ? 0 : prev.activeInvoice.paidAmount,
      },
    }));
  }, []);

  const setPaidAmount = useCallback((amount: number) => {
    setState((prev) => ({
      ...prev,
      activeInvoice: {
        ...prev.activeInvoice,
        paidAmount: Math.max(0, amount),
        hasCustomPaid: true,
      },
    }));
  }, []);

  const resetPaidToFull = useCallback(() => {
    setState((prev) => ({
      ...prev,
      activeInvoice: {
        ...prev.activeInvoice,
        hasCustomPaid: false,
      },
    }));
  }, []);

  const saveDraftInvoice = useCallback(() => {
    if (state.activeInvoice.items.length === 0) {
      showToast('لا يمكن حفظ فاتورة فارغة', 'error');
      return;
    }

    setState((prev) => {
      const savedEntry: Invoice = {
        ...prev.activeInvoice,
        status: 'saved',
      };
      const existsInSaved = prev.savedDrafts.some((d) => d.id === savedEntry.id);
      const updatedDrafts = existsInSaved
        ? prev.savedDrafts.map((d) => (d.id === savedEntry.id ? savedEntry : d))
        : [savedEntry, ...prev.savedDrafts];

      const nextSeq = existsInSaved ? prev.nextInvoiceSeq : prev.nextInvoiceSeq + 1;
      const newBlank = createBlankInvoice(prev.nextInvoiceSeq, prev.settings.taxRate);

      return {
        ...prev,
        savedDrafts: updatedDrafts,
        activeInvoice: existsInSaved ? prev.activeInvoice : newBlank,
        nextInvoiceSeq: nextSeq,
      };
    });
    showToast('تم حفظ الفاتورة كمسودة مبدئية بنجاح', 'success');
  }, [state.activeInvoice.items.length, showToast]);

  const loadDraftIntoActive = useCallback(
    (draftId: string) => {
      setState((prev) => {
        const draft = prev.savedDrafts.find((d) => d.id === draftId);
        if (!draft) return prev;
        return {
          ...prev,
          activeInvoice: { ...draft, status: 'draft' },
          savedDrafts: prev.savedDrafts.filter((d) => d.id !== draftId),
        };
      });
      showToast('تم استرجاع الفاتورة المبدئية إلى شاشة البيع', 'info');
    },
    [showToast]
  );

  const deleteSavedDraft = useCallback(
    (draftId: string) => {
      setState((prev) => ({
        ...prev,
        savedDrafts: prev.savedDrafts.filter((d) => d.id !== draftId),
      }));
      showToast('تم حذف المسودة المحفوظة', 'info');
    },
    [showToast]
  );

  const startNewInvoice = useCallback(() => {
    setState((prev) => {
      const seq = prev.nextInvoiceSeq;
      return {
        ...prev,
        activeInvoice: createBlankInvoice(seq, prev.settings.taxRate),
        nextInvoiceSeq: seq + 1,
      };
    });
    setSelectedProductId('');
    setSelectedQty(1);
    setStagedPrice(null);
    showToast('تم فتح فاتورة مبيعات جديدة', 'info');
  }, [showToast]);

  const completeSale = useCallback((): Invoice | null => {
    const res = engineCompleteSale(state);
    if (!res.ok) {
      showToast(res.error, 'error');
      return null;
    }
    setState((prev) => {
      const latest = engineCompleteSale(prev);
      return latest.ok ? latest.nextState : prev;
    });
    setSelectedProductId('');
    setSelectedQty(1);
    setStagedPrice(null);
    showToast(`تم إتمام البيع واعتماد الفاتورة ${res.finalizedInvoice.number}`, 'success');
    return res.finalizedInvoice;
  }, [state, showToast]);

  const deleteCompletedInvoice = useCallback(
    (invoiceId: string) => {
      setState((prev) => engineDeleteCompletedInvoice(prev, invoiceId));
      showToast('تم إلغاء الفاتورة وإعادة الكميات للمخزون', 'info');
    },
    [showToast]
  );

  const processReturn = useCallback(
    (
      invoiceId: string,
      returnItems: { productId: string; name: string; quantity: number; unitPrice: number }[],
      reason: string
    ) => {
      const res = engineProcessReturn(state, invoiceId, returnItems, reason);
      if (!res.ok) {
        showToast(res.error, 'error');
        return false;
      }
      setState((prev) => {
        const latest = engineProcessReturn(prev, invoiceId, returnItems, reason);
        return latest.ok ? latest.nextState : prev;
      });
      showToast(
        `تم تسجيل المرتجع (${formatMoney(res.record.refundTotal)} د.ل) وتحديث المخزون والحسابات`,
        'success'
      );
      return true;
    },
    [state, showToast]
  );

  const recordPurchase = useCallback(
    (
      supplierName: string,
      productId: string,
      quantity: number,
      unitCost: number,
      paidAmount: number
    ) => {
      const product = state.products.find((p) => p.id === productId);
      if (!product || quantity <= 0 || unitCost < 0) return;
      const res = engineRecordMultiPurchase(state, {
        supplierName,
        items: [{ productId, name: product.name, quantity, boxes: 1, unitCost }],
        paidAmount,
        withdrawFromCash: false,
        isPaid: paidAmount >= quantity * unitCost,
      });
      if (!res.ok) {
        showToast(res.error, 'error');
        return;
      }
      setState(res.nextState);
      showToast(`تم اعتماد فاتورة المشتريات ${res.purchase.number} وتحديث المخزون`, 'success');
    },
    [state, showToast]
  );

  const recordMultiPurchase = useCallback(
    (payload: MultiPurchasePayload): PurchaseRecord | null => {
      const res = engineRecordMultiPurchase(state, payload);
      if (!res.ok) {
        showToast(res.error, 'error');
        return null;
      }
      setState((prev) => {
        const latest = engineRecordMultiPurchase(prev, payload);
        return latest.ok ? latest.nextState : prev;
      });
      showToast(
        payload.isReturn
          ? `تم اعتماد مرتجع المشتريات ${res.purchase.number} وخصم الكميات`
          : `تم إغلاق فاتورة المشتريات ${res.purchase.number} وتحديث المخزون`,
        'success'
      );
      return res.purchase;
    },
    [state, showToast]
  );

  const updatePurchase = useCallback(
    (
      purchaseId: string,
      payload: Omit<MultiPurchasePayload, 'isReturn' | 'updateRetailMargin'>
    ) => {
      const res = engineUpdatePurchase(state, purchaseId, payload);
      if (!res.ok) {
        showToast(res.error, 'error');
        return;
      }
      setState((prev) => {
        const latest = engineUpdatePurchase(prev, purchaseId, payload);
        return latest.ok ? latest.nextState : prev;
      });
      showToast('تم حفظ تعديلات فاتورة المشتريات', 'success');
    },
    [state, showToast]
  );

  const deletePurchase = useCallback(
    (purchaseId: string) => {
      setState((prev) => engineDeletePurchase(prev, purchaseId));
      showToast('تم حذف فاتورة المشتريات وعكس الكمية والرصيد', 'info');
    },
    [showToast]
  );

  const addSupplier = useCallback(
    (name: string, phone: string) => {
      if (!name.trim()) return;
      const sup = {
        id: `sup-${Date.now()}`,
        name: name.trim(),
        phone: phone.trim(),
        balance: 0,
      };
      setState((prev) => ({ ...prev, suppliers: [sup, ...prev.suppliers] }));
      showToast(`تمت إضافة المورد "${sup.name}"`, 'success');
    },
    [showToast]
  );

  const deleteSupplier = useCallback(
    (supplierId: string) => {
      setState((prev) => ({
        ...prev,
        suppliers: prev.suppliers.filter((s) => s.id !== supplierId),
      }));
      showToast('تم حذف المورد', 'info');
    },
    [showToast]
  );

  const recordDamaged = useCallback(
    (productId: string, quantity: number, reason: string) => {
      const res = engineRecordDamaged(state, productId, quantity, reason);
      if (!res.ok) {
        showToast(res.error, 'error');
        return;
      }
      setState((prev) => {
        const latest = engineRecordDamaged(prev, productId, quantity, reason);
        return latest.ok ? latest.nextState : prev;
      });
      showToast(
        `تم تسجيل فاتورة التالف ${res.record.number} بقيمة خسارة ${formatMoney(
          res.record.totalLoss
        )} د.ل`,
        'info'
      );
    },
    [state, showToast]
  );

  const deleteDamaged = useCallback(
    (damagedId: string) => {
      setState((prev) => engineDeleteDamaged(prev, damagedId));
      showToast('تم حذف سجل التالف وإعادة الكمية للمخزون', 'info');
    },
    [showToast]
  );

  const addAccountVoucher = useCallback(
    (
      type: VoucherType,
      amount: number,
      partyName: string,
      note: string,
      customerId?: string,
      supplierId?: string
    ) => {
      const res = engineAddVoucher(state, type, amount, partyName, note, customerId, supplierId);
      if (!res.ok) {
        showToast(res.error, 'error');
        return;
      }
      setState((prev) => {
        const latest = engineAddVoucher(prev, type, amount, partyName, note, customerId, supplierId);
        return latest.ok ? latest.nextState : prev;
      });
      showToast(`تم حفظ السند ${res.voucher.number} بنجاح`, 'success');
    },
    [state, showToast]
  );

  const updateVoucher = useCallback(
    (voucherId: string, patch: Partial<AccountVoucher>) => {
      setState((prev) => engineUpdateVoucher(prev, voucherId, patch));
      showToast('تم تحديث السند المالي والحسابات', 'success');
    },
    [showToast]
  );

  const deleteVoucher = useCallback(
    (voucherId: string) => {
      setState((prev) => engineDeleteVoucher(prev, voucherId));
      showToast('تم حذف السند المالي وعكس أثره', 'info');
    },
    [showToast]
  );

  const closeEndOfDay = useCallback(
    (actualCash: number, notes: string) => {
      const res = engineCloseEndOfDay(state, actualCash, notes);
      setState((prev) => engineCloseEndOfDay(prev, actualCash, notes).nextState);
      showToast(`تم اعتماد إقفال اليومية ${res.record.number}`, 'success');
    },
    [state, showToast]
  );

  const deleteEodClosing = useCallback(
    (eodId: string) => {
      setState((prev) => engineDeleteEodClosing(prev, eodId));
      showToast('تم حذف سجل الإقفال', 'info');
    },
    [showToast]
  );

  const bulkAdjustPrices = useCallback(
    (payload: { category: string; mode: BulkPriceMode; percent: number }) => {
      const res = engineBulkAdjustPrices(state, payload);
      if (!res.ok) {
        showToast(res.error, 'error');
        return;
      }
      setState((prev) => {
        const latest = engineBulkAdjustPrices(prev, payload);
        return latest.ok ? latest.nextState : prev;
      });
      showToast(`تم تحديث أسعار ${res.updatedCount} صنف بنجاح`, 'success');
    },
    [state, showToast]
  );

  const importStateBackup = useCallback(
    (rawJson: string): boolean => {
      const res = engineImportBackup(rawJson);
      if (!res.ok) {
        showToast(res.error, 'error');
        return false;
      }
      skipNextSyncRef.current = true;
      setSelectedProductId(res.nextState.products[0]?.id ?? '');
      setState(res.nextState);
      if (isSupabaseConfigured) {
        setCloudStatus('syncing');
        void resetSupabaseStoreToState(res.nextState)
          .then(() => {
            prevSyncedStateRef.current = res.nextState;
            setPendingOfflineSync(false);
            setLastSyncedAt(Date.now());
            setCloudStatus('connected');
            setCloudError(null);
          })
          .catch((err) => {
            setPendingOfflineSync(true);
            setCloudStatus('error');
            setCloudError(err instanceof Error ? err.message : 'فشل مزامنة النسخة الاحتياطية');
          });
      } else {
        posFetch('/api/pos/state', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(res.nextState),
        }).catch(() => {});
      }
      showToast('تم استيراد النسخة الاحتياطية ومزامنتها مع الخادم بنجاح', 'success');
      return true;
    },
    [showToast]
  );

  const addUser = useCallback(
    (user: Omit<StoreUser, 'id'>) => {
      const created: StoreUser = { ...user, id: `usr-${Date.now()}` };
      setState((prev) => ({ ...prev, users: [created, ...prev.users] }));
      showToast(`تمت إضافة المستخدم "${created.name}"`, 'success');
    },
    [showToast]
  );

  const updateUser = useCallback(
    (userId: string, patch: Partial<StoreUser>) => {
      setState((prev) => {
        const updatedUsers = prev.users.map((u) =>
          u.id === userId ? normalizeUserPermissions({ ...u, ...patch }) : u
        );
        const activeUser = updatedUsers.find((u) => u.active);
        return {
          ...prev,
          users: updatedUsers,
          settings:
            activeUser && activeUser.id === userId
              ? syncSettingsWithActiveUser(prev.settings, activeUser)
              : prev.settings,
        };
      });
      showToast('تم تحديث بيانات وصلاحيات المستخدم', 'success');
    },
    [showToast]
  );

  const deleteUser = useCallback(
    (userId: string) => {
      const target = state.users.find((u) => u.id === userId);
      if (!target) return;
      if (target.active) {
        showToast('لا يمكن حذف المستخدم النشط حالياً', 'error');
        return;
      }
      setState((prev) => ({
        ...prev,
        users: prev.users.filter((u) => u.id !== userId),
      }));
      showToast('تم حذف المستخدم', 'info');
    },
    [state.users, showToast]
  );

  const switchActiveUser = useCallback(
    (userId: string) => {
      const target = state.users.find((u) => u.id === userId);
      if (!target) return;
      const normalized = normalizeUserPermissions(target);

      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => ({ ...normalizeUserPermissions(u), active: u.id === userId })),
        settings: syncSettingsWithActiveUser(prev.settings, normalized),
      }));
      showToast(`تم التبديل إلى حساب "${normalized.name}" (${normalized.role})`, 'info');
    },
    [state.users, showToast]
  );

  const loginWithPin = useCallback(
    async (
      userId: string,
      pin: string
    ): Promise<{ ok: true } | { ok: false; error: string }> => {
      try {
        const res = await fetch('/api/pos/auth/login', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'AlamiraPos',
          },
          body: JSON.stringify({ userId, pin }),
        });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          sessionToken?: string;
          user?: StoreUser;
          state?: Partial<PersistedState>;
          error?: string;
        } | null;

        if (!res.ok || !data?.ok || !data.sessionToken) {
          return {
            ok: false,
            error: data?.error || 'رمز الدخول غير صحيح، حاول مرة أخرى',
          };
        }

        setPosAuthToken(data.sessionToken);
        skipNextSyncRef.current = true;
        if (data.state && Array.isArray(data.state.products)) {
          setState((prev) => hydratePersistedState(prev, data.state!));
          setLastSyncedAt(Date.now());
        } else if (data.user) {
          setState((prev) => ({
            ...prev,
            users: prev.users.map((u) => ({
              ...normalizeUserPermissions(u),
              active: u.id === data.user!.id,
            })),
            settings: syncSettingsWithActiveUser(prev.settings, data.user!),
          }));
        }
        setIsSessionUnlocked(true);
        const displayName = data.user?.name || 'المستخدم';
        const displayRole = data.user?.role || '';
        showToast(displayRole ? `مرحباً ${displayName} (${displayRole})` : `مرحباً ${displayName}`, 'success');
        return { ok: true };
      } catch {
        // Offline-only fallback when server is unreachable and local cached user retains PIN
        const target = latestStateRef.current.users.find((u) => u.id === userId);
        if (target && target.pin && target.pin.trim()) {
          const offlineRes = engineVerifyPinAndLogin(latestStateRef.current, userId, pin);
          if (!offlineRes.ok) return { ok: false, error: offlineRes.error };
          setState(offlineRes.nextState);
          setIsSessionUnlocked(true);
          showToast(`مرحباً ${offlineRes.user.name} (وضع عدم الاتصال)`, 'success');
          return { ok: true };
        }
        return { ok: false, error: 'تعذر الاتصال بالخادم للتحقق من رمز الدخول' };
      }
    },
    [showToast]
  );

  const logoutSession = useCallback(
    (reason?: string) => {
      setIsSessionUnlocked(false);
      setPosAuthToken(null);
      fetch('/api/pos/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Requested-With': 'AlamiraPos' },
      }).catch(() => {});
      showToast(reason || 'تم قفل الشاشة وتسجيل الخروج بنجاح', 'info');
    },
    [showToast]
  );

  const endShiftAndLogout = useCallback(() => {
    const prevSnapshot = latestStateRef.current;
    const activeUserName = prevSnapshot.settings.cashierName;
    const notif = buildNotification({
      title: `إنهاء وردية: ${activeUserName}`,
      message: `تم إنهاء وتسليم الوردية وإغلاق الجلسة بنجاح.`,
      type: 'system',
      priority: 'info',
    });
    const nextSnapshot: PersistedState = {
      ...prevSnapshot,
      notifications: [notif, ...prevSnapshot.notifications].slice(0, 80),
    };
    latestStateRef.current = nextSnapshot;
    skipNextSyncRef.current = true;
    setState(nextSnapshot);

    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }

    const token = getPosAuthToken();
    const doLogout = () => {
      fetch('/api/pos/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Requested-With': 'AlamiraPos' },
      }).catch(() => {});
    };

    const flushPromise = token
      ? isSupabaseConfigured
        ? syncStateDiffToSupabase(prevSyncedStateRef.current, nextSnapshot)
            .catch(() => {})
            .then(() =>
              fetch('/api/pos/state', {
                method: 'PUT',
                credentials: 'include',
                headers: {
                  'Content-Type': 'application/json',
                  'X-Requested-With': 'AlamiraPos',
                  Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify(nextSnapshot),
              }).catch(() => {})
            )
        : fetch('/api/pos/state', {
            method: 'PUT',
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json',
              'X-Requested-With': 'AlamiraPos',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(nextSnapshot),
          }).catch(() => {})
      : Promise.resolve();

    setIsSessionUnlocked(false);
    setPosAuthToken(null);
    void flushPromise.finally(doLogout);
    showToast(`تم إنهاء وردية ${activeUserName} وتسجيل الخروج`, 'success');
  }, [showToast]);

  const changeOwnPin = useCallback(
    async (
      currentPin: string,
      newPin: string
    ): Promise<{ ok: true } | { ok: false; error: string }> => {
      try {
        const res = await posFetch('/api/pos/auth/change-pin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ currentPin, newPin }),
        });
        const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
        if (!res.ok || !data?.ok) {
          const msg = data?.error || 'تعذر تغيير رمز الدخول السري';
          showToast(msg, 'error');
          return { ok: false, error: msg };
        }
        showToast('تم تغيير رمز الدخول السري بنجاح', 'success');
        return { ok: true };
      } catch {
        const currentState = latestStateRef.current;
        const activeUser = currentState.users.find((u) => u.active) ?? currentState.users[0];
        if (!activeUser || !activeUser.pin) {
          return { ok: false, error: 'تعذر الاتصال بالخادم لتغيير رمز الدخول' };
        }
        const res = engineChangeUserPin(currentState, activeUser.id, currentPin, newPin);
        if (!res.ok) {
          showToast(res.error, 'error');
          return { ok: false, error: res.error };
        }
        setState(res.nextState);
        showToast('تم تغيير رمز الدخول السري بنجاح', 'success');
        return { ok: true };
      }
    },
    [showToast]
  );

  const updateUserPermissions = useCallback((userId: string, patch: Partial<StoreUser>) => {
    setState((prev) => {
      const updatedUsers = prev.users.map((u) =>
        u.id === userId ? normalizeUserPermissions({ ...u, ...patch }) : u
      );
      const activeUser = updatedUsers.find((u) => u.active);
      return {
        ...prev,
        users: updatedUsers,
        settings:
          activeUser && activeUser.id === userId
            ? syncSettingsWithActiveUser(prev.settings, activeUser)
            : prev.settings,
      };
    });
  }, []);

  const addProduct = useCallback(
    (productData: Omit<Product, 'id'>) => {
      const newProduct: Product = {
        ...productData,
        id: `prod-${Date.now()}`,
      };
      setState((prev) => ({
        ...prev,
        products: [newProduct, ...prev.products],
      }));
      showToast(`تمت إضافة "${newProduct.name}" إلى المخزون`, 'success');
      return newProduct;
    },
    [showToast]
  );

  const adjustProductStock = useCallback((productId: string, delta: number) => {
    setState((prev) => ({
      ...prev,
      products: prev.products.map((p) =>
        p.id === productId ? { ...p, stock: Math.max(0, p.stock + delta) } : p
      ),
    }));
  }, []);

  const generateMissingBarcodesForProducts = useCallback((): number => {
    const res = engineGenerateMissingBarcodes(state);
    if (res.generatedCount === 0) {
      showToast('جميع الأصناف تمتلك باركود مسجلاً بالفعل', 'info');
      return 0;
    }
    setState((prev) => engineGenerateMissingBarcodes(prev).nextState);
    showToast(`تم توليد باركود EAN-13 تلقائياً لعدد ${res.generatedCount} أصناف`, 'success');
    return res.generatedCount;
  }, [state, showToast]);

  const applyStocktaking = useCallback(
    (counts: Record<string, number>) => {
      const res = engineApplyStocktaking(state, counts);
      setState((prev) => engineApplyStocktaking(prev, counts).nextState);
      showToast(
        res.changedCount > 0
          ? `تم اعتماد قائمة الجرد وتحديث أرصدة ${res.changedCount} أصناف`
          : 'تم اعتماد قائمة الجرد (لا توجد فروقات)',
        'success'
      );
    },
    [state, showToast]
  );

  const updateSettings = useCallback(
    (patch: Partial<CashierSettings>) => {
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
        activeInvoice:
          patch.taxRate !== undefined
            ? { ...prev.activeInvoice, taxRate: patch.taxRate }
            : prev.activeInvoice,
      }));
      if (
        patch.storeName !== undefined ||
        patch.openingCash !== undefined ||
        patch.taxRate !== undefined
      ) {
        showToast('تم حفظ إعدادات النظام بنجاح', 'success');
      }
    },
    [showToast]
  );

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const clearReadNotifications = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.filter((n) => !n.read),
    }));
    showToast('تم مسح الإشعارات المقروءة', 'info');
  }, [showToast]);

  const deleteNotification = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.filter((n) => n.id !== id),
    }));
  }, []);

  const clearAllNotifications = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: [],
    }));
    showToast('تم مسح جميع الإشعارات', 'info');
  }, [showToast]);

  const triggerTestNotification = useCallback(() => {
    const sample = buildNotification({
      title: 'إشعار تجريبي — الأميرة للهاتف النقال',
      message: 'نظام التنبيهات الذكية والربط اللحظي يعمل بكفاءة تامة.',
      type: 'system',
      priority: 'success',
      actionSection: 'home',
      actionLabel: 'الرئيسية',
    });
    setState((prev) => ({
      ...prev,
      notifications: [sample, ...prev.notifications].slice(0, 80),
    }));
    showToast('تم إرسال إشعار تجريبي بنجاح', 'success');
  }, [showToast]);

  const clearActiveInvoice = useCallback(() => {
    setState((prev) => ({
      ...prev,
      activeInvoice: {
        ...prev.activeInvoice,
        items: [],
        discountValue: 0,
        hasCustomPaid: false,
        paidAmount: 0,
      },
    }));
    setSelectedProductId('');
    setSelectedQty(1);
    setStagedPrice(null);
    showToast('تم تفريغ بنود الفاتورة الحالية', 'info');
  }, [showToast]);

  const reloadFromServerState = useCallback(async () => {
    if (isSupabaseConfigured) {
      await hydrateFromSupabase(latestStateRef.current)
        .then(({ state: remoteState }) => {
          skipNextSyncRef.current = true;
          setState((prev) => {
            const merged: PersistedState = {
              ...remoteState,
              activeInvoice:
                prev.activeInvoice.items.length > 0
                  ? prev.activeInvoice
                  : remoteState.activeInvoice,
            };
            prevSyncedStateRef.current = merged;
            return merged;
          });
          setLastSyncedAt(Date.now());
          if (getPosAuthToken()) {
            posFetch('/api/pos/state', {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(remoteState),
            }).catch(() => {});
          }
        })
        .catch(() => {});
      return;
    }
    if (!getPosAuthToken()) return;
    try {
      const res = await posFetch('/api/pos/state');
      if (!res.ok) return;
      const serverData = (await res.json()) as Partial<PersistedState> | null;
      if (!serverData || !Array.isArray(serverData.products)) return;
      skipNextSyncRef.current = true;
      setState((prev) => {
        const hydrated = hydratePersistedState(prev, serverData);
        return {
          ...hydrated,
          activeInvoice:
            prev.activeInvoice.items.length > 0
              ? prev.activeInvoice
              : hydrated.activeInvoice,
        };
      });
      setLastSyncedAt(Date.now());
    } catch {
      // Ignore network errors while offline
    }
  }, []);

  useEffect(() => {
    const handleFocusRefresh = () => {
      if (!hydratedFromServerRef.current || pendingOfflineSync) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void reloadFromServerState();
    };
    window.addEventListener('focus', handleFocusRefresh);
    document.addEventListener('visibilitychange', handleFocusRefresh);
    return () => {
      window.removeEventListener('focus', handleFocusRefresh);
      document.removeEventListener('visibilitychange', handleFocusRefresh);
    };
  }, [pendingOfflineSync, reloadFromServerState]);

  const syncNow = useCallback(async () => {
    if (!isSupabaseConfigured) {
      showToast('قم بإضافة مفاتيح Supabase في إعدادات البيئة (Vercel / .env) لتفعيل المزامنة السحابية', 'info');
      return;
    }
    setCloudStatus('syncing');
    try {
      await upsertFullStateToSupabase(latestStateRef.current);
      prevSyncedStateRef.current = latestStateRef.current;
      setPendingOfflineSync(false);
      setLastSyncedAt(Date.now());
      setCloudStatus('connected');
      setCloudError(null);
      showToast('تمت المزامنة الكاملة مع Supabase بنجاح', 'success');
    } catch (err) {
      setCloudStatus('error');
      const msg = err instanceof Error ? err.message : 'فشل الاتصال بـ Supabase';
      setCloudError(msg);
      showToast(msg, 'error');
    }
  }, [showToast]);

  const signInCloud = useCallback(
    async (email: string, password: string) => {
      const res = await signInSupabaseEmail(email, password);
      if (res.ok) {
        setSupabaseUser(res.user);
        showToast('تم تسجيل الدخول إلى حساب المزامنة السحابية', 'success');
        await syncNow();
        return true;
      }
      showToast(res.error, 'error');
      return false;
    },
    [showToast, syncNow]
  );

  const signUpCloud = useCallback(
    async (email: string, password: string) => {
      const res = await signUpSupabaseEmail(email, password);
      if (res.ok) {
        setSupabaseUser(res.user);
        showToast('تم إنشاء حساب المزامنة السحابية بنجاح', 'success');
        return true;
      }
      showToast(res.error, 'error');
      return false;
    },
    [showToast]
  );

  const signOutCloud = useCallback(async () => {
    await signOutSupabase();
    setSupabaseUser(null);
    showToast('تم تسجيل الخروج من الحساب السحابي', 'info');
  }, [showToast]);

  const startFromZero = useCallback(
    (options: StartFromZeroOptions) => {
      const clean = engineStartFromZero(latestStateRef.current, options);
      skipNextSyncRef.current = true;
      lastNotifIdRef.current = clean.notifications[0]?.id ?? null;
      setSelectedProductId('');
      setSelectedQty(1);
      setStagedPrice(null);
      setState(clean);

      if (isSupabaseConfigured) {
        setCloudStatus('syncing');
        void resetSupabaseStoreToState(clean)
          .then(() => {
            prevSyncedStateRef.current = clean;
            setPendingOfflineSync(false);
            setLastSyncedAt(Date.now());
            setCloudStatus('connected');
            setCloudError(null);
          })
          .catch((err) => {
            setPendingOfflineSync(true);
            setCloudStatus('error');
            setCloudError(err instanceof Error ? err.message : 'تعذر مزامنة التنظيف مع السحابة');
          });
      } else {
        posFetch('/api/pos/state', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(clean),
        }).catch(() => {
          setPendingOfflineSync(true);
        });
      }

      showToast(
        options.keepCatalog
          ? 'تم تصفير الحسابات والفواتير والأرصدة بنجاح'
          : 'تم تنظيف المنظومة بالكامل والبدء من الصفر (0.00 د.ل)',
        'success'
      );
    },
    [showToast]
  );

  const resetAllData = useCallback(() => {
    const fresh = getDefaultSeedState();
    skipNextSyncRef.current = true;
    lastNotifIdRef.current = fresh.notifications[0]?.id ?? null;
    setSelectedProductId('');
    setSelectedQty(1);
    setStagedPrice(null);
    setState(fresh);
    if (isSupabaseConfigured) {
      setCloudStatus('syncing');
      void resetSupabaseStoreToState(fresh)
        .then(() => {
          prevSyncedStateRef.current = fresh;
          setPendingOfflineSync(false);
          setLastSyncedAt(Date.now());
          setCloudStatus('connected');
          setCloudError(null);
        })
        .catch(() => {});
    } else {
      posFetch('/api/pos/reset', { method: 'POST' }).catch(() => {});
    }
    showToast('تمت إعادة تعيين النظام إلى البيانات الافتراضية', 'info');
  }, [showToast]);

  return {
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
    recordPurchase,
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
  };
}
