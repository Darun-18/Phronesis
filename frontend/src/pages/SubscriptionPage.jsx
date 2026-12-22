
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
      if (existingScript.dataset.loaded === 'true') {
        resolve(true);
        return;
      }

      existingScript.addEventListener('load', () => resolve(true), {
        once: true,
      });

      existingScript.addEventListener('error', () => resolve(false), {
        once: true,
      });

      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;

    script.onload = () => {
      script.dataset.loaded = 'true';
      resolve(true);
    };

    script.onerror = () => resolve(false);

    document.body.appendChild(script);
  });

export default function SubscriptionPage() {
  const { user, refreshUser } = useAuth();
  const { addToast } = useToast();

  const [plans, setPlans] = useState([]);
  const [busyPlanId, setBusyPlanId] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const plansRes = await apiClient.get('/subscriptions/plans');

      setPlans(plansRes.data.data.plans || []);
    } catch (err) {
      addToast(
        getErrorMessage(err, 'Unable to load AI credit packages'),
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handlePurchase = async (plan) => {
    if (busyPlanId !== null) return;

    setBusyPlanId(plan.id);

    try {
      const sdkLoaded = await loadRazorpayScript();

      if (!sdkLoaded || !window.Razorpay) {
        throw new Error(
          'Failed to load Razorpay checkout. Please try again.'
        );
      }

      const orderRes = await apiClient.post('/payments/checkout', {
        planId: plan.id,
      });

      const {
        orderId,
        amountPaise,
        currency,
        keyId,
      } = orderRes.data.data;

      const options = {
        key: keyId,
        amount: amountPaise,
        currency,
        name: 'Phronesis',
        description: `${plan.name} - ${plan.credits} AI Credits`,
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

            await refreshUser();
            await loadData();

            addToast(
              `${plan.credits} AI credits added successfully!`
            );
          } catch (err) {
            addToast(
              getErrorMessage(
                err,
                'Payment verification failed. Please check payment history.'
              ),
              'error'
            );
          } finally {
            setBusyPlanId(null);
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
          response.error?.description ||
            'Payment failed. Please try again.',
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

        {/* Page heading */}
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-navy-600">
            Phronesis AI Credits
          </p>

          <h1 className="text-2xl font-bold text-navy-950">
            Purchase AI Credits
          </h1>

          <p className="mt-1 text-sm text-slate-600">
            Purchase credits whenever you need them. No monthly
            subscriptions or automatic renewals.
          </p>
        </div>

        {/* Current credit balance */}
        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:p-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Available AI Credits
            </p>

            <h2 className="mt-1 text-3xl font-bold text-navy-950">
              {user?.aiCredits ?? 0}
            </h2>

            <p className="mt-1 text-sm text-slate-600">
              Use credits for AI-powered study features.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 rounded-xl bg-navy-50 px-4 py-3 text-xs font-semibold text-navy-900">
            <Sparkles className="h-4 w-4" />
            Core Notebook is always free
          </div>
        </section>

        {/* Credit packages */}
        <div>
          <h2 className="text-lg font-bold text-navy-950">
            Available Credit Packages
          </h2>

          <p className="mt-1 text-sm text-slate-600">
            Choose a package that suits your study requirements.
          </p>
        </div>

        {loading ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-72 animate-pulse rounded-2xl bg-slate-200"
              />
            ))}
          </div>
        ) : plans.filter((plan) => plan.priceInr > 0).length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            No credit packages are currently available.
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {plans
              .filter((plan) => plan.priceInr > 0)
              .map((plan) => (
                <article
                  key={plan.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <div>
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-navy-50 text-navy-800">
                      <Sparkles className="h-5 w-5" />
                    </div>

                    <h2 className="mt-4 text-lg font-bold text-slate-900">
                      {plan.name}
                    </h2>

                    <p className="mt-3 text-3xl font-extrabold text-navy-950">
                      ₹{plan.priceInr}
                    </p>

                    <p className="mt-1 text-xs text-slate-500">
                      One-time payment
                    </p>

                   <ul className="mt-5 space-y-3 text-sm text-slate-700">
  <li className="flex items-start gap-2">
    <CheckCircle2 className="h-4 w-4 shrink-0 text-navy-700" />
    Ask questions directly from your uploaded PDF notes
  </li>

  <li className="flex items-start gap-2">
    <CheckCircle2 className="h-4 w-4 shrink-0 text-navy-700" />
    No additional website or apps for AI usage.
  </li>

  <li className="flex items-start gap-2">
    <CheckCircle2 className="h-4 w-4 shrink-0 text-navy-700" />
    Generate concise summaries and key concepts
  </li>

  <li className="flex items-start gap-2">
    <CheckCircle2 className="h-4 w-4 shrink-0 text-navy-700" />
    Create practice quizzes and MCQs
  </li>

  {plan.credits >= 300 && (
    <>
      <li className="flex items-start gap-2">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-navy-700" />
        Generate flashcards for faster revision
      </li>

      <li className="flex items-start gap-2">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-navy-700" />
        Analyse previous-year question papers
      </li>

      <li className="flex items-start gap-2">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-navy-700" />
        More credits for extended exam preparation
      </li>
    </>
  )}
</ul>
                  </div>

                  <button
                    type="button"
                    disabled={busyPlanId !== null}
                    onClick={() => handlePurchase(plan)}
                    className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-navy-800 px-4 py-3 text-sm font-semibold text-white hover:bg-navy-900 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <CreditCard className="h-4 w-4" />

                    {busyPlanId === plan.id
                      ? 'Processing...'
                      : 'Purchase Credits'}
                  </button>
                </article>
              ))}
          </div>
        )}

        {/* Free plan information */}
        <section className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
          <h3 className="font-bold text-navy-950">
            Free Account Benefits
          </h3>

          <p className="mt-2 text-sm text-slate-600">
            Every new account receives 30 free AI credits during
            registration. Your core notebook, personal folders and
            shared library remain free to use.
          </p>
        </section>

      </div>
    </AppLayout>
  );
}
