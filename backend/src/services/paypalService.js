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
  });

  const data = await res.json();
  if (!res.ok || !data.id) {
    throw new Error(data.message || data.details?.[0]?.description || 'Failed to create PayPal order');
  }

  const approveLink = (data.links || []).find((l) => l.rel === 'approve')?.href || '';
  return { ...data, approveUrl: approveLink };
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
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || data.details?.[0]?.description || 'Failed to capture PayPal payment');
  }

  return data;
}

module.exports = {
  getPayPalConfig,
  createPayPalOrder,
  capturePayPalOrder,
};

