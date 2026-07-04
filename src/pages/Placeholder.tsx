import { Card, CardContent } from "@/components/ui/card";
import { Construction } from "lucide-react";

export default function Placeholder({ title }: { title: string }) {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl md:text-3xl font-bold tracking-tight">{title}</h1>
      <Card>
        <CardContent className="py-12 text-center">
          <Construction className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
          <p className="font-medium">Coming in the next phase</p>
          <p className="text-sm text-muted-foreground mt-1">
            This module will be built out in upcoming phases — products, POS, reports, and more.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
