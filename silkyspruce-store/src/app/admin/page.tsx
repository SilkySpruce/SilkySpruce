"use client";

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useUserStore } from '@/store/userStore';
import {
  Package,
  Truck,
  CheckCircle,
  Clock,
  XCircle,
  ChevronDown,
  ChevronUp,
  Tag,
  Plus,
  Trash2,
  MessageSquare,
  Send,
  RefreshCw,
} from 'lucide-react';
import Link from 'next/link';
import { useAlert } from '@/components/CustomAlert';
import {
  updateOrderStatusAndNotify,
  fetchAllInquiries,
  replyToInquiry,
} from '@/app/actions/adminNotifications';

// Database types for our UI
interface OrderItem {
  id: string;
  product_name: string;
  size: string;
  quantity: number;
  price: number;
}

interface Order {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  shipping_address: string;
  total_amount: number;
  status: string;
  created_at: string;
  order_items: OrderItem[];
}

interface Coupon {
  id: string;
  code: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  min_order_amount: number | null;
  max_discount_amount: number | null;
  usage_limit: number | null;
  used_count: number;
  end_time: string | null;
  is_active: boolean;
}

interface Inquiry {
  id: string;
  user_id: string | null;
  name: string;
  email: string;
  subject: string | null;
  message: string;
  status: 'Open' | 'Replied' | 'Closed';
  admin_reply: string | null;
  replied_at: string | null;
  created_at: string;
}

type AdminTab = 'orders' | 'inquiries' | 'promotions';

