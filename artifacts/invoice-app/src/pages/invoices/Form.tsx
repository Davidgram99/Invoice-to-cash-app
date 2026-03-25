import { useLocation } from "wouter";
import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { 
  useCreateInvoice, 
  useListClients, 
  getListInvoicesQueryKey 
} from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Save, Plus, Trash2, Hash } from "lucide-react";
import { Link } from "wouter";
import { generateInvoiceNumber, formatCurrency } from "@/lib/utils";

const invoiceSchema = z.object({
  clientId: z.coerce.number().min(1, "Please select a client"),
  invoiceNumber: z.string().min(1, "Invoice number is required"),
  currency: z.enum(['USD', 'GBP', 'EUR'] as const),
  dueDate: z.string().min(1, "Due date is required"),
  notes: z.string().optional(),
  items: z.array(z.object({
    description: z.string().min(1, "Description is required"),
    price: z.coerce.number().min(0, "Price cannot be negative")
  })).min(1, "At least one item is required")
});

type InvoiceFormData = z.infer<typeof invoiceSchema>;

export default function InvoiceForm() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: clients, isLoading: isLoadingClients } = useListClients();
  const createMutation = useCreateInvoice();

  const form = useForm<InvoiceFormData>({
    resolver: zodResolver(invoiceSchema),
    defaultValues: {
      clientId: 0,
      invoiceNumber: generateInvoiceNumber(),
      currency: "USD",
      dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      notes: "",
      items: [{ description: "", price: 0 }]
    }
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "items"
  });

  const watchItems = form.watch("items");
  const watchCurrency = form.watch("currency");
  
  const total = watchItems.reduce((sum, item) => {
    const price = parseFloat(item.price as unknown as string) || 0;
    return sum + price;
  }, 0);

  const onSubmit = (data: InvoiceFormData) => {
    createMutation.mutate({ data }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListInvoicesQueryKey() });
        toast({ title: "Invoice created successfully" });
        setLocation("/invoices");
      },
      onError: (err) => toast({ title: "Failed to create invoice", description: err.message, variant: "destructive" })
    });
  };

  const isPending = createMutation.isPending;

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-28">
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" asChild className="rounded-xl border-slate-200 bg-white hover:bg-slate-50 shadow-sm">
          <Link href="/invoices">
            <ArrowLeft className="w-5 h-5 text-slate-600" />
          </Link>
        </Button>
        <div>
          <h1 className="text-3xl font-display font-bold text-slate-900 tracking-tight">New Invoice</h1>
          <p className="text-slate-500 mt-1">Create and send a new invoice to your client.</p>
        </div>
      </div>

      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card className="border border-slate-100 shadow-sm rounded-2xl bg-white overflow-hidden">
          <CardContent className="p-6 sm:p-10 space-y-10">
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 bg-slate-50 p-6 rounded-2xl border border-slate-100">
              <div className="space-y-2">
                <Label className="text-slate-700 font-medium">Client <span className="text-rose-500">*</span></Label>
                {isLoadingClients ? (
                  <div className="h-11 bg-slate-100 animate-pulse rounded-xl"></div>
                ) : (
                  <select 
                    className="w-full h-11 px-3 py-2 border border-slate-200 bg-white rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                    {...form.register("clientId")}
                  >
                    <option value={0}>Select a client...</option>
                    {clients?.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                )}
                {form.formState.errors.clientId && (
                  <p className="text-rose-500 text-xs">{form.formState.errors.clientId.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label className="text-slate-700 font-medium flex items-center gap-1.5">
                  <Hash className="w-3.5 h-3.5 text-slate-400" /> Invoice Number <span className="text-rose-500">*</span>
                </Label>
                <Input 
                  placeholder="INV-2501-0001" 
                  className="bg-white border-slate-200 focus-visible:ring-indigo-600 rounded-xl h-11 font-mono"
                  {...form.register("invoiceNumber")} 
                />
                {form.formState.errors.invoiceNumber && (
                  <p className="text-rose-500 text-xs">{form.formState.errors.invoiceNumber.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Label className="text-slate-700 font-medium">Currency</Label>
                <select 
                  className="w-full h-11 px-3 py-2 border border-slate-200 bg-white rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  {...form.register("currency")}
                >
                  <option value="USD">USD — US Dollar</option>
                  <option value="GBP">GBP — British Pound</option>
                  <option value="EUR">EUR — Euro</option>
                </select>
              </div>

              <div className="space-y-2">
                <Label className="text-slate-700 font-medium">Due Date <span className="text-rose-500">*</span></Label>
                <Input 
                  type="date"
                  className="bg-white border-slate-200 focus-visible:ring-indigo-600 rounded-xl h-11"
                  {...form.register("dueDate")} 
                />
                {form.formState.errors.dueDate && (
                  <p className="text-rose-500 text-xs">{form.formState.errors.dueDate.message}</p>
                )}
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900">Line Items</h2>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => append({ description: "", price: 0 })}
                  className="rounded-lg border-slate-200 text-slate-600 hover:text-indigo-600 hover:border-indigo-200 bg-white text-xs"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  Add Item
                </Button>
              </div>

              <div className="border border-slate-200 rounded-2xl overflow-hidden">
                <div className="grid grid-cols-[1fr_160px_48px] gap-0 bg-slate-50 border-b border-slate-200 px-4 py-3">
                  <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Description</span>
                  <span className="text-xs font-medium text-slate-500 uppercase tracking-wider text-right">Price</span>
                  <span></span>
                </div>
                
                <div className="divide-y divide-slate-100">
                  {fields.map((field, index) => (
                    <div key={field.id} className="grid grid-cols-[1fr_160px_48px] gap-3 items-center px-4 py-3">
                      <div>
                        <Input
                          placeholder="Service or product description..."
                          className="border-0 bg-transparent p-0 h-auto text-sm focus-visible:ring-0 focus-visible:ring-offset-0 placeholder:text-slate-400"
                          {...form.register(`items.${index}.description`)}
                        />
                        {form.formState.errors.items?.[index]?.description && (
                          <p className="text-rose-500 text-xs mt-0.5">{form.formState.errors.items[index]?.description?.message}</p>
                        )}
                      </div>
                      <div className="flex items-center justify-end">
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="0.00"
                          className="border border-slate-200 bg-slate-50 h-9 rounded-lg text-right text-sm font-medium max-w-[140px] focus-visible:ring-indigo-600"
                          {...form.register(`items.${index}.price`)}
                        />
                      </div>
                      <div className="flex justify-end">
                        {fields.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => remove(index)}
                            className="h-8 w-8 rounded-lg text-slate-300 hover:text-rose-500 hover:bg-rose-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end">
                <div className="w-full md:w-80 bg-slate-50/80 p-6 rounded-2xl border border-slate-100 space-y-4">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-500 font-medium">Subtotal</span>
                    <span className="font-semibold text-slate-700">{formatCurrency(total, watchCurrency)}</span>
                  </div>
                  <div className="w-full h-px bg-slate-200"></div>
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-slate-900 text-lg">Total</span>
                    <span className="font-black text-indigo-600 text-3xl tracking-tight">{formatCurrency(total, watchCurrency)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes" className="text-slate-700 font-medium">Notes to Client</Label>
              <Textarea 
                id="notes" 
                placeholder="Thank you for your business! Payment is due within 30 days." 
                className="resize-none bg-slate-50 border-slate-200 focus-visible:ring-indigo-600 h-24 rounded-xl w-full"
                {...form.register("notes")} 
              />
            </div>

          </CardContent>
        </Card>

        <div className="fixed bottom-0 left-0 right-0 md:left-64 p-4 bg-white/90 backdrop-blur-xl border-t border-slate-200 shadow-[0_-10px_40px_rgba(0,0,0,0.05)] z-20 flex justify-end gap-3">
          <div className="max-w-4xl w-full mx-auto flex justify-end gap-3">
            <Button type="button" variant="outline" asChild className="rounded-xl bg-white border-slate-200 h-12 px-6">
              <Link href="/invoices">Cancel</Link>
            </Button>
            <Button type="submit" disabled={isPending || isLoadingClients} className="rounded-xl h-12 px-8 bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-600/20 text-base font-semibold min-w-[180px]">
              {isPending ? (
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
              ) : (
                <>
                  <Save className="w-5 h-5 mr-2" />
                  Create Invoice
                </>
              )}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
