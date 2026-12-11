import { useEffect, useState } from 'react';
import Icon from '../common/Icon';
import { cmsApi } from '../../services/cmsApi';

export const PENDING_DONATION_KEY = 'vyoma_usa_pending_paypal_donation_v1';

export default function PayPalDonateBox({ selectedAmount, initialNote = '', fallbackUrl }) {
  const [config, setConfig] = useState({ loading: true, enabled: false, currency: 'USD', mode: 'live' });
  const [amount, setAmount] = useState(() => String(selectedAmount || 100));
  const [donorName, setDonorName] = useState('');
  const [donorEmail, setDonorEmail] = useState('');
  const [note, setNote] = useState(() => initialNote || '');
  const [error, setError] = useState('');
  const [busyMode, setBusyMode] = useState(''); // '' | 'LOGIN' | 'BILLING'

  // Sync preset pill selection into amount input
  useEffect(() => {
    if (selectedAmount) {
      setAmount(String(selectedAmount));
    }
  }, [selectedAmount]);

  // Fetch public PayPal config from backend
  useEffect(() => {
    let active = true;
    cmsApi
      .getDonationConfig()
      .then((res) => {
        if (!active) return;
        setConfig({
          loading: false,
          enabled: Boolean(res.enabled),
          currency: res.currency || 'USD',
          mode: res.mode || 'live',
        });
      })
      .catch(() => {
        if (active) setConfig({ loading: false, enabled: false, currency: 'USD', mode: 'live' });
      });
    return () => {
      active = false;
    };
  }, []);

  const startCheckout = async (landingPage) => {
    const num = Number(amount);
    if (!Number.isFinite(num) || num < 1 || num > 100000) {
      setError('Please enter a valid donation amount ($1 – $100,000).');
      return;
    }
    if (!donorName.trim()) {
      setError('Please enter your full name for the official 501(c)(3) tax receipt.');
      return;
    }
    if (!donorEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(donorEmail.trim())) {
      setError('Please enter a valid email address to receive your PDF tax receipt.');
      return;
    }

    setBusyMode(landingPage);
    setError('');
    try {
      const origin = window.location.origin;
      const returnUrl = `${origin}/donate?paypal_return=1`;
      const cancelUrl = `${origin}/donate?paypal_cancel=1`;

      const res = await cmsApi.createPayPalOrder({
        amount: num,
        currency: config.currency,
        donorName: donorName.trim(),
        note: note.trim(),
        returnUrl,
        cancelUrl,
        landingPage,
      });

      if (!res?.approveUrl) {
        throw new Error('PayPal checkout link could not be generated. Please try again.');
      }

      try {
        window.sessionStorage.setItem(
          PENDING_DONATION_KEY,
          JSON.stringify({
            orderId: res.orderId,
            donorName: donorName.trim(),
            donorEmail: donorEmail.trim(),
            note: note.trim(),
            amount: num,
            currency: config.currency,
          })
        );
      } catch {
        // ignore storage errors
      }

      window.location.href = res.approveUrl;
    } catch (err) {
      setError(err?.message || 'Unable to start PayPal checkout. Please try again.');
      setBusyMode('');
    }
  };

  const handleCheckout = (e) => {
    e.preventDefault();
    startCheckout('LOGIN');
  };

  // Fallback to hosted PayPal link if REST API keys aren't configured
  if (!config.loading && !config.enabled) {
    const safeAmt = Number(amount) > 0 ? Number(amount) : 100;
    const sep = String(fallbackUrl || '').includes('?') ? '&' : '?';
    const prefilledFallback = fallbackUrl
      ? `${fallbackUrl}${sep}amount=${encodeURIComponent(safeAmt)}&currency_code=${encodeURIComponent(config.currency || 'USD')}`
      : fallbackUrl;
    return (
      <>
        <a
          href={prefilledFallback}
          target="_blank"
          rel="noopener noreferrer"
          className="dn-cta-btn"
        >
          <span>Donate ${safeAmt.toLocaleString('en-US')} via PayPal</span>
          <Icon name="external" size={15} />
        </a>
        <p className="dn-fine">
          Accepts PayPal, Debit &amp; Credit Cards on PayPal’s secure checkout.
        </p>
      </>
    );
  }

  const displayAmt = Number(amount) > 0 ? `$${Number(amount).toLocaleString('en-US')}` : '';

  return (
    <form className="vy-pp-box" onSubmit={handleCheckout} noValidate>
      {config.mode === 'sandbox' && config.enabled && (
        <div className="vy-pp-sandbox-pill">PayPal Sandbox Test Mode Active</div>
      )}

      <div className="vy-pp-grid">
        <label className="vy-pp-field vy-pp-field--amt">
          <span>Amount ({config.currency}) *</span>
          <div className="vy-pp-amt-wrap">
            <i>$</i>
            <input
              type="number"
              min="1"
              step="1"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="100"
              required
            />
          </div>
        </label>

        <label className="vy-pp-field">
          <span>Full Name (for Tax Receipt) *</span>
          <input
            type="text"
            autoComplete="name"
            value={donorName}
            onChange={(e) => setDonorName(e.target.value)}
            placeholder="Your full name"
            required
          />
        </label>

        <label className="vy-pp-field vy-pp-field--full">
          <span>Email Address (PDF Receipt Sent Here) *</span>
          <input
            type="email"
            autoComplete="email"
            value={donorEmail}
            onChange={(e) => setDonorEmail(e.target.value)}
            placeholder="you@example.com"
            required
          />
        </label>

        <label className="vy-pp-field vy-pp-field--full">
          <span>Dedication / Note (Optional)</span>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="In honor of / Sanskrit youth camps…"
          />
        </label>
      </div>

      {error && (
        <div className="vy-pp-error" role="alert">
          {error}
        </div>
      )}

      <div style={{ display: 'grid', gap: '0.55rem' }}>
        <button
          type="submit"
          className="dn-cta-btn"
          disabled={Boolean(busyMode) || config.loading}
        >
          <Icon name="heart" size={16} />
          <span>
            {busyMode === 'LOGIN'
              ? 'Opening PayPal…'
              : `Donate ${displayAmt} with PayPal`}
          </span>
        </button>

        <button
          type="button"
          className="dn-cta-btn dn-cta-btn--card"
          disabled={Boolean(busyMode) || config.loading}
          onClick={() => startCheckout('BILLING')}
        >
          <Icon name="shield" size={16} />
          <span>
            {busyMode === 'BILLING'
              ? 'Opening Card Checkout…'
              : `Debit / Credit Card (${displayAmt || 'Card'})`}
          </span>
        </button>
      </div>

      <p className="dn-fine">
        Choose <strong>PayPal</strong> to sign in with your PayPal account, or <strong>Debit / Credit Card</strong> for Visa, Mastercard, Amex &amp; Discover (no PayPal account needed). You’ll return here automatically for your instant 501(c)(3) PDF receipt.
      </p>
    </form>
  );
}
