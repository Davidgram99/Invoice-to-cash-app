import { useGetDashboardStats } from "@workspace/api-client-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, CircleCheckBig, CircleAlert, CreditCard, Plus, ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function Dashboard() {
  const { data: stats, isLoading } = useGetDashboardStats();

  if (isLoading || !stats) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-slate-900 tracking-tight">Overview</h1>
          <p className="text-slate-500 mt-1.5 text-sm sm:text-base">Here's what's happening with your business today.</p>
        </div>
        <div className="flex gap-3">
          <Button asChild variant="outline" className="bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900 shadow-sm rounded-xl">
            <Link href="/clients/new">Add Client</Link>
          </Button>
          <Button asChild className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-600/25 rounded-xl">
            <Link href="/invoices/new">
              <Plus className="w-4 h-4 mr-2" />
              New Invoice
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <Card className="border-none shadow-sm rounded-2xl bg-indigo-600 text-white overflow-hidden">
          <CardContent className="p-6">
            <div className="flex items-start justify-between mb-6">
              <p className="text-sm font-medium text-indigo-100">Total Outstanding</p>
              <div className="p-2.5 rounded-xl bg-white/20">
                <CreditCard className="w-5 h-5 text-white" />
              </div>
            </div>
            <h3 className="text-3xl font-bold tracking-tight">{formatCurrency(stats.totalDue, "USD")}</h3>
          </CardContent>
        </Card>

        <Card className="border border-slate-100 shadow-sm rounded-2xl bg-white overflow-hidden">
          <CardContent className="p-6">
            <div className="flex items-start justify-between mb-4">
              <p className="text-sm font-medium text-slate-500">Total Paid</p>
              <div className="p-2.5 rounded-xl bg-emerald-50">
                <CircleCheckBig className="w-5 h-5 text-emerald-500" />
              </div>
            </div>
            <h3 className="text-3xl font-bold text-slate-900 tracking-tight">{formatCurrency(stats.totalPaid, "USD")}</h3>
            <p className="text-sm text-emerald-600 mt-2 font-medium">From {stats.totalInvoices} invoice{stats.totalInvoices !== 1 ? "s" : ""}</p>
          </CardContent>
        </Card>

        <Card className="border border-slate-100 shadow-sm rounded-2xl bg-white overflow-hidden">
          <CardContent className="p-6">
            <div className="flex items-start justify-between mb-4">
              <p className="text-sm font-medium text-slate-500">Total Overdue</p>
              <div className="p-2.5 rounded-xl bg-rose-50">
                <CircleAlert className="w-5 h-5 text-rose-500" />
              </div>
            </div>
            <h3 className="text-3xl font-bold text-rose-600 tracking-tight">{formatCurrency(stats.totalOverdue, "USD")}</h3>
            <p className="text-sm text-rose-500 mt-2 font-medium">{stats.overdueCount} overdue invoice{stats.overdueCount !== 1 ? "s" : ""}</p>
          </CardContent>
        </Card>

        <Card className="border border-slate-100 shadow-sm rounded-2xl bg-white overflow-hidden">
          <CardContent className="p-6">
            <div className="flex items-start justify-between mb-4">
              <p className="text-sm font-medium text-slate-500">Draft / Pending</p>
              <div className="p-2.5 rounded-xl bg-amber-50">
                <FileText className="w-5 h-5 text-amber-500" />
              </div>
            </div>
            <h3 className="text-3xl font-bold text-slate-900 tracking-tight">{(stats.draftCount ?? 0) + (stats.sentCount ?? 0) + ((stats as any).dueSoonCount ?? 0)}</h3>
            <p className="text-sm text-slate-500 mt-2 font-medium">{stats.draftCount ?? 0} draft · {stats.sentCount ?? 0} pending · {(stats as any).dueSoonCount ?? 0} due soon</p>
          </CardContent>
        </Card>
      </div>

      <Card className="border border-slate-100 shadow-sm rounded-2xl bg-white overflow-hidden">
        <CardHeader className="px-6 py-5 border-b border-slate-100 flex flex-row items-center justify-between">
          <CardTitle className="text-base font-semibold text-slate-900">Recent Invoices</CardTitle>
          <Button asChild variant="ghost" size="sm" className="text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg text-xs">
            <Link href="/invoices">
              View All
              <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          {!stats.recentInvoices || stats.recentInvoices.length === 0 ? (
            <div className="text-center py-14 px-6">
              <div className="w-16 h-16 bg-slate-50 rounded-xl flex items-center justify-center mx-auto mb-4 border border-slate-100">
                <FileText className="w-8 h-8 text-slate-300" />
              </div>
              <p className="text-slate-400 text-sm">No invoices yet. Create your first invoice to get started.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-slate-500 uppercase tracking-wider bg-slate-50 border-b border-slate-100">
                  <tr>
                    <th className="px-6 py-4 font-medium">Invoice</th>
                    <th className="px-6 py-4 font-medium">Client</th>
                    <th className="px-6 py-4 font-medium">Due Date</th>
                    <th className="px-6 py-4 font-medium">Amount</th>
                    <th className="px-6 py-4 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stats.recentInvoices?.map((invoice) => (
                    <tr key={invoice.id} className="hover:bg-slate-50/80 transition-colors group">
                      <td className="px-6 py-4 font-medium">
                        <Link href={`/invoices/${invoice.id}`} className="text-slate-900 group-hover:text-indigo-600 transition-colors font-semibold">
                          {invoice.invoiceNumber}
                        </Link>
                      </td>
                      <td className="px-6 py-4 text-slate-600">{invoice.clientName || 'Unknown Client'}</td>
                      <td className="px-6 py-4 text-slate-500">{formatDate(invoice.dueDate)}</td>
                      <td className="px-6 py-4 font-semibold text-slate-900">
                        {formatCurrency(invoice.total, invoice.currency)}
                      </td>
                      <td className="px-6 py-4">
                        <Badge
                          variant="secondary"
                          className={
                            invoice.status === 'paid'     ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-100 border-none' :
                            invoice.status === 'overdue'  ? 'bg-rose-100 text-rose-700 hover:bg-rose-100 border-none' :
                            invoice.status === 'due_soon' ? 'bg-amber-100 text-amber-700 hover:bg-amber-100 border-none' :
                            invoice.status === 'pending'  ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-100 border-none' :
                            'bg-slate-100 text-slate-700 hover:bg-slate-100 border-none'
                          }
                        >
                          {invoice.status === 'due_soon' ? 'Due Soon' : invoice.status.charAt(0).toUpperCase() + invoice.status.slice(1)}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
