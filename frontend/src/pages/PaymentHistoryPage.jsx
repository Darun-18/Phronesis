import { useEffect, useState } from 'react';
import AppLayout from '../layouts/AppLayout';
import { apiClient } from '../services/api';

export default function PaymentHistoryPage() {
  const [payments, setPayments] = useState([]);
  const [usage, setUsage] = useState({ usages: [], transactions: [] });

  useEffect(() => {
    apiClient.get('/payments/history').then((r) => setPayments(r.data.data.payments || [])).catch(() => {});
    apiClient.get('/ai/usage').then((r) => setUsage(r.data.data || { usages: [], transactions: [] })).catch(() => {});
  }, []);

  return (
    <AppLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-950">Payment &amp; AI Credit History</h1>
          <p className="text-sm text-slate-600">
            Verified Razorpay transactions and AI credit ledger.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">Subscription Payments</h2>
          {payments.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No payment transactions recorded yet.</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2">Plan</th>
                    <th className="py-2">Amount</th>
                    <th className="py-2">Order ID</th>
                    <th className="py-2">Status</th>
                    <th className="py-2">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 font-semibold">{p.plan?.name}</td>
                      <td className="py-2.5">₹{p.amountInr}</td>
                      <td className="py-2.5 font-mono text-xs">{p.razorpayOrderId}</td>
                      <td className="py-2.5">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold">
                          {p.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-xs text-slate-500">
                        {new Date(p.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">AI Credit Ledger</h2>
          {usage.transactions.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No credit transactions yet.</p>
          ) : (
            <div className="mt-4 space-y-2 text-sm">
              {usage.transactions.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-2.5"
                >
                  <div>
                    <p className="font-medium text-slate-800">{t.reason}</p>
                    <p className="text-xs text-slate-500">
                      {new Date(t.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="text-right">
                    <span
                      className={`font-bold ${t.delta >= 0 ? 'text-emerald-700' : 'text-red-700'}`}
                    >
                      {t.delta >= 0 ? `+${t.delta}` : t.delta}
                    </span>
                    <p className="text-xs text-slate-500">Balance: {t.balanceAfter}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
