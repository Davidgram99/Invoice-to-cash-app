import { useState, useEffect } from "react";
import { useParams, Link, useLocation } from "wouter";
import {
  useGetInvoice,
  useMarkInvoiceSent,
  useCreatePayment,
  useDeleteInvoice,
  getGetInvoiceQueryKey,
  getListInvoicesQueryKey
} from "@workspace/api-client-react";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Send, CreditCard, Trash2, CheckCircle, FileText, Bell, AlertTriangle, Clock, Zap } from "lucide-react";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const STATUS_STYLES: Record<string, string> = {
  paid:     "bg-emerald-100 text-emerald-700",
  overdue:  "bg-rose-100 text-rose-700",
  due_soon: "bg-amber-100 text-amber-700",
  pending:  "bg-indigo-100 text-indigo-700",
  draft:    "bg-slate-100 text-slate-700",
};

const STATUS_LABELS: Record<string, string> = {
  paid:     "Paid",
  overdue:  "Overdue",
  due_soon: "Due Soon",
  pending:  "Pending",
  draft:    "Draft",
};

const URGENCY_CONFIG: Record<string, { label: string; className: string; icon: React.ElementType; banner: string }> = {
  medium: {
    label: "Due Soon",
    className: "bg-amber-50 border-amber-200 text-amber-800",
    icon: Clock,
    banner: "This invoice is due within 3 days. Consider sending a reminder.",
  },
  high: {
    label: "High Priority",
    className: "bg-orange-50 border-orange-200 text-orange-800",
    icon: AlertTriangle,
    banner: "This invoice is overdue by less than 5 days. Send a reminder now.",
  },
  critical: {
    label: "Critical",
    className: "bg-rose-50 border-rose-200 text-rose-800",
    icon: Zap,
    banner: "This invoice is more than 5 days overdue. Immediate action required.",
  },
};

