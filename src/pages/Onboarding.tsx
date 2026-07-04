import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useBusiness } from "@/contexts/BusinessContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Loader2, Store, Upload } from "lucide-react";
import { BUSINESS_CATEGORIES } from "@/lib/constants";

export default function Onboarding() {
  const { user } = useAuth();
  const { refresh } = useBusiness();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [form, setForm] = useState({
    name: "", category: "other", phone: "", email: "", address: "",
  });

  const update = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setLoading(true);
    try {
      let logo_url: string | null = null;
      if (logoFile) {
        const ext = logoFile.name.split(".").pop();
        const path = `${user.id}/${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage.from("business-logos").upload(path, logoFile);
        if (upErr) throw upErr;
        logo_url = supabase.storage.from("business-logos").getPublicUrl(path).data.publicUrl;
      }

      const { data: biz, error } = await supabase
        .from("businesses")
        .insert({
          owner_user_id: user.id,
          name: form.name,
          category: form.category as any,
          phone: form.phone,
          email: form.email,
          address: form.address,
          logo_url,
        })
        .select()
        .single();
      if (error) throw error;

      const { error: memErr } = await supabase.from("business_members").insert({
        business_id: biz.id,
        user_id: user.id,
        role: "owner",
        full_name: user.user_metadata?.full_name,
        email: user.email,
        phone: user.user_metadata?.phone,
      });
      if (memErr) throw memErr;

      await supabase.from("branches").insert({
        business_id: biz.id,
        name: "Main Branch",
        address: form.address,
        phone: form.phone,
        is_main: true,
      });

      await supabase.from("profiles").update({ current_business_id: biz.id }).eq("user_id", user.id);

      toast.success("Business created!");
      await refresh();
      navigate("/");
    } catch (err: any) {
      toast.error(err.message || "Failed to create business");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-muted/30 py-10 px-4">
      <Card className="max-w-2xl mx-auto shadow-elegant">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-primary flex items-center justify-center">
              <Store className="w-6 h-6 text-primary-foreground" />
            </div>
            <div>
              <CardTitle>Set up your business</CardTitle>
              <CardDescription>This takes less than a minute</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2 md:col-span-2">
              <Label>Business name *</Label>
              <Input required value={form.name} onChange={(e) => update("name", e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Category *</Label>
              <Select value={form.category} onValueChange={(v) => update("category", v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {BUSINESS_CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Phone *</Label>
              <Input required type="tel" value={form.phone} onChange={(e) => update("phone", e.target.value)} />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label>Business email</Label>
              <Input type="email" value={form.email} onChange={(e) => update("email", e.target.value)} />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label>Address</Label>
              <Textarea value={form.address} onChange={(e) => update("address", e.target.value)} />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label>Logo</Label>
              <div className="flex items-center gap-3">
                <label className="flex-1 border-2 border-dashed rounded-md p-4 text-center cursor-pointer hover:bg-muted/50 transition">
                  <Upload className="w-5 h-5 mx-auto mb-1 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">
                    {logoFile ? logoFile.name : "Click to upload"}
                  </span>
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)} />
                </label>
              </div>
            </div>
            <div className="md:col-span-2">
              <Button type="submit" className="w-full" disabled={loading}>
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                Create business
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
