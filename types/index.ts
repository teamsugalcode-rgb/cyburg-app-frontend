export interface ProductUnit {
  id: string;
  productId: string;
  unitName: string;
  isBase: boolean;
}

export interface ProductUnitConversion {
  id: string;
  productId: string;
  fromUnitId: string;
  toUnitId: string;
  multiplier: string;
  fromUnit?: ProductUnit;
  toUnit?: ProductUnit;
}

export interface NamedCatalog {
  id: string;
  name: string;
  description?: string | null;
  isActive: boolean;
}

export interface ProductSerial {
  id: string;
  productId: string;
  serialNumber: string;
  status: 'IN_STOCK' | 'SOLD';
  saleItemId?: string | null;
  notes?: string | null;
}

export interface Product {
  id: string;
  sku: string;
  barcode?: string | null;
  name: string;
  description?: string | null;
  model?: string | null;
  categoryId?: string | null;
  brandId?: string | null;
  trackSerials: boolean;
  category?: NamedCatalog | null;
  brand?: NamedCatalog | null;
  baseUnitId?: string | null;
  baseUnit?: ProductUnit | null;
  units?: ProductUnit[];
  conversions?: ProductUnitConversion[];
  serials?: ProductSerial[];
  costPrice: string;
  sellingPrice: string;
  minimumStock: string;
  isActive: boolean;
  stock?: { baseOnHand: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  name: string;
  contactPerson?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  notes?: string | null;
  isActive: boolean;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  isActive: boolean;
}

export interface StockMovement {
  id: string;
  productId: string;
  movementType: 'PURCHASE' | 'SALE' | 'ADJUSTMENT_IN' | 'ADJUSTMENT_OUT' | 'RETURN_IN' | 'RETURN_OUT';
  referenceType?: string | null;
  referenceId?: string | null;
  quantity: string;
  unitId: string;
  baseQuantity: string;
  cost?: string | null;
  remarks?: string | null;
  createdAt: string;
  product?: Product;
  unit?: ProductUnit;
  createdBy?: { fullName: string } | null;
}

export interface PurchaseOrderItem {
  id: string;
  productId: string;
  unitId: string;
  quantity: string;
  unitCost: string;
  lineTotal: string;
  product?: Product;
  unit?: ProductUnit;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  status: 'DRAFT' | 'RECEIVED' | 'CANCELLED';
  totalAmount: string;
  remarks?: string | null;
  createdAt: string;
  receivedAt?: string | null;
  supplier?: Supplier;
  createdBy?: { fullName: string } | null;
  items: PurchaseOrderItem[];
}

export interface SaleItem {
  id: string;
  productId: string;
  unitId: string;
  quantity: string;
  unitPrice: string;
  lineTotal: string;
  product?: Product;
  unit?: ProductUnit;
  serials?: ProductSerial[];
}

export interface Sale {
  id: string;
  saleNumber: string;
  customerId?: string | null;
  customerName?: string | null;
  quotationId?: string | null;
  status: 'COMPLETED' | 'CANCELLED';
  totalAmount: string;
  remarks?: string | null;
  createdAt: string;
  createdBy?: { fullName: string } | null;
  customer?: Customer | null;
  items: SaleItem[];
}

export interface QuotationItem {
  id: string;
  productId: string;
  unitId: string;
  quantity: string;
  unitPrice: string;
  lineTotal: string;
  /** Extra specification lines printed under the product name. */
  description?: string | null;
  /** e.g. "S" (stock), "N/A" (not available). */
  availability?: string | null;
  product?: Product;
  unit?: ProductUnit;
}

export interface Quotation {
  id: string;
  quoteNumber: string;
  customerId: string;
  status: 'DRAFT' | 'SENT' | 'ACCEPTED' | 'CONVERTED' | 'CANCELLED';
  validUntil?: string | null;
  /** Net of discount. */
  totalAmount: string;
  discount?: string | null;
  /** Printed as the "Note" on the quotation PDF. */
  remarks?: string | null;
  projectDescription?: string | null;
  deliveryLeadtime?: string | null;
  paymentTerms?: string | null;
  inclusions?: string | null;
  otherTerms?: string | null;
  createdAt: string;
  customer?: Customer;
  createdBy?: { fullName: string } | null;
  sale?: { id: string; saleNumber: string } | null;
  items: QuotationItem[];
}

export interface LowStockAlert {
  productId: string;
  name: string;
  sku: string;
  onHand: string;
  minimumStock: string;
  baseUnitName?: string | null;
}

export type ExpenseCategory =
  | 'RENT'
  | 'UTILITIES'
  | 'SALARIES'
  | 'TRANSPORT'
  | 'OFFICE'
  | 'SUPPLIES'
  | 'MAINTENANCE'
  | 'MISC';

export type ExpensePaymentMethod = 'CASH' | 'BANK' | 'GCASH' | 'CARD' | 'OTHER';

export interface Expense {
  id: string;
  expenseNumber: string;
  expenseDate: string;
  category: ExpenseCategory;
  amount: string;
  paymentMethod: ExpensePaymentMethod;
  description?: string | null;
  reference?: string | null;
  remarks?: string | null;
  status: 'RECORDED' | 'VOIDED';
  createdAt: string;
  createdBy?: { fullName: string } | null;
}

export interface DashboardSummary {
  totalProducts: number;
  currentStockValue: number;
  lowStockCount: number;
  lowStockProducts: Array<{
    productId: string;
    name: string;
    sku: string;
    onHand: string;
    minimumStock: string;
  }>;
  productsRemainingStock?: Array<{
    productId: string;
    name: string;
    sku: string;
    onHand: string;
    minimumStock: string;
    baseUnitName: string | null;
    isLowStock: boolean;
  }>;
  recentStockMovements: StockMovement[];
  recentPurchases: PurchaseOrder[];
  recentSales: Sale[];
}

export interface Role {
  id: string;
  name: string;
  description?: string | null;
  // Returned by GET /roles (backend includes rolePermissions with `permission`)
  rolePermissions?: Array<{
    id: string;
    roleId: string;
    permissionId: string;
    permission?: Permission;
  }>;
}

export interface Permission {
  id: string;
  code: string;
  description?: string | null;
}

export interface RolePermission {
  id: string;
  roleId: string;
  permissionId: string;
  permission?: Permission;
}

export interface User {
  id: string;
  username: string;
  email: string;
  fullName: string;
  isActive: boolean;
  userRoles?: Array<{ role: Role }>;
}

// ---------- Delivery Receipts ----------
export type DeliveryReceiptStatus = 'PENDING' | 'DELIVERED' | 'CANCELLED';

export interface DeliveryReceiptItem {
  id: string;
  deliveryReceiptId: string;
  saleItemId: string;
  productId: string;
  unitId: string;
  quantity: string;
  product?: Product;
  unit?: ProductUnit;
}

export interface DeliveryReceipt {
  id: string;
  drNumber: string;
  saleId: string;
  customerId?: string | null;
  customerName?: string | null;
  deliveryAddress?: string | null;
  deliveryDate: string;
  deliveredBy?: string | null;
  receivedBy?: string | null;
  vehicleNo?: string | null;
  status: DeliveryReceiptStatus;
  remarks?: string | null;
  deliveredAt?: string | null;
  createdAt: string;
  customer?: Customer | null;
  createdBy?: { fullName: string } | null;
  sale?: { id: string; saleNumber: string; createdAt?: string; totalAmount?: string } | null;
  items: DeliveryReceiptItem[];
}

export interface DeliverableLine {
  saleItemId: string;
  productId: string;
  unitId: string;
  product?: Product;
  unit?: ProductUnit;
  ordered: number;
  delivered: number;
  remaining: number;
}

export interface DeliverableSale {
  sale: Sale;
  items: DeliverableLine[];
}

export interface DeliverySummaryRow {
  productId: string;
  sku: string;
  name: string;
  unit: string;
  quantity: number;
  deliveredQuantity: number;
  pendingQuantity: number;
  receiptCount: number;
}

export interface DeliverySummary {
  receiptCount: number;
  deliveredCount: number;
  pendingCount: number;
  lineCount: number;
  totalQuantity: number;
  items: DeliverySummaryRow[];
}

// ---------- Reports ----------
export interface ProductReportRow {
  productId: string;
  sku: string;
  name: string;
  category: string | null;
  brand: string | null;
  unit: string | null;
  onHand: number;
  minimumStock: number;
  costPrice: number;
  sellingPrice: number;
  stockValue: number;
  isLowStock: boolean;
  isActive: boolean;
  salesLines: number;
  salesRevenue: number;
}

export interface ProductsReport {
  count: number;
  activeCount: number;
  lowStockCount: number;
  totalStockValue: number;
  totalSalesRevenue: number;
  products: ProductReportRow[];
}

export interface CustomerReportRow {
  customerId: string;
  name: string;
  contactPerson?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  isActive: boolean;
  salesCount: number;
  totalRevenue: number;
  lastPurchaseAt: string | null;
  quotationCount: number;
}

export interface CustomersReport {
  count: number;
  activeCount: number;
  totalRevenue: number;
  customers: CustomerReportRow[];
}

export interface ProfitTrendPoint {
  period: string; // YYYY-MM-DD or YYYY-MM, per ProfitReport.granularity
  revenue: number;
  cogs: number;
  expenses: number;
  grossProfit: number;
  netProfit: number;
}

export interface ProfitReport {
  from: string | null;
  to: string | null;
  granularity: 'day' | 'month';
  totals: {
    revenue: number;
    cogs: number;
    grossProfit: number;
    grossMargin: number | null;
    expenses: number;
    netProfit: number;
    netMargin: number | null;
    salesCount: number;
    estimatedLines: number;
  };
  trend: ProfitTrendPoint[];
  byProduct: {
    productId: string;
    sku: string;
    name: string;
    revenue: number;
    cogs: number;
    grossProfit: number;
    margin: number | null;
  }[];
  byExpenseCategory: Record<string, number>;
}

// ---------- Pagination ----------
export interface PageQuery {
  page: number;
  pageSize: number;
}

/** Envelope returned by list endpoints when called with `page` / `pageSize`. */
export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