export default function InvoiceDetail() {
  const { id } = useParams<{ id: string }>();
  const invoiceId = parseInt(id!, 10);
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: invoice, isLoading } = useGetInvoice(invoiceId);
  const markSentMutation = useMarkInvoiceSent();
  const deleteMutation = useDeleteInvoice();
  const recordPaymentMutation = useCreatePayment();

  const remindMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/invoices/${invoiceId}/remind`, { method: "POST" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to send reminder");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: getGetInvoiceQueryKey(invoiceId) });
      toast({ title: "Reminder sent", description: "A nudge message has been logged for this client." });
    },
    onError: (err: Error) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [paymentNotes, setPaymentNotes] = useState("");

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    if (searchParams.get("action") === "pay" && invoice && invoice.status !== 'paid') {
      setPaymentAmount(String(invoice.amountDue));
      setPaymentModalOpen(true);
      window.history.replaceState({}, '', `/invoices/${invoiceId}`);
    }
  }, [invoice, invoiceId]);

  if (isLoading || !invoice) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  const urgencyLevel = (invoice as any).urgencyLevel as string | undefined;
  const urgencyConfig = urgencyLevel ? URGENCY_CONFIG[urgencyLevel] : null;
  const reminders: Array<{ id: number; message: string; invoiceStatus: string; sentAt: string }> = (invoice as any).reminders ?? [];

  const handleMarkSent = () => {
    markSentMutation.mutate({ id: invoiceId }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetInvoiceQueryKey(invoiceId) });
        queryClient.invalidateQueries({ queryKey: getListInvoicesQueryKey() });
        toast({ title: "Invoice marked as sent" });
      },
      onError: (err) => toast({ title: "Failed to update", description: err.message, variant: "destructive" })
    });
  };

  const handleDelete = () => {
    if (window.confirm("Are you sure you want to delete this invoice?")) {
      deleteMutation.mutate({ id: invoiceId }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListInvoicesQueryKey() });
          toast({ title: "Invoice deleted" });
          setLocation("/invoices");
        },
        onError: (err) => toast({ title: "Failed to delete", description: err.message, variant: "destructive" })
      });
    }
  };

  const openPaymentModal = () => {
    setPaymentAmount(String(invoice.amountDue));
    setPaymentDate(new Date().toISOString().split('T')[0]);
    setPaymentNotes("");
    setPaymentModalOpen(true);
  };

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(paymentAmount);
    if (isNaN(amount) || amount <= 0) {
      toast({ title: "Invalid amount", variant: "destructive" });
      return;
    }
    recordPaymentMutation.mutate({
      id: invoiceId,
      data: { amount, paymentDate, notes: paymentNotes || null }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetInvoiceQueryKey(invoiceId) });
        queryClient.invalidateQueries({ queryKey: getListInvoicesQueryKey() });
        toast({ title: "Payment recorded successfully" });
        setPaymentModalOpen(false);
      },
      onError: (err) => toast({ title: "Failed to record payment", description: err.message, variant: "destructive" })
    });
  };

  const canRemind = invoice.status === 'pending' || invoice.status === 'due_soon' || invoice.status === 'overdue';

  return (
    <div className="max-w-4xl mx-auto space-y-5 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-12">

      {urgencyConfig && (
        <div className={`flex items-start gap-3 px-5 py-4 rounded-2xl border ${urgencyConfig.className}`}>
          <urgencyConfig.icon className="w-5 h-5 mt-0.5 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm">{urgencyConfig.label}</p>
            <p className="text-sm opacity-80 mt-0.5">{urgencyConfig.banner}</p>
          </div>
          {canRemind && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => remindMutation.mutate()}
              disabled={remindMutation.isPending}
              className="shrink-0 rounded-xl border-current bg-transparent hover:bg-white/50 text-xs"
            >
              <Bell className="w-3.5 h-3.5 mr-1.5" />
              {remindMutation.isPending ? "Sending..." : "Send Nudge"}
            </Button>
          )}
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="icon" asChild className="rounded-xl border-slate-200 bg-white hover:bg-slate-50 shadow-sm shrink-0">
            <Link href="/invoices">
              <ArrowLeft className="w-5 h-5 text-slate-600" />
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-display font-bold text-slate-900 tracking-tight">{invoice.invoiceNumber}</h1>
              <Badge className={`${STATUS_STYLES[invoice.status] ?? STATUS_STYLES.draft} border-none`}>
                {STATUS_LABELS[invoice.status] ?? invoice.status}
              </Badge>
              {urgencyLevel && urgencyLevel !== 'low' && (
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                  urgencyLevel === 'medium' ? 'bg-amber-100 text-amber-700' :
                  urgencyLevel === 'high' ? 'bg-orange-100 text-orange-700' :
                  'bg-rose-100 text-rose-700'
                }`}>
                  {urgencyLevel.charAt(0).toUpperCase() + urgencyLevel.slice(1)} Urgency
                </span>
              )}
            </div>
            <p className="text-slate-500 mt-0.5 text-sm">
              {(invoice as any).clientName || 'Unknown Client'} · Due {formatDate(invoice.dueDate)}
            </p>
          </div>
        </div>

        <div className="flex gap-2 flex-wrap ml-14 sm:ml-0">
          {invoice.status === 'draft' && (
            <Button variant="outline" onClick={handleMarkSent} disabled={markSentMutation.isPending} className="rounded-xl border-slate-200 bg-white hover:bg-slate-50 text-slate-700 shadow-sm">
              <Send className="w-4 h-4 mr-2 text-indigo-500" />
              Mark as Sent
            </Button>
          )}
          {canRemind && (
            <Button variant="outline" onClick={() => remindMutation.mutate()} disabled={remindMutation.isPending} className="rounded-xl border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-700 shadow-sm">
              <Bell className="w-4 h-4 mr-2" />
              {remindMutation.isPending ? "Sending..." : "Send Reminder"}
            </Button>
          )}
          {invoice.status !== 'paid' && (
            <Button onClick={openPaymentModal} className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20">
              <CreditCard className="w-4 h-4 mr-2" />
              Record Payment
            </Button>
          )}
          <Button variant="outline" onClick={handleDelete} disabled={deleteMutation.isPending} className="rounded-xl border-rose-200 bg-white hover:bg-rose-50 text-rose-600 shadow-sm">
            <Trash2 className="w-4 h-4 mr-2" />
            Delete
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2 border border-slate-100 shadow-sm rounded-2xl bg-white overflow-hidden">
          <CardHeader className="px-6 py-5 border-b border-slate-100">
            <CardTitle className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <FileText className="w-4 h-4 text-indigo-500" />
              Invoice Details
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-100">
                  <tr>
                    <th className="text-left px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">Description</th>
                    <th className="text-right px-6 py-3 text-xs font-medium text-slate-500 uppercase tracking-wider">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoice.items.map((item, index) => (
                    <tr key={index}>
                      <td className="px-6 py-4 text-slate-700">{item.description}</td>
                      <td className="px-6 py-4 text-right font-medium text-slate-900">{formatCurrency(item.price, invoice.currency)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-slate-200 bg-slate-50/50">
                  <tr>
                    <td className="px-6 py-4 font-bold text-slate-900">Total</td>
                    <td className="px-6 py-4 text-right font-black text-indigo-600 text-xl">{formatCurrency(invoice.total, invoice.currency)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            {invoice.notes && (
              <div className="px-6 py-5 border-t border-slate-100 bg-slate-50/50">
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-2">Notes</p>
                <p className="text-sm text-slate-600">{invoice.notes}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-5">
          <Card className="border border-slate-100 shadow-sm rounded-2xl bg-white overflow-hidden">
            <CardHeader className="px-6 py-4 border-b border-slate-100">
              <CardTitle className="text-sm font-semibold text-slate-900">Payment Summary</CardTitle>
            </CardHeader>
            <CardContent className="p-6 space-y-4">
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">Invoice Total</span>
                <span className="font-semibold text-slate-900">{formatCurrency(invoice.total, invoice.currency)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-slate-500">Amount Paid</span>
                <span className="font-semibold text-emerald-600">{formatCurrency(invoice.amountPaid, invoice.currency)}</span>
              </div>
              <div className="w-full h-px bg-slate-200"></div>
              <div className="flex justify-between">
                <span className="font-semibold text-slate-700">Balance Due</span>
                <span className={`font-black text-lg ${invoice.amountDue > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                  {formatCurrency(invoice.amountDue, invoice.currency)}
                </span>
              </div>
              {invoice.status === 'paid' && (
                <div className="flex items-center gap-2 text-emerald-600 bg-emerald-50 rounded-xl px-3 py-2 mt-2">
                  <CheckCircle className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-medium">Fully paid</span>
                </div>
              )}
            </CardContent>
          </Card>

          {invoice.payments && invoice.payments.length > 0 && (
            <Card className="border border-slate-100 shadow-sm rounded-2xl bg-white overflow-hidden">
              <CardHeader className="px-6 py-4 border-b border-slate-100">
                <CardTitle className="text-sm font-semibold text-slate-900">Payment History</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y divide-slate-100">
                  {invoice.payments.map((payment) => (
                    <div key={payment.id} className="px-6 py-4 flex justify-between items-center">
                      <div>
                        <p className="text-sm font-medium text-slate-700">{formatDate(payment.paymentDate)}</p>
                        {payment.notes && <p className="text-xs text-slate-400 mt-0.5">{payment.notes}</p>}
                      </div>
                      <span className="text-sm font-bold text-emerald-600">+{formatCurrency(payment.amount, invoice.currency)}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {reminders.length > 0 && (
            <Card className="border border-slate-100 shadow-sm rounded-2xl bg-white overflow-hidden">
              <CardHeader className="px-6 py-4 border-b border-slate-100">
                <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <Bell className="w-4 h-4 text-amber-500" />
                  Reminders Sent ({reminders.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y divide-slate-100">
                  {reminders.map((r) => (
                    <div key={r.id} className="px-6 py-4">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                          {formatDate(r.sentAt)}
                        </span>
                        <Badge variant="secondary" className={`text-xs border-none ${
                          r.invoiceStatus === 'overdue' ? 'bg-rose-100 text-rose-700' :
                          r.invoiceStatus === 'due_soon' ? 'bg-amber-100 text-amber-700' :
                          'bg-indigo-100 text-indigo-700'
                        }`}>
                          {STATUS_LABELS[r.invoiceStatus] ?? r.invoiceStatus}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed italic">"{r.message}"</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <Dialog open={paymentModalOpen} onOpenChange={setPaymentModalOpen}>
        <DialogContent className="rounded-2xl border-none shadow-2xl max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-display font-bold">Record Payment</DialogTitle>
            <DialogDescription className="text-slate-500">
              Record a payment for invoice {invoice.invoiceNumber}. Balance due: <span className="font-semibold text-rose-600">{formatCurrency(invoice.amountDue, invoice.currency)}</span>
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRecordPayment}>
            <div className="grid gap-5 py-4">
              <div className="space-y-2">
                <Label htmlFor="amount" className="text-slate-700 font-medium">Amount Received ({invoice.currency})</Label>
                <Input
                  id="amount"
                  type="number"
                  step="0.01"
                  required
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  max={invoice.amountDue}
                  className="h-11 rounded-xl bg-slate-50 border-slate-200 text-lg font-semibold focus-visible:ring-emerald-500"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="date" className="text-slate-700 font-medium">Payment Date</Label>
                <Input
                  id="date"
                  type="date"
                  required
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="h-11 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-emerald-500"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="paynotes" className="text-slate-700 font-medium">Internal Notes (Optional)</Label>
                <Textarea
                  id="paynotes"
                  placeholder="e.g. Check #1234, Bank transfer..."
                  value={paymentNotes}
                  onChange={(e) => setPaymentNotes(e.target.value)}
                  className="resize-none h-20 rounded-xl bg-slate-50 border-slate-200 focus-visible:ring-emerald-500"
                />
              </div>
            </div>
            <DialogFooter className="mt-4 sm:space-x-3">
              <Button type="button" variant="outline" className="rounded-xl border-slate-200 bg-white" onClick={() => setPaymentModalOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={recordPaymentMutation.isPending} className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20">
                {recordPaymentMutation.isPending ? "Saving..." : "Record Payment"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
