/**
 * Official PayPal REST API v2 Service (Orders Create + Capture)
 * Supports both 'sandbox' (for testing) and 'live' (production) via PAYPAL_MODE env var.
 */

function getPayPalConfig() {
  const clientId = (process.env.PAYPAL_CLIENT_ID || '').trim();
  const clientSecret = (process.env.PAYPAL_CLIENT_SECRET || '').trim();
  const mode = (process.env.PAYPAL_MODE || 'sandbox').trim().toLowerCase() === 'live' ? 'live' : 'sandbox';
  const baseUrl =
    mode === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';

  return {
    enabled: Boolean(clientId && clientSecret),
    clientId,
    clientSecret,
    mode,
    baseUrl,
    currency: (process.env.PAYPAL_CURRENCY || 'USD').trim().toUpperCase(),
  };
}

let cachedToken = null; // { token, expiresAt }

async function getAccessToken() {
  const cfg = getPayPalConfig();
  if (!cfg.enabled) {
    throw new Error('PayPal REST API credentials (PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET) are not configured.');
  }

  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.token;
  }

  const basic = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString('base64');
  const res = await fetch(`${cfg.baseUrl}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
    signal: AbortSignal.timeout(10000),
  });

  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.message || 'Failed to authenticate with PayPal REST API');
  }

  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + Number(data.expires_in || 3000) * 1000,
  };
  return cachedToken.token;
}

async function createPayPalOrder({
  amount,
  currency = 'USD',
  donorName = '',
  note = '',
  returnUrl = '',
  cancelUrl = '',
  landingPage = 'LOGIN',
}) {
  const cfg = getPayPalConfig();
  const token = await getAccessToken();
  const formattedAmount = Number(amount).toFixed(2);
  const safeLanding = String(landingPage || 'LOGIN').toUpperCase() === 'BILLING' ? 'BILLING' : 'LOGIN';

  const applicationContext = {
    brand_name: 'Vyoma Sanskrit E-Learning Inc.',
    locale: 'en-US',
    landing_page: safeLanding,
    shipping_preference: 'NO_SHIPPING',
    user_action: 'PAY_NOW',
  };
  if (returnUrl) applicationContext.return_url = returnUrl;
  if (cancelUrl) applicationContext.cancel_url = cancelUrl;

  const res = await fetch(`${cfg.baseUrl}/v2/checkout/orders`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      intent: 'CAPTURE',
      purchase_units: [
        {
          description: note
            ? `Donation to Vyoma Sanskrit E-Learning Inc. — ${note.slice(0, 80)}`
            : 'Tax-Deductible Donation to Vyoma Sanskrit E-Learning Inc. (501(c)(3))',
          custom_id: donorName ? donorName.slice(0, 120) : 'Vyoma USA Donor',
          amount: {
            currency_code: currency || cfg.currency,
            value: formattedAmount,
          },
        },
      ],
      application_context: applicationContext,
    }),
    signal: AbortSignal.timeout(12000),
  });

  const data = await res.json();
  if (!res.ok || !data.id) {
    throw new Error(data.message || data.details?.[0]?.description || 'Failed to create PayPal order');
  }

  const approveLink = (data.links || []).find((l) => l.rel === 'approve')?.href || '';
  return { ...data, approveUrl: approveLink };
}

// Reads an order that PayPal has already captured (donor refreshed the page, or our first reply was lost)
async function getPayPalOrder(orderId) {
  const cfg = getPayPalConfig();
  const token = await getAccessToken();
  const res = await fetch(`${cfg.baseUrl}/v2/checkout/orders/${encodeURIComponent(orderId)}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(10000),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Failed to read PayPal order');
  return data;
}

// Current state of one payment: PENDING, COMPLETED, DECLINED, FAILED, REFUNDED…
async function getPayPalCapture(captureId) {
  const cfg = getPayPalConfig();
  const token = await getAccessToken();
  const res = await fetch(`${cfg.baseUrl}/v2/payments/captures/${encodeURIComponent(captureId)}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(10000),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || 'Failed to read PayPal payment');
  return data;
}

async function capturePayPalOrder(orderId) {
  const cfg = getPayPalConfig();
  const token = await getAccessToken();

  const res = await fetch(`${cfg.baseUrl}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(20000),
  });

  const data = await res.json();
  if (!res.ok) {
    const issue = data.details?.[0]?.issue || '';
    if (issue === 'ORDER_ALREADY_CAPTURED') return getPayPalOrder(orderId);
    if (issue === 'INSTRUMENT_DECLINED') {
      throw new Error('Your card or bank declined this payment, so no donation was made. Please try another card or PayPal.');
    }
    throw new Error(data.details?.[0]?.description || data.message || 'Failed to capture PayPal payment');
  }

  return data;
}

module.exports = {
  getPayPalConfig,
  createPayPalOrder,
  capturePayPalOrder,
  getPayPalCapture,
};

