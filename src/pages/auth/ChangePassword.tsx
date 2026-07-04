import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Loader2, ShieldCheck } from "lucide-react";

export default function ChangePassword() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => { if (!user) navigate("/login"); }, [user, navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.length < 8) return toast.error("Password lazima iwe na herufi 8 au zaidi");
    if (pw !== pw2) return toast.error("Password hazifanani");
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) { setLoading(false); return toast.error(error.message); }
    await supabase.from("profiles").update({ must_change_password: false }).eq("user_id", user!.id);
    setLoading(false);
    toast.success("Password imebadilishwa");
    navigate("/");
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-primary p-4">
      <Card className="w-full max-w-md shadow-elegant">
        <CardHeader className="text-center">
          <div className="mx-auto w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mb-2">
            <ShieldCheck className="w-7 h-7 text-primary" />
          </div>
          <CardTitle>Badilisha Password</CardTitle>
          <CardDescription>Kwa usalama, lazima ubadilishe password yako kabla ya kuendelea.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <Label>Password mpya</Label>
              <Input type="password" required minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Thibitisha password</Label>
              <Input type="password" required minLength={8} value={pw2} onChange={(e) => setPw2(e.target.value)} />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Hifadhi
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
