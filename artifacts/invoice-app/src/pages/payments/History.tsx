import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { formatDate } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CreditCard, ArrowUpRight, TrendingUp, Calendar, Download, Hash } from "lucide-react";

type PaymentRecord = {
  id: number;
  invoiceId: number;
  amount: number;
  paymentDate: string;
  notes: string | null;
  createdAt: string;
  invoiceNumber: string | null;
  currency: string;
  clientName: string | null;
};

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: "$",
  GBP: "£",
  EUR: "€",
};

function formatCurrencyAmount(amount: number, currency: string) {
  const symbol = CURRENCY_SYMBOLS[currency] ?? "$";
  return `${symbol}${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function groupByMonth(payments: PaymentRecord[]) {
  const groups: Record<string, PaymentRecord[]> = {};
  const sortedPayments = [...payments].sort((a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime());
  
  sortedPayments.forEach((p) => {
    const date = new Date(p.paymentDate);
    const key = date.toLocaleString("default", { month: "long", year: "numeric" });
    if (!groups[key]) groups[key] = [];
    groups[key].push(p);
  });
  return groups;
}

function exportToCsv(payments: PaymentRecord[]) {
  const headers = ["Date", "Client", "Invoice #", "Amount", "Currency", "Notes"];
  const rows = payments.map((p) => [
    p.paymentDate,
    p.clientName ?? "",
    p.invoiceNumber ?? "",
    p.amount.toFixed(2),
    p.currency,
    p.notes ?? "",
  ]);

  const csvContent = [headers, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
    .join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `payments-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export default function PaymentHistory() {
  const { data: payments = [], isLoading } = useQuery<PaymentRecord[]>({
    queryKey: ["payments"],
    queryFn: async () => {
      const res = await fetch("/api/payments");
      if (!res.ok) throw new Error("Failed to fetch payments");
      return res.json();
    },
  });

  const totalCollected = payments.reduce((sum, p) => sum + p.amount, 0);
  const thisMonth = payments.filter((p) => {
    const d = new Date(p.paymentDate);
    const now = new Date();
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });
  const thisMonthTotal = thisMonth.reduce((sum, p) => sum + p.amount, 0);

  const grouped = groupByMonth(payments);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-12">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-slate-900 tracking-tight">Payment History</h1>
          <p className="mt-1 text-slate-500">A full record of all payments received.</p>
        </div>
        <Button
          variant="outline"
          className="bg-white border-slate-200 shadow-sm rounded-xl text-slate-700 hover:text-indigo-600"
          onClick={() => exportToCsv(payments)}
          disabled={payments.length === 0}
        >
          <Download className="w-4 h-4 mr-2" />
          Export CSV
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <Card className="border border-slate-100 shadow-sm rounded-2xl bg-white">
          <CardContent className="p-6">
            <div className="flex items-start justify-between mb-4">
              <p className="text-sm font-medium text-slate-500">Total Collected (All Time)</p>
              <div className="p-2.5 rounded-xl bg-emerald-50">
                <TrendingUp className="w-5 h-5 text-emerald-500" />
              </div>
            </div>
            <h3 className="text-3xl font-bold text-slate-900 tracking-tight">{formatCurrencyAmount(totalCollected, "USD")}</h3>
            <p className="text-sm text-slate-400 mt-1.5">across all time</p>
          </CardContent>
        </Card>

        <Card className="border border-slate-100 shadow-sm rounded-2xl bg-white">
          <CardContent className="p-6">
            <div className="flex items-start justify-between mb-4">
              <p className="text-sm font-medium text-slate-500">This Month</p>
              <div className="p-2.5 rounded-xl bg-indigo-50">
                <Calendar className="w-5 h-5 text-indigo-500" />
              </div>
            </div>
            <h3 className="text-3xl font-bold text-slate-900 tracking-tight">{formatCurrencyAmount(thisMonthTotal, "USD")}</h3>
            <p className="text-sm text-slate-400 mt-1.5">{thisMonth.length} payment{thisMonth.length !== 1 ? "s" : ""} this month</p>
          </CardContent>
        </Card>

        <Card className="border border-slate-100 shadow-sm rounded-2xl bg-white">
          <CardContent className="p-6">
            <div className="flex items-start justify-between mb-4">
              <p className="text-sm font-medium text-slate-500">Total Transactions</p>
              <div className="p-2.5 rounded-xl bg-amber-50">
                <Hash className="w-5 h-5 text-amber-500" />
              </div>
            </div>
            <h3 className="text-3xl font-bold text-slate-900 tracking-tight">{payments.length}</h3>
            <p className="text-sm text-slate-400 mt-1.5">payment{payments.length !== 1 ? "s" : ""} recorded</p>
          </CardContent>
        </Card>
      </div>

      {payments.length === 0 ? (
        <Card className="border border-slate-100 shadow-sm rounded-2xl bg-white">
          <CardContent className="py-20 text-center">
            <div className="w-20 h-20 bg-emerald-50 rounded-2xl flex items-center justify-center mx-auto mb-5 border border-emerald-100">
              <CreditCard className="w-10 h-10 text-emerald-400" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-2">No payments yet</h3>
            <p className="text-slate-500 mb-6 max-w-sm mx-auto">Record payments against your invoices and they'll appear here.</p>
            <Button asChild variant="outline" className="rounded-xl border-slate-200 bg-white">
              <Link href="/invoices">Go to Invoices</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-8">
          {Object.entries(grouped).map(([month, monthPayments]) => {
            const monthTotal = monthPayments.reduce((s, p) => s + p.amount, 0);
            return (
              <div key={month}>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wider">{month}</h2>
                  <span className="text-sm font-bold text-slate-700">{formatCurrencyAmount(monthTotal, "USD")}</span>
                </div>
                <Card className="border border-slate-100 shadow-sm rounded-2xl bg-white overflow-hidden">
                  <div className="divide-y divide-slate-100">
                    {monthPayments.map((payment) => (
                      <div key={payment.id} className="flex items-center justify-between px-6 py-4 hover:bg-slate-50 transition-colors group">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center border border-emerald-100 shrink-0">
                            <CreditCard className="w-5 h-5 text-emerald-500" />
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900 text-sm">
                              {payment.clientName || "Unknown Client"}
                            </p>
                            <div className="flex items-center gap-2 mt-0.5">
                              {payment.invoiceNumber && (
                                <span className="text-xs text-slate-400 font-mono">{payment.invoiceNumber}</span>
                              )}
                              <span className="text-xs text-slate-400">{formatDate(payment.paymentDate)}</span>
                              {payment.notes && (
                                <span className="text-xs text-slate-400 italic truncate max-w-[150px]">· {payment.notes}</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-4 shrink-0 ml-4">
                          <span className="font-black text-emerald-600 text-xl tracking-tight">
                            +{formatCurrencyAmount(payment.amount, payment.currency)}
                          </span>
                          {payment.invoiceId && (
                            <Button variant="outline" size="icon" className="w-9 h-9 rounded-xl border-slate-200 text-slate-400 bg-white hover:text-indigo-600 hover:border-indigo-200 hover:bg-indigo-50 shadow-sm opacity-0 group-hover:opacity-100 focus:opacity-100 transition-all" asChild>
                              <Link href={`/invoices/${payment.invoiceId}`}>
                                <ArrowUpRight className="w-4 h-4" />
                              </Link>
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
