// Master list of all features available in BizTrack TZ.
// Admin assigns these to plans. Sidebar/pages gate on these keys.
export interface FeatureDef { key: string; label: string; description: string; }

export const ALL_FEATURES: FeatureDef[] = [
  { key: "pos", label: "POS (Mauzo)", description: "Kuuza bidhaa kwa cashier" },
  { key: "inventory", label: "Inventory", description: "Kufuatilia stock" },
  { key: "customers", label: "Customers", description: "Database ya wateja" },
  { key: "suppliers", label: "Suppliers", description: "Wasambazaji" },
  { key: "expenses", label: "Expenses", description: "Matumizi ya biashara" },
  { key: "reports", label: "Reports", description: "Ripoti za Excel/PDF" },
  { key: "multi_branch", label: "Multi-Branch", description: "Matawi mengi" },
  { key: "employees", label: "Employees", description: "Wafanyakazi & Roles" },
  { key: "invoicing", label: "Invoicing", description: "Risiti za malipo/invoice" },
  { key: "purchase_orders", label: "Purchase Orders", description: "Manunuzi kutoka kwa wasambazaji" },
  { key: "returns", label: "Sales Returns", description: "Bidhaa zilizo rudishwa" },
  { key: "notifications", label: "Notifications", description: "Arifa za mfumo" },
  { key: "offline_mode", label: "Offline Mode", description: "Kufanya kazi bila mtandao" },
  { key: "backup_restore", label: "Backup & Restore", description: "Kuhifadhi/kurudisha data" },
];

export const FEATURE_KEYS = ALL_FEATURES.map((f) => f.key);
