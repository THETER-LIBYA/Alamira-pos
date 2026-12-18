import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Globe,
  PackageCheck,
  Phone,
  RefreshCw,
  Search,
  ShoppingBag,
  Store,
  Truck,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import { formatMoney } from '../hooks/usePosStore';
import type { AppSection, ShopOrder, ShopOrderFulfillmentStatus } from '../types/pos';
import { posFetch } from '../utils/posAuthClient';

interface OnlineOrdersPanelProps {
  onBackToSales: () => void;
  onNavigate?: (section: AppSection) => void;
  onOpenShop?: () => void;
  onReloadFromServerState?: () => Promise<void>;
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
  onNavigate,
  onOpenShop,
  onReloadFromServerState,
}) => {
  const [orders, setOrders] = useState<ShopOrder[]>([]);
  const [customersCount, setCustomersCount] = useState(0);
  const [totalWalletLiability, setTotalWalletLiability] = useState(0);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | ShopOrderFulfillmentStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadOrders = useCallback(async () => {
    setLoadingOrders(true);
    try {
      const ordersRes = await posFetch('/api/pos/shop-orders');
      if (ordersRes.ok) {
        const data = (await ordersRes.json()) as {
          orders?: ShopOrder[];
          customersCount?: number;
          totalWalletLiability?: number;
        };
        setOrders(Array.isArray(data.orders) ? data.orders : []);
        setCustomersCount(Number(data.customersCount ?? 0));
        setTotalWalletLiability(Number(data.totalWalletLiability ?? 0));
      } else {
        setFeedback({ type: 'error', text: 'تعذر جلب طلبات المتجر من الخادم' });
      }
    } catch {
      setFeedback({ type: 'error', text: 'تعذر جلب طلبات المتجر من الخادم' });
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const handleUpdateStatus = async (orderId: string, nextStatus: ShopOrderFulfillmentStatus) => {
    setUpdatingOrderId(orderId);
    setFeedback(null);
    try {
      const res = await posFetch(`/api/pos/shop-orders/${encodeURIComponent(orderId)}/status`, {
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

  const stats = useMemo(() => {
    const activeOrders = orders.filter((o) => o.fulfillmentStatus !== 'cancelled');
    const pendingCount = orders.filter(
      (o) => o.fulfillmentStatus === 'pending' || o.fulfillmentStatus === 'preparing'
    ).length;
    const totalRevenue = activeOrders
      .filter((o) => o.paymentStatus === 'paid')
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
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="min-w-0 max-w-full">
          <h2 className="text-[16px] sm:text-[17px] font-extrabold text-[#17182D] flex items-center gap-2">
            <Globe className="h-5 w-5 text-[#159447] shrink-0" />
            <span className="truncate">طلبات المتجر الإلكتروني</span>
          </h2>
          <p className="text-[11.5px] text-[#7C81AC] mt-0.5 leading-snug">
            متابعة طلبات الزبائن الواردة من المتجر (/shop) مع خصم المخزون وتقييد الفواتير تلقائياً
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto min-w-0 max-w-full">
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('online_products')}
              className="h-9.5 sm:h-9 px-3 rounded-xl bg-white border border-[#E1E4FC] text-[#633BFA] text-[12px] font-bold flex items-center gap-1.5 whitespace-nowrap hover:bg-[#F8F9FF]"
            >
              <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
              <span>إدارة منتجات المتجر</span>
            </button>
          )}
          {onOpenShop && (
            <button
              type="button"
              onClick={onOpenShop}
              className="h-9.5 sm:h-9 px-3 rounded-xl bg-[#E9F7EE] border border-[#BDE5CC] text-[#159447] text-[12px] font-extrabold flex items-center gap-1.5 whitespace-nowrap hover:bg-[#DCF4E5]"
            >
              <Store className="h-4 w-4 shrink-0" />
              <span>فتح المتجر</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadOrders()}
            className="h-9.5 sm:h-9 px-3 rounded-xl bg-white border border-[#E1E4FC] text-[#211C50] text-[12px] font-bold flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${loadingOrders ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>
          <button
            type="button"
            onClick={onBackToSales}
            className="h-9.5 sm:h-9 px-3 rounded-xl bg-white border border-[#E1E4FC] text-[#633BFA] text-[12px] font-bold flex items-center gap-1 whitespace-nowrap"
          >
            <ArrowRight className="h-3.5 w-3.5 shrink-0" />
            <span>شاشة البيع</span>
          </button>
        </div>
      </div>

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

      {/* Orders Section */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="text-[13.5px] font-extrabold text-[#17182D] flex items-center gap-2">
            <PackageCheck className="h-4 w-4 text-[#633BFA]" />
            <span>طلبات الزبائن ({orders.length})</span>
          </h3>
        </div>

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
    </div>
  );
};
