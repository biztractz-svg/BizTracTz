import { NavLink } from "react-router-dom";
import { LayoutDashboard, ShoppingCart, Package, BarChart3, Menu } from "lucide-react";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Sidebar } from "./Sidebar";
import { useState } from "react";

const items = [
  { to: "/", icon: LayoutDashboard, label: "Home" },
  { to: "/pos", icon: ShoppingCart, label: "POS" },
  { to: "/products", icon: Package, label: "Products" },
  { to: "/reports", icon: BarChart3, label: "Reports" },
];

export const MobileBottomNav = () => {
  const [open, setOpen] = useState(false);
  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-background border-t shadow-lg">
      <div className="grid grid-cols-5">
        {items.map(it => (
          <NavLink key={it.to} to={it.to} end={it.to === "/"}
            className={({ isActive }) => cn(
              "flex flex-col items-center justify-center py-2 gap-0.5 text-[10px] transition-colors",
              isActive ? "text-primary" : "text-muted-foreground"
            )}>
            <it.icon className="w-5 h-5" />
            <span>{it.label}</span>
          </NavLink>
        ))}
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger className="flex flex-col items-center justify-center py-2 gap-0.5 text-[10px] text-muted-foreground">
            <Menu className="w-5 h-5" />
            <span>Menu</span>
          </SheetTrigger>
          <SheetContent side="right" className="p-0 w-72">
            <Sidebar onNavigate={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
      </div>
    </nav>
  );
};
