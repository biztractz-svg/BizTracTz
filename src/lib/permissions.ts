export const MODULES = [
  { key: "dashboard", label: "Dashboard" },
  { key: "pos", label: "Point of Sale" },
  { key: "sales", label: "Sales" },
  { key: "returns", label: "Returns" },
  { key: "invoices", label: "Invoices" },
  { key: "products", label: "Products" },
  { key: "inventory", label: "Inventory" },
  { key: "purchase_orders", label: "Purchase Orders" },
  { key: "stock_transfers", label: "Stock Transfers" },
  { key: "batches", label: "Batches & Expiry" },
  { key: "customers", label: "Customers" },
  { key: "customer_credit", label: "Customer Credit" },
  { key: "suppliers", label: "Suppliers" },
  { key: "supplier_credit", label: "Supplier Credit" },
  { key: "expenses", label: "Expenses" },
  { key: "branches", label: "Branches" },
  { key: "employees", label: "Employees" },
  { key: "roles", label: "Roles & Permissions" },
  { key: "reports", label: "Reports & Profit" },
  { key: "settings", label: "Settings" },
] as const;

export const ACTIONS = ["view", "create", "edit", "delete", "approve", "export", "print"] as const;

export type ModuleKey = typeof MODULES[number]["key"];
export type ActionKey = typeof ACTIONS[number];
