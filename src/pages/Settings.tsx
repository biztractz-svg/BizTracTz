import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useBusiness } from "@/contexts/BusinessContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Settings as SettingsIcon, Loader2, Upload, Download, Database, CloudUpload, Shield, Palette } from "lucide-react";
import { toast } from "sonner";
import { BUSINESS_CATEGORIES } from "@/lib/constants";
import { downloadBackup, restoreBackup } from "@/lib/backup";
import { SyncStatus } from "@/components/SyncStatus";
import { usePlanLimits } from "@/hooks/usePlanLimits";
import Roles from "@/pages/Roles";

export default function Settings() {
  const { currentBusiness, currentRole, refresh } = useBusiness();
  const { hasFeature } = usePlanLimits();
  const [form, setForm] = useState<any>({
    name: "", category: "other", phone: "", email: "", address: "", currency: "TZS", tax_rate: 0, logo_url: "",
    primary_color: "#1e3a8a", accent_color: "#f59e0b", slogan: "",
    receipt_header: "", receipt_footer: "Asante kwa kununua!", invoice_footer: "",
    stamp_url: "", signature_url: "", website: "",
    facebook: "", instagram: "", twitter: "", whatsapp: "",
  });
  const [saving, setSaving] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [restoreMsg, setRestoreMsg] = useState("");
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (currentBusiness) {
      const b: any = currentBusiness;
      setForm({
        name: b.name, category: b.category, phone: b.phone || "",
        email: b.email || "", address: b.address || "",
        currency: b.currency, tax_rate: Number(b.tax_rate), logo_url: b.logo_url || "",
        primary_color: b.primary_color || "#1e3a8a", accent_color: b.accent_color || "#f59e0b",
        slogan: b.slogan || "", receipt_header: b.receipt_header || "",
        receipt_footer: b.receipt_footer || "Asante kwa kununua!",
        invoice_footer: b.invoice_footer || "", stamp_url: b.stamp_url || "", signature_url: b.signature_url || "",
        website: b.website || "", facebook: b.facebook || "", instagram: b.instagram || "",
        twitter: b.twitter || "", whatsapp: b.whatsapp || "",
      });
    }
  }, [currentBusiness]);

  const save = async () => {
    if (!currentBusiness) return;
    setSaving(true);
    try {
      let logo_url = form.logo_url;
      if (logoFile) {
        const path = `${currentBusiness.id}/${Date.now()}-${logoFile.name}`;
        const { error: uerr } = await supabase.storage.from("business-logos").upload(path, logoFile, { upsert: true });
        if (uerr) throw uerr;
        logo_url = supabase.storage.from("business-logos").getPublicUrl(path).data.publicUrl;
      }
      const { error } = await supabase.from("businesses").update({ ...form, logo_url, tax_rate: Number(form.tax_rate) }).eq("id", currentBusiness.id);
      if (error) throw error;
      toast.success("Imehifadhiwa"); refresh();
    } catch (e: any) { toast.error(e.message); } finally { setSaving(false); }
  };

  const handleDownload = async () => {
    if (!currentBusiness) return;
    setDownloading(true);
    try { await downloadBackup(currentBusiness.id, currentBusiness.name); toast.success("Backup imepakuliwa"); }
    catch (e: any) { toast.error(e.message); } finally { setDownloading(false); }
  };

  const handleRestore = async (f: File) => {
    if (!currentBusiness) return;
    if (!confirm("Onyo: Restore inaweza kuandika juu ya data yako ya sasa. Endelea?")) return;
    setRestoring(true); setRestoreMsg("Inaanza...");
    try {
      await restoreBackup(currentBusiness.id, f, (m) => setRestoreMsg(m));
      toast.success("Restore imekamilika");
    } catch (e: any) { toast.error(e.message); } finally { setRestoring(false); }
  };

  const canBackup = currentRole === "owner" && hasFeature("backup_restore");
  const canOffline = hasFeature("offline_mode");

  return (
    <div className="space-y-4">
      <div><h1 className="text-2xl font-bold flex items-center gap-2"><SettingsIcon className="w-6 h-6" /> Settings</h1><p className="text-sm text-muted-foreground">Mipangilio ya biashara</p></div>

      <Tabs defaultValue="business">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="business">Biashara</TabsTrigger>
          <TabsTrigger value="branding"><Palette className="w-3.5 h-3.5 mr-1" />Branding</TabsTrigger>
          {currentRole === "owner" && <TabsTrigger value="roles"><Shield className="w-3.5 h-3.5 mr-1" />Roles & Permissions</TabsTrigger>}
          {canOffline && <TabsTrigger value="sync">Sync</TabsTrigger>}
          {canBackup && <TabsTrigger value="backup">Backup</TabsTrigger>}
        </TabsList>

        <TabsContent value="branding">
          <Card>
            <CardHeader><CardTitle className="text-base flex items-center gap-2"><Palette className="w-4 h-4" /> Business Branding</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Primary Color</Label>
                  <div className="flex gap-2"><Input type="color" className="w-14 p-1 h-9" value={form.primary_color} onChange={e => setForm({...form, primary_color: e.target.value})} /><Input value={form.primary_color} onChange={e => setForm({...form, primary_color: e.target.value})} /></div>
                </div>
                <div><Label>Accent Color</Label>
                  <div className="flex gap-2"><Input type="color" className="w-14 p-1 h-9" value={form.accent_color} onChange={e => setForm({...form, accent_color: e.target.value})} /><Input value={form.accent_color} onChange={e => setForm({...form, accent_color: e.target.value})} /></div>
                </div>
              </div>
              <div><Label>Slogan</Label><Input value={form.slogan} onChange={e => setForm({...form, slogan: e.target.value})} placeholder="Track. Manage. Grow." /></div>
              <div><Label>Website</Label><Input value={form.website} onChange={e => setForm({...form, website: e.target.value})} placeholder="https://..." /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>WhatsApp</Label><Input value={form.whatsapp} onChange={e => setForm({...form, whatsapp: e.target.value})} placeholder="+255..." /></div>
                <div><Label>Facebook</Label><Input value={form.facebook} onChange={e => setForm({...form, facebook: e.target.value})} /></div>
                <div><Label>Instagram</Label><Input value={form.instagram} onChange={e => setForm({...form, instagram: e.target.value})} /></div>
                <div><Label>Twitter / X</Label><Input value={form.twitter} onChange={e => setForm({...form, twitter: e.target.value})} /></div>
              </div>
              <div><Label>Receipt Header</Label><Textarea rows={2} value={form.receipt_header} onChange={e => setForm({...form, receipt_header: e.target.value})} placeholder="Text juu ya receipt (mfano: TIN, VRN)" /></div>
              <div><Label>Receipt Footer</Label><Textarea rows={2} value={form.receipt_footer} onChange={e => setForm({...form, receipt_footer: e.target.value})} /></div>
              <div><Label>Invoice Footer</Label><Textarea rows={2} value={form.invoice_footer} onChange={e => setForm({...form, invoice_footer: e.target.value})} placeholder="Terms, bank details, thank you note" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Stamp URL</Label><Input value={form.stamp_url} onChange={e => setForm({...form, stamp_url: e.target.value})} placeholder="https://.../stamp.png" /></div>
                <div><Label>Signature URL</Label><Input value={form.signature_url} onChange={e => setForm({...form, signature_url: e.target.value})} placeholder="https://.../sig.png" /></div>
              </div>
              <Button onClick={save} disabled={saving}>{saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Hifadhi Branding</Button>
            </CardContent>
          </Card>
        </TabsContent>

        {currentRole === "owner" && (
          <TabsContent value="roles">
            <div className="-mx-4 md:-mx-0"><Roles /></div>
          </TabsContent>
        )}

        {currentRole === "owner" && (
          <TabsContent value="roles">
            <div className="-mx-4 md:-mx-0"><Roles /></div>
          </TabsContent>
        )}

        <TabsContent value="business">
          <Card>
            <CardHeader><CardTitle className="text-base">Business Information</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 rounded-lg bg-muted overflow-hidden flex items-center justify-center">
                  {form.logo_url ? <img src={form.logo_url} alt="logo" className="w-full h-full object-cover" /> : <Upload className="w-6 h-6 text-muted-foreground" />}
                </div>
                <div>
                  <Label>Logo</Label>
                  <Input type="file" accept="image/*" onChange={e => setLogoFile(e.target.files?.[0] || null)} />
                </div>
              </div>
              <div><Label>Jina la Biashara</Label><Input value={form.name} onChange={e => setForm({...form, name: e.target.value})} /></div>
              <div><Label>Aina</Label>
                <Select value={form.category} onValueChange={v => setForm({...form, category: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{BUSINESS_CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Simu</Label><Input value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} /></div>
                <div><Label>Email</Label><Input value={form.email} onChange={e => setForm({...form, email: e.target.value})} /></div>
              </div>
              <div><Label>Anuani</Label><Input value={form.address} onChange={e => setForm({...form, address: e.target.value})} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Sarafu</Label>
                  <Select value={form.currency} onValueChange={v => setForm({...form, currency: v})}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="TZS">TZS</SelectItem><SelectItem value="KES">KES</SelectItem><SelectItem value="UGX">UGX</SelectItem><SelectItem value="USD">USD</SelectItem></SelectContent>
                  </Select>
                </div>
                <div><Label>Tax Rate (%)</Label><Input type="number" value={form.tax_rate} onChange={e => setForm({...form, tax_rate: e.target.value})} /></div>
              </div>
              <Button onClick={save} disabled={saving}>{saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Hifadhi</Button>
            </CardContent>
          </Card>
        </TabsContent>

        {canOffline && (
          <TabsContent value="sync">
            <Card>
              <CardHeader><CardTitle className="text-base flex items-center gap-2"><CloudUpload className="w-4 h-4" /> Offline / Sync</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">Mauzo yanayofanywa bila mtandao yatahifadhiwa hapa na yatapelekwa cloud mtandao ukirudi.</p>
                <SyncStatus />
              </CardContent>
            </Card>
          </TabsContent>
        )}

        {canBackup && (
          <TabsContent value="backup">
            <Card>
              <CardHeader><CardTitle className="text-base flex items-center gap-2"><Database className="w-4 h-4" /> Backup & Restore</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="border rounded p-3 space-y-2">
                  <div className="font-medium text-sm">Pakua Backup (JSON)</div>
                  <p className="text-xs text-muted-foreground">Hifadhi nakala ya data yote ya biashara.</p>
                  <Button onClick={handleDownload} disabled={downloading}>
                    {downloading ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Download className="w-4 h-4 mr-1" />}
                    Pakua Backup
                  </Button>
                </div>
                <div className="border rounded p-3 space-y-2">
                  <div className="font-medium text-sm">Rejesha Kutoka Backup</div>
                  <p className="text-xs text-destructive">Onyo: Itaongeza/update data zilizopo. Tumia kwa uangalifu.</p>
                  <Input type="file" accept="application/json" onChange={(e) => e.target.files?.[0] && handleRestore(e.target.files[0])} disabled={restoring} />
                  {restoring && <div className="text-xs text-muted-foreground flex items-center gap-2"><Loader2 className="w-3 h-3 animate-spin" />{restoreMsg}</div>}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
