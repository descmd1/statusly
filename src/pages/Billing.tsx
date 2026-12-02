import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useApp } from '../app-context';
import { Spinner } from '../components/ui';
import type { Billing } from '../types';
import { errMsg } from '../util';

const naira = (kobo: number) => '₦' + (kobo / 100).toLocaleString('en-NG', { maximumFractionDigits: 2 });
const longDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

function Meter({ label, used, limit }: { label: string; used: number; limit: number }) {
  const pct = Math.min(100, Math.round((used / limit) * 100));
  return (
    <div className="meter">
      <div className="row between small">
        <span>{label}</span>
        <span className={used >= limit ? 'text-warn' : 'muted'}>
          {used} of {limit}
        </span>
      </div>
      <div className="meter-track" role="progressbar" aria-label={label} aria-valuenow={used} aria-valuemin={0} aria-valuemax={limit}>
        <div className={`meter-fill ${used >= limit ? 'full' : ''}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/** Plan & billing: shows the current plan and usage, and starts or cancels the Paystack subscription. */
export function BillingPage() {
  const { toast } = useApp();
  const [params, setParams] = useSearchParams();
  const [billing, setBilling] = useState<Billing | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const verifying = useRef(false);

  const load = useCallback(async () => {
    try {
      setBilling(await api<Billing>('/billing'));
    } catch (err) {
      setError(errMsg(err));
    }
  }, []);

  useEffect(() => {
    // Paystack sends the user back here with ?reference=… after checkout.
    const reference = params.get('reference') ?? params.get('trxref');
    if (!reference) {
      load();
      return;
    }
    if (verifying.current) return;
    verifying.current = true;
    setParams({}, { replace: true });
    api<Billing>('/billing/verify', { body: { reference } })
      .then((b) => {
        setBilling(b);
        toast(b.plan === 'pro' ? 'Payment received. You now have Pro.' : 'Payment received.');
      })
      .catch((err) => {
        toast(errMsg(err), 'error');
        load();
      });
  }, [params, setParams, load, toast]);

  async function upgrade() {
    setBusy(true);
    try {
      const { url } = await api<{ url: string }>('/billing/checkout', { method: 'POST' });
      window.location.href = url;
    } catch (err) {
      toast(errMsg(err), 'error');
      setBusy(false);
    }
  }

  async function cancel() {
    if (!billing?.proUntil) return;
    if (!confirm(`Cancel Pro? You keep Pro until ${longDate(billing.proUntil)}, and you won't be charged again.`)) return;
    setBusy(true);
    try {
      setBilling(await api<Billing>('/billing/cancel', { method: 'POST' }));
      toast('Subscription cancelled');
    } catch (err) {
      toast(errMsg(err), 'error');
    } finally {
      setBusy(false);
    }
  }

  if (error) {
    return (
      <div className="page">
        <h1>Plan & billing</h1>
        <p className="field-error">{error}</p>
      </div>
    );
  }
  if (!billing) return <Spinner />;

  const pro = billing.plan === 'pro';
  const price = `${naira(billing.priceKobo)} / month`;

  return (
    <div className="page">
      <div className="page-head">
        <h1>Plan & billing</h1>
      </div>

      <section className="card stack">
        <div className="row between">
          <h2 className="card-title">{pro ? 'Statusly Pro' : 'Free plan'}</h2>
          {pro && <span className="badge plan-badge">PRO</span>}
        </div>

        {pro && billing.proUntil && (
          <p className="small">
            {billing.subscriptionStatus === 'active' && <>Renews on {longDate(billing.proUntil)} for {price}.</>}
            {billing.subscriptionStatus === 'non-renewing' && <>Cancelled. You keep Pro until {longDate(billing.proUntil)}.</>}
            {billing.subscriptionStatus === 'attention' && (
              <span className="text-warn">Your last renewal payment failed. Paystack will retry it; Pro stays on until {longDate(billing.proUntil)}.</span>
            )}
            {!billing.subscriptionStatus && <>Pro is active until {longDate(billing.proUntil)}.</>}
          </p>
        )}

        {!pro && billing.limits && (
          <div className="stack">
            <Meter label="Businesses" used={billing.usage.businesses} limit={billing.limits.businesses} />
            <Meter label="Uploads" used={billing.usage.media} limit={billing.limits.media} />
          </div>
        )}
        {pro && (
          <p className="small muted">
            {billing.usage.businesses} {billing.usage.businesses === 1 ? 'business' : 'businesses'} · {billing.usage.media} uploads · no limits
          </p>
        )}

        {billing.canCancel && (
          <div>
            <button className="btn ghost sm" onClick={cancel} disabled={busy}>
              Cancel subscription
            </button>
          </div>
        )}
      </section>

      {!pro && (
        <section className="card stack section">
          <h2 className="card-title">Upgrade to Pro · {price}</h2>
          <ul className="small plan-perks">
            <li>Unlimited businesses</li>
            <li>Unlimited uploads</li>
            <li>Cancel any time; you keep Pro until the end of the month you paid for</li>
          </ul>
          {billing.paymentsEnabled ? (
            <div>
              <button className="btn primary" onClick={upgrade} disabled={busy}>
                {busy ? 'Opening Paystack…' : `Upgrade for ${price}`}
              </button>
              <p className="small muted">You'll pay securely on Paystack, then come back here.</p>
            </div>
          ) : (
            <p className="small text-warn">Payments aren't set up on this server yet.</p>
          )}
        </section>
      )}
    </div>
  );
}
