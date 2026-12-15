import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, Sparkles } from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import { apiClient, getErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const loadRazorpayScript = () =>
  new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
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

  const loadData = useCallback(() => {
    apiClient.get('/subscriptions/plans').then((r) => setPlans(r.data.data.plans || [])).catch(() => {});
    apiClient.get('/subscriptions/me').then((r) => setCurrentSub(r.data.data.subscription)).catch(() => {});
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleUpgrade = async (plan) => {
    setBusyPlanId(plan.id);
    try {
      const sdkLoaded = await loadRazorpayScript();
      if (!sdkLoaded) {
        addToast('Failed to load Razorpay checkout SDK', 'error');
        return;
      }

      const orderRes = await apiClient.post('/payments/checkout', { planId: plan.id });
      const { orderId, amountPaise, currency, keyId } = orderRes.data.data;

      const options = {
        key: keyId,
        amount: amountPaise,
        currency,
        name: 'Smart College Notebook',
        description: `${plan.name} Monthly Subscription`,
        order_id: orderId,
        prefill: {
          name: user?.name,
          email: user?.email,
        },
        handler: async (response) => {
          try {
            await apiClient.post('/payments/verify', {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            addToast(`${plan.name} activated!`);
            await refreshUser();
            loadData();
          } catch (err) {
            addToast(getErrorMessage(err, 'Payment verification failed'), 'error');
          }
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      addToast(getErrorMessage(err), 'error');
    } finally {
      setBusyPlanId(null);
    }
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-navy-950">Subscriptions &amp; AI Credits</h1>
            <p className="mt-1 text-sm text-slate-600">
              Current Plan: <strong>{currentSub?.plan?.name || 'Free'}</strong> &bull; Available
              Credits: <strong>{user?.aiCredits ?? 0}</strong>
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-xl bg-navy-50 px-4 py-2 text-xs font-semibold text-navy-900">
            <Sparkles className="h-4 w-4" />
            Core Notebook is always Free
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {plans.map((plan) => {
            const isCurrent = currentSub?.planId === plan.id;
            return (
              <div
                key={plan.id}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-6 shadow-sm ${
                  isCurrent ? 'border-navy-700 ring-2 ring-navy-700/10' : 'border-slate-200'
                }`}
              >
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{plan.name}</h2>
                  <p className="mt-3 text-3xl font-extrabold text-navy-950">
                    ₹{plan.priceInr}
                    <span className="text-sm font-normal text-slate-500">/month</span>
                  </p>
                  <ul className="mt-5 space-y-2 text-sm text-slate-700">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-navy-700" />
                      {plan.monthlyCredits} monthly AI credits
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-navy-700" />
                      {plan.storageLimitMb} MB storage quota
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-navy-700" />
                      Personal Notebook &amp; Shared Library
                    </li>
                  </ul>
                </div>

                {plan.priceInr > 0 && (
                  <button
                    type="button"
                    disabled={busyPlanId === plan.id || isCurrent}
                    onClick={() => handleUpgrade(plan)}
                    className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-navy-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-900 disabled:opacity-40"
                  >
                    <CreditCard className="h-4 w-4" />
                    {isCurrent
                      ? 'Current Active Plan'
                      : busyPlanId === plan.id
                        ? 'Opening Razorpay...'
                        : `Upgrade to ${plan.name}`}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </AppLayout>
  );
}
