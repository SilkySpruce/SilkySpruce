"use client";

import { useState, useEffect, Suspense, useRef } from 'react';
import { Package, MapPin, Star, User, LogOut, Plus, Trash2, Edit2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useUserStore } from '@/store/userStore';
import Link from 'next/link';
import Script from 'next/script';
import { useCartStore } from '@/store/cartStore';
import DeleteAccountFlow from './DeleteAccountFlow';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAlert } from '@/components/CustomAlert';
import ReferralCard from '@/components/ReferralCard';

interface Address {
  id: string;
  recipientName: string;
  phone: string;
  streetAddress: string;
  apartment: string;
  city: string;
  isDefault: boolean;
}

function AccountPageContent() {
  const { user, isAuthenticated, loginUser, logoutUser } = useUserStore();
  const { addItem, clearCart } = useCartStore();
  const searchParams = useSearchParams();
  const router = useRouter();
  
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [activeTab, setActiveTab] = useState('profile');
  const { showAlert } = useAlert();

  // Auth Form State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [fullName, setFullName] = useState('');
  const [signUpPhone, setSignUpPhone] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authMessage, setAuthMessage] = useState('');
  const [isMounted, setIsMounted] = useState(false);

  // Profile Form State
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [orders, setOrders] = useState<any[]>([]);
  const [reorderLoading, setReorderLoading] = useState<string | null>(null);

  // Address Book State
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const autoCompleteRef = useRef<HTMLInputElement>(null);
  const [isGoogleLoaded, setIsGoogleLoaded] = useState(false);

  const [newAddress, setNewAddress] = useState({
    recipientName: '',
    phone: '',
    streetAddress: '',
    apartment: '',
    city: '',
    latitude: null as number | null,
    longitude: null as number | null,
    isDefault: false
  });

  // Loyalty Tier Helper
  const getLoyaltyTier = (points: number) => {
    if (points >= 1500) return "Evergreen";
    if (points >= 500) return "Blossom";
    return "Seedling";
  };

  // Detect if Google Maps Places script was already loaded by another route (e.g. /cart)
  useEffect(() => {
    if ((window as any).google?.maps?.places) {
      setIsGoogleLoaded(true);
    }
  }, []);

  // Handle remembered credentials
  useEffect(() => {
    const savedEmail = localStorage.getItem('silky_remembered_email');
    const savedPassword = localStorage.getItem('silky_remembered_password');
    const savedRemember = localStorage.getItem('silky_remember_me');

    if (savedRemember === 'true' && savedEmail) {
      setEmail(savedEmail);
      if (savedPassword) setPassword(savedPassword);
      setRememberMe(true);
    }
  }, []);

  // Sync tab from URL query params
  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam && ['profile', 'addresses', 'orders', 'loyalty'].includes(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  // Sync user details to edit state
  useEffect(() => {
    if (user) {
      setEditFirstName(user.firstName || '');
      setEditLastName(user.lastName || '');
      setEditPhone(user.phone || '');
    }
  }, [user]);

  // Google Maps Autocomplete for Addresses
  useEffect(() => {
    const googleMaps = (window as any).google?.maps;
    if (!isGoogleLoaded || !showAddressForm || !autoCompleteRef.current || !googleMaps?.places) {
      return;
    }

    const inputEl = autoCompleteRef.current;
    const autocomplete = new googleMaps.places.Autocomplete(inputEl, {
      componentRestrictions: { country: ["ke", "ug", "tz"] },
      fields: ["formatted_address", "geometry", "name", "address_components"],
    });

    const listener = autocomplete.addListener("place_changed", () => {
      const place = autocomplete.getPlace();
      const formattedAddress = place.formatted_address || "";
      const placeName = place.name || "";

      const combinedRaw =
        placeName && !formattedAddress.toLowerCase().includes(placeName.toLowerCase())
          ? `${placeName}, ${formattedAddress}`
          : formattedAddress || placeName;

      let cleanAddress = combinedRaw ? combinedRaw.replace(/, Kenya$/i, "").replace(/, Uganda$/i, "").trim() : "";

      const usefulTypes = new Set([
        "sublocality",
        "sublocality_level_1",
        "sublocality_level_2",
        "neighborhood",
        "route",
        "locality",
      ]);
      const extraZoneParts = (place.address_components || [])
        .filter((c: any) => Array.isArray(c.types) && c.types.some((t: string) => usefulTypes.has(t)))
        .map((c: any) => c.long_name)
        .filter((name: string) => name && !cleanAddress.toLowerCase().includes(name.toLowerCase()));

      if (extraZoneParts.length > 0 && cleanAddress) {
        cleanAddress = `${cleanAddress} (${extraZoneParts.join(", ")})`;
      }

      const lat = place.geometry?.location ? place.geometry.location.lat() : null;
      const lng = place.geometry?.location ? place.geometry.location.lng() : null;

      setNewAddress(prev => ({
        ...prev,
        streetAddress: cleanAddress,
        latitude: lat,
        longitude: lng,
      }));
    });

    return () => {
      if (googleMaps?.event) {
        googleMaps.event.removeListener(listener);
        googleMaps.event.clearInstanceListeners(inputEl);
      }
    };
  }, [isGoogleLoaded, showAddressForm]);

  const handleGoogleLogin = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/`,
      },
    });

    if (error) {
      setAuthError(error.message);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setAuthError('');
    setAuthMessage('');

    try {
      if (authMode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
              phone: signUpPhone
            }
          }
        });

        if (error) throw error;

        if (data.user?.identities?.length === 0) {
          setAuthError('This email is already registered. Please sign in.');
        } else {
          setAuthMessage('Account created successfully!');
          router.push('/');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) throw error;

        if (rememberMe) {
          localStorage.setItem('silky_remembered_email', email);
          localStorage.setItem('silky_remembered_password', password);
          localStorage.setItem('silky_remember_me', 'true');
        } else {
          localStorage.removeItem('silky_remembered_email');
          localStorage.removeItem('silky_remembered_password');
          localStorage.removeItem('silky_remember_me');
        }

        router.push('/');
      }
    } catch (error: any) {
      setAuthError(error.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const newFullName = `${editFirstName} ${editLastName}`.trim();

    const { error } = await supabase.auth.updateUser({
      data: {
        full_name: newFullName,
        phone: editPhone
      }
    });

    if (error) {
      await showAlert("Failed to update profile: " + error.message, { title: "Update Failed" });
    } else {
      if (user) {
        loginUser({
          ...user,
          firstName: editFirstName,
          lastName: editLastName,
          phone: editPhone
        });
      }
      setIsEditingProfile(false);
      await showAlert("Profile updated successfully!", { title: "Update Successful" });
    }
  };

  const loadOrders = async (userId: string) => {
    const { data } = await supabase
      .from('orders')
      .select('*, order_items(*)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (data) setOrders(data);
  };

  const loadAddresses = async (userId: string) => {
    const { data } = await supabase
      .from('user_addresses')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (data) {
      setAddresses(data.map(d => ({
        id: d.id,
        recipientName: d.recipient_name,
        phone: d.phone,
        streetAddress: d.street_address,
        apartment: d.apartment || '',
        city: d.city,
        isDefault: d.is_default
      })));
    }
  };

  useEffect(() => {
    setIsMounted(true);

    const fetchAndSetUserData = async (sessionUser: any) => {
      const { data: profile } = await supabase
        .from('profiles')
        .select('loyalty_points')
        .eq('id', sessionUser.id)
        .maybeSingle();

      const phoneNumber = sessionUser.user_metadata?.phone || '';
      const fullName = sessionUser.user_metadata?.full_name || '';

      loginUser({
        id: sessionUser.id,
        email: sessionUser.email || '',
        firstName: fullName.split(' ')[0] || '',
        lastName: fullName.split(' ').slice(1).join(' ') || '',
        loyaltyPoints: profile?.loyalty_points || 0,
        phone: phoneNumber,
      });

      loadAddresses(sessionUser.id);
      loadOrders(sessionUser.id);

      if (!phoneNumber) {
        setActiveTab('profile');
        setIsEditingProfile(true);
        showAlert("Welcome to Silky Spruce! Please update your profile with a valid phone number to continue.",
          { title: "Profile Update Required" });
      }
    };

    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        await fetchAndSetUserData(session.user);
      }
    };

    checkSession();

    const { data: authListener } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session?.user) {
        await fetchAndSetUserData(session.user);
      } else if (event === 'SIGNED_OUT') {
        logoutUser();
        setAddresses([]);
        setOrders([]);
      }
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, [loginUser, logoutUser]);

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (newAddress.isDefault) {
      await supabase
        .from('user_addresses')
        .update({ is_default: false })
        .eq('user_id', user.id);
    }

    const { error } = await supabase.from('user_addresses').insert([{
      user_id: user.id,
      recipient_name: newAddress.recipientName,
      phone: newAddress.phone,
      street_address: newAddress.streetAddress,
      apartment: newAddress.apartment,
      city: newAddress.city,
      latitude: newAddress.latitude,
      longitude: newAddress.longitude,
      is_default: newAddress.isDefault
    }]);

    if (!error) {
      loadAddresses(user.id);
      setShowAddressForm(false);
      setNewAddress({
        recipientName: '',
        phone: '',
        streetAddress: '',
        apartment: '',
        city: '',
        latitude: null,
        longitude: null,
        isDefault: false
      });
    } else {
      await showAlert("Error saving address: " + error.message, { title: "Address Not Saved" });
    }
  };

  const handleDeleteAddress = async (id: string) => {
    if (!user) return;
    const { error } = await supabase.from('user_addresses').delete().eq('id', id);
    if (!error) loadAddresses(user.id);
  };

  const handleSetDefault = async (id: string) => {
    if (!user) return;
    await supabase.from('user_addresses').update({ is_default: false }).eq('user_id', user.id);
    const { error } = await supabase.from('user_addresses').update({ is_default: true }).eq('id', id);
    if (!error) loadAddresses(user.id);
  };

  const handleBuyAgain = async (order: any) => {
    if (!order.order_items || order.order_items.length === 0) return;
    setReorderLoading(order.id);

    try {
      const variantIds = order.order_items.map((item: any) => item.product_id);

      const { data: variants, error } = await supabase
        .from('product_variants')
        .select(`
          id, 
          stock_quantity, 
          image_url, 
          products!inner(id, slug, name, featured_image)
        `)
        .in('id', variantIds);

      if (error || !variants) throw new Error("Unable to verify current stock levels.");

      let itemsAddedCount = 0;
      let stockNotices: string[] = [];

      for (const orderItem of order.order_items) {
        const variant = variants.find(v => v.id === orderItem.product_id);

        if (!variant || variant.stock_quantity <= 0) {
          stockNotices.push(`- ${orderItem.product_name} (${orderItem.size}) is out of stock.`);
          continue;
        }

        const quantityToAdd = Math.min(orderItem.quantity, variant.stock_quantity);
        if (quantityToAdd < orderItem.quantity) {
          stockNotices.push(`- ${orderItem.product_name} (${orderItem.size}): Only ${quantityToAdd} available.`);
        }

        const product: any = Array.isArray(variant.products) ? variant.products[0] : variant.products;

        addItem({
          id: variant.id,
          productId: product?.id,
          name: orderItem.product_name,
          slug: product?.slug,
          size: orderItem.size,
          price: orderItem.price,
          quantity: quantityToAdd,
          image: variant.image_url || product?.featured_image || ''
        });

        itemsAddedCount++;
      }

      if (stockNotices.length > 0) {
        await showAlert(`Some items were adjusted based on current availability:\n${stockNotices.join('\n')}`, { title: "Stock Notice" });
      }

      if (itemsAddedCount > 0) {
        router.push('/cart');
      } else {
        await showAlert("All items from this order are currently out of stock.", { title: "Out of Stock" });
      }

    } catch (err: any) {
      await showAlert(err.message, { title: "Reorder Failed" });
    } finally {
      setReorderLoading(null);
    }
  };

  if (!isMounted) return <div className="loading-state">Loading...</div>;

  // -------------------------
  // VIEW 1: AUTHENTICATION
  // -------------------------
  if (!isAuthenticated) {
    return (
      <div className="auth-container">
        <div className="auth-card">
          <p className="auth-kicker">SILKY SPRUCE</p>
          <h1 className="auth-title">My Account</h1>
          <p className="auth-subtitle">
            {authMode === 'login' ? 'Sign in to manage your account and orders.' : 'Create an account to join the community.'}
          </p>

          <button type="button" className="google-btn" onClick={handleGoogleLogin}>
            <svg className="google-icon" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
            Continue with Google
          </button>

          <div className="auth-divider">
            <div className="divider-line"></div>
            <span>OR</span>
            <div className="divider-line"></div>
          </div>

          <form className="auth-form" onSubmit={handleAuthSubmit}>
            {authError && <div className="error-text">{authError}</div>}
            {authMessage && <div className="success-text">{authMessage}</div>}

            {authMode === 'signup' && (
              <>
                <div className="form-group">
                  <label>Full Name</label>
                  <input
                    type="text"
                    required
                    placeholder="Jane Doe"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    autoComplete="name"
                  />
                </div>
                <div className="form-group">
                  <label>Phone Number</label>
                  <input
                    type="tel"
                    required
                    placeholder="+254 700 000 000"
                    value={signUpPhone}
                    onChange={(e) => setSignUpPhone(e.target.value)}
                    autoComplete="tel"
                  />
                </div>
              </>
            )}

            <div className="form-group">
              <label>Email Address</label>
              <input
                type="email"
                required
                placeholder="your@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
            </div>

            <div className="form-group">
              <label>Password</label>
              <input
                type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={6}
                autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
              />
            </div>

            {authMode === 'login' && (
              <div className="auth-helpers">
                <label className="remember-me">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />
                  <span> Remember me</span>
                </label>
              </div>
            )}

            <button type="submit" className="submit-btn" disabled={isLoading}>
              {isLoading ? 'PROCESSING...' : (authMode === 'login' ? 'SIGN IN' : 'CREATE ACCOUNT')}
            </button>
          </form>

          <div className="auth-toggle">
            {authMode === 'login' ? (
              <p>Do not have an account? <button onClick={() => { setAuthMode('signup'); setAuthError(''); setAuthMessage(''); }}>Sign up</button></p>
            ) : (
              <p>Already have an account? <button onClick={() => { setAuthMode('login'); setAuthError(''); setAuthMessage(''); }}>Sign in</button></p>
            )}
          </div>
        </div>
        <AuthStyles />
      </div>
    );
  }

  // -------------------------
  // VIEW 2: ACCOUNT DASHBOARD
  // -------------------------
  return (
    <div className="dashboard-container">
      <Script
        src={`https://maps.googleapis.com/maps/api/js?key=${process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY}&libraries=places`}
        strategy="afterInteractive"
        onLoad={() => setIsGoogleLoaded(true)}
      />

      <div className="dashboard-header">
        <p className="dashboard-kicker">MEMBER DASHBOARD</p>
        <h1 className="dashboard-title">Welcome back, <span className="gold-text">{user?.firstName || 'Friend'}</span></h1>
      </div>

      <div className="dashboard-layout">
        <aside className="dashboard-sidebar">
          <nav className="dashboard-nav">
            <button className={`nav-item ${activeTab === 'profile' ? 'active' : ''}`} onClick={() => setActiveTab('profile')}>
              <User size={18} /> <span>Profile Info</span>
            </button>
            <button className={`nav-item ${activeTab === 'addresses' ? 'active' : ''}`} onClick={() => setActiveTab('addresses')}>
              <MapPin size={18} /> <span>Address Book</span>
            </button>
            <button className={`nav-item ${activeTab === 'orders' ? 'active' : ''}`} onClick={() => setActiveTab('orders')}>
              <Package size={18} /> <span>Order History</span>
            </button>
            <button className={`nav-item ${activeTab === 'loyalty' ? 'active' : ''}`} onClick={() => setActiveTab('loyalty')}>
              <Star size={18} /> <span>Loyalty &amp; Referrals</span>
            </button>
            <button className="nav-item logout-btn" onClick={handleLogout}>
              <LogOut size={18} /> <span>Log Out</span>
            </button>
          </nav>
        </aside>

        <main className="dashboard-main">

          {/* PROFILE TAB */}
          {activeTab === 'profile' && (
            <section className="tab-section">
              <div className="tab-header-flex">
                <h2 className="tab-title mb-0">Profile Information</h2>
                {!isEditingProfile && (
                  <button className="add-new-btn" onClick={() => setIsEditingProfile(true)}>
                    <Edit2 size={16} /> EDIT PROFILE
                  </button>
                )}
              </div>

              <form className="profile-form" onSubmit={handleUpdateProfile}>
                <div className="form-row">
                  <div className="form-group">
                    <label>First Name</label>
                    <input
                      type="text"
                      value={editFirstName}
                      onChange={(e) => setEditFirstName(e.target.value)}
                      disabled={!isEditingProfile}
                      className={!isEditingProfile ? "disabled-input" : ""}
                    />
                  </div>
                  <div className="form-group">
                    <label>Last Name</label>
                    <input
                      type="text"
                      value={editLastName}
                      onChange={(e) => setEditLastName(e.target.value)}
                      disabled={!isEditingProfile}
                      className={!isEditingProfile ? "disabled-input" : ""}
                    />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Email Address <span className="lowercase text-gray-500">(Cannot be changed)</span></label>
                    <input
                      type="email"
                      defaultValue={user?.email}
                      disabled
                      className="disabled-input"
                    />
                  </div>
                  <div className="form-group">
                    <label>Phone Number</label>
                    <input
                      type="tel"
                      placeholder="+254 700 000 000"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      disabled={!isEditingProfile}
                      className={!isEditingProfile ? "disabled-input" : ""}
                    />
                  </div>
                </div>

                {isEditingProfile && (
                  <div className="form-actions">
                    <button type="submit" className="save-btn">SAVE CHANGES</button>
                    <button type="button" className="cancel-btn" onClick={() => {
                      setIsEditingProfile(false);
                      setEditFirstName(user?.firstName || '');
                      setEditLastName(user?.lastName || '');
                      setEditPhone(user?.phone || '');
                    }}>CANCEL</button>
                  </div>
                )}
              </form>
              <DeleteAccountFlow />
            </section>
          )}

          {/* ADDRESS BOOK TAB */}
          {activeTab === 'addresses' && (
            <section className="tab-section">
              <div className="tab-header-flex">
                <h2 className="tab-title mb-0">Address Book</h2>
                {!showAddressForm && (
                  <button className="add-new-btn" onClick={() => setShowAddressForm(true)}>
                    <Plus size={16} /> ADD NEW
                  </button>
                )}
              </div>

              {showAddressForm ? (
                <div className="address-form-wrapper">
                  <h3 className="form-subtitle">Add New Address</h3>
                  <form className="profile-form" onSubmit={handleSaveAddress}>
                    <div className="form-row">
                      <div className="form-group">
                        <label>Recipient Name</label>
                        <input
                          type="text"
                          required
                          value={newAddress.recipientName}
                          onChange={e => setNewAddress({ ...newAddress, recipientName: e.target.value })}
                        />
                      </div>
                      <div className="form-group">
                        <label>Phone Number</label>
                        <input
                          type="tel"
                          required
                          value={newAddress.phone}
                          onChange={e => setNewAddress({ ...newAddress, phone: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="form-group">
                      <label>Search Location / Street Address</label>
                      <div className="relative">
                        <input
                          ref={autoCompleteRef}
                          type="text"
                          required
                          value={newAddress.streetAddress}
                          onChange={e => setNewAddress({
                            ...newAddress,
                            streetAddress: e.target.value,
                            latitude: null,
                            longitude: null,
                          })}
                          placeholder="Start typing to search..."
                          className="w-full bg-transparent border border-[#2A2A2A] text-white p-3 pl-12 focus:outline-none focus:border-[#D4AF37]"
                        />
                      </div>
                    </div>

                    <div className="form-row">
                      <div className="form-group">
                        <label>Apartment or Suite (Optional)</label>
                        <input
                          type="text"
                          value={newAddress.apartment}
                          onChange={e => setNewAddress({ ...newAddress, apartment: e.target.value })}
                        />
                      </div>
                      <div className="form-group">
                        <label>City</label>
                        <input
                          type="text"
                          required
                          value={newAddress.city}
                          onChange={e => setNewAddress({ ...newAddress, city: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="checkbox-group">
                      <input
                        type="checkbox"
                        id="isDefault"
                        checked={newAddress.isDefault}
                        onChange={e => setNewAddress({ ...newAddress, isDefault: e.target.checked })}
                      />
                      <label htmlFor="isDefault">Set as default delivery address</label>
                    </div>

                    <div className="form-actions">
                      <button type="submit" className="save-btn">SAVE ADDRESS</button>
                      <button type="button" className="cancel-btn" onClick={() => setShowAddressForm(false)}>CANCEL</button>
                    </div>
                  </form>
                </div>
              ) : (
                <div className="address-list">
                  {addresses.length === 0 ? (
                    <p className="empty-state-text">You have not saved any addresses yet.</p>
                  ) : (
                    addresses.map(address => (
                      <div key={address.id} className="address-card">
                        <div className="address-header">
                          <h3 className="address-name">{address.recipientName}</h3>
                          {address.isDefault && <span className="default-badge">DEFAULT</span>}
                        </div>
                        <p className="address-line">{address.streetAddress}</p>
                        {address.apartment && <p className="address-line">{address.apartment}</p>}
                        <p className="address-line">{address.city}</p>
                        <p className="address-phone">{address.phone}</p>

                        <div className="address-actions">
                          {!address.isDefault && (
                            <button className="action-link" onClick={() => handleSetDefault(address.id)}>Set as Default</button>
                          )}
                          <div className="action-icons">
                            <button className="icon-btn delete-btn" onClick={() => handleDeleteAddress(address.id)} aria-label="Delete">
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </section>
          )}

          {/* LOYALTY & REFERRALS TAB */}
          {activeTab === 'loyalty' && (
            <section className="tab-section flex flex-col gap-8">
              <div>
                <h2 className="tab-title">Spruce Loyalty Rewards</h2>
                <div className="loyalty-card">
                  <div className="loyalty-points">
                    <div className="loyalty-icon-ring">
                      <Star size={32} className="text-gold" />
                    </div>
                    <div>
                      <h3 className="points-number">{user?.loyaltyPoints || 0} Points</h3>
                      <p className="points-tier">{getLoyaltyTier(user?.loyaltyPoints || 0)} Tier</p>
                    </div>
                  </div>
                  <p className="loyalty-subtext">
                    Earn 1 point for every KSh 100 spent. Apply your points directly at checkout for instant savings on any order.
                  </p>
                </div>
              </div>

              {user?.id && (
                <div className="max-w-2xl">
                  <ReferralCard userId={user.id} userEmail={user.email || ''} />
                </div>
              )}
            </section>
          )}

          {/* ORDERS TAB */}
          {activeTab === 'orders' && (
            <section className="tab-section">
              <h2 className="tab-title">Order History</h2>

              {orders.length === 0 ? (
                <div className="empty-state-wrapper">
                  <p className="empty-state-text">You have not placed any orders yet.</p>
                  <Link href="/shop" className="browse-shop-btn">
                    BROWSE COLLECTION
                  </Link>
                </div>
              ) : (
                <div className="order-list">
                  {orders.map((order) => (
                    <div key={order.id} className="order-card">

                      <div className="order-header">
                        <div>
                          <p className="order-id">Order #{order.order_number}</p>
                          <p className="order-date">{new Date(order.created_at).toLocaleDateString()}</p>
                        </div>
                        <span className={`order-status ${order.status.toLowerCase()}`}>
                          {order.status}
                        </span>
                      </div>

                      <div className="order-details">
                        {order.order_items?.map((item: any) => (
                          <p key={item.id}>
                            {item.quantity}x {item.product_name} <span className="text-gray-500">({item.size})</span>
                          </p>
                        ))}
                      </div>

                      <div className="order-footer">
                        <p className="order-total">Total: KSh {order.total_amount}</p>
                        <button
                          onClick={() => handleBuyAgain(order)}
                          disabled={reorderLoading === order.id}
                          className="reorder-btn disabled:opacity-50"
                        >
                          {reorderLoading === order.id ? 'CHECKING STOCK...' : 'BUY AGAIN'}
                        </button>
                      </div>

                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

        </main>
      </div>
      <DashboardStyles />
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<div className="loading-state">Loading...</div>}>
      <AccountPageContent />
    </Suspense>
  );
}

// -------------------------
// STYLES COMPONENTS
// -------------------------
const AuthStyles = () => (
  <style>{`
    .auth-container {
      width: 100%;
      min-height: 80vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 4rem 2rem;
    }
    .auth-card {
      width: 100%;
      max-width: 28rem;
      border: 1px solid #2A2A2A;
      padding: 3rem 2.5rem;
      background-color: #141414;
      display: flex;
      flex-direction: column;
    }
    .auth-kicker {
      font-size: 0.6875rem;
      letter-spacing: 0.24em;
      text-transform: uppercase;
      color: #D4AF37;
      text-align: center;
      margin-bottom: 0.5rem;
      font-weight: 600;
    }
    .auth-title {
      font-size: 2rem;
      font-weight: 700;
      color: #ffffff;
      text-align: center;
      margin-bottom: 0.5rem;
    }
    .auth-subtitle {
      color: #9ca3af;
      text-align: center;
      margin-bottom: 2.5rem;
      font-size: 0.875rem;
    }
    .google-btn {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.75rem;
      background: #ffffff;
      color: #000000;
      border: none;
      padding: 0.875rem 1rem;
      font-size: 0.875rem;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.2s;
    }
    .google-btn:hover {
      background: #e5e7eb;
    }
    .google-icon {
      width: 1.25rem;
      height: 1.25rem;
      flex-shrink: 0;
    }
    .auth-divider {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 1rem;
      margin-top: 1.5rem;
      margin-bottom: 1.5rem;
    }
    .auth-divider span {
      color: #6b7280;
      font-size: 0.75rem;
      font-weight: 600;
    }
    .divider-line {
      flex-grow: 1;
      height: 1px;
      background-color: #2A2A2A;
    }
    .auth-form {
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
    }
    .form-group {
      display: flex;
      flex-direction: column;
    }
    .form-group label {
      font-size: 0.625rem;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: #9ca3af;
      margin-bottom: 0.5rem;
      font-weight: 600;
    }
    .form-group input {
      background: transparent;
      border: 1px solid #2A2A2A;
      padding: 1rem;
      color: #ffffff;
      transition: border-color 0.2s;
      width: 100%;
    }
    .form-group input:focus {
      outline: none;
      border-color: #D4AF37;
    }
    .error-text {
      color: #ef4444;
      font-size: 0.875rem;
      margin-bottom: 0.5rem;
      font-weight: 600;
    }
    .success-text {
      color: #D4AF37;
      font-size: 0.875rem;
      margin-bottom: 0.5rem;
      font-weight: 600;
    }
    .submit-btn {
      background: #D4AF37;
      color: #111111;
      border: none;
      padding: 1rem;
      font-weight: 700;
      letter-spacing: 0.06em;
      cursor: pointer;
      margin-top: 1rem;
      transition: background 0.2s;
    }
    .submit-btn:hover:not(:disabled) {
      background: #E5C158;
    }
    .submit-btn:disabled {
      opacity: 0.7;
      cursor: not-allowed;
    }
    .auth-toggle {
      margin-top: 2rem;
      text-align: center;
      font-size: 0.875rem;
      color: #9ca3af;
    }
    .auth-toggle button {
      background: none;
      border: none;
      color: #D4AF37;
      font-weight: 600;
      cursor: pointer;
      border-bottom: 1px solid #D4AF37;
      margin-left: 0.5rem;
      padding-bottom: 0.1rem;
    }
    .auth-helpers {
      display: block;
      width: 100%;
      margin-top: -0.5rem;
    }
    .remember-me {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      color: #9ca3af;
      font-size: 0.875rem;
      cursor: pointer;
      margin-bottom: 1rem;
    }
    .remember-me input[type="checkbox"] {
      width: 1rem;
      height: 1rem;
      accent-color: #D4AF37;
      cursor: pointer;
    }
  `}</style>
);

const DashboardStyles = () => (
  <style>{`
    .loading-state {
      min-height: 60vh;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #9ca3af;
    }
    .dashboard-container {
      width: 100%;
      max-width: 80rem;
      margin: 0 auto;
      padding: 4rem 2rem 8rem;
    }
    .dashboard-header {
      margin-bottom: 4rem;
      border-bottom: 1px solid #2A2A2A;
      padding-bottom: 2rem;
    }
    .dashboard-kicker {
      font-size: 0.6875rem;
      letter-spacing: 0.22em;
      text-transform: uppercase;
      color: #D4AF37;
      margin-bottom: 0.5rem;
      font-weight: 600;
    }
    .dashboard-title {
      font-size: 2.5rem;
      font-weight: 700;
      color: #ffffff;
    }
    .gold-text {
      color: #D4AF37;
    }
    .dashboard-layout {
      display: flex;
      flex-direction: column;
      gap: 4rem;
    }
    @media (min-width: 1024px) {
      .dashboard-layout {
        flex-direction: row;
        align-items: flex-start;
      }
    }
    .dashboard-sidebar {
      width: 100%;
    }
    @media (min-width: 1024px) {
      .dashboard-sidebar {
        width: 16rem;
        flex-shrink: 0;
      }
    }
    .dashboard-nav {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    .nav-item {
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 1rem;
      background: transparent;
      border: 1px solid transparent;
      color: #9ca3af;
      font-size: 1rem;
      cursor: pointer;
      transition: all 0.2s;
      text-align: left;
    }
    .nav-item:hover {
      color: #ffffff;
    }
    .nav-item.active {
      border-color: rgba(212, 175, 55, 0.45);
      border-left: 3px solid #D4AF37;
      color: #D4AF37;
      font-weight: 600;
      background: rgba(212, 175, 55, 0.06);
    }
    .logout-btn {
      margin-top: 2rem;
      color: #ef4444;
    }
    .logout-btn:hover {
      color: #f87171;
    }
    .dashboard-main {
      flex-grow: 1;
      width: 100%;
    }
    .tab-section {
      animation: fadeIn 0.3s ease;
    }
    @keyframes fadeIn {
      from {
        opacity: 0;
        transform: translateY(5px);
      }
      to {
        opacity: 1;
        transform: translateY(0);
      }
    }
    .tab-header-flex {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 2rem;
    }
    .tab-title {
      font-size: 1.5rem;
      font-weight: 600;
      color: #ffffff;
      margin-bottom: 1.5rem;
    }
    .mb-0 {
      margin-bottom: 0 !important;
    }
    .add-new-btn {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      background: transparent;
      border: 1px solid #D4AF37;
      color: #D4AF37;
      padding: 0.5rem 1rem;
      font-size: 0.75rem;
      font-weight: 700;
      letter-spacing: 0.06em;
      cursor: pointer;
      transition: all 0.2s;
    }
    .add-new-btn:hover {
      background: #D4AF37;
      color: #111111;
    }
    .profile-form {
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
      max-width: 40rem;
    }
    .form-row {
      display: flex;
      gap: 1.5rem;
      flex-direction: column;
    }
    @media (min-width: 768px) {
      .form-row {
        flex-direction: row;
      }
    }
    .form-group {
      display: flex;
      flex-direction: column;
      width: 100%;
    }
    .form-group label {
      font-size: 0.625rem;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: #9ca3af;
      margin-bottom: 0.5rem;
      font-weight: 600;
    }
    .form-group input {
      background: transparent;
      border: 1px solid #2A2A2A;
      padding: 1rem;
      color: #ffffff;
      transition: border-color 0.2s;
      width: 100%;
    }
    .form-group input:focus {
      outline: none;
      border-color: #D4AF37;
    }
    .disabled-input {
      opacity: 0.5;
      cursor: not-allowed;
      background: rgba(255,255,255,0.02) !important;
    }
    .checkbox-group {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      margin-top: 0.5rem;
    }
    .checkbox-group input[type="checkbox"] {
      width: 1.25rem;
      height: 1.25rem;
      accent-color: #D4AF37;
      cursor: pointer;
    }
    .checkbox-group label {
      color: #d1d5db;
      font-size: 0.875rem;
      cursor: pointer;
    }
    .form-actions {
      display: flex;
      align-items: center;
      gap: 1rem;
      margin-top: 1rem;
    }
    .save-btn {
      background: #D4AF37;
      color: #111111;
      border: 1px solid #D4AF37;
      padding: 1rem 2rem;
      font-weight: 700;
      font-size: 0.875rem;
      letter-spacing: 0.06em;
      cursor: pointer;
      transition: all 0.2s;
    }
    .save-btn:hover {
      background: #E5C158;
      border-color: #E5C158;
    }
    .cancel-btn {
      background: transparent;
      color: #9ca3af;
      border: none;
      padding: 1rem;
      font-weight: 600;
      font-size: 0.875rem;
      letter-spacing: 0.05em;
      cursor: pointer;
      transition: color 0.2s;
    }
    .cancel-btn:hover {
      color: #ffffff;
    }
    .address-form-wrapper {
      border: 1px solid #2A2A2A;
      padding: 2rem;
      background: rgba(255,255,255,0.01);
      margin-bottom: 2rem;
    }
    .form-subtitle {
      font-size: 1.125rem;
      font-weight: 600;
      color: #ffffff;
      margin-bottom: 1.5rem;
      border-bottom: 1px solid #2A2A2A;
      padding-bottom: 1rem;
    }
    .address-list {
      display: grid;
      grid-template-columns: 1fr;
      gap: 1.5rem;
    }
    @media (min-width: 768px) {
      .address-list {
        grid-template-columns: repeat(2, 1fr);
      }
    }
    .address-card {
      border: 1px solid #2A2A2A;
      padding: 1.5rem;
      background: #141414;
      display: flex;
      flex-direction: column;
    }
    .address-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 1rem;
    }
    .address-name {
      font-weight: 600;
      color: #ffffff;
      font-size: 1.125rem;
    }
    .default-badge {
      background: rgba(212, 175, 55, 0.15);
      border: 1px solid rgba(212, 175, 55, 0.4);
      color: #D4AF37;
      padding: 0.25rem 0.5rem;
      font-size: 0.625rem;
      font-weight: 700;
      letter-spacing: 0.1em;
    }
    .address-line {
      color: #9ca3af;
      font-size: 0.875rem;
      margin-bottom: 0.25rem;
    }
    .address-phone {
      color: #d1d5db;
      font-size: 0.875rem;
      margin-top: 1rem;
      padding-top: 1rem;
      border-top: 1px dashed #2A2A2A;
    }
    .address-actions {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 1.5rem;
      padding-top: 1rem;
      border-top: 1px solid #2A2A2A;
    }
    .action-link {
      background: transparent;
      border: none;
      color: #D4AF37;
      font-size: 0.875rem;
      font-weight: 600;
      cursor: pointer;
      padding: 0;
    }
    .action-link:hover {
      text-decoration: underline;
    }
    .action-icons {
      display: flex;
      gap: 1rem;
      margin-left: auto;
    }
    .icon-btn {
      background: transparent;
      border: none;
      color: #9ca3af;
      cursor: pointer;
      padding: 0.25rem;
      transition: color 0.2s;
    }
    .icon-btn:hover {
      color: #ffffff;
    }
    .delete-btn:hover {
      color: #ef4444;
    }
    .empty-state-text {
      color: #6b7280;
      font-size: 1rem;
    }
    .loyalty-card {
      border: 1px solid rgba(212, 175, 55, 0.45);
      padding: 2rem;
      background: linear-gradient(135deg, rgba(212, 175, 55, 0.09) 0%, rgba(20, 20, 20, 0.95) 100%);
      max-width: 42rem;
    }
    .loyalty-points {
      display: flex;
      align-items: center;
      gap: 1.5rem;
      margin-bottom: 1.25rem;
    }
    .loyalty-icon-ring {
      width: 4rem;
      height: 4rem;
      border: 1px solid rgba(212, 175, 55, 0.4);
      background: rgba(17, 17, 17, 0.65);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .text-gold {
      color: #D4AF37;
    }
    .points-number {
      font-size: 2rem;
      font-weight: 700;
      color: #ffffff;
    }
    .points-tier {
      color: #D4AF37;
      font-size: 0.875rem;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      font-weight: 700;
    }
    .loyalty-subtext {
      color: #d1d5db;
      font-size: 0.875rem;
      line-height: 1.6;
    }
    .empty-state-wrapper {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 1.5rem;
    }
    .browse-shop-btn {
      background: #D4AF37;
      color: #111111;
      text-decoration: none;
      padding: 1rem 2rem;
      font-weight: 700;
      font-size: 0.875rem;
      letter-spacing: 0.06em;
      transition: all 0.2s;
    }
    .browse-shop-btn:hover {
      background: #E5C158;
    }
    .order-list {
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
    }
    .order-card {
      border: 1px solid #2A2A2A;
      padding: 1.5rem;
      background: #141414;
    }
    .order-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 1px solid #2A2A2A;
      padding-bottom: 1rem;
      margin-bottom: 1rem;
    }
    .order-id {
      font-weight: 600;
      color: #ffffff;
    }
    .order-date {
      color: #6b7280;
      font-size: 0.875rem;
      margin-top: 0.25rem;
    }
    .order-status {
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      font-weight: 700;
      padding: 0.25rem 0.6rem;
    }
    .order-status.delivered {
      background: rgba(16, 185, 129, 0.15);
      color: #34d399;
    }
    .order-status.pending {
      background: rgba(212, 175, 55, 0.15);
      color: #D4AF37;
    }
    .order-details {
      color: #d1d5db;
      margin-bottom: 1.5rem;
      line-height: 1.8;
      font-size: 0.875rem;
    }
    .order-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .order-total {
      font-weight: 600;
      color: #ffffff;
    }
    .reorder-btn {
      border: 1px solid #D4AF37;
      background: transparent;
      color: #D4AF37;
      text-decoration: none;
      padding: 0.5rem 1.125rem;
      font-size: 0.75rem;
      font-weight: 700;
      letter-spacing: 0.05em;
      cursor: pointer;
      transition: all 0.2s;
    }
    .reorder-btn:hover {
      background: #D4AF37;
      color: #111111;
    }
    .pac-container {
      background-color: #1A1A1A !important;
      border: 1px solid #2A2A2A !important;
      color: white !important;
      font-family: inherit !important;
      z-index: 1000 !important;
    }
    .pac-item {
      color: #9ca3af !important;
      border-top: 1px solid #2A2A2A !important;
      padding: 10px !important;
      cursor: pointer;
    }
    .pac-item:hover {
      background-color: #2A2A2A !important;
    }
    .pac-item-query {
      color: white !important;
    }
  `}</style>
);