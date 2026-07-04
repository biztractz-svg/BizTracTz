export const BUSINESS_CATEGORIES = [
  { value: "poultry_shop", label: "Poultry Shop" },
  { value: "butchery", label: "Butchery" },
  { value: "fish_shop", label: "Fish Shop" },
  { value: "grocery", label: "Grocery" },
  { value: "retail_store", label: "Retail Store" },
  { value: "mini_market", label: "Mini Market" },
  { value: "wholesale_shop", label: "Wholesale Shop" },
  { value: "pharmacy", label: "Pharmacy" },
  { value: "hardware", label: "Hardware" },
  { value: "restaurant", label: "Restaurant" },
  { value: "bar", label: "Bar" },
  { value: "salon", label: "Salon" },
  { value: "electronics_shop", label: "Electronics Shop" },
  { value: "fashion_shop", label: "Fashion Shop" },
  { value: "other", label: "Other" },
] as const;

export const UNITS = ["Kg", "Gram", "Piece", "Box", "Tray", "Carton", "Bottle", "Litre", "Meter", "Pack"] as const;

export const PAYMENT_METHODS = [
  "Cash", "M-Pesa", "Airtel Money", "Mixx by Yas", "HaloPesa", "Tigo Pesa", "Bank Transfer", "Credit Sale",
] as const;

export const formatCurrency = (amount: number, currency = "TZS") =>
  new Intl.NumberFormat("en-TZ", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount || 0);
