// api/checkout.js — NeedNoLawyer
const handler = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) return res.status(500).json({ error: 'Stripe not configured' });

  const { country } = req.body || {};
  const priceId = country === 'CA' ? process.env.STRIPE_PRICE_CA : process.env.STRIPE_PRICE_US;
  if (!priceId) return res.status(500).json({ error: 'Price not configured' });

  const baseUrl = process.env.BASE_URL || 'https://neednolawyer.vercel.app';

  try {
    const r = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${stripeKey}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        'payment_method_types[]': 'card',
        'line_items[0][price]': priceId,
        'line_items[0][quantity]': '1',
        'mode': 'payment',
        'success_url': `${baseUrl}/?paid=true`,
        'cancel_url': `${baseUrl}/`,
        'metadata[product]': 'separation-agreement',
        'metadata[country]': country || 'US'
      }).toString()
    });
    const session = await r.json();
    if (session.url) return res.status(200).json({ url: session.url });
    return res.status(500).json({ error: session.error?.message || 'Stripe error' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
module.exports = handler;
