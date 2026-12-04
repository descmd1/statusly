import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useApp } from '../app-context';
import { Spinner } from '../components/ui';
import type { Billing } from '../types';
import { errMsg } from '../util';

const naira = (kobo: number) => '₦' + (kobo / 100).toLocaleString('en-NG', { maximumFractionDigits: 2 });
const longDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/**
 * Shown after sign-in to anyone without an active subscription. Paying on
 * Paystack brings them back here (?reference=…), where the payment is confirmed.
 */
export function PaywallPage() {
  const { user, signOut, refreshUser } = useApp();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [billing, setBilling] = useState<Billing | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const reference = params.get('reference') ?? params.get('trxref');
    (async () => {
      if (reference) {
        setConfirming(true);
        try {
          await api<Billing>('/billing/verify', { body: { reference } });
          navigate('/', { replace: true });
          // Subscribed: the app moves on from the paywall by itself.
          if ((await refreshUser()).pro) return;
          setError('Your payment was received, but your subscription isn’t active yet. Refresh this page in a minute.');
        } catch (err) {
          setError(errMsg(err));
          navigate('/', { replace: true });
        } finally {
          setConfirming(false);
        }
      }
      try {
        setBilling(await api<Billing>('/billing'));
      } catch (err) {
        setError(errMsg(err));
      }
    })();
  }, [params, navigate, refreshUser]);

  async function subscribe() {
    setBusy(true);
    setError(null);
    try {
      const { url } = await api<{ url: string }>('/billing/checkout', { method: 'POST' });
      window.location.href = url;
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  }

  if (confirming) return <Spinner label="Confirming your payment" />;

  const lapsed = !!billing?.proUntil;

  return (
    <div className="auth-page">
      <div className="auth-card card">
        <div className="brand auth-brand">
          <span className="logo" aria-hidden />
          <span className="brand-name">Statusly</span>
        </div>

        <h1>{lapsed ? 'Your subscription has ended' : 'Subscribe to start'}</h1>
        <p className="muted">
          {lapsed
            ? `Your Statusly Pro ended on ${longDate(billing!.proUntil!)}. Renew to pick up where you left off; your posts and media are still here.`
            : 'Statusly is a paid app. Subscribe to start planning your Status and Story posts.'}
        </p>

        {!billing && !error ? (
          <Spinner />
        ) : (
          <div className="stack">
            {billing && (
              <div className="card stack paywall-plan">
                <div className="row between">
                  <strong>Statusly Pro</strong>
                  <span>
                    <strong>{naira(billing.priceKobo)}</strong> <span className="muted small">/ month</span>
                  </span>
                </div>
                <ul className="small plan-perks">
                  <li>Unlimited businesses and uploads</li>
                  <li>Calendar, sequences and analytics</li>
                  <li>Email reminders when a post is due</li>
                  <li>Cancel any time</li>
                </ul>
              </div>
            )}

            {error && (
              <p className="field-error" role="alert">
                {error}
              </p>
            )}

            {billing?.paymentsEnabled === false ? (
              <p className="small text-warn">Payments aren't set up on this server yet.</p>
            ) : (
              billing && (
                <button className="btn primary block" onClick={subscribe} disabled={busy}>
                  {busy ? 'Opening Paystack…' : `${lapsed ? 'Renew' : 'Subscribe'} for ${naira(billing.priceKobo)} / month`}
                </button>
              )
            )}
            <p className="small muted center">You'll pay securely on Paystack, then come straight back.</p>
          </div>
        )}

        <p className="small center">
          Signed in as {user?.email} ·{' '}
          <button className="link" onClick={signOut}>
            Sign out
          </button>
        </p>
      </div>
    </div>
  );
}
