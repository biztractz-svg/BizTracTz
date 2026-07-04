import { NavLink } from "react-router-dom";
import {
  LayoutDashboard, ShoppingCart, Package, Warehouse, Users, Truck,
  Receipt, BarChart3, Building2, UserCog, Settings, Bell, CreditCard, Shield, Wallet, Undo2, FileText, KeyRound, Tag, Gift, Barcode
} from "lucide-react";
import { useBusiness } from "@/contexts/BusinessContext";
import { usePlanLimits } from "@/hooks/usePlanLimits";
import { cn } from "@/lib/utils";

const ownerNav = [
  { to: "/", icon: LayoutDashboard, label: "Dashboard", feature: null },
  { to: "/pos", icon: ShoppingCart, label: "POS", feature: "pos" },
  { to: "/sales", icon: Receipt, label: "Sales", feature: null },
  { to: "/returns", icon: Undo2, label: "Returns", feature: "returns" },
  { to: "/invoices", icon: FileText, label: "Invoices", feature: "invoicing" },
  { to: "/products", icon: Package, label: "Products", feature: null },
  { to: "/barcodes", icon: Barcode, label: "Barcodes", feature: null },
  { to: "/inventory", icon: Warehouse, label: "Inventory", feature: "inventory" },
  { to: "/promo-codes", icon: Tag, label: "Promo Codes", feature: null },
  { to: "/referrals", icon: Gift, label: "Invite & Earn", feature: null },
  { to: "/customers", icon: Users, label: "Customers", feature: "customers" },
  { to: "/suppliers", icon: Truck, label: "Suppliers", feature: "suppliers" },
  { to: "/expenses", icon: Wallet, label: "Expenses", feature: "expenses" },
  { to: "/branches", icon: Building2, label: "Branches", feature: "multi_branch" },
  { to: "/employees", icon: UserCog, label: "Employees", feature: "employees" },
  { to: "/reports", icon: BarChart3, label: "Reports", feature: "reports" },
  { to: "/notifications", icon: Bell, label: "Notifications", feature: null },
  { to: "/subscription", icon: CreditCard, label: "Subscription", feature: null },
  { to: "/settings", icon: Settings, label: "Settings", feature: null },
];

const cashierNav = [
  { to: "/", icon: LayoutDashboard, label: "Dashboard", feature: null },
  { to: "/pos", icon: ShoppingCart, label: "POS", feature: null },
  { to: "/sales", icon: Receipt, label: "My Sales", feature: null },
  { to: "/returns", icon: Undo2, label: "Returns", feature: "returns" },
  { to: "/products", icon: Package, label: "Products", feature: null },
];

export const Sidebar = ({ onNavigate }: { onNavigate?: () => void }) => {
  const { currentRole, isPlatformAdmin } = useBusiness();
  const { hasFeature, isExpired, loading } = usePlanLimits();
  const all = currentRole === "owner" ? ownerNav : cashierNav;
  const items = all.filter((it) => {
    if (!it.feature || loading) return true;
    if (isExpired) return ["/", "/subscription", "/settings", "/notifications"].includes(it.to);
    return hasFeature(it.feature);
  });


  return (
    <aside className="bg-sidebar text-sidebar-foreground w-64 h-full flex flex-col">
      <div className="px-5 py-5 border-b border-sidebar-border">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center overflow-hidden shadow">
            <img src="/biztrack-logo.png" alt="BizTrack TZ" className="w-full h-full object-contain" />
          </div>
          <div>
            <div className="font-bold leading-none">BizTrack TZ</div>
            <div className="text-[10px] uppercase tracking-wider text-sidebar-foreground/60 mt-0.5">Track • Manage • Grow</div>
          </div>
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
        {items.map((it) => (
          <NavLink
            key={it.to}
            to={it.to}
            end={it.to === "/"}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
                isActive
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
              )
            }
          >
            <it.icon className="w-4 h-4" />
            {it.label}
          </NavLink>
        ))}
        {isPlatformAdmin && (
          <NavLink
            to="/admin"
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium mt-4 border-t border-sidebar-border pt-4",
                isActive ? "bg-accent text-accent-foreground" : "text-accent hover:bg-sidebar-accent/60"
              )
            }
          >
            <Shield className="w-4 h-4" />
            Super Admin
          </NavLink>
        )}
      </nav>
    </aside>
  );
};
