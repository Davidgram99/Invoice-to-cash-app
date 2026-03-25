import { useEffect } from "react";
import { useLocation, useParams } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useCreateClient, useUpdateClient, useGetClient, getListClientsQueryKey, getGetClientQueryKey } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Save, Building2, Mail, Phone, MapPin, StickyNote } from "lucide-react";
import { Link } from "wouter";

const clientSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Invalid email address"),
  phone: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});

type ClientFormData = z.infer<typeof clientSchema>;

export default function ClientForm() {
  const [, setLocation] = useLocation();
  const params = useParams();
  const isEditing = !!params.id;
  const clientId = isEditing ? parseInt(params.id!, 10) : 0;
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const createMutation = useCreateClient();
  const updateMutation = useUpdateClient();
  
  const { data: client, isLoading: isLoadingClient } = useGetClient(clientId, {
    query: { enabled: isEditing }
  });

  const form = useForm<ClientFormData>({
    resolver: zodResolver(clientSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      address: "",
      notes: "",
    }
  });

  useEffect(() => {
    if (client && isEditing) {
      form.reset({
        name: client.name,
        email: client.email,
        phone: client.phone || "",
        address: client.address || "",
        notes: client.notes || "",
      });
    }
  }, [client, isEditing, form]);

  const onSubmit = (data: ClientFormData) => {
    if (isEditing) {
      updateMutation.mutate({ id: clientId, data }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListClientsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetClientQueryKey(clientId) });
          toast({ title: "Client updated successfully" });
          setLocation("/clients");
        },
        onError: (err) => toast({ title: "Failed to update client", description: err.message, variant: "destructive" })
      });
    } else {
      createMutation.mutate({ data }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListClientsQueryKey() });
          toast({ title: "Client created successfully" });
          setLocation("/clients");
        },
        onError: (err) => toast({ title: "Failed to create client", description: err.message, variant: "destructive" })
      });
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  if (isEditing && isLoadingClient) {
    return (
      <div className="flex items-center justify-center h-[60vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-12">
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" asChild className="rounded-xl border-slate-200 shadow-sm bg-white hover:bg-slate-50 text-slate-600">
          <Link href="/clients">
            <ArrowLeft className="w-5 h-5" />
          </Link>
        </Button>
        <div>
          <h1 className="text-3xl font-display font-bold text-slate-900 tracking-tight">
            {isEditing ? "Edit Client" : "New Client"}
          </h1>
          <p className="text-slate-500 mt-1">{isEditing ? "Update client information." : "Add a new client to your account."}</p>
        </div>
      </div>

      <Card className="border border-slate-100 shadow-sm rounded-2xl bg-white overflow-hidden">
        <CardContent className="p-0">
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <div className="p-6 sm:p-10 space-y-8">
              <div className="space-y-6">
                <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-100 pb-3">Basic Information</h2>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="name" className="text-slate-700 font-medium flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-slate-400" /> Client Name <span className="text-rose-500">*</span>
                    </Label>
                    <Input 
                      id="name" 
                      placeholder="Acme Corporation" 
                      className="bg-slate-50 border-slate-200 focus-visible:ring-indigo-600 rounded-xl h-11"
                      {...form.register("name")} 
                    />
                    {form.formState.errors.name && (
                      <p className="text-rose-500 text-xs">{form.formState.errors.name.message}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="email" className="text-slate-700 font-medium flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-slate-400" /> Email Address <span className="text-rose-500">*</span>
                    </Label>
                    <Input 
                      id="email" 
                      type="email"
                      placeholder="billing@acme.com" 
                      className="bg-slate-50 border-slate-200 focus-visible:ring-indigo-600 rounded-xl h-11"
                      {...form.register("email")} 
                    />
                    {form.formState.errors.email && (
                      <p className="text-rose-500 text-xs">{form.formState.errors.email.message}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="phone" className="text-slate-700 font-medium flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-slate-400" /> Phone Number
                    </Label>
                    <Input 
                      id="phone" 
                      placeholder="+1 (555) 000-0000" 
                      className="bg-slate-50 border-slate-200 focus-visible:ring-indigo-600 rounded-xl h-11"
                      {...form.register("phone")} 
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-6">
                <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-100 pb-3">Additional Details</h2>
                
                <div className="grid grid-cols-1 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="address" className="text-slate-700 font-medium flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" /> Billing Address
                    </Label>
                    <Textarea 
                      id="address" 
                      placeholder="123 Business Rd, Suite 100&#10;City, State, Zip" 
                      className="resize-none bg-slate-50 border-slate-200 focus-visible:ring-indigo-600 h-24 rounded-xl"
                      {...form.register("address")} 
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="notes" className="text-slate-700 font-medium flex items-center gap-1.5">
                      <StickyNote className="w-3.5 h-3.5 text-slate-400" /> Internal Notes
                    </Label>
                    <Textarea 
                      id="notes" 
                      placeholder="Tax ID, special billing instructions, preferred contact times..." 
                      className="resize-none bg-slate-50 border-slate-200 focus-visible:ring-indigo-600 h-24 rounded-xl"
                      {...form.register("notes")} 
                    />
                  </div>
                </div>
              </div>
            </div>
            
            <div className="px-6 py-5 bg-slate-50/80 border-t border-slate-100 flex justify-end gap-3 rounded-b-2xl">
              <Button type="button" variant="outline" asChild className="rounded-xl border-slate-200 bg-white">
                <Link href="/clients">Cancel</Link>
              </Button>
              <Button type="submit" disabled={isPending} className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-600/20 min-w-[140px]">
                {isPending ? (
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    {isEditing ? "Save Changes" : "Create Client"}
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
