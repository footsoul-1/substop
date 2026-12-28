
"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Cycle, monthlyCost, Subscription } from "@/lib/types";
import {
  Bell,
  CalendarDays,
  Check,
  ChevronDown,
  CircleDollarSign,
  CreditCard,
  Loader2,
  LogOut,
  Menu,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
  CheckCheck,
  RefreshCw
} from "lucide-react";

const CURRENCIES = ["INR", "USD", "EUR", "GBP", "CAD", "AUD", "SGD"];

const CATEGORIES = [
  "Entertainment",
  "Music",
  "Productivity",
  "Cloud & software",
  "Shopping",
  "Fitness",
  "Education",
  "Other"
];

const today = new Date();

const dateAfter = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

const money = (amount: number, currency: string) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0
  }).format(amount);

const formatDate = (date: string) =>
  new Date(date + "T00:00:00").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });

type AppNotification = {
  id: string;
  title: string;
  message: string;
  reminder_days: number;
  renewal_date: string;
  is_read: boolean;
  created_at: string;
};

type Draft = {
  name: string;
  amount: string;
  currency: string;
  billing_cycle: Cycle;
  renewal_date: string;
  category: string;
  notes: string;
};

const emptyDraft = (): Draft => ({
  name: "",
  amount: "",
  currency: "INR",
  billing_cycle: "monthly",
  renewal_date: dateAfter(30),
  category: "Entertainment",
  notes: ""
});

