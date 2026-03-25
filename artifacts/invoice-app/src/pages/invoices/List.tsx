import { useListInvoices, useDeleteInvoice, useMarkInvoiceSent, getListInvoicesQueryKey } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { FileText, Plus, MoreHorizontal, Eye, Trash2, Send, CreditCard, Bell } from "lucide-react";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const STATUS_STYLES: Record<string, string> = {
  paid:     "bg-emerald-100 text-emerald-700 hover:bg-emerald-100 border-none",
  overdue:  "bg-rose-100 text-rose-700 hover:bg-rose-100 border-none",
  due_soon: "bg-amber-100 text-amber-700 hover:bg-amber-100 border-none",
  pending:  "bg-indigo-100 text-indigo-700 hover:bg-indigo-100 border-none",
  draft:    "bg-slate-100 text-slate-700 hover:bg-slate-100 border-none",
};

const STATUS_LABELS: Record<string, string> = {
  paid:     "Paid",
  overdue:  "Overdue",
  due_soon: "Due Soon",
  pending:  "Pending",
  draft:    "Draft",
};

const URGENCY_STYLES: Record<string, string> = {
  low:      "bg-slate-100 text-slate-500",
  medium:   "bg-amber-100 text-amber-600",
  high:     "bg-orange-100 text-orange-600",
  critical: "bg-rose-100 text-rose-600",
};

const URGENCY_LABELS: Record<string, string> = {
  low:      "Low",
  medium:   "Medium",
  high:     "High",
  critical: "Critical",
};

export default function InvoicesList() {
  const { data: invoices, isLoading } = useListInvoices();
  const deleteMutation = useDeleteInvoice();
  const markSentMutation = useMarkInvoiceSent();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const remindMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/invoices/${id}/remind`, { method: "POST" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to send reminder");
      }
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Reminder sent", description: "The client nudge message has been logged." });
    },
    onError: (err: Error) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const handleDelete = (id: number) => {
    if (window.confirm("Are you sure you want to delete this invoice?")) {
      deleteMutation.mutate({ id }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListInvoicesQueryKey() });
          toast({ title: "Invoice deleted" });
        },
        onError: (err) => toast({ title: "Error", description: err.message, variant: "destructive" })
      });
    }
  };

  const handleMarkSent = (id: number) => {
    markSentMutation.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListInvoicesQueryKey() });
        toast({ title: "Invoice marked as sent" });
      },
      onError: (err) => toast({ title: "Error", description: err.message, variant: "destructive" })
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold text-slate-900 tracking-tight">Invoices</h1>
          <p className="text-slate-500 mt-1">Manage, send, and track your invoices.</p>
        </div>
        <Button asChild className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-600/25 rounded-xl">
          <Link href="/invoices/new">
            <Plus className="w-4 h-4 mr-2" />
            New Invoice
          </Link>
        </Button>
      </div>

      <Card className="border border-slate-100 shadow-sm rounded-2xl bg-white overflow-hidden">
        <CardContent className="p-0">
          {!invoices || invoices.length === 0 ? (
            <div className="text-center py-20 px-6">
              <div className="w-20 h-20 bg-indigo-50 rounded-2xl flex items-center justify-center mx-auto mb-5 border border-indigo-100 shadow-inner">
                <FileText className="w-10 h-10 text-indigo-500" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">No invoices yet</h3>
              <p className="text-slate-500 mb-8 max-w-md mx-auto">
                Create your first invoice to bill a client and get paid faster.
              </p>
              <Button asChild className="rounded-xl shadow-sm">
                <Link href="/invoices/new">Create Your First Invoice</Link>
              </Button>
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
                    <th className="px-6 py-4 font-medium">Urgency</th>
                    <th className="px-6 py-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoices.map((invoice) => (
                    <tr key={invoice.id} className="hover:bg-slate-50/80 transition-colors group">
                      <td className="px-6 py-4">
                        <Link href={`/invoices/${invoice.id}`} className="font-semibold text-slate-900 group-hover:text-indigo-600 transition-colors">
                          {invoice.invoiceNumber}
                        </Link>
                      </td>
                      <td className="px-6 py-4 text-slate-600">{(invoice as any).clientName || 'Unknown'}</td>
                      <td className="px-6 py-4 text-slate-500">{formatDate(invoice.dueDate)}</td>
                      <td className="px-6 py-4">
                        <div>
                          <p className="font-semibold text-slate-900">{formatCurrency(invoice.total, invoice.currency)}</p>
                          {invoice.amountDue > 0 && invoice.status !== 'paid' && (
                            <p className="text-xs text-rose-500">{formatCurrency(invoice.amountDue, invoice.currency)} due</p>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant="secondary" className={STATUS_STYLES[invoice.status] ?? STATUS_STYLES.draft}>
                          {STATUS_LABELS[invoice.status] ?? invoice.status}
                        </Badge>
                      </td>
                      <td className="px-6 py-4">
                        {(invoice as any).urgencyLevel && (invoice as any).urgencyLevel !== 'low' ? (
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${URGENCY_STYLES[(invoice as any).urgencyLevel]}`}>
                            {URGENCY_LABELS[(invoice as any).urgencyLevel]}
                          </span>
                        ) : (
                          <span className="text-slate-300 text-xs">—</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2">
                          {(invoice.status === 'pending' || invoice.status === 'due_soon' || invoice.status === 'overdue') && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => remindMutation.mutate(invoice.id)}
                              disabled={remindMutation.isPending}
                              className={`h-8 rounded-lg text-xs font-semibold border shadow-sm ${
                                invoice.status === 'overdue'
                                  ? 'border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100'
                                  : invoice.status === 'due_soon'
                                  ? 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
                                  : 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
                              }`}
                            >
                              <Bell className="w-3.5 h-3.5 mr-1.5" />
                              Send Nudge
                            </Button>
                          )}

                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100">
                                <MoreHorizontal className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-52 rounded-xl shadow-lg border-slate-200 p-1">
                              <DropdownMenuLabel className="text-xs text-slate-500 uppercase tracking-wider px-2 py-1.5">Actions</DropdownMenuLabel>
                              <DropdownMenuItem asChild className="cursor-pointer rounded-lg">
                                <Link href={`/invoices/${invoice.id}`}>
                                  <Eye className="w-4 h-4 mr-2 text-slate-400" />
                                  View Details
                                </Link>
                              </DropdownMenuItem>

                              {invoice.status === 'draft' && (
                                <DropdownMenuItem className="cursor-pointer rounded-lg" onClick={() => handleMarkSent(invoice.id)}>
                                  <Send className="w-4 h-4 mr-2 text-indigo-500" />
                                  Mark as Sent
                                </DropdownMenuItem>
                              )}

                              {(invoice.status === 'pending' || invoice.status === 'due_soon' || invoice.status === 'overdue' || invoice.status === 'draft') && (
                                <DropdownMenuItem asChild className="cursor-pointer rounded-lg text-emerald-600 focus:text-emerald-700 focus:bg-emerald-50">
                                  <Link href={`/invoices/${invoice.id}?action=pay`}>
                                    <CreditCard className="w-4 h-4 mr-2" />
                                    Record Payment
                                  </Link>
                                </DropdownMenuItem>
                              )}

                              <DropdownMenuSeparator className="bg-slate-100 my-1" />
                              <DropdownMenuItem
                                className="text-rose-600 focus:text-rose-700 focus:bg-rose-50 cursor-pointer rounded-lg"
                                onClick={() => handleDelete(invoice.id)}
                              >
                                <Trash2 className="w-4 h-4 mr-2" />
                                Delete Invoice
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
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