export default function AdminDashboard() {
  const { user, isAuthenticated } = useUserStore();
  const { showAlert } = useAlert();

  // Active tab state
  const [activeTab, setActiveTab] = useState<AdminTab>('orders');

  // Orders state
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedOrders, setExpandedOrders] = useState<string[]>([]);

  // Sale state
  const [saleActive, setSaleActive] = useState(false);
  const [salePercentage, setSalePercentage] = useState<number>(0);
  const [saleLabel, setSaleLabel] = useState('');
  const [saleLoaded, setSaleLoaded] = useState(false);
  const [savingSale, setSavingSale] = useState(false);

  // Inquiries state
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [inquiriesLoading, setInquiriesLoading] = useState(false);
  const [inquiriesError, setInquiriesError] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [sendingReplyId, setSendingReplyId] = useState<string | null>(null);

  // Coupons state
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [creatingCoupon, setCreatingCoupon] = useState(false);
  const [newCoupon, setNewCoupon] = useState({
    code: '',
    discount_type: 'percentage' as 'percentage' | 'fixed',
    discount_value: 10,
    min_order_amount: '',
    max_discount_amount: '',
    usage_limit: '',
    end_time: '',
  });

  // Proper hydration fix
  const [isMounted, setIsMounted] = useState(false);

  // Security Check: Only allow your specific admin email
  const isAdmin = isAuthenticated && user?.email === 'fountaincreations@gmail.com';

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (isMounted && isAdmin) {
      fetchOrders();
      fetchSaleSettings();
      fetchCoupons();
      loadInquiries();
    } else if (isMounted && !isAdmin) {
      setLoading(false);
    }
  }, [isMounted, isAdmin]);

  const fetchOrders = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('orders')
      .select('*, order_items(*)')
      .order('created_at', { ascending: false });

    if (data) setOrders(data);
    setLoading(false);
  };

  const fetchSaleSettings = async () => {
    const { data } = await supabase
      .from('store_settings')
      .select('sale_active, sale_percentage, sale_label')
      .eq('id', 1)
      .single();

    if (data) {
      setSaleActive(data.sale_active);
      setSalePercentage(Number(data.sale_percentage));
      setSaleLabel(
        data.sale_label ||
          (Number(data.sale_percentage) > 0 ? `${data.sale_percentage}% OFF` : '')
      );
    }
    setSaleLoaded(true);
  };

  const saveSaleSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSale(true);
    const cleanPct = Math.max(0, Math.min(100, Number(salePercentage) || 0));
    const autoLabel = cleanPct > 0 ? `${cleanPct}% OFF` : '';

    const { error } = await supabase
      .from('store_settings')
      .update({
        sale_active: saleActive,
        sale_percentage: cleanPct,
        sale_label: saleLabel.trim() || autoLabel,
        updated_at: new Date().toISOString(),
      })
      .eq('id', 1);

    setSavingSale(false);
    if (!error) {
      setSalePercentage(cleanPct);
      await showAlert(
        saleActive
          ? `Storewide ${cleanPct}% discount is now LIVE across all products.`
          : 'Storewide sale has been turned off.',
        { title: 'Pricing Updated' }
      );
    } else {
      await showAlert('Failed to update sale settings: ' + error.message, { title: 'Error' });
    }
  };

  const fetchCoupons = async () => {
    const { data } = await supabase
      .from('coupons')
      .select('*')
      .order('created_at', { ascending: false });

    if (data) setCoupons(data);
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = newCoupon.code.trim().toUpperCase().replace(/\s+/g, '');
    if (!cleanCode) return;

    setCreatingCoupon(true);
    const { data, error } = await supabase
      .from('coupons')
      .insert([{
        code: cleanCode,
        discount_type: newCoupon.discount_type,
        discount_value: Number(newCoupon.discount_value),
        min_order_amount: newCoupon.min_order_amount ? Number(newCoupon.min_order_amount) : 0,
        max_discount_amount: newCoupon.max_discount_amount ? Number(newCoupon.max_discount_amount) : null,
        usage_limit: newCoupon.usage_limit ? Number(newCoupon.usage_limit) : null,
        used_count: 0,
        end_time: newCoupon.end_time ? new Date(newCoupon.end_time).toISOString() : null,
        is_active: true,
      }])
      .select()
      .single();

    setCreatingCoupon(false);
    if (!error && data) {
      setCoupons([data, ...coupons]);
      setNewCoupon({
        code: '',
        discount_type: 'percentage',
        discount_value: 10,
        min_order_amount: '',
        max_discount_amount: '',
        usage_limit: '',
        end_time: '',
      });
      await showAlert(`Promo code ${cleanCode} is now active.`, { title: 'Coupon Created' });
    } else {
      await showAlert('Failed to create coupon: ' + (error?.message || 'Duplicate code'), {
        title: 'Error',
      });
    }
  };

  const toggleCouponStatus = async (coupon: Coupon) => {
    const { error } = await supabase
      .from('coupons')
      .update({ is_active: !coupon.is_active })
      .eq('id', coupon.id);

    if (!error) {
      setCoupons(
        coupons.map((c) => (c.id === coupon.id ? { ...c, is_active: !c.is_active } : c))
      );
    }
  };

  const deleteCoupon = async (id: string, code: string) => {
    if (!window.confirm(`Delete promo code ${code}?`)) return;
    const { error } = await supabase.from('coupons').delete().eq('id', id);
    if (!error) {
      setCoupons(coupons.filter((c) => c.id !== id));
    }
  };

  const loadInquiries = async () => {
    setInquiriesLoading(true);
    setInquiriesError(null);
    try {
      const res = await fetchAllInquiries();
      if (res.success) {
        setInquiries(res.data || []);
      } else {
        setInquiriesError(res.error || 'Failed to load inquiries.');
      }
    } catch (err: any) {
      setInquiriesError(err?.message || 'Unexpected error while fetching inquiries.');
    } finally {
      setInquiriesLoading(false);
    }
  };

  const handleSendReply = async (inquiryId: string) => {
    const text = (replyDrafts[inquiryId] || '').trim();
    if (!text) return;

    setSendingReplyId(inquiryId);
    const res = await replyToInquiry(inquiryId, text);
    setSendingReplyId(null);

    if (res.success) {
      setInquiries(
        inquiries.map((inq) =>
          inq.id === inquiryId
            ? { ...inq, status: 'Replied', admin_reply: text, replied_at: new Date().toISOString() }
            : inq
        )
      );
      setReplyDrafts((prev) => ({ ...prev, [inquiryId]: '' }));
      await showAlert('Reply sent via email and notification.', { title: 'Reply Sent' });
    } else {
      await showAlert('Failed to send reply: ' + (res.error || 'Unknown error'), {
        title: 'Error',
      });
    }
  };

  const updateOrderStatus = async (orderId: string, newStatus: string) => {
    const res = await updateOrderStatusAndNotify(orderId, newStatus);
    if (res.success) {
      setOrders(
        orders.map((order) => (order.id === orderId ? { ...order, status: newStatus } : order))
      );
    } else {
      await showAlert('Failed to update order status. Please try again.', {
        title: 'Update Failed',
      });
    }
  };

  const toggleOrderExpansion = (orderId: string) => {
    if (expandedOrders.includes(orderId)) {
      setExpandedOrders(expandedOrders.filter((id) => id !== orderId));
    } else {
      setExpandedOrders([...expandedOrders, orderId]);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'Pending':
        return <Clock size={16} className="text-yellow-500" />;
      case 'Processing':
        return <Package size={16} className="text-blue-500" />;
      case 'Shipped':
        return <Truck size={16} className="text-purple-500" />;
      case 'Delivered':
        return <CheckCircle size={16} className="text-green-500" />;
      case 'Cancelled':
        return <XCircle size={16} className="text-red-500" />;
      case 'Collected':
        return <CheckCircle size={16} className="text-green-500" />;
      default:
        return <Clock size={16} />;
    }
  };

  const openInquiriesCount = inquiries.filter((i) => i.status === 'Open').length;

  // Prevent rendering until hydration is complete
  if (!isMounted) return <div className="loading-state">Authenticating...</div>;

  // --- ACCESS DENIED STATE ---
  if (!isAdmin) {
    return (
      <div className="admin-denied-container">
        <h2>Restricted Area</h2>
        <p>You do not have administrative privileges to view this page.</p>
        <Link href="/account" className="back-link">Return to My Account</Link>
        <AdminStyles />
      </div>
    );
  }

  // --- ADMIN DASHBOARD STATE ---
  return (
    <div className="admin-container">
      <div className="admin-header">
        <h1 className="admin-title">Admin Dashboard</h1>
        <p className="admin-subtitle">Manage orders, customer inquiries, storewide sales, and promo codes.</p>
      </div>

      {/* SECTION TABS */}
      <div className="admin-tabs">
        <button
          type="button"
          className={`admin-tab-btn ${activeTab === 'orders' ? 'active' : ''}`}
          onClick={() => setActiveTab('orders')}
        >
          <Package size={16} />
          <span>Orders</span>
          <span className="tab-count">{orders.length}</span>
        </button>

        <button
          type="button"
          className={`admin-tab-btn ${activeTab === 'inquiries' ? 'active' : ''}`}
          onClick={() => {
            setActiveTab('inquiries');
            loadInquiries();
          }}
        >
          <MessageSquare size={16} />
          <span>Inquiries</span>
          {openInquiriesCount > 0 ? (
            <span className="tab-count alert">{openInquiriesCount}</span>
          ) : (
            <span className="tab-count">{inquiries.length}</span>
          )}
        </button>

        <button
          type="button"
          className={`admin-tab-btn ${activeTab === 'promotions' ? 'active' : ''}`}
          onClick={() => setActiveTab('promotions')}
        >
          <Tag size={16} />
          <span>Promotions &amp; Coupons</span>
          <span className="tab-count">{coupons.length}</span>
        </button>
      </div>

      {/* TAB 1: ORDERS */}
      {activeTab === 'orders' && (
        <section>
          {loading ? (
            <div className="loading-state">Loading secure order data...</div>
          ) : orders.length === 0 ? (
            <div className="empty-state">
              <Package size={48} className="empty-icon" />
              <p>No orders have been placed yet.</p>
            </div>
          ) : (
            <div className="orders-list">
              {orders.map((order) => (
                <div key={order.id} className="admin-order-card">
                  <div className="order-summary-row">
                    <div className="order-main-info">
                      <h3 className="order-number">#{order.order_number}</h3>
                      <p className="order-date">{new Date(order.created_at).toLocaleString()}</p>
                    </div>

                    <div className="order-customer-info">
                      <p className="customer-name">{order.customer_name}</p>
                      <p className="customer-contact">{order.customer_email}</p>
                    </div>

                    <div className="order-total-info">
                      <p className="order-total">KSh {order.total_amount}</p>
                      <p className="item-count">{order.order_items?.length || 0} items</p>
                    </div>

                    <div className="order-status-selector">
                      <div className="status-badge-wrapper">
                        {getStatusIcon(order.status)}
                        <select
                          value={order.status}
                          onChange={(e) => updateOrderStatus(order.id, e.target.value)}
                          className={`status-select status-${order.status.toLowerCase()}`}
                        >
                          <option value="Pending">Pending</option>
                          <option value="Processing">Processing</option>
                          <option value="Shipped">Shipped</option>
                          <option value="Delivered">Delivered</option>
                          <option value="Cancelled">Cancelled</option>
                          <option value="Collected">Collected</option>
                        </select>
                      </div>
                    </div>

                    <button
                      className="expand-btn"
                      onClick={() => toggleOrderExpansion(order.id)}
                    >
                      {expandedOrders.includes(order.id) ? (
                        <ChevronUp size={20} />
                      ) : (
                        <ChevronDown size={20} />
                      )}
                    </button>
                  </div>

                  {/* EXPANDED ORDER DETAILS */}
                  {expandedOrders.includes(order.id) && (
                    <div className="order-expanded-details">
                      <div className="details-grid">
                        <div className="delivery-info">
                          <h4>Delivery Details</h4>
                          <p>{order.shipping_address}</p>
                          <p>Phone: {order.customer_phone}</p>
                        </div>

                        <div className="items-info">
                          <h4>Purchased Items</h4>
                          <div className="items-list">
                            {order.order_items?.map((item) => (
                              <div key={item.id} className="item-row">
                                <span className="item-qty">{item.quantity}x</span>
                                <span className="item-name">
                                  {item.product_name}{' '}
                                  <span className="item-size">({item.size})</span>
                                </span>
                                <span className="item-price">
                                  KSh {item.price * item.quantity}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 2: INQUIRIES */}
      {activeTab === 'inquiries' && (
        <section className="coupon-manager-card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              flexWrap: 'wrap',
              gap: '1rem',
              marginBottom: '1.25rem',
            }}
          >
            <div className="sale-control-info">
              <span className="sale-kicker">
                <MessageSquare size={14} /> CUSTOMER INQUIRIES
              </span>
              <h3>Messages &amp; Support Replies</h3>
              <p>Reply to Contact Us messages. Logged-in users automatically receive a navbar alert.</p>
            </div>

            <button
              type="button"
              onClick={loadInquiries}
              disabled={inquiriesLoading}
              className="refresh-btn"
            >
              <RefreshCw size={14} className={inquiriesLoading ? 'spin' : ''} />
              {inquiriesLoading ? 'REFRESHING...' : 'REFRESH'}
            </button>
          </div>

          {inquiriesError && (
            <div className="error-banner">
              <strong>Could not load inquiries:</strong> {inquiriesError}
            </div>
          )}

          {inquiriesLoading ? (
            <p style={{ color: '#9ca3af', fontSize: '0.875rem' }}>Loading inquiries...</p>
          ) : inquiries.length === 0 ? (
            <p style={{ color: '#9ca3af', fontSize: '0.875rem' }}>
              No inquiries found in the database yet.
            </p>
          ) : (
            <div className="coupon-list">
              {inquiries.map((inq) => (
                <div
                  key={inq.id}
                  className="coupon-row"
                  style={{ flexDirection: 'column', alignItems: 'stretch', gap: '0.75rem' }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '0.5rem',
                    }}
                  >
                    <div>
                      <span className="coupon-value-text">{inq.name}</span>{' '}
                      <span className="coupon-meta">({inq.email})</span>
                      <div className="coupon-meta" style={{ marginTop: '0.2rem' }}>
                        {new Date(inq.created_at).toLocaleString()}
                      </div>
                    </div>
                    <span
                      className={`coupon-status-btn ${inq.status === 'Replied' ? 'active' : 'paused'}`}
                      style={{ cursor: 'default' }}
                    >
                      {inq.status}
                    </span>
                  </div>

                  <p style={{ color: '#d1d5db', fontSize: '0.875rem', lineHeight: 1.5, margin: 0 }}>
                    {inq.message}
                  </p>

                  {inq.admin_reply && (
                    <div
                      style={{
                        background: 'rgba(212,175,55,0.08)',
                        borderLeft: '3px solid #D4AF37',
                        padding: '0.65rem 0.85rem',
                        fontSize: '0.85rem',
                        color: '#e5e7eb',
                      }}
                    >
                      <strong style={{ color: '#D4AF37' }}>Your reply:</strong> {inq.admin_reply}
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start' }}>
                    <input
                      type="text"
                      placeholder={
                        inq.admin_reply
                          ? 'Send a follow-up reply...'
                          : 'Write a reply to the customer...'
                      }
                      value={replyDrafts[inq.id] || ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [inq.id]: e.target.value }))
                      }
                      style={{
                        flex: 1,
                        background: '#141414',
                        border: '1px solid #2A2A2A',
                        color: '#fff',
                        padding: '0.6rem 0.75rem',
                        fontSize: '0.875rem',
                      }}
                    />
                    <button
                      type="button"
                      disabled={sendingReplyId === inq.id || !(replyDrafts[inq.id] || '').trim()}
                      onClick={() => handleSendReply(inq.id)}
                      className="sale-save-btn inline-flex items-center gap-1.5"
                    >
                      <Send size={14} /> {sendingReplyId === inq.id ? 'SENDING...' : 'REPLY'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: PROMOTIONS & COUPONS */}
      {activeTab === 'promotions' && (
        <section>
          <form onSubmit={saveSaleSettings} className="sale-control-card">
            <div className="sale-control-info">
              <span className="sale-kicker">
                <Tag size={14} /> STOREWIDE PROMOTION
              </span>
              <h3>Automatic Sitewide Discount</h3>
              <p>Applies automatically to all product prices without requiring a promo code.</p>
            </div>

            <div className="sale-control-inputs">
              <label className="sale-toggle-label">
                <input
                  type="checkbox"
                  checked={saleActive}
                  onChange={(e) => setSaleActive(e.target.checked)}
                />
                <span>{saleActive ? 'Active' : 'Off'}</span>
              </label>

              <div className="sale-field">
                <label>Discount %</label>
                <input
                  type="number"
                  min={0}
                  max={90}
                  step={1}
                  value={salePercentage}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setSalePercentage(val);
                    setSaleLabel(`${val}% OFF`);
                  }}
                />
              </div>

              <div className="sale-field">
                <label>Badge Text</label>
                <input
                  type="text"
                  value={saleLabel}
                  onChange={(e) => setSaleLabel(e.target.value)}
                  placeholder="10% OFF"
                />
              </div>

              <button type="submit" disabled={savingSale} className="sale-save-btn">
                {savingSale ? 'SAVING...' : 'SAVE'}
              </button>
            </div>
          </form>

          <div className="coupon-manager-card">
            <div className="sale-control-info" style={{ marginBottom: '1.25rem' }}>
              <span className="sale-kicker">
                <Tag size={14} /> PROMO CODES
              </span>
              <h3>Coupon Creator &amp; Manager</h3>
              <p>Create discount codes for influencers, VIPs, or campaigns and track redemptions.</p>
            </div>

            <form onSubmit={handleCreateCoupon} className="coupon-create-grid">
              <div className="sale-field">
                <label>Code</label>
                <input
                  type="text"
                  required
                  placeholder="WELCOME15"
                  value={newCoupon.code}
                  onChange={(e) =>
                    setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })
                  }
                  style={{ width: '9.5rem' }}
                />
              </div>

              <div className="sale-field">
                <label>Type</label>
                <select
                  value={newCoupon.discount_type}
                  onChange={(e) =>
                    setNewCoupon({
                      ...newCoupon,
                      discount_type: e.target.value as 'percentage' | 'fixed',
                    })
                  }
                  className="coupon-select"
                >
                  <option value="percentage">% Off</option>
                  <option value="fixed">KSh Off</option>
                </select>
              </div>

              <div className="sale-field">
                <label>Value</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={newCoupon.discount_value}
                  onChange={(e) =>
                    setNewCoupon({ ...newCoupon, discount_value: Number(e.target.value) })
                  }
                  style={{ width: '5.5rem' }}
                />
              </div>

              <div className="sale-field">
                <label>Min Spend (KSh)</label>
                <input
                  type="number"
                  min={0}
                  placeholder="Optional"
                  value={newCoupon.min_order_amount}
                  onChange={(e) =>
                    setNewCoupon({ ...newCoupon, min_order_amount: e.target.value })
                  }
                  style={{ width: '7.5rem' }}
                />
              </div>

              <div className="sale-field">
                <label>Max Cap (KSh)</label>
                <input
                  type="number"
                  min={0}
                  placeholder="Optional"
                  value={newCoupon.max_discount_amount}
                  onChange={(e) =>
                    setNewCoupon({ ...newCoupon, max_discount_amount: e.target.value })
                  }
                  style={{ width: '7.5rem' }}
                />
              </div>

              <div className="sale-field">
                <label>Usage Limit</label>
                <input
                  type="number"
                  min={1}
                  placeholder="Unlimited"
                  value={newCoupon.usage_limit}
                  onChange={(e) =>
                    setNewCoupon({ ...newCoupon, usage_limit: e.target.value })
                  }
                  style={{ width: '6.5rem' }}
                />
              </div>

              <div className="sale-field">
                <label>Expires (Optional)</label>
                <input
                  type="date"
                  value={newCoupon.end_time}
                  onChange={(e) => setNewCoupon({ ...newCoupon, end_time: e.target.value })}
                  style={{ width: '9.5rem' }}
                />
              </div>

              <button
                type="submit"
                disabled={creatingCoupon}
                className="sale-save-btn inline-flex items-center gap-1.5"
              >
                <Plus size={15} /> {creatingCoupon ? 'ADDING...' : 'CREATE'}
              </button>
            </form>

            {coupons.length > 0 && (
              <div className="coupon-list">
                {coupons.map((c) => (
                  <div key={c.id} className="coupon-row">
                    <div className="coupon-row-main">
                      <span className="coupon-code-pill">{c.code}</span>
                      <span className="coupon-value-text">
                        {c.discount_type === 'percentage'
                          ? `${c.discount_value}% OFF`
                          : `KSh ${c.discount_value} OFF`}
                      </span>
                      {Number(c.min_order_amount) > 0 && (
                        <span className="coupon-meta">
                          Min: KSh {Number(c.min_order_amount).toLocaleString()}
                        </span>
                      )}
                      {c.max_discount_amount && (
                        <span className="coupon-meta">
                          Max cap: KSh {Number(c.max_discount_amount).toLocaleString()}
                        </span>
                      )}
                      <span className="coupon-meta">
                        Used: {c.used_count}
                        {c.usage_limit ? ` / ${c.usage_limit}` : ''}
                      </span>
                      {c.end_time && (
                        <span className="coupon-meta">
                          Exp: {new Date(c.end_time).toLocaleDateString()}
                        </span>
                      )}
                    </div>

                    <div className="coupon-row-actions">
                      <button
                        type="button"
                        onClick={() => toggleCouponStatus(c)}
                        className={`coupon-status-btn ${c.is_active ? 'active' : 'paused'}`}
                      >
                        {c.is_active ? 'Active' : 'Paused'}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteCoupon(c.id, c.code)}
                        className="coupon-delete-btn"
                        aria-label="Delete coupon"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      <AdminStyles />
    </div>
  );
}

const AdminStyles = () => (
  <style>{`
    .admin-container {
      width: 100%;
      max-width: 80rem;
      margin: 0 auto;
      padding: 4rem 2rem 8rem;
    }

    .admin-denied-container {
      min-height: 60vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
    }

    .admin-denied-container h2 {
      font-size: 2rem;
      font-weight: 700;
      color: #ef4444;
      margin-bottom: 1rem;
    }

    .admin-denied-container p {
      color: #9ca3af;
      margin-bottom: 2rem;
    }

    .back-link {
      background-color: #788E7D;
      color: #ffffff;
      padding: 1rem 2rem;
      text-decoration: none;
      font-weight: 600;
      font-size: 0.875rem;
      transition: background-color 0.2s;
    }

    .back-link:hover {
      background-color: #687C6D;
    }

    .admin-header {
      margin-bottom: 2rem;
      border-bottom: 1px solid #2A2A2A;
      padding-bottom: 1.5rem;
    }

    .admin-title {
      font-size: 2.5rem;
      font-weight: 700;
      color: #ffffff;
      margin-bottom: 0.5rem;
    }

    .admin-subtitle {
      color: #9ca3af;
      font-size: 1rem;
    }

    .admin-tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      margin-bottom: 2.5rem;
      border-bottom: 1px solid #2A2A2A;
      padding-bottom: 1rem;
    }

    .admin-tab-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      background: #141414;
      border: 1px solid #2A2A2A;
      color: #9ca3af;
      padding: 0.7rem 1.15rem;
      font-size: 0.875rem;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s;
    }

    .admin-tab-btn:hover {
      color: #ffffff;
      border-color: #D4AF37;
    }

    .admin-tab-btn.active {
      background: rgba(212, 175, 55, 0.12);
      border-color: #D4AF37;
      color: #D4AF37;
    }

    .tab-count {
      font-size: 0.7rem;
      font-weight: 700;
      padding: 0.1rem 0.45rem;
      border-radius: 999px;
      background: #2A2A2A;
      color: #d1d5db;
    }

    .tab-count.alert {
      background: #D4AF37;
      color: #111111;
    }

    .refresh-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      background: transparent;
      border: 1px solid #2A2A2A;
      color: #d1d5db;
      padding: 0.55rem 0.9rem;
      font-size: 0.75rem;
      font-weight: 700;
      letter-spacing: 0.06em;
      cursor: pointer;
      transition: all 0.2s;
    }

    .refresh-btn:hover:not(:disabled) {
      border-color: #D4AF37;
      color: #D4AF37;
    }

    .error-banner {
      background: rgba(239, 68, 68, 0.1);
      border: 1px solid rgba(239, 68, 68, 0.4);
      color: #fca5a5;
      padding: 0.85rem 1rem;
      font-size: 0.85rem;
      margin-bottom: 1.25rem;
    }

    .spin {
      animation: spin 1s linear infinite;
    }

    @keyframes spin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }

    .loading-state, .empty-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 6rem 0;
      color: #9ca3af;
    }

    .empty-icon {
      color: #2A2A2A;
      margin-bottom: 1rem;
    }

    .orders-list {
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
    }

    .admin-order-card {
      border: 1px solid #2A2A2A;
      background: #111111;
      display: flex;
      flex-direction: column;
    }

    .order-summary-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 1.5rem;
      gap: 1.5rem;
      flex-wrap: wrap;
    }

    .order-main-info {
      flex: 1;
      min-width: 120px;
    }

    .order-number {
      font-size: 1.125rem;
      font-weight: 700;
      color: #ffffff;
      margin-bottom: 0.25rem;
    }

    .order-date {
      font-size: 0.75rem;
      color: #6b7280;
      letter-spacing: 0.05em;
    }

    .order-customer-info {
      flex: 2;
      min-width: 150px;
    }

    .customer-name {
      font-weight: 600;
      color: #d1d5db;
      margin-bottom: 0.25rem;
    }

    .customer-contact {
      font-size: 0.875rem;
      color: #9ca3af;
    }

    .order-total-info {
      flex: 1;
      min-width: 100px;
      text-align: right;
    }

    .order-total {
      font-weight: 700;
      color: #ffffff;
      font-size: 1.125rem;
      margin-bottom: 0.25rem;
    }

    .item-count {
      font-size: 0.875rem;
      color: #9ca3af;
    }

    .order-status-selector {
      flex: 1;
      min-width: 140px;
    }

    .status-badge-wrapper {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      background: rgba(255, 255, 255, 0.05);
      padding: 0.5rem;
      border: 1px solid #2A2A2A;
      border-radius: 4px;
    }

    .status-select {
      background: transparent;
      color: #ffffff;
      border: none;
      outline: none;
      font-weight: 600;
      font-size: 0.875rem;
      width: 100%;
      cursor: pointer;
    }

    .status-select option {
      background: #111111;
      color: #ffffff;
    }

    .status-pending { color: #eab308; }
    .status-processing { color: #3b82f6; }
    .status-shipped { color: #a855f7; }
    .status-delivered { color: #22c55e; }
    .status-cancelled { color: #ef4444; }
    .status-collected { color: #22c55e; }

    .expand-btn {
      background: transparent;
      border: none;
      color: #9ca3af;
      cursor: pointer;
      padding: 0.5rem;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: color 0.2s;
    }

    .expand-btn:hover {
      color: #ffffff;
    }

    .order-expanded-details {
      border-top: 1px solid #2A2A2A;
      padding: 1.5rem;
      background: rgba(255, 255, 255, 0.01);
    }

    .details-grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 2rem;
    }

    @media (min-width: 768px) {
      .details-grid {
        grid-template-columns: 1fr 2fr;
      }
    }

    .delivery-info h4, .items-info h4 {
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: #6b7280;
      margin-bottom: 1rem;
      font-weight: 700;
    }

    .delivery-info p {
      color: #d1d5db;
      font-size: 0.875rem;
      margin-bottom: 0.5rem;
      line-height: 1.5;
    }

    .items-list {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .item-row {
      display: flex;
      align-items: center;
      gap: 1rem;
      border-bottom: 1px dashed #2A2A2A;
      padding-bottom: 0.75rem;
    }

    .item-qty {
      font-weight: 700;
      color: #788E7D;
      min-width: 2rem;
    }

    .item-name {
      flex: 1;
      color: #ffffff;
      font-size: 0.875rem;
    }

    .item-size {
      color: #6b7280;
    }

    .item-price {
      font-weight: 600;
      color: #ffffff;
      font-size: 0.875rem;
    }

    .sale-control-card {
      border: 1px solid rgba(212, 175, 55, 0.4);
      background: #141414;
      padding: 1.5rem 2rem;
      margin-bottom: 2.5rem;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 1.5rem;
    }

    .sale-kicker {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      font-size: 0.7rem;
      letter-spacing: 0.16em;
      color: #D4AF37;
      font-weight: 700;
      margin-bottom: 0.35rem;
    }

    .sale-control-info h3 {
      color: #ffffff;
      font-size: 1.125rem;
      font-weight: 700;
      margin-bottom: 0.25rem;
    }

    .sale-control-info p {
      color: #9ca3af;
      font-size: 0.85rem;
    }

    .sale-control-inputs {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      gap: 1rem;
    }

    .sale-toggle-label {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      color: #ffffff;
      font-weight: 600;
      font-size: 0.875rem;
      padding: 0.65rem 0.9rem;
      border: 1px solid #2A2A2A;
      background: #111111;
      cursor: pointer;
    }

    .sale-toggle-label input {
      accent-color: #D4AF37;
      width: 1rem;
      height: 1rem;
    }

    .sale-field {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
    }

    .sale-field label {
      font-size: 0.65rem;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: #9ca3af;
      font-weight: 600;
    }

    .sale-field input {
      background: #111111;
      border: 1px solid #2A2A2A;
      color: #ffffff;
      padding: 0.6rem 0.75rem;
      width: 6.5rem;
      font-size: 0.875rem;
    }

    .sale-field input:focus {
      outline: none;
      border-color: #D4AF37;
    }

    .sale-save-btn {
      background: #D4AF37;
      color: #111111;
      border: none;
      padding: 0.68rem 1.4rem;
      font-size: 0.8rem;
      font-weight: 700;
      letter-spacing: 0.06em;
      cursor: pointer;
    }

    .sale-save-btn:hover:not(:disabled) {
      background: #E5C158;
    }

    .coupon-manager-card {
      border: 1px solid #2A2A2A;
      background: #141414;
      padding: 1.5rem 2rem;
      margin-bottom: 2.5rem;
    }

    .coupon-create-grid {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      gap: 0.85rem;
      padding-bottom: 1.5rem;
      border-bottom: 1px solid #2A2A2A;
    }

    .coupon-select {
      background: #111111;
      border: 1px solid #2A2A2A;
      color: #ffffff;
      padding: 0.6rem 0.65rem;
      font-size: 0.875rem;
      height: 2.55rem;
    }

    .coupon-select:focus {
      outline: none;
      border-color: #D4AF37;
    }

    .coupon-list {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      margin-top: 1.25rem;
    }

    .coupon-row {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding: 0.85rem 1rem;
      background: #111111;
      border: 1px solid #2A2A2A;
    }

    .coupon-row-main {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.85rem;
    }

    .coupon-code-pill {
      font-family: monospace;
      font-weight: 700;
      font-size: 0.875rem;
      letter-spacing: 0.08em;
      color: #D4AF37;
      background: rgba(212, 175, 55, 0.12);
      border: 1px solid rgba(212, 175, 55, 0.35);
      padding: 0.25rem 0.6rem;
    }

    .coupon-value-text {
      font-weight: 700;
      color: #ffffff;
      font-size: 0.875rem;
    }

    .coupon-meta {
      font-size: 0.75rem;
      color: #9ca3af;
    }

    .coupon-row-actions {
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }

    .coupon-status-btn {
      padding: 0.35rem 0.75rem;
      font-size: 0.75rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      border: 1px solid;
      cursor: pointer;
    }

    .coupon-status-btn.active {
      color: #22c55e;
      border-color: rgba(34, 197, 94, 0.4);
      background: rgba(34, 197, 94, 0.1);
    }

    .coupon-status-btn.paused {
      color: #9ca3af;
      border-color: #2A2A2A;
      background: transparent;
    }

    .coupon-delete-btn {
      background: transparent;
      border: none;
      color: #6b7280;
      cursor: pointer;
      padding: 0.25rem;
    }

    .coupon-delete-btn:hover {
      color: #ef4444;
    }
  `}</style>
);