import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Globe,
  MessageSquare,
  PackageCheck,
  Phone,
  RefreshCw,
  Search,
  Send,
  ShoppingBag,
  Store,
  Truck,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import { formatMoney } from '../hooks/usePosStore';
import type {
  ResalaSentRecord,
  ShopOrder,
  ShopOrderFulfillmentStatus,
} from '../types/pos';

interface OnlineOrdersPanelProps {
  onBackToSales: () => void;
  onOpenShop?: () => void;
  onReloadFromServerState?: () => Promise<void>;
}

interface ShopConfigStatus {
  resalaConfigured: boolean;
  mypayConfigured: boolean;
  mypayEnv: 'sandbox' | 'production';
}

const FULFILLMENT_LABELS: Record<ShopOrderFulfillmentStatus, { label: string; color: string }> = {
  awaiting_payment: { label: 'بانتظار الدفع', color: 'bg-[#FFF5E8] text-[#B45309] border-[#FDE1B6]' },
  pending: { label: 'طلب جديد', color: 'bg-[#EEF2FF] text-[#3155F5] border-[#D5DCFF]' },
  preparing: { label: 'قيد التجهيز', color: 'bg-[#F3E8FF] text-[#633BFA] border-[#DCD4FF]' },
  shipped: { label: 'تم الشحن', color: 'bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD]' },
  delivered: { label: 'تم التسليم', color: 'bg-[#E9F7EE] text-[#159447] border-[#BDE5CC]' },
  cancelled: { label: 'ملغي', color: 'bg-[#FFF5F5] text-[#D92D20] border-[#F7C6C6]' },
};

const PAYMENT_METHOD_LABELS: Record<ShopOrder['paymentMethod'], string> = {
  wallet: 'محفظة المتجر',
  mypay: 'دفع إلكتروني MyPay',
  cod: 'الدفع عند الاستلام',
};

const PAYMENT_STATUS_LABELS: Record<ShopOrder['paymentStatus'], { label: string; cls: string }> = {
  paid: { label: 'مدفوع', cls: 'text-[#159447]' },
  unpaid: { label: 'غير مدفوع', cls: 'text-[#D97706]' },
  awaiting_payment: { label: 'بانتظار السداد', cls: 'text-[#633BFA]' },
  refunded: { label: 'مسترد', cls: 'text-[#D92D20]' },
};

