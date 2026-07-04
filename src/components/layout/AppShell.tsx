import { Outlet } from "react-router-dom";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { MobileBottomNav } from "./MobileBottomNav";
import { SystemBanners } from "@/components/SystemBanners";
import { MaintenanceGate } from "@/components/MaintenanceGate";

export const AppShell = () => {
  return (
    <MaintenanceGate>
      <div className="min-h-screen flex bg-muted/30">
        <div className="hidden md:block">
          <Sidebar />
        </div>
        <div className="flex-1 flex flex-col min-w-0">
          <Topbar />
          <main className="flex-1 p-3 md:p-6 pb-20 md:pb-6 animate-fade-in min-w-0 overflow-x-hidden">
            <SystemBanners />
            <Outlet />
          </main>
        </div>
        <MobileBottomNav />
      </div>
    </MaintenanceGate>
  );
};
