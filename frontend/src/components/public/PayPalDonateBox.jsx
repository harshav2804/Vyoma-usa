import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from '../common/Icon';
import Logo from '../common/Logo';
import { Magnet, SpotlightCard } from '../common/MotionBits';
import { useSiteContent } from '../../context/SiteContentContext';
import { cmsApi } from '../../services/cmsApi';
import '../../styles/checkout-modal.css';

export const PENDING_DONATION_KEY = 'vyoma_usa_pending_paypal_donation_v1';
const PAYPAL_QR_URL = 'https://www.paypal.com/donate/?hosted_button_id=L2TQMDR49QGXU&source=qr';
const PAYPAL_QR_IMG = '/assets/images/vyoma-paypal-qr.png';

// Singleton PayPal JS SDK loader (buttons + embedded card-fields)
let sdkLoaderPromise = null;
let loadedClientKey = '';

function loadPayPalSdk(clientId, currency = 'USD') {
  const key = `${clientId}:${currency}`;
  if (typeof window !== 'undefined' && window.paypal && loadedClientKey === key) {
    return Promise.resolve(window.paypal);
  }
  if (sdkLoaderPromise && loadedClientKey === key) {
    return sdkLoaderPromise;
  }
  loadedClientKey = key;
  sdkLoaderPromise = new Promise((resolve, reject) => {
    const existing = document.getElementById('vyoma-paypal-sdk');
    if (existing) existing.remove();
    const script = document.createElement('script');
    script.id = 'vyoma-paypal-sdk';
    script.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(
      clientId
    )}&currency=${encodeURIComponent(currency)}&components=card-fields&intent=capture&disable-funding=paylater,venmo`;
    script.async = true;
    script.onload = () => {
      if (window.paypal) resolve(window.paypal);
      else reject(new Error('PayPal SDK loaded but window.paypal is unavailable.'));
    };
    script.onerror = () => reject(new Error('Could not load PayPal secure checkout SDK.'));
    document.head.appendChild(script);
  });
  return sdkLoaderPromise;
}

/* Crisp, dedicated centered payment icons for the Checkout Modal */
function PaymentOptionIcon({ id }) {
  if (id === 'card') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="5" width="20" height="14" rx="2.5" />
        <line x1="2" y1="10" x2="22" y2="10" />
        <line x1="6" y1="15" x2="10" y2="15" />
      </svg>
    );
  }
  if (id === 'paypal') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M7 20l2-14h6.5a4 4 0 0 1 0 8H11l-1 6H7z" />
        <path d="M11 10h4.5a3.5 3.5 0 0 1 0 7H10.5" />
      </svg>
    );
  }
  if (id === 'zelle') {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 10h18" />
        <path d="M5 10v8M9 10v8M15 10v8M19 10v8" />
        <path d="M2 18h20" />
        <path d="M12 3l10 5H2l10-5z" />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20h2" />
    </svg>
  );
}

/* -------------------- Razorpay-Style Vyoma Royal Blue Checkout Modal -------------------- */
function VyomaCheckoutModal({ config, donor, org, onClose, onSuccess }) {
  const [payTab, setPayTab] = useState('paypal'); // 'paypal' | 'card'
  const [sdkReady, setSdkReady] = useState(false);
  const [cardReady, setCardReady] = useState(false);
  const [cardEligible, setCardEligible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [copiedZelle, setCopiedZelle] = useState(false);
  const [postalCode, setPostalCode] = useState('');

  const cardNameRef = useRef(null);
  const cardNumberRef = useRef(null);
  const cardExpiryRef = useRef(null);
  const cardCvvRef = useRef(null);
  const cardFieldsRef = useRef(null);

  const donorRef = useRef(donor);
  donorRef.current = donor;
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  useEffect(() => {
    document.documentElement.classList.add('no-scroll');
    document.body.classList.add('no-scroll');
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    // Reset submitting state if user returns from PayPal via browser Back button (bfcache)
    const resetStuckState = () => {
      setSubmitting(false);
    };
    const onVisChange = () => {
      if (document.visibilityState === 'visible') setSubmitting(false);
    };
    document.addEventListener('keydown', onKey);
    window.addEventListener('pageshow', resetStuckState);
    window.addEventListener('focus', resetStuckState);
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      document.documentElement.classList.remove('no-scroll');
      document.body.classList.remove('no-scroll');
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('pageshow', resetStuckState);
      window.removeEventListener('focus', resetStuckState);
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, [onClose]);

  // Mount PayPal Embedded CardFields ONLY when the Card tab is visible (avoids display:none 0x0 iframe hangs)
  useEffect(() => {
    if (payTab !== 'card' || !config.enabled || !config.clientId) return undefined;
    let cancelled = false;
    let cfInstance = null;
    setCardReady(false);

    // Watchdog: never hang indefinitely if PayPal SDK is slow or blocked
    const sdkTimer = setTimeout(() => {
      if (!cancelled) {
        setSdkReady(true);
        setCardReady(true);
      }
    }, 6000);

    loadPayPalSdk(config.clientId, config.currency)
      .then((paypal) => {
        if (cancelled) return;
        setSdkReady(true);

        const sharedCreateOrder = async () => {
          const d = donorRef.current;
          setError('');
          const origin = window.location.origin;
          const res = await cmsApi.createPayPalOrder({
            amount: d.amount,
            currency: config.currency || 'USD',
            donorName: d.donorName,
            note: d.note,
            returnUrl: `${origin}/donate?paypal_return=1`,
            cancelUrl: `${origin}/donate?paypal_cancel=1`,
            landingPage: 'LOGIN',
          });
          if (!res?.orderId) throw new Error('Could not create secure payment order.');
          return res.orderId;
        };

        const sharedOnApprove = async (data) => {
          const d = donorRef.current;
          setSubmitting(true);
          setError('');
          try {
            const res = await cmsApi.capturePayPalOrder({
              orderId: data.orderID,
              donorName: d.donorName,
              donorEmail: d.donorEmail,
              donorPhone: d.donorPhone || '',
              donorAddress: d.donorAddress || '',
              note: d.note,
              amount: d.amount,
            });
            if (res?.donation && typeof onSuccessRef.current === 'function') {
              onSuccessRef.current(res.donation);
            } else {
              setSubmitting(false);
            }
          } catch (err) {
            setError(err?.message || 'Payment capture failed. Please try again.');
            setSubmitting(false);
          }
        };

        if (paypal.CardFields && cardNumberRef.current && cardExpiryRef.current && cardCvvRef.current) {
          cfInstance = paypal.CardFields({
            createOrder: sharedCreateOrder,
            onApprove: sharedOnApprove,
            onError: (err) => {
              setSubmitting(false);
              setError(err?.message || 'Card could not be authorized. Please check your card details.');
            },
            style: {
              input: {
                'font-size': '15px',
                'font-family': 'Georgia, serif',
                color: '#0b2540',
                padding: '10px 12px',
              },
              ':focus': {
                color: '#0756A6',
              },
              '.invalid': {
                color: '#b91c1c',
              },
            },
          });

          if (cfInstance.isEligible()) {
            setCardEligible(true);
            cardFieldsRef.current = cfInstance;

            const renders = [];
            if (cardNameRef.current) {
              cardNameRef.current.innerHTML = '';
              renders.push(cfInstance.NameField({ placeholder: 'Name on card' }).render(cardNameRef.current).catch(() => {}));
            }
            cardNumberRef.current.innerHTML = '';
            renders.push(cfInstance.NumberField({ placeholder: '1234 5678 9012 3456' }).render(cardNumberRef.current).catch(() => {}));

            cardExpiryRef.current.innerHTML = '';
            renders.push(cfInstance.ExpiryField({ placeholder: 'MM / YY' }).render(cardExpiryRef.current).catch(() => {}));

            cardCvvRef.current.innerHTML = '';
            renders.push(cfInstance.CVVField({ placeholder: 'CVV' }).render(cardCvvRef.current).catch(() => {}));

            Promise.all(renders).finally(() => {
              clearTimeout(sdkTimer);
              if (!cancelled) setCardReady(true);
            });
          } else {
            clearTimeout(sdkTimer);
            setCardEligible(false);
            setCardReady(true);
          }
        } else {
          clearTimeout(sdkTimer);
          setCardEligible(false);
          setCardReady(true);
        }
      })
      .catch((err) => {
        clearTimeout(sdkTimer);
        if (!cancelled) {
          setSdkReady(true);
          setCardReady(true);
          setCardEligible(false);
          setError(err?.message || 'Could not initialize secure card form.');
        }
      });

    return () => {
      cancelled = true;
      clearTimeout(sdkTimer);
      cardFieldsRef.current = null;
      try {
        if (cfInstance && typeof cfInstance.close === 'function') cfInstance.close().catch(() => {});
      } catch {
        // ignore
      }
    };
  }, [payTab, config.enabled, config.clientId, config.currency]);

  const handleCardSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    const cf = cardFieldsRef.current;
    if (!cf) {
      setError('Secure card fields are not ready. Try the PayPal Account tab or refresh the page.');
      return;
    }

    setError('');
    try {
      if (typeof cf.getState === 'function') {
        const state = await cf.getState();
        if (!state?.isFormValid) {
          setError('Please enter a valid Card Number, Expiry (MM/YY), and CVV before paying.');
          return;
        }
      }
    } catch {
      // proceed to submit if getState unavailable
    }

    setSubmitting(true);
    const submitGuard = setTimeout(() => {
      setSubmitting(false);
    }, 18000);

    try {
      const cleanZip = postalCode.trim();
      await cf.submit(
        cleanZip
          ? {
              billingAddress: {
                countryCode: 'US',
                postalCode: cleanZip,
              },
            }
          : undefined
      );
    } catch (err) {
      clearTimeout(submitGuard);
      setSubmitting(false);
      setError(err?.message || 'Please check your card number, expiry date, CVV, and ZIP code.');
    }
  };

  const handleHostedPayPalCheckout = async (landingPage = 'LOGIN') => {
    if (submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const origin = window.location.origin;
      const res = await cmsApi.createPayPalOrder({
        amount: donor.amount,
        currency: config.currency || 'USD',
        donorName: donor.donorName,
        note: donor.note,
        returnUrl: `${origin}/donate?paypal_return=1`,
        cancelUrl: `${origin}/donate?paypal_cancel=1`,
        landingPage,
      });
      if (!res?.approveUrl) throw new Error('Could not open PayPal checkout.');
      try {
        window.sessionStorage.setItem(
          PENDING_DONATION_KEY,
          JSON.stringify({
            orderId: res.orderId,
            donorName: donor.donorName,
            donorEmail: donor.donorEmail,
            donorPhone: donor.donorPhone || '',
            donorAddress: donor.donorAddress || '',
            note: donor.note,
            amount: donor.amount,
            currency: config.currency || 'USD',
          })
        );
      } catch {
        // ignore
      }
      window.location.href = res.approveUrl;
    } catch (err) {
      setError(err?.message || 'Unable to start PayPal checkout.');
      setSubmitting(false);
    }
  };

  const handleHostedCardFallback = () => handleHostedPayPalCheckout('BILLING');

  const formattedAmt = `$${Number(donor.amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
  const qrHref = `${PAYPAL_QR_URL}&amount=${encodeURIComponent(donor.amount)}&currency_code=USD`;

  const OPTIONS = [
    { id: 'paypal', title: 'PayPal Account', sub: 'Pay with PayPal balance popup' },
    { id: 'card', title: 'Debit / Credit Card', sub: 'No PayPal login · Visa, MC, Amex' },
  ];

  return (
    <div
      className="vy-ck-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vy-ck-title"
      onClick={() => onClose()}
    >
      <div className="vy-ck-modal" onClick={(e) => e.stopPropagation()}>
        {/* Left Royal Vyoma Blue Summary Column — Clean, Executive & Uncluttered */}
        <aside className="vy-ck-left">
          <div className="vy-ck-orbs" aria-hidden="true">
            <span className="vy-ck-orb vy-ck-orb--1" />
            <span className="vy-ck-orb vy-ck-orb--2" />
          </div>

          <div className="vy-ck-brand">
            <div className="vy-ck-brand__logo">
              <Logo width={100} transparent />
            </div>
            <div>
              <strong id="vy-ck-title">Vyoma USA</strong>
              <span>501(c)(3) Verified · EIN {org.ein}</span>
            </div>
          </div>

          <div className="vy-ck-summary-beam">
            <div className="vy-ck-summary-beam__ring" aria-hidden="true" />
            <div className="vy-ck-summary-card">
              <small>Donation Summary</small>
              <strong className="vy-ck-summary-amt">{formattedAmt}</strong>
              <span>{config.currency || 'USD'} · 100% Tax-Deductible</span>
            </div>
          </div>

          <div className="vy-ck-donor-pill">
            <div className="vy-ck-donor-pill__ico" aria-hidden="true">
              <Icon name="users" size={15} />
            </div>
            <div>
              <strong>{donor.donorName}</strong>
              <span>{donor.donorEmail}</span>
            </div>
          </div>

          <div className="vy-ck-receipt-note">
            <Icon name="check" size={14} />
            <span>Official single-page 501(c)(3) PDF receipt emailed automatically</span>
          </div>

          {config.mode === 'sandbox' && (
            <div className="vy-ck-test-badge">Sandbox Test Mode Active</div>
          )}

          <div className="vy-ck-left__foot">
            <Icon name="shield" size={14} />
            <span>Secured by PayPal · 256-bit PCI Encrypted</span>
          </div>
        </aside>

        {/* Right Workspace: Payment Options + Active Checkout Form */}
        <div className="vy-ck-right">
          <div className="vy-ck-topbar">
            <div className="vy-ck-topbar__title">
              <span className="vy-ck-live-dot" aria-hidden="true" />
              <strong>Choose Payment Method</strong>
            </div>
            <button
              type="button"
              className="vy-ck-close"
              onClick={() => {
                setSubmitting(false);
                onClose();
              }}
              aria-label="Close checkout"
            >
              ×
            </button>
          </div>

          <div className="vy-ck-body">
            {/* Center Payment Method List — 2 Clean Online Methods */}
            <nav className="vy-ck-nav" role="tablist" aria-label="Payment methods">
              {OPTIONS.map((opt) => (
                <SpotlightCard
                  as="button"
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={payTab === opt.id}
                  className={`vy-ck-opt${payTab === opt.id ? ' is-active' : ''}`}
                  onClick={() => {
                    setSubmitting(false);
                    setPayTab(opt.id);
                    setError('');
                  }}
                >
                  <div className="vy-ck-opt__icon" aria-hidden="true">
                    <PaymentOptionIcon id={opt.id} />
                  </div>
                  <div className="vy-ck-opt__copy">
                    <strong>{opt.title}</strong>
                    <span>{opt.sub}</span>
                  </div>
                </SpotlightCard>
              ))}
            </nav>

            {/* Active Payment Content Panel */}
            <div className="vy-ck-pane">
              {error && (
                <div className="vy-pp-error" role="alert" style={{ marginBottom: '0.75rem' }}>
                  {error}
                </div>
              )}

              {/* 1. Debit / Credit Card (In-Site, No PayPal Login) */}
              <form
                onSubmit={handleCardSubmit}
                className="vy-pp-card-panel"
                style={{ display: payTab === 'card' ? 'grid' : 'none' }}
                noValidate
              >
                <div className="vy-ck-pane__head">
                  <strong>Pay with Debit or Credit Card</strong>
                  <span>No PayPal account or login required · Instant 501(c)(3) PDF Receipt</span>
                </div>

                <div style={{ display: cardEligible || !cardReady ? 'grid' : 'none', gap: '0.7rem' }}>
                  <div className="vy-pp-card-field">
                    <span>Cardholder Name</span>
                    <div ref={cardNameRef} className={`vy-pp-card-slot${!cardReady ? ' is-loading' : ''}`} />
                  </div>
                  <div className="vy-pp-card-field">
                    <span>Card Number *</span>
                    <div ref={cardNumberRef} className={`vy-pp-card-slot${!cardReady ? ' is-loading' : ''}`} />
                  </div>
                  <div className="vy-pp-card-row2">
                    <div className="vy-pp-card-field">
                      <span>Expiry (MM/YY) *</span>
                      <div ref={cardExpiryRef} className={`vy-pp-card-slot${!cardReady ? ' is-loading' : ''}`} />
                    </div>
                    <div className="vy-pp-card-field">
                      <span>CVV *</span>
                      <div ref={cardCvvRef} className={`vy-pp-card-slot${!cardReady ? ' is-loading' : ''}`} />
                    </div>
                  </div>
                  <div className="vy-pp-card-field">
                    <span>Billing ZIP / Postal Code</span>
                    <input
                      type="text"
                      className="vy-pp-zip-input"
                      placeholder="e.g., 48220"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      autoComplete="postal-code"
                    />
                  </div>

                  {config.mode === 'sandbox' && (
                    <p
                      style={{
                        margin: 0,
                        fontSize: '0.73rem',
                        color: '#4a6b8a',
                        background: '#f4f9fe',
                        padding: '0.38rem 0.6rem',
                        borderRadius: 8,
                        border: '1px solid rgba(7,86,166,0.12)',
                      }}
                    >
                      <strong>Sandbox Mode:</strong> Use a PayPal Sandbox test card (future expiry + 3-digit CVV).
                    </p>
                  )}

                  <Magnet>
                    <button type="submit" className="dn-cta-btn vy-ck-pay-btn" disabled={submitting || !cardReady}>
                      <Icon name="shield" size={16} />
                      <span>
                        {submitting
                          ? 'Processing Secure Payment…'
                          : !cardReady
                            ? 'Loading Encrypted Card Form…'
                            : `Pay ${formattedAmt} Now`}
                      </span>
                    </button>
                  </Magnet>
                </div>

                {cardReady && !cardEligible && (
                  <div className="vy-ck-fallback-box">
                    <p>
                      Click below to enter your Visa, Mastercard, Amex, or Discover card on PayPal’s guest card form
                      (no PayPal account needed).
                    </p>
                    <button
                      type="button"
                      className="dn-cta-btn dn-cta-btn--card"
                      disabled={submitting}
                      onClick={handleHostedCardFallback}
                    >
                      <Icon name="shield" size={16} />
                      <span>{submitting ? 'Opening Card Checkout…' : `Pay ${formattedAmt} with Card`}</span>
                    </button>
                  </div>
                )}
              </form>

              {/* 2. PayPal Account (Clean Full-Width Button — Zero Mobile Iframe Clipping) */}
              <div style={{ display: payTab === 'paypal' ? 'grid' : 'none', gap: '0.85rem' }}>
                <div className="vy-ck-pane__head" style={{ marginBottom: 0 }}>
                  <strong>Pay with PayPal Account</strong>
                  <span>Sign in to PayPal to complete your {formattedAmt} gift — you’ll return here automatically for your 501(c)(3) PDF receipt.</span>
                </div>

                {config.mode === 'sandbox' && (
                  <div className="vy-pp-sandbox-hint">
                    <strong>Sandbox Mode:</strong> Sign in with a PayPal Sandbox Personal account, or switch to the{' '}
                    <strong>Debit / Credit Card</strong> tab to test with card <strong>4032 0379 1041 0642</strong>.
                  </div>
                )}

                <button
                  type="button"
                  className="dn-cta-btn vy-ck-pay-btn"
                  disabled={submitting}
                  onClick={() => handleHostedPayPalCheckout('LOGIN')}
                  style={{
                    background: 'linear-gradient(90deg, #003087 0%, #0070ba 100%)',
                    minHeight: '50px',
                    width: '100%',
                  }}
                >
                  <PaymentOptionIcon id="paypal" />
                  <span>{submitting ? 'Opening PayPal Checkout…' : `Donate ${formattedAmt} with PayPal`}</span>
                  <Icon name="arrow" size={15} />
                </button>
              </div>

              {/* 3. Zelle Zero-Fee */}
              {payTab === 'zelle' && (
                <div className="vy-ck-info-pane">
                  <div className="vy-ck-pane__head">
                    <strong>Zero-Fee Bank Transfer with Zelle®</strong>
                    <span>100% of your {formattedAmt} gift goes directly to Sanskrit education.</span>
                  </div>
                  <div className="vy-ck-zelle-box">
                    <small>Zelle Phone Number</small>
                    <strong>{org.zelle}</strong>
                    <span>Recipient: {org.legalName}</span>
                  </div>
                  <button
                    type="button"
                    className="dn-cta-btn"
                    onClick={() => {
                      if (navigator.clipboard) navigator.clipboard.writeText(org.zelle).catch(() => {});
                      setCopiedZelle(true);
                      setTimeout(() => setCopiedZelle(false), 2400);
                    }}
                  >
                    <Icon name={copiedZelle ? 'check' : 'copy'} size={15} />
                    <span>{copiedZelle ? 'Zelle Number Copied!' : `Copy ${org.zelle}`}</span>
                  </button>
                  <p className="dn-fine">Include your email ({donor.donorEmail}) in the Zelle memo for your 501(c)(3) receipt.</p>
                </div>
              )}

              {/* 4. Monthly / Yearly QR */}
              {payTab === 'qr' && (
                <div className="vy-ck-info-pane" style={{ textAlign: 'center' }}>
                  <div className="vy-ck-pane__head" style={{ textAlign: 'left' }}>
                    <strong>Scan QR for Monthly or Yearly Giving</strong>
                    <span>Set up automatic recurring support with your phone camera.</span>
                  </div>
                  <div className="vy-ck-qr-wrap">
                    <img src={PAYPAL_QR_IMG} alt="Vyoma USA Monthly & Yearly PayPal QR" width={168} height={168} />
                  </div>
                  <a href={qrHref} target="_blank" rel="noopener noreferrer" className="dn-cta-btn">
                    <span>Open Monthly / Yearly Donate ({formattedAmt})</span>
                    <Icon name="external" size={15} />
                  </a>
                </div>
              )}
            </div>
          </div>

          <div className="vy-ck-footer-note">
            Card details are tokenized directly by PayPal (PCI-DSS Level 1). Vyoma USA never sees or stores your card number.
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------- Main Donate Console Entry Form -------------------- */
export default function PayPalDonateBox({ selectedAmount, initialNote = '', fallbackUrl, onSuccess }) {
  const { content } = useSiteContent();
  const ORG = content.org;

  const [config, setConfig] = useState({
    loading: true,
    enabled: false,
    clientId: '',
    currency: 'USD',
    mode: 'live',
  });
  const [amount, setAmount] = useState(() => String(selectedAmount || 100));
  const [donorName, setDonorName] = useState('');
  const [donorEmail, setDonorEmail] = useState('');
  const [donorPhone, setDonorPhone] = useState('');
  const [donorAddress, setDonorAddress] = useState('');
  const [note, setNote] = useState(() => initialNote || '');
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    if (selectedAmount) {
      setAmount(String(selectedAmount));
    }
  }, [selectedAmount]);

  useEffect(() => {
    let active = true;
    cmsApi
      .getDonationConfig()
      .then((res) => {
        if (!active) return;
        setConfig({
          loading: false,
          enabled: Boolean(res.enabled && res.clientId),
          clientId: res.clientId || '',
          currency: res.currency || 'USD',
          mode: res.mode || 'live',
        });
        // Preload PayPal CardFields SDK immediately in background so card inputs appear instantly on click
        if (res.enabled && res.clientId) {
          loadPayPalSdk(res.clientId, res.currency || 'USD').catch(() => {});
        }
      })
      .catch(() => {
        if (active) setConfig({ loading: false, enabled: false, clientId: '', currency: 'USD', mode: 'live' });
      });
    return () => {
      active = false;
    };
  }, []);

  const handleOpenCheckout = (e) => {
    e.preventDefault();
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
    setError('');
    setModalOpen(true);
  };

  if (!config.loading && !config.enabled) {
    const safeAmt = Number(amount) > 0 ? Number(amount) : 100;
    const sep = String(fallbackUrl || '').includes('?') ? '&' : '?';
    const prefilledFallback = fallbackUrl
      ? `${fallbackUrl}${sep}amount=${encodeURIComponent(safeAmt)}&currency_code=${encodeURIComponent(config.currency || 'USD')}`
      : fallbackUrl;
    return (
      <>
        <a href={prefilledFallback} target="_blank" rel="noopener noreferrer" className="dn-cta-btn">
          <span>Donate ${safeAmt.toLocaleString('en-US')} via PayPal</span>
          <Icon name="external" size={15} />
        </a>
        <p className="dn-fine">Accepts PayPal, Debit &amp; Credit Cards on PayPal’s secure checkout.</p>
      </>
    );
  }

  const displayAmt = Number(amount) > 0 ? `$${Number(amount).toLocaleString('en-US')}` : '';

  return (
    <>
      <form className="vy-pp-box" onSubmit={handleOpenCheckout} noValidate>
        {config.mode === 'sandbox' && config.enabled && (
          <div className="vy-pp-sandbox-pill">PayPal Sandbox Test Mode Active · In-Site Checkout</div>
        )}

        <div className="vy-pp-grid">
          <label className="vy-pp-field vy-pp-field--amt">
            <span>Amount ({config.currency}) *</span>
            <div className="vy-pp-amt-wrap">
              <i>$</i>
              <input
                type="number"
                min="1"
                max="100000"
                step="1"
                inputMode="decimal"
                data-vy-label="Donation amount"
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

          <div className="vy-pp-field--full vy-zf-grid">
            <label className="vy-pp-field">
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

            <label className="vy-pp-field">
              <span>Contact Number</span>
              <input
                type="tel"
                autoComplete="tel"
                value={donorPhone}
                onChange={(e) => setDonorPhone(e.target.value)}
                placeholder="+1 (513) 555-0192"
              />
            </label>
          </div>

          <label className="vy-pp-field vy-pp-field--full">
            <span>Mailing Address (for 501(c)(3) Receipt)</span>
            <input
              type="text"
              autoComplete="street-address"
              value={donorAddress}
              onChange={(e) => setDonorAddress(e.target.value)}
              placeholder="Street, City, State, ZIP, Country"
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

        <button type="submit" className="dn-cta-btn" disabled={config.loading}>
          <Icon name="shield" size={16} />
          <span>{config.loading ? 'Loading Secure Checkout…' : `Proceed to Donate ${displayAmt}`}</span>
          <Icon name="arrow" size={15} />
        </button>

        <p className="dn-fine">
          Pay directly inside Vyoma USA with <strong>Debit / Credit Card (no PayPal login needed)</strong>, PayPal,
          Zero-Fee Zelle, or Monthly/Yearly QR. Instant 501(c)(3) PDF tax receipt emailed automatically.
        </p>
      </form>

      {modalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <VyomaCheckoutModal
            config={config}
            org={ORG}
            donor={{
              amount: Number(amount),
              donorName: donorName.trim(),
              donorEmail: donorEmail.trim(),
              donorPhone: donorPhone.trim(),
              donorAddress: donorAddress.trim(),
              note: note.trim(),
            }}
            onClose={() => setModalOpen(false)}
            onSuccess={(donation) => {
              setModalOpen(false);
              if (typeof onSuccess === 'function') onSuccess(donation);
            }}
          />,
          document.body
        )}
    </>
  );
}
