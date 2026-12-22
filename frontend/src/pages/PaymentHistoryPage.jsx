
import { useEffect, useState } from 'react';
import {
  Receipt,
  Sparkles,
  CreditCard,
  History,
  TrendingUp,
} from 'lucide-react';
import AppLayout from '../layouts/AppLayout';
import { apiClient, getErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';

export default function PaymentHistoryPage() {
  const { addToast } = useToast();

  const [payments, setPayments] = useState([]);
  const [usage, setUsage] = useState({
    aiCredits: 0,
    usages: [],
    transactions: [],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const loadHistory = async () => {
      try {
        const [paymentsRes, usageRes] = await Promise.all([
          apiClient.get('/payments/history'),
          apiClient.get('/ai/usage'),
        ]);

        if (!active) return;

        setPayments(paymentsRes.data.data.payments || []);

        setUsage({
          aiCredits: usageRes.data.data.aiCredits ?? 0,
          usages: usageRes.data.data.usages || [],
          transactions: usageRes.data.data.transactions || [],
        });
      } catch (err) {
        if (active) {
          addToast(
            getErrorMessage(err, 'Unable to load transaction history'),
            'error'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadHistory();

    return () => {
      active = false;
    };
  }, [addToast]);

  const formatDate = (value, includeTime = false) => {
    if (!value) return '—';

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return '—';

    return date.toLocaleString(undefined, {
      dateStyle: 'medium',
      ...(includeTime ? { timeStyle: 'short' } : {}),
    });
  };

  const statusClass = (status) => {
    const normalized = String(status || '').toLowerCase();

    if (
      ['paid', 'success', 'successful', 'captured', 'completed'].includes(
        normalized
      )
    ) {
      return 'bg-emerald-50 text-emerald-700';
    }

    if (
      ['failed', 'cancelled', 'canceled'].includes(normalized)
    ) {
      return 'bg-red-50 text-red-700';
    }

    return 'bg-slate-100 text-slate-700';
  };

  const getTransactionLabel = (transaction) => {
    if (transaction.reason === 'SIGNUP_BONUS') {
      return 'Welcome Bonus';
    }

    if (transaction.reason === 'ADMIN_CREDIT_ADJUSTMENT') {
      return 'Account Credit Adjustment';
    }

    if (transaction.reason?.startsWith('ASK_PDF')) {
      return 'AI PDF Question Answering';
    }

    if (transaction.reason?.startsWith('SUMMARISE')) {
      return 'PDF Summarisation';
    }

    if (transaction.reason?.startsWith('GENERATE_QUIZ')) {
      return 'Quiz Generation';
    }

    if (transaction.reason?.startsWith('GENERATE_FLASHCARDS')) {
      return 'Flashcard Generation';
    }

    if (transaction.reason?.startsWith('PYP_ANALYSIS')) {
      return 'Previous-Year Paper Analysis';
    }

    if (transaction.reason?.startsWith('Payment for plan')) {
      return 'AI Credit Package Purchase';
    }

    return transaction.reason || 'Credit Transaction';
  };

  const successfulPayments = payments.filter((payment) =>
    ['CAPTURED', 'SUCCESS', 'PAID', 'COMPLETED'].includes(
      String(payment.status || '').toUpperCase()
    )
  );

  const totalSpent = successfulPayments.reduce(
    (total, payment) => total + Number(payment.amountInr || 0),
    0
  );

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-6">

        {/* Heading */}
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-navy-600">
            Phronesis Account
          </p>

          <h1 className="text-2xl font-bold text-navy-950">
            Payment &amp; Credit History
          </h1>

          <p className="mt-1 text-sm text-slate-600">
            Track your AI credit purchases, usage and transactions.
          </p>
        </div>

        {loading ? (
          <div className="space-y-5">
            <div className="h-32 animate-pulse rounded-2xl bg-slate-200" />
            <div className="h-64 animate-pulse rounded-2xl bg-slate-200" />
            <div className="h-64 animate-pulse rounded-2xl bg-slate-200" />
          </div>
        ) : (
          <>
            {/* Summary cards */}
            <div className="grid gap-4 sm:grid-cols-3">

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center gap-2 text-slate-500">
                  <Sparkles className="h-5 w-5 text-navy-700" />
                  <span className="text-xs font-semibold uppercase">
                    Available Credits
                  </span>
                </div>

                <p className="mt-3 text-3xl font-bold text-navy-950">
                  {usage.aiCredits}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center gap-2 text-slate-500">
                  <CreditCard className="h-5 w-5 text-navy-700" />
                  <span className="text-xs font-semibold uppercase">
                    Successful Purchases
                  </span>
                </div>

                <p className="mt-3 text-3xl font-bold text-navy-950">
                  {successfulPayments.length}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center gap-2 text-slate-500">
                  <TrendingUp className="h-5 w-5 text-navy-700" />
                  <span className="text-xs font-semibold uppercase">
                    Total Spent
                  </span>
                </div>

                <p className="mt-3 text-3xl font-bold text-navy-950">
                  ₹{totalSpent}
                </p>
              </div>

            </div>

            {/* Payment history */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-navy-700" />

                <h2 className="text-base font-bold text-slate-900">
                  Credit Package Purchases
                </h2>
              </div>

              {payments.length === 0 ? (
                <div className="py-10 text-center">
                  <Receipt className="mx-auto mb-2 h-7 w-7 text-slate-300" />

                  <p className="text-sm text-slate-500">
                    You haven't purchased any AI credit packages yet.
                  </p>
                </div>
              ) : (
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[700px] text-left text-sm">
                    <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="py-3 pr-4">Package</th>
                        <th className="py-3 pr-4">Credits</th>
                        <th className="py-3 pr-4">Amount</th>
                        <th className="py-3 pr-4">Payment ID</th>
                        <th className="py-3 pr-4">Status</th>
                        <th className="py-3">Date</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100">
                      {payments.map((payment) => (
                        <tr key={payment.id}>
                          <td className="py-3 pr-4 font-semibold text-slate-800">
                            {payment.plan?.name || 'AI Credit Package'}
                          </td>

                          <td className="py-3 pr-4 font-semibold text-emerald-700">
                            {payment.plan?.credits ?? '—'}
                          </td>

                          <td className="py-3 pr-4 font-medium text-slate-800">
                            ₹{payment.amountInr}
                          </td>

                          <td className="max-w-40 truncate py-3 pr-4 font-mono text-xs text-slate-500">
                            {payment.razorpayPaymentId || '—'}
                          </td>

                          <td className="py-3 pr-4">
                            <span
                              className={`inline-block rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusClass(payment.status)}`}
                            >
                              {payment.status || 'Unknown'}
                            </span>
                          </td>

                          <td className="whitespace-nowrap py-3 text-xs text-slate-500">
                            {formatDate(payment.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Credit transactions */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="flex items-center gap-2">
                <History className="h-5 w-5 text-navy-700" />

                <h2 className="text-base font-bold text-slate-900">
                  AI Credit Transactions
                </h2>
              </div>

              <p className="mt-1 text-xs text-slate-500">
                Every credit addition and deduction is recorded here.
              </p>

              {usage.transactions.length === 0 ? (
                <div className="py-10 text-center">
                  <Sparkles className="mx-auto mb-2 h-7 w-7 text-slate-300" />

                  <p className="text-sm text-slate-500">
                    No AI credit transactions yet.
                  </p>
                </div>
              ) : (
                <div className="mt-4 space-y-2">
                  {usage.transactions.map((transaction) => (
                    <div
                      key={transaction.id}
                      className="flex flex-col justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-800">
                          {getTransactionLabel(transaction)}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {formatDate(transaction.createdAt, true)}
                        </p>
                      </div>

                      <div className="shrink-0 text-left sm:text-right">
                        <p
                          className={`text-sm font-bold ${
                            transaction.delta >= 0
                              ? 'text-emerald-700'
                              : 'text-red-700'
                          }`}
                        >
                          {transaction.delta >= 0
                            ? `+${transaction.delta}`
                            : transaction.delta}
                          {' credits'}
                        </p>

                        <p className="text-xs text-slate-500">
                          Balance: {transaction.balanceAfter}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </AppLayout>
  );
}
