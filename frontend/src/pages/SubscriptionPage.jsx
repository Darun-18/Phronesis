
import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, Sparkles } from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import { apiClient, getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const loadRazorpayScript = () =>
  new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const existingScript = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );

    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(true), { once: true });
      existingScript.addEventListener('error', () => resolve(false), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

export default function SubscriptionPage() {
  const { user, refreshUser } = useAuth();
  const { addToast } = useToast();

  const [plans, setPlans] = useState([]);
  const [currentSub, setCurrentSub] = useState(null);
  const [busyPlanId, setBusyPlanId] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const [plansRes, subRes] = await Promise.all([
        apiClient.get('/subscriptions/plans'),
        apiClient.get('/subscriptions/me'),
      ]);

      setPlans(plansRes.data.data.plans || []);
      setCurrentSub(subRes.data.data.subscription || null);
    } catch (err) {
      addToast(getErrorMessage(err, 'Unable to load subscription details'), 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleUpgrade = async (plan) => {
    if (busyPlanId !== null) return;

    setBusyPlanId(plan.id);

    try {
      const sdkLoaded = await loadRazorpayScript();

      if (!sdkLoaded) {
        addToast('Failed to load Razorpay checkout. Please try again.', 'error');
        return;
      }

      const orderRes = await apiClient.post('/payments/checkout', {
        planId: plan.id,
      });

      const { orderId, amountPaise, currency, keyId } =
        orderRes.data.data;

      const options = {
        key: keyId,
        amount: amountPaise,
        currency,
        name: 'Phronesis',
        description: `${plan.name} Monthly Subscription`,
        order_id: orderId,
        prefill: {
          name: user?.name || '',
          email: user?.email || '',
        },
        theme: {
          color: '#172554',
        },
        handler: async (response) => {
          try {
            await apiClient.post('/payments/verify', {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });

            addToast(`${plan.name} activated successfully!`);
            await refreshUser();
            await loadData();
          } catch (err) {
            addToast(
              getErrorMessage(err, 'Payment verification failed'),
              'error'
            );
          }
        },
        modal: {
          ondismiss: () => {
            setBusyPlanId(null);
          },
        },
      };

      const razorpay = new window.Razorpay(options);

      razorpay.on('payment.failed', (response) => {
        addToast(
          response.error?.description || 'Payment failed. Please try again.',
          'error'
        );
        setBusyPlanId(null);
      });

      razorpay.open();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
      setBusyPlanId(null);
    }
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-navy-600">
            Phronesis Plans
          </p>
          <h1 className="text-2xl font-bold text-navy-950">
            Subscriptions &amp; AI Credits
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Choose a plan to access additional AI study credits.
          </p>
        </div>

        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:p-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Your current subscription
            </p>
            <h2 className="mt-1 text-xl font-bold text-navy-950">
              {currentSub?.plan?.name || 'Free Plan'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Available AI Credits:{' '}
              <strong className="text-navy-900">
                {user?.aiCredits ?? 0}
              </strong>
            </p>
          </div>

          <div className="inline-flex items-center gap-2 rounded-xl bg-navy-50 px-4 py-3 text-xs font-semibold text-navy-900">
            <Sparkles className="h-4 w-4" />
            Core Notebook is always free
          </div>
        </section>

        {loading ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-72 animate-pulse rounded-2xl bg-slate-200"
              />
            ))}
          </div>
        ) : plans.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            No subscription plans are currently available.
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan) => {
              const isCurrent = currentSub?.planId === plan.id;

              return (
                <article
                  key={plan.id}
                  className={`flex flex-col justify-between rounded-2xl border bg-white p-6 shadow-sm ${
                    isCurrent
                      ? 'border-navy-700 ring-2 ring-navy-700/10'
                      : 'border-slate-200'
                  }`}
                >
                  <div>
                    {isCurrent && (
                      <span className="inline-block rounded-full bg-navy-50 px-2.5 py-1 text-[11px] font-bold text-navy-800">
                        CURRENT PLAN
                      </span>
                    )}

                    <h2 className="mt-3 text-lg font-bold text-slate-900">
                      {plan.name}
                    </h2>

                    <p className="mt-3 text-3xl font-extrabold text-navy-950">
                      ₹{plan.priceInr}
                      <span className="text-sm font-normal text-slate-500">
                        /month
                      </span>
                    </p>

                    <ul className="mt-5 space-y-3 text-sm text-slate-700">
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-navy-700" />
                        {plan.monthlyCredits} monthly AI credits
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-navy-700" />
                        {plan.storageLimitMb} MB storage quota
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-navy-700" />
                        Personal Notebook &amp; Shared Library
                      </li>
                    </ul>
                  </div>

                  {plan.priceInr > 0 && (
                    <button
                      type="button"
                      disabled={busyPlanId !== null || isCurrent}
                      onClick={() => handleUpgrade(plan)}
                      className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-navy-800 px-4 py-3 text-sm font-semibold text-white hover:bg-navy-900 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <CreditCard className="h-4 w-4" />
                      {isCurrent
                        ? 'Current Active Plan'
                        : busyPlanId === plan.id
                          ? 'Opening Checkout...'
                          : `Upgrade to ${plan.name}`}
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