export default function Home() {
  const [session, setSession] = useState<any>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [authBusy, setAuthBusy] = useState(false);

  const [items, setItems] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [markingRead, setMarkingRead] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft());
  const [saving, setSaving] = useState(false);

  const [aiText, setAiText] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiDraft, setAiDraft] = useState<any>(null);
  const [showAi, setShowAi] = useState(false);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, s) => setSession(s)
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session?.user?.id) {
      loadItems();
      loadNotifications();
    } else {
      setItems([]);
      setNotifications([]);
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user?.id]);

  async function loadItems() {
    if (!supabase) return;

    setLoading(true);
    setError("");

    const { data, error } = await supabase
      .from("subscriptions")
      .select("*")
      .order("renewal_date", { ascending: true });

    if (error) {
      setError(error.message);
    } else {
      setItems((data || []) as Subscription[]);
    }

    setLoading(false);
  }

  async function loadNotifications() {
    if (!supabase) return;

    setNotificationsLoading(true);

    const { data, error } = await supabase
      .from("notifications")
      .select(
        "id, title, message, reminder_days, renewal_date, is_read, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(30);

    if (error) {
      setError("Could not load notifications: " + error.message);
    } else {
      setNotifications((data || []) as AppNotification[]);
    }

    setNotificationsLoading(false);
  }

  async function markAsRead(id: string) {
    if (!supabase) return;

    setMarkingRead(id);

    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", id);

    if (error) {
      setError("Could not mark notification as read: " + error.message);
    } else {
      setNotifications(current =>
        current.map(notification =>
          notification.id === id
            ? { ...notification, is_read: true }
            : notification
        )
      );
    }

    setMarkingRead(null);
  }

  const unreadCount = notifications.filter(n => !n.is_read).length;

  async function authenticate(e: React.FormEvent) {
    e.preventDefault();

    if (!supabase) return;

    setAuthBusy(true);
    setError("");

    const result =
      authMode === "signup"
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password });

    if (result.error) {
      setError(result.error.message);
    } else if (authMode === "signup" && !result.data.session) {
      setError(
        "Check your email to confirm your account, then sign in."
      );
    }

    setAuthBusy(false);
  }

  async function saveSubscription(e: React.FormEvent) {
    e.preventDefault();

    if (!supabase || !session?.user) return;

    setSaving(true);
    setError("");

    const payload = {
      user_id: session.user.id,
      name: draft.name.trim(),
      amount: Number(draft.amount),
      currency: draft.currency,
      billing_cycle: draft.billing_cycle,
      renewal_date: draft.renewal_date,
      category: draft.category,
      notes: draft.notes.trim() || null
    };

    const result = editing
      ? await supabase
          .from("subscriptions")
          .update(payload)
          .eq("id", editing)
      : await supabase
          .from("subscriptions")
          .insert(payload);

    if (result.error) {
      setError(result.error.message);
    } else {
      setShowForm(false);
      setEditing(null);
      setDraft(emptyDraft());
      await loadItems();
    }

    setSaving(false);
  }

  function openEdit(s: Subscription) {
    setEditing(s.id);

    setDraft({
      name: s.name,
      amount: String(s.amount),
      currency: s.currency,
      billing_cycle: s.billing_cycle,
      renewal_date: s.renewal_date,
      category: s.category,
      notes: s.notes || ""
    });

    setShowForm(true);
    setMobileMenuOpen(false);
  }

  async function removeItem(id: string) {
    if (!supabase || !confirm("Delete this subscription?")) return;

    const { error } = await supabase
      .from("subscriptions")
      .delete()
      .eq("id", id);

    if (error) {
      setError(error.message);
    } else {
      setItems(v => v.filter(x => x.id !== id));
    }
  }

  async function parseWithAI() {
    setAiBusy(true);
    setError("");
    setAiDraft(null);

    try {
      const base =
        process.env.NEXT_PUBLIC_AI_API_URL || "http://localhost:8000";

      const response = await fetch(`${base}/parse-subscription`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ text: aiText })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "AI parsing failed");
      }

      setAiDraft(data);
    } catch (e: any) {
      setError(e.message || "Could not reach the AI service.");
    } finally {
      setAiBusy(false);
    }
  }

  function useAIDraft() {
    if (!aiDraft) return;

    setDraft({
      name: aiDraft.name || "",
      amount: String(aiDraft.amount ?? ""),
      currency: aiDraft.currency || "INR",
      billing_cycle: aiDraft.billing_cycle || "monthly",
      renewal_date: aiDraft.renewal_date || dateAfter(30),
      category: aiDraft.category || "Other",
      notes: aiDraft.notes || ""
    });

    setEditing(null);
    setShowForm(true);
    setShowAi(false);
    setAiDraft(null);
    setAiText("");
    setMobileMenuOpen(false);
  }

  async function handleSignOut() {
    if (!supabase) return;

    const { error } = await supabase.auth.signOut();

    if (error) {
      setError(error.message);
    }

    setMobileMenuOpen(false);
  }

  const filtered = useMemo(
    () =>
      items.filter(s =>
        `${s.name} ${s.category}`
          .toLowerCase()
          .includes(query.toLowerCase())
      ),
    [items, query]
  );

  const upcoming = items.filter(
    s =>
      s.renewal_date >= today.toISOString().slice(0, 10) &&
      s.renewal_date <= dateAfter(7)
  );

  const monthlyByCurrency = items.reduce((acc, s) => {
    acc[s.currency] = (acc[s.currency] || 0) + monthlyCost(s);
    return acc;
  }, {} as Record<string, number>);

  const currencyEntries = Object.entries(monthlyByCurrency);
  const totalCount = items.length;

  if (!supabase) {
    return (
      <main className="setup-screen">
        <div className="setup-card">
          <div className="logo-mark">S</div>
          <h1>Connect SubStop</h1>
          <p>
            Add your Supabase project URL and publishable/anon key to{" "}
            <code>.env.local</code>, then restart the dev server.
          </p>
          <p>
            Run the SQL in <code>supabase/schema.sql</code> in your
            Supabase SQL Editor first.
          </p>
        </div>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="auth-screen">
        <div className="auth-left">
          <div className="brand">
            <div className="logo-mark">S</div>
            <span>SubStop</span>
          </div>

          <div className="hero-copy">
            <span className="eyebrow">YOUR MONEY, LESS LEAKY</span>
            <h1>
              Subscriptions.
              <br />
              <em>Under control.</em>
            </h1>
            <p>
              One calm place to see what you pay, what renews next,
              and what you can finally cancel.
            </p>

            <div className="hero-stat">
              <div className="stat-icon">
                <CircleDollarSign size={19} />
              </div>
              <div>
                <strong>Clarity over chaos.</strong>
                <small>
                  Track every recurring charge in one view.
                </small>
              </div>
            </div>
          </div>

          <div className="auth-foot">
            SUBSTOP · SPEND WITH INTENTION
          </div>
        </div>

        <div className="auth-right">
          <form className="auth-card" onSubmit={authenticate}>
            <span className="eyebrow">WELCOME TO SUBSTOP</span>
            <h2>
              {authMode === "signin"
                ? "Good to see you."
                : "Create your account."}
            </h2>

            <p className="muted">
              Your subscriptions deserve a home.
            </p>

            <label>
              Email address
              <input
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </label>

            <label>
              Password
              <input
                type="password"
                minLength={6}
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="At least 6 characters"
              />
            </label>

            {error && <div className="error">{error}</div>}

            <button className="primary full" disabled={authBusy}>
              {authBusy ? (
                <Loader2 className="spin" size={17} />
              ) : null}
              {authMode === "signin" ? "Sign in" : "Create account"}
            </button>

            <p className="switch-auth">
              {authMode === "signin"
                ? "New to SubStop?"
                : "Already have an account?"}{" "}
              <button
                type="button"
                onClick={() => {
                  setAuthMode(
                    authMode === "signin" ? "signup" : "signin"
                  );
                  setError("");
                }}
              >
                {authMode === "signin"
                  ? "Create an account"
                  : "Sign in"}
              </button>
            </p>
          </form>
        </div>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <aside className={`sidebar ${mobileMenuOpen ? "mobile-open" : ""}`}>
        <div className="sidebar-header">
          <div className="brand">
            <div className="logo-mark">S</div>
            <span>SubStop</span>
          </div>

          <button
            className="mobile-menu-button"
            onClick={() => setMobileMenuOpen(v => !v)}
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        <div className="side-label">WORKSPACE</div>

        <div className="side-link active">
          <CreditCard size={17} /> My subscriptions
        </div>

        <div
          className="side-link"
          onClick={() => {
            setShowAi(true);
            setMobileMenuOpen(false);
          }}
        >
          <Sparkles size={17} /> Smart add
          <span className="new-tag">AI</span>
        </div>

        <div className="sidebar-bottom">
          <div className="user-chip">
            <div className="avatar">
              {session.user.email?.[0]?.toUpperCase()}
            </div>
            <div className="user-info">
              <b>{session.user.email?.split("@")[0]}</b>
              <small>{session.user.email}</small>
            </div>
          </div>

          <button className="logout" onClick={handleSignOut}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>

      <section className="main-panel">
        <header className="topbar">
          <div>
            <span className="eyebrow">
              YOUR FINANCIAL DASHBOARD
            </span>
            <h1>
              Good{" "}
              {new Date().getHours() < 12
                ? "morning"
                : new Date().getHours() < 18
                  ? "afternoon"
                  : "evening"}
              .
            </h1>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ position: "relative" }}>
              <button
                type="button"
                onClick={() => {
                  const opening = !notificationsOpen;
                  setNotificationsOpen(opening);
                  if (opening) loadNotifications();
                }}
                aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
                style={{
                  position: "relative",
                  width: 42,
                  height: 42,
                  display: "grid",
                  placeItems: "center",
                  border: "1px solid var(--line)",
                  borderRadius: 10,
                  background: notificationsOpen ? "var(--mint)" : "white",
                  color: "var(--green)"
                }}
              >
                <Bell size={19} />
                {unreadCount > 0 && (
                  <span
                    style={{
                      position: "absolute",
                      top: -6,
                      right: -6,
                      minWidth: 19,
                      height: 19,
                      padding: "0 5px",
                      borderRadius: 20,
                      background: "#c84b3d",
                      color: "white",
                      fontSize: 10,
                      fontWeight: 700,
                      display: "grid",
                      placeItems: "center",
                      border: "2px solid white"
                    }}
                  >
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div
                  style={{
                    position: "absolute",
                    top: 52,
                    right: 0,
                    width: "min(370px, calc(100vw - 35px))",
                    background: "white",
                    border: "1px solid var(--line)",
                    borderRadius: 13,
                    boxShadow: "0 15px 45px rgba(24,45,34,.14)",
                    zIndex: 20,
                    overflow: "hidden"
                  }}
                >
                  <div
                    style={{
                      padding: "16px",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      borderBottom: "1px solid var(--line)"
                    }}
                  >
                    <div>
                      <strong style={{ fontFamily: "Manrope", fontSize: 15 }}>
                        Notifications
                      </strong>
                      <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 3 }}>
                        {unreadCount} unread
                      </div>
                    </div>

                    <div style={{ display: "flex", gap: 5 }}>
                      <button
                        type="button"
                        onClick={loadNotifications}
                        title="Refresh notifications"
                        aria-label="Refresh notifications"
                        style={{
                          border: 0,
                          background: "transparent",
                          color: "var(--muted)",
                          padding: 6
                        }}
                      >
                        <RefreshCw size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setNotificationsOpen(false)}
                        title="Close notifications"
                        aria-label="Close notifications"
                        style={{
                          border: 0,
                          background: "transparent",
                          color: "var(--muted)",
                          padding: 6
                        }}
                      >
                        <X size={17} />
                      </button>
                    </div>
                  </div>

                  <div style={{ maxHeight: 390, overflowY: "auto" }}>
                    {notificationsLoading ? (
                      <div
                        style={{
                          padding: 30,
                          textAlign: "center",
                          color: "var(--muted)"
                        }}
                      >
                        <Loader2 className="spin" size={22} />
                        <p style={{ fontSize: 12 }}>Loading notifications...</p>
                      </div>
                    ) : notifications.length === 0 ? (
                      <div
                        style={{
                          padding: "32px 20px",
                          textAlign: "center",
                          color: "var(--muted)"
                        }}
                      >
                        <Bell size={25} />
                        <p style={{ fontWeight: 700, color: "var(--ink)", marginBottom: 5 }}>
                          You're all caught up!
                        </p>
                        <span style={{ fontSize: 11 }}>
                          Your renewal reminders will appear here.
                        </span>
                      </div>
                    ) : (
                      notifications.map(notification => (
                        <div
                          key={notification.id}
                          style={{
                            padding: 15,
                            borderBottom: "1px solid var(--line)",
                            background: notification.is_read ? "white" : "#f4f9f5"
                          }}
                        >
                          <div style={{ display: "flex", gap: 10 }}>
                            <div
                              style={{
                                width: 32,
                                height: 32,
                                borderRadius: 9,
                                background: "#eaf4ee",
                                color: "var(--green)",
                                display: "grid",
                                placeItems: "center",
                                flexShrink: 0
                              }}
                            >
                              <CalendarDays size={16} />
                            </div>

                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "flex-start",
                                  justifyContent: "space-between",
                                  gap: 8
                                }}
                              >
                                <strong style={{ fontSize: 12, color: "var(--ink)" }}>
                                  {notification.title}
                                </strong>

                                {!notification.is_read && (
                                  <span
                                    style={{
                                      width: 7,
                                      height: 7,
                                      borderRadius: "50%",
                                      background: "var(--green)",
                                      flexShrink: 0,
                                      marginTop: 4
                                    }}
                                  />
                                )}
                              </div>

                              <p
                                style={{
                                  fontSize: 11,
                                  color: "var(--muted)",
                                  lineHeight: 1.5,
                                  margin: "5px 0"
                                }}
                              >
                                {notification.message}
                              </p>

                              <div
                                style={{
                                  fontSize: 10,
                                  color: "#94a098"
                                }}
                              >
                                {notification.reminder_days}-day reminder
                                {" · "}
                                Renewal: {formatDate(notification.renewal_date)}
                              </div>

                              {!notification.is_read && (
                                <button
                                  type="button"
                                  disabled={markingRead === notification.id}
                                  onClick={() => markAsRead(notification.id)}
                                  style={{
                                    marginTop: 9,
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 5,
                                    border: 0,
                                    background: "transparent",
                                    color: "var(--green)",
                                    fontSize: 11,
                                    fontWeight: 700,
                                    padding: 0,
                                    cursor: "pointer"
                                  }}
                                >
                                  {markingRead === notification.id ? (
                                    <Loader2 className="spin" size={13} />
                                  ) : (
                                    <CheckCheck size={13} />
                                  )}
                                  Mark as read
                                </button>
                              )}

                              {notification.is_read && (
                                <span
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: 4,
                                    marginTop: 8,
                                    fontSize: 10,
                                    color: "#84928a"
                                  }}
                                >
                                  <Check size={12} /> Read
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div
                    style={{
                      padding: "10px 15px",
                      background: "#fbfcfb",
                      fontSize: 10,
                      color: "var(--muted)"
                    }}
                  >
                    Showing your latest 30 notifications.
                  </div>
                </div>
              )}
            </div>

            <button
              className="primary"
              onClick={() => {
                setDraft(emptyDraft());
                setEditing(null);
                setShowForm(true);
              }}
            >
              <Plus size={17} /> Add subscription
            </button>
          </div>
        </header>

        <div className="content">
          {error && (
            <div className="error banner">
              {error}
              <button onClick={() => setError("")}>
                <X size={15} />
              </button>
            </div>
          )}

          <div
            className="stats-grid"
            style={{
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))"
            }}
          >
            <div className="stat-card">
              <div className="stat-top">
                <span>MONTHLY COMMITMENT</span>
                <div className="stat-icon">
                  <CircleDollarSign size={18} />
                </div>
              </div>
              <div className="stat-value">
                {currencyEntries.length
                  ? currencyEntries
                      .map(([c, v]) => money(v, c))
                      .join(" · ")
                  : money(0, "INR")}
              </div>
              <p>Estimated monthly recurring spend</p>
            </div>

            <div className="stat-card">
              <div className="stat-top">
                <span>ACTIVE SUBSCRIPTIONS</span>
                <div className="stat-icon lilac">
                  <CreditCard size={18} />
                </div>
              </div>
              <div className="stat-value">
                {totalCount.toString().padStart(2, "0")}
              </div>
              <p>Services you’re tracking</p>
            </div>
          </div>

          <div className="section-heading">
            <div>
              <span className="eyebrow">
                STAY AHEAD OF THE CHARGE
              </span>
              <h2>Upcoming renewals</h2>
            </div>
            <span className="subtle">
              {upcoming.length} in the next 7 days
            </span>
          </div>

          {upcoming.length ? (
            <div className="upcoming-row">
              {upcoming.slice(0, 4).map(s => (
                <div className="upcoming-card" key={s.id}>
                  <div className="service-avatar">
                    {s.name.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="upcoming-info">
                    <b>{s.name}</b>
                    <small>{formatDate(s.renewal_date)}</small>
                  </div>
                  <strong>{money(s.amount, s.currency)}</strong>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-upcoming">
              <CalendarDays size={18} />
              <span>
                No renewals in the next 7 days. Enjoy the breathing room.
              </span>
            </div>
          )}

          <div className="list-heading">
            <div>
              <span className="eyebrow">YOUR RECURRING SPEND</span>
              <h2>
                All subscriptions{" "}
                <span className="count-pill">{totalCount}</span>
              </h2>
            </div>

            <div className="search-box">
              <Search size={16} />
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search subscriptions"
              />
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>SERVICE</th>
                  <th>CATEGORY</th>
                  <th>PRICE</th>
                  <th>BILLING</th>
                  <th>NEXT RENEWAL</th>
                  <th></th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="empty-cell">
                      <Loader2 className="spin" size={20} />
                      Loading your subscriptions…
                    </td>
                  </tr>
                ) : filtered.length ? (
                  filtered.map(s => (
                    <tr key={s.id}>
                      <td>
                        <div className="service-cell">
                          <div className="service-avatar">
                            {s.name.slice(0, 1).toUpperCase()}
                          </div>
                          <div>
                            <b>{s.name}</b>
                            <small>
                              {s.notes || "Recurring subscription"}
                            </small>
                          </div>
                        </div>
                      </td>

                      <td>
                        <span className="category-pill">
                          {s.category}
                        </span>
                      </td>

                      <td>
                        <b>{money(s.amount, s.currency)}</b>
                      </td>

                      <td className="capitalize">
                        {s.billing_cycle}
                      </td>

                      <td>
                        <span className="date-cell">
                          {formatDate(s.renewal_date)}
                        </span>
                      </td>

                      <td>
                        <div className="actions">
                          <button
                            title="Edit"
                            onClick={() => openEdit(s)}
                          >
                            <ChevronDown size={15} />
                          </button>
                          <button
                            title="Delete"
                            onClick={() => removeItem(s.id)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="empty-cell">
                      <CreditCard size={24} />
                      <b>
                        {query
                          ? "No matches found"
                          : "Your subscription list is empty"}
                      </b>
                      <span>
                        {query
                          ? "Try a different search."
                          : "Add your first recurring payment to get started."}
                      </span>
                      {!query && (
                        <button
                          className="text-button"
                          onClick={() => setShowForm(true)}
                        >
                          Add your first subscription{" "}
                          <Plus size={14} />
                        </button>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="bottom-note">
            <Check size={15} />
            Your data is private to your account and stored securely in Supabase.
          </div>
        </div>
      </section>

      {showForm && (
        <div
          className="modal-backdrop"
          onMouseDown={e => {
            if (e.target === e.currentTarget) {
              setShowForm(false);
            }
          }}
        >
          <form className="modal" onSubmit={saveSubscription}>
            <div className="modal-head">
              <div>
                <span className="eyebrow">
                  {editing ? "UPDATE DETAILS" : "ADD TO YOUR LIST"}
                </span>
                <h2>
                  {editing ? "Edit subscription" : "New subscription"}
                </h2>
              </div>

              <button
                type="button"
                className="icon-button"
                onClick={() => setShowForm(false)}
              >
                <X size={19} />
              </button>
            </div>

            <label>
              Service name
              <input
                required
                autoFocus
                value={draft.name}
                onChange={e =>
                  setDraft({ ...draft, name: e.target.value })
                }
                placeholder="e.g. Netflix"
              />
            </label>

            <div className="form-grid">
              <label>
                Price
                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={draft.amount}
                  onChange={e =>
                    setDraft({ ...draft, amount: e.target.value })
                  }
                  placeholder="499"
                />
              </label>

              <label>
                Currency
                <select
                  value={draft.currency}
                  onChange={e =>
                    setDraft({ ...draft, currency: e.target.value })
                  }
                >
                  {CURRENCIES.map(c => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="form-grid">
              <label>
                Billing cycle
                <select
                  value={draft.billing_cycle}
                  onChange={e =>
                    setDraft({
                      ...draft,
                      billing_cycle: e.target.value as Cycle
                    })
                  }
                >
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                  <option value="quarterly">Quarterly</option>
                  <option value="yearly">Yearly</option>
                </select>
              </label>

              <label>
                Next renewal
                <input
                  required
                  type="date"
                  value={draft.renewal_date}
                  onChange={e =>
                    setDraft({
                      ...draft,
                      renewal_date: e.target.value
                    })
                  }
                />
              </label>
            </div>

            <label>
              Category
              <select
                value={draft.category}
                onChange={e =>
                  setDraft({ ...draft, category: e.target.value })
                }
              >
                {CATEGORIES.map(c => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>

            <label>
              Notes <span className="optional">(optional)</span>
              <textarea
                rows={2}
                value={draft.notes}
                onChange={e =>
                  setDraft({ ...draft, notes: e.target.value })
                }
                placeholder="Anything you want to remember…"
              />
            </label>

            <div className="modal-actions">
              <button
                type="button"
                className="secondary"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>

              <button className="primary" disabled={saving}>
                {saving ? (
                  <Loader2 className="spin" size={16} />
                ) : (
                  <Check size={16} />
                )}
                {editing ? "Save changes" : "Add subscription"}
              </button>
            </div>
          </form>
        </div>
      )}

      {showAi && (
        <div
          className="modal-backdrop"
          onMouseDown={e => {
            if (e.target === e.currentTarget) {
              setShowAi(false);
            }
          }}
        >
          <div className="modal">
            <div className="modal-head">
              <div>
                <span className="eyebrow">
                  SMART ADD · OPTIONAL AI
                </span>
                <h2>Turn text into a subscription</h2>
              </div>

              <button
                type="button"
                className="icon-button"
                onClick={() => setShowAi(false)}
              >
                <X size={19} />
              </button>
            </div>

            <p className="muted">
              Paste a renewal email or a note. SubStop will extract a
              draft for you to review. Don’t paste passwords, full card
              numbers, or sensitive account details.
            </p>

            <label>
              Paste text
              <textarea
                rows={5}
                value={aiText}
                onChange={e => setAiText(e.target.value)}
                placeholder="Your Spotify Premium plan renews on 12 Jan 2027 for ₹119 per month…"
              />
            </label>

            <button
              className="primary full"
              disabled={aiBusy || !aiText.trim()}
              onClick={parseWithAI}
            >
              {aiBusy ? (
                <Loader2 className="spin" size={16} />
              ) : (
                <Sparkles size={16} />
              )}
              Extract details
            </button>

            {aiDraft && (
              <div className="ai-result">
                <div className="ai-success">
                  <Check size={16} />
                  Draft extracted — please verify it.
                </div>

                <b>{aiDraft.name}</b>
                <span>
                  {aiDraft.amount} {aiDraft.currency} ·{" "}
                  {aiDraft.billing_cycle} · {aiDraft.renewal_date}
                </span>

                <button
                  className="primary full"
                  onClick={useAIDraft}
                >
                  Review and add <ChevronDown size={15} />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