export const OnlineOrdersPanel: React.FC<OnlineOrdersPanelProps> = ({
  onBackToSales,
  onOpenShop,
  onReloadFromServerState,
}) => {
  const [tab, setTab] = useState<'orders' | 'resala'>('orders');
  const [orders, setOrders] = useState<ShopOrder[]>([]);
  const [customersCount, setCustomersCount] = useState(0);
  const [totalWalletLiability, setTotalWalletLiability] = useState(0);
  const [config, setConfig] = useState<ShopConfigStatus | null>(null);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | ShopOrderFulfillmentStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Resala state
  const [smsRecords, setSmsRecords] = useState<ResalaSentRecord[]>([]);
  const [smsSearch, setSmsSearch] = useState('');
  const [loadingSms, setLoadingSms] = useState(false);
  const [smsError, setSmsError] = useState<string | null>(null);

  // Quick Resala template sender
  const [templateId, setTemplateId] = useState('');
  const [smsPhone, setSmsPhone] = useState('');
  const [var1, setVar1] = useState('الأميرة للهاتف النقال');
  const [var2, setVar2] = useState('');
  const [senderName, setSenderName] = useState('');
  const [isTestMode, setIsTestMode] = useState(false);
  const [sendingTemplate, setSendingTemplate] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoadingOrders(true);
    try {
      const [ordersRes, cfgRes] = await Promise.all([
        fetch('/api/pos/shop-orders'),
        fetch('/api/shop/config'),
      ]);
      if (ordersRes.ok) {
        const data = (await ordersRes.json()) as {
          orders?: ShopOrder[];
          customersCount?: number;
          totalWalletLiability?: number;
        };
        setOrders(Array.isArray(data.orders) ? data.orders : []);
        setCustomersCount(Number(data.customersCount ?? 0));
        setTotalWalletLiability(Number(data.totalWalletLiability ?? 0));
      }
      if (cfgRes.ok) {
        const cfg = (await cfgRes.json()) as ShopConfigStatus;
        setConfig(cfg);
      }
    } catch {
      setFeedback({ type: 'error', text: 'تعذر جلب طلبات المتجر من الخادم' });
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  const loadSmsLogs = useCallback(async () => {
    setLoadingSms(true);
    setSmsError(null);
    try {
      const params = new URLSearchParams({ paginate: '25', page: '1' });
      if (smsSearch.trim()) params.set('q', smsSearch.trim());
      const res = await fetch(`/api/pos/resala/sent-view?${params.toString()}`);
      const data = (await res.json()) as {
        ok?: boolean;
        data?: ResalaSentRecord[];
        message?: string;
      };
      if (!res.ok || !data.ok) {
        setSmsError(data.message || 'تعذر قراءة سجل Resala');
        setSmsRecords([]);
      } else {
        setSmsRecords(Array.isArray(data.data) ? data.data : []);
      }
    } catch {
      setSmsError('تعذر الاتصال بخدمة Resala');
    } finally {
      setLoadingSms(false);
    }
  }, [smsSearch]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    if (tab === 'resala') {
      void loadSmsLogs();
    }
  }, [tab, loadSmsLogs]);

  const handleUpdateStatus = async (orderId: string, nextStatus: ShopOrderFulfillmentStatus) => {
    setUpdatingOrderId(orderId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/pos/shop-orders/${encodeURIComponent(orderId)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = (await res.json()) as { ok?: boolean; order?: ShopOrder; message?: string };
      if (!res.ok || !data.ok || !data.order) {
        setFeedback({ type: 'error', text: data.message || 'تعذر تحديث حالة الطلب' });
        return;
      }
      setOrders((prev) => prev.map((o) => (o.id === orderId ? data.order! : o)));
      setFeedback({ type: 'success', text: `تم تحديث حالة الطلب ${data.order.orderNumber} بنجاح` });
      if (onReloadFromServerState) {
        await onReloadFromServerState();
      }
    } catch {
      setFeedback({ type: 'error', text: 'حدث خطأ أثناء الاتصال بالخادم' });
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleSendTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingTemplate(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/pos/resala/send-template', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sms_template_id: templateId.trim(),
          sender: senderName.trim() || undefined,
          test: isTestMode || undefined,
          records: [
            {
              phone: smsPhone.trim(),
              $1: var1.trim(),
              $2: var2.trim(),
            },
          ],
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        result?: {
          succeeded?: number;
          failed?: number;
          invalid_numbers?: string[];
          total_cost?: number;
        };
      };
      if (!res.ok || !data.ok) {
        setFeedback({ type: 'error', text: data.message || 'فشل إرسال القالب عبر Resala' });
      } else {
        const succeeded = data.result?.succeeded ?? 0;
        const invalidCount = data.result?.invalid_numbers?.length ?? 0;
        setFeedback({
          type: succeeded > 0 ? 'success' : 'error',
          text:
            succeeded > 0
              ? `تم إرسال الرسالة بنجاح (تكلفة: ${Number(data.result?.total_cost ?? 0).toFixed(2)} د.ل)`
              : `لم يتم الإرسال${invalidCount > 0 ? ' — رقم الهاتف غير صالح (ليبيا فقط)' : ''}`,
        });
        void loadSmsLogs();
      }
    } catch {
      setFeedback({ type: 'error', text: 'تعذر الاتصال بالخادم لإرسال الرسالة' });
    } finally {
      setSendingTemplate(false);
    }
  };

  const stats = useMemo(() => {
    const activeOrders = orders.filter((o) => o.fulfillmentStatus !== 'cancelled');
    const pendingCount = orders.filter(
      (o) => o.fulfillmentStatus === 'pending' || o.fulfillmentStatus === 'preparing'
    ).length;
    const totalRevenue = activeOrders
      .filter((o) => o.paymentStatus === 'paid' || o.fulfillmentStatus === 'delivered')
      .reduce((sum, o) => sum + o.grandTotal, 0);
    return { total: orders.length, pendingCount, totalRevenue };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.fulfillmentStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.city.toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, searchQuery]);

  return (
    <div className="px-3 sm:px-5 pt-3.5 pb-6 flex flex-col gap-3.5 min-w-0">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-[16px] sm:text-[17px] font-extrabold text-[#17182D] flex items-center gap-2">
            <Globe className="h-5 w-5 text-[#159447] shrink-0" />
            <span className="truncate">طلبات المتجر الإلكتروني ورسائل Resala</span>
          </h2>
          <p className="text-[11.5px] text-[#7C81AC] mt-0.5">
            متابعة طلبات الزبائن من /shop وخصم المخزون الفوري وسجل رسائل التحقق
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onOpenShop && (
            <button
              type="button"
              onClick={onOpenShop}
              className="h-9 px-3 rounded-xl bg-[#E9F7EE] border border-[#BDE5CC] text-[#159447] text-[12px] font-extrabold flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:bg-[#DCF4E5]"
            >
              <Store className="h-4 w-4 shrink-0" />
              <span>فتح المتجر</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              void loadOrders();
              if (tab === 'resala') void loadSmsLogs();
            }}
            className="h-9 px-3 rounded-xl bg-white border border-[#E1E4FC] text-[#211C50] text-[12px] font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${loadingOrders ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>
          <button
            type="button"
            onClick={onBackToSales}
            className="h-9 px-3 rounded-xl bg-white border border-[#E1E4FC] text-[#633BFA] text-[12px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            <span>شاشة البيع</span>
          </button>
        </div>
      </div>

      {/* Integration Status Bar */}
      {config && (
        <div className="rounded-2xl bg-white border border-[#E2E5F8] p-3 flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5 font-bold text-[#17182D]">
              <span
                className={`h-2 w-2 rounded-full ${
                  config.resalaConfigured ? 'bg-[#159447]' : 'bg-[#F59A27]'
                }`}
              />
              Resala OTP & SMS:{' '}
              <span className={config.resalaConfigured ? 'text-[#159447]' : 'text-[#B45309]'}>
                {config.resalaConfigured ? 'مربوط وجاهز' : 'بانتظار RESALA_API_KEY'}
              </span>
            </span>

            <span className="flex items-center gap-1.5 font-bold text-[#17182D]">
              <span
                className={`h-2 w-2 rounded-full ${
                  config.mypayConfigured ? 'bg-[#159447]' : 'bg-[#F59A27]'
                }`}
              />
              بوابة MyPay ({config.mypayEnv === 'production' ? 'إنتاج' : 'تجريبي'}):{' '}
              <span className={config.mypayConfigured ? 'text-[#159447]' : 'text-[#B45309]'}>
                {config.mypayConfigured ? 'مفعّلة' : 'بانتظار بيانات الربط'}
              </span>
            </span>
          </div>

          <span className="text-[11px] text-[#7C81AC]">
            المتجر مرتبط تلقائياً بأصناف وأرصدة نقطة البيع
          </span>
        </div>
      )}

      {feedback && (
        <div
          className={`rounded-2xl px-3.5 py-2.5 text-[12.5px] font-bold border ${
            feedback.type === 'success'
              ? 'bg-[#E9F7EE] border-[#BDE5CC] text-[#159447]'
              : 'bg-[#FFF5F5] border-[#F7C6C6] text-[#D92D20]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="bg-white rounded-2xl border border-[#E2E5F8] p-3 pos-card-shadow">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#7C81AC]">
            <span>إجمالي طلبات المتجر</span>
            <ShoppingBag className="h-4 w-4 text-[#633BFA]" />
          </div>
          <div className="mt-1 text-[20px] font-extrabold text-[#17182D] tabular-nums">
            {stats.total}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E5F8] p-3 pos-card-shadow">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#7C81AC]">
            <span>قيد التجهيز حالياً</span>
            <Clock className="h-4 w-4 text-[#D97706]" />
          </div>
          <div className="mt-1 text-[20px] font-extrabold text-[#D97706] tabular-nums">
            {stats.pendingCount}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E5F8] p-3 pos-card-shadow">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#7C81AC]">
            <span>مبيعات المتجر المحصلة</span>
            <CheckCircle2 className="h-4 w-4 text-[#159447]" />
          </div>
          <div className="mt-1 text-[18px] font-extrabold text-[#159447] tabular-nums">
            {formatMoney(stats.totalRevenue)} د.ل
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E5F8] p-3 pos-card-shadow">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#7C81AC]">
            <span>زبائن المتجر والمحافظ</span>
            <Wallet className="h-4 w-4 text-[#3155F5]" />
          </div>
          <div className="mt-1 text-[16px] font-extrabold text-[#17182D] tabular-nums flex items-baseline gap-2">
            <span>{formatMoney(totalWalletLiability)} د.ل</span>
            <span className="text-[11px] font-semibold text-[#7C81AC]">
              ({customersCount} زبون)
            </span>
          </div>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="flex gap-2 border-b border-[#E2E5F8] pb-2">
        <button
          type="button"
          onClick={() => setTab('orders')}
          className={`h-10 px-4 rounded-xl text-[12.5px] font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
            tab === 'orders'
              ? 'pos-gradient-primary text-white shadow-sm'
              : 'bg-white border border-[#E2E5F8] text-[#565A85]'
          }`}
        >
          <PackageCheck className="h-4 w-4" />
          <span>طلبات الزبائن ({orders.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('resala')}
          className={`h-10 px-4 rounded-xl text-[12.5px] font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
            tab === 'resala'
              ? 'pos-gradient-primary text-white shadow-sm'
              : 'bg-white border border-[#E2E5F8] text-[#565A85]'
          }`}
        >
          <MessageSquare className="h-4 w-4" />
          <span>سجل وإرسال رسائل Resala</span>
        </button>
      </div>

      {tab === 'orders' ? (
        <div className="flex flex-col gap-3">
          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="h-4 w-4 text-[#8589B5] absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث برقم الطلب، اسم الزبون، رقم الهاتف أو المدينة..."
                className="w-full h-10 rounded-xl bg-white border border-[#DDE0F5] pr-9 pl-3 text-[12.5px] text-[#17182D] focus:outline-none focus:border-[#633BFA]"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | ShopOrderFulfillmentStatus)}
              className="h-10 rounded-xl bg-white border border-[#DDE0F5] px-3 text-[12.5px] font-bold text-[#17182D] focus:outline-none focus:border-[#633BFA]"
            >
              <option value="all">كل الحالات</option>
              <option value="pending">طلب جديد</option>
              <option value="preparing">قيد التجهيز</option>
              <option value="shipped">تم الشحن</option>
              <option value="delivered">تم التسليم</option>
              <option value="awaiting_payment">بانتظار الدفع</option>
              <option value="cancelled">ملغي</option>
            </select>
          </div>

          {/* Orders List */}
          {loadingOrders ? (
            <div className="bg-white rounded-2xl border border-[#E2E5F8] p-8 text-center text-[13px] text-[#7C81AC]">
              جاري تحميل طلبات المتجر...
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E2E5F8] p-8 text-center flex flex-col items-center gap-2">
              <ShoppingBag className="h-8 w-8 text-[#B1B5D8]" />
              <div className="text-[13.5px] font-bold text-[#17182D]">لا توجد طلبات مطابقة</div>
              <p className="text-[12px] text-[#7C81AC]">
                عند قيام أي زبون بالطلب من المتجر (/shop) سيظهر الطلب هنا ويُخصم من المخزون فوراً.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {filteredOrders.map((order) => {
                const badge = FULFILLMENT_LABELS[order.fulfillmentStatus];
                const payStatus = PAYMENT_STATUS_LABELS[order.paymentStatus];
                const isBusy = updatingOrderId === order.id;

                return (
                  <div
                    key={order.id}
                    className="bg-white rounded-2xl border border-[#E2E5F8] p-3.5 pos-card-shadow flex flex-col gap-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[14px] font-extrabold text-[#17182D] tabular-nums">
                            {order.orderNumber}
                          </span>
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-lg border ${badge.color}`}
                          >
                            {badge.label}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#7C81AC] mt-0.5 tabular-nums">
                          {new Date(order.createdAt).toLocaleString('ar-LY')}
                        </div>
                      </div>

                      <div className="text-left shrink-0">
                        <div className="text-[15px] font-extrabold text-[#159447] tabular-nums">
                          {formatMoney(order.grandTotal)} د.ل
                        </div>
                        <div className={`text-[11px] font-bold ${payStatus.cls}`}>
                          {PAYMENT_METHOD_LABELS[order.paymentMethod]} · {payStatus.label}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#F8F9FF] border border-[#ECEEFF] p-2.5 text-[12px] flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#17182D] flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5 text-[#633BFA]" />
                          {order.customerName}
                        </span>
                        <span className="text-[#3155F5] font-bold tabular-nums flex items-center gap-1" dir="ltr">
                          <Phone className="h-3 w-3" />
                          0{order.customerPhone.slice(3)}
                        </span>
                      </div>
                      <div className="text-[11.5px] text-[#565A85]">
                        العنوان: {order.city} — {order.shippingAddress}
                      </div>
                      {order.notes && (
                        <div className="text-[11px] text-[#B45309]">ملاحظة: {order.notes}</div>
                      )}
                    </div>

                    <div className="divide-y divide-[#F1F2FF] text-[12px]">
                      {order.items.map((item, idx) => (
                        <div key={`${order.id}-${idx}`} className="py-1 flex items-center justify-between gap-2">
                          <span className="text-[#17182D] font-medium truncate">
                            {item.name} × {item.quantity}
                          </span>
                          <span className="font-bold text-[#565A85] tabular-nums shrink-0">
                            {formatMoney(item.lineTotal)} د.ل
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Status Transition Controls */}
                    {order.fulfillmentStatus !== 'cancelled' &&
                      order.fulfillmentStatus !== 'delivered' &&
                      order.fulfillmentStatus !== 'awaiting_payment' && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#F1F2FF]">
                          {order.fulfillmentStatus === 'pending' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleUpdateStatus(order.id, 'preparing')}
                              className="h-8 px-3 rounded-xl bg-[#F3E8FF] text-[#633BFA] text-[11.5px] font-bold hover:bg-[#E9D5FF] disabled:opacity-50"
                            >
                              بدء التجهيز
                            </button>
                          )}
                          {(order.fulfillmentStatus === 'pending' ||
                            order.fulfillmentStatus === 'preparing') && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleUpdateStatus(order.id, 'shipped')}
                              className="h-8 px-3 rounded-xl bg-[#E0F2FE] text-[#0369A1] text-[11.5px] font-bold flex items-center gap-1 hover:bg-[#BAE6FD] disabled:opacity-50"
                            >
                              <Truck className="h-3.5 w-3.5" />
                              <span>تم الشحن</span>
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleUpdateStatus(order.id, 'delivered')}
                            className="h-8 px-3 rounded-xl bg-[#E9F7EE] text-[#159447] text-[11.5px] font-bold flex items-center gap-1 hover:bg-[#DCF4E5] disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>تم التسليم</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleUpdateStatus(order.id, 'cancelled')}
                            className="h-8 px-3 rounded-xl bg-[#FFF5F5] text-[#D92D20] text-[11.5px] font-bold flex items-center gap-1 hover:bg-[#FEECEC] disabled:opacity-50 mr-auto"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>إلغاء وإرجاع المخزون</span>
                          </button>
                        </div>
                      )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
          {/* Send Template Form */}
          <form
            onSubmit={handleSendTemplate}
            className="lg:col-span-5 bg-white rounded-2xl border border-[#E2E5F8] p-4 pos-card-shadow flex flex-col gap-3"
          >
            <h3 className="text-[14px] font-extrabold text-[#17182D] flex items-center gap-2">
              <Send className="h-4 w-4 text-[#633BFA]" />
              <span>إرسال رسالة قالب عبر Resala</span>
            </h3>

            <div>
              <label className="text-[11.5px] font-bold text-[#565A85] block mb-1">
                معرّف القالب المعتمد (sms_template_id)
              </label>
              <input
                type="text"
                required
                value={templateId}
                onChange={(e) => setTemplateId(e.target.value)}
                placeholder="مثال: 6d2f9c41-7b8e-..."
                dir="ltr"
                className="w-full h-10 rounded-xl border border-[#DDE0F5] px-3 text-[12.5px] text-left focus:outline-none focus:border-[#633BFA]"
              />
            </div>

            <div>
              <label className="text-[11.5px] font-bold text-[#565A85] block mb-1">
                رقم الهاتف الليبي (091 / 092 / 093 / 094)
              </label>
              <input
                type="tel"
                required
                value={smsPhone}
                onChange={(e) => setSmsPhone(e.target.value)}
                placeholder="0912345678 أو 218912345678"
                dir="ltr"
                className="w-full h-10 rounded-xl border border-[#DDE0F5] px-3 text-[12.5px] text-left tabular-nums focus:outline-none focus:border-[#633BFA]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-bold text-[#565A85] block mb-1">المتغير $1</label>
                <input
                  type="text"
                  value={var1}
                  onChange={(e) => setVar1(e.target.value)}
                  className="w-full h-9 rounded-xl border border-[#DDE0F5] px-2.5 text-[12px]"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-[#565A85] block mb-1">المتغير $2</label>
                <input
                  type="text"
                  value={var2}
                  onChange={(e) => setVar2(e.target.value)}
                  placeholder="اسم العميل أو الطلب"
                  className="w-full h-9 rounded-xl border border-[#DDE0F5] px-2.5 text-[12px]"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-[#565A85] block mb-1">
                اسم المرسل المسجل (اختياري — مطابق لحالة الأحرف)
              </label>
              <input
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="اتركه فارغاً لاستخدام الافتراضي"
                className="w-full h-9 rounded-xl border border-[#DDE0F5] px-3 text-[12px]"
              />
            </div>

            <label className="flex items-center justify-between rounded-xl bg-[#F8F9FF] px-3 py-2 text-[12px] font-semibold text-[#17182D] cursor-pointer">
              <span>إرسال تجريبي بدون خصم رصيد (test=true)</span>
              <input
                type="checkbox"
                checked={isTestMode}
                onChange={(e) => setIsTestMode(e.target.checked)}
                className="h-4 w-4 accent-[#633BFA]"
              />
            </label>

            <button
              type="submit"
              disabled={sendingTemplate}
              className="h-10 rounded-xl pos-gradient-primary text-white text-[13px] font-bold flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              <span>{sendingTemplate ? 'جاري الإرسال...' : 'إرسال الرسالة الآن'}</span>
            </button>
          </form>

          {/* Sent View Logs */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E2E5F8] p-4 pos-card-shadow flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[14px] font-extrabold text-[#17182D]">
                سجل الرسائل المرسلة (Resala Sent View)
              </h3>
              <button
                type="button"
                onClick={() => void loadSmsLogs()}
                className="h-8 px-2.5 rounded-lg bg-[#F1F2FF] text-[#633BFA] text-[11.5px] font-bold flex items-center gap-1"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingSms ? 'animate-spin' : ''}`} />
                <span>تحديث</span>
              </button>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={smsSearch}
                onChange={(e) => setSmsSearch(e.target.value)}
                placeholder="بحث برقم الهاتف أو نص الرسالة..."
                className="flex-1 h-9 rounded-xl border border-[#DDE0F5] px-3 text-[12px]"
              />
              <button
                type="button"
                onClick={() => void loadSmsLogs()}
                className="h-9 px-3 rounded-xl bg-[#211C50] text-white text-[12px] font-bold"
              >
                بحث
              </button>
            </div>

            {smsError ? (
              <div className="rounded-xl bg-[#FFF5E8] border border-[#FDE1B6] p-3 text-[12px] text-[#B45309]">
                {smsError}
              </div>
            ) : loadingSms ? (
              <div className="p-6 text-center text-[12.5px] text-[#7C81AC]">
                جاري تحميل سجل Resala...
              </div>
            ) : smsRecords.length === 0 ? (
              <div className="p-6 text-center text-[12.5px] text-[#7C81AC]">
                لا توجد رسائل مسجلة لعرضها حالياً
              </div>
            ) : (
              <div className="flex flex-col gap-2 max-h-[420px] overflow-y-auto pos-scroll">
                {smsRecords.map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-xl border border-[#ECEEFF] p-2.5 text-[12px] flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#17182D] tabular-nums" dir="ltr">
                        +{rec.code} {rec.number}
                      </span>
                      <span
                        className={`text-[10.5px] font-bold px-2 py-0.5 rounded-md ${
                          rec.status === 'delivered' || rec.status === 'sent'
                            ? 'bg-[#E9F7EE] text-[#159447]'
                            : rec.status === 'failed' || rec.status === 'undelivered'
                            ? 'bg-[#FFF5F5] text-[#D92D20]'
                            : 'bg-[#EEF2FF] text-[#3155F5]'
                        }`}
                      >
                        {rec.status}
                      </span>
                    </div>
                    <p className="text-[#565A85] leading-relaxed">{rec.content}</p>
                    <div className="text-[10.5px] text-[#8589B5] flex items-center justify-between">
                      <span>المصدر: {rec.source === 'pin' ? 'رمز تحقق OTP' : 'رسالة'}</span>
                      <span dir="ltr">{rec.created_at}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
