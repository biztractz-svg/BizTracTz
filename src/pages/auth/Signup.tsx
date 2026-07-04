import { Link } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ShieldAlert, Mail } from "lucide-react";

export default function Signup() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-primary p-4">
      <Card className="w-full max-w-md shadow-elegant">
        <CardHeader className="text-center">
          <div className="mx-auto w-14 h-14 rounded-full bg-accent/10 flex items-center justify-center mb-2">
            <ShieldAlert className="w-7 h-7 text-accent" />
          </div>
          <CardTitle>Usajili wa Biashara</CardTitle>
          <CardDescription>BizTrack TZ ni mfumo unaodhibitiwa</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg border border-border bg-muted/30 p-4 text-sm text-muted-foreground space-y-2">
            <p>
              Kwa usalama na ubora wa huduma, biashara zinasajiliwa na <strong>Super Admin</strong> wa BizTrack TZ tu —
              sio kila mtumiaji anaweza kujiunga moja kwa moja.
            </p>
            <p>
              Ili kusajili biashara yako, wasiliana nasi na utapewa <strong>jina la biashara</strong>,
              <strong> email ya Boss</strong>, na <strong>password ya kwanza</strong>.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-lg bg-primary/5 p-3 text-sm">
            <Mail className="w-4 h-4 text-primary" />
            <a href="mailto:support@biztrack.tz" className="text-primary font-medium hover:underline">
              support@biztrack.tz
            </a>
          </div>
          <Button asChild className="w-full">
            <Link to="/login">Rudi kwenye Login</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
