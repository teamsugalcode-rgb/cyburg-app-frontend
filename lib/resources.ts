import { api } from './api-client';
import type {
  Product, Supplier, PurchaseOrder, Sale, Expense, StockMovement, DashboardSummary, Role, User, ProductUnit, ProductUnitConversion,
  Permission, ExpenseCategory, ExpensePaymentMethod, NamedCatalog, Customer, Quotation, LowStockAlert, ProductSerial,
  DeliveryReceipt, DeliverableSale, DeliverySummary, ProductsReport, CustomersReport, ProfitReport, PageQuery, Paginated,
} from '@/types';

// ---------- Auth ----------
export const authApi = {
  login: (emailOrUsername: string, password: string) =>
    api.post('/auth/login', { emailOrUsername, password }).then((r) => r.data),
  me: () => api.post('/auth/me').then((r) => r.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
  changePassword: (currentPassword: string, newPassword: string) =>
    api.post('/auth/change-password', { currentPassword, newPassword }).then((r) => r.data),
};

// ---------- Dashboard ----------
export const dashboardApi = {
  summary: (): Promise<DashboardSummary> => api.get('/dashboard/summary').then((r) => r.data),
  lowStockAlerts: (): Promise<LowStockAlert[]> =>
    api.get('/dashboard/low-stock-alerts').then((r) => r.data),
};

// ---------- Products ----------
export const productsApi = {
  list: (search?: string): Promise<Product[]> =>
    api.get('/products', { params: { search } }).then((r) => r.data),
  paged: (paging: PageQuery, search?: string): Promise<Paginated<Product>> =>
    api.get('/products', { params: { ...paging, search } }).then((r) => r.data),
  get: (id: string): Promise<Product> => api.get(`/products/${id}`).then((r) => r.data),
  create: (data: Partial<Product> & { baseUnitName?: string }) =>
    api.post('/products', data).then((r) => r.data),
  update: (id: string, data: Partial<Product>) => api.patch(`/products/${id}`, data).then((r) => r.data),
  remove: (id: string) => api.delete(`/products/${id}`).then((r) => r.data),
  lowStock: (): Promise<Product[]> => api.get('/products/low-stock').then((r) => r.data),
  addSerial: (productId: string, data: { serialNumber: string; notes?: string }): Promise<ProductSerial> =>
    api.post(`/products/${productId}/serials`, data).then((r) => r.data),
  removeSerial: (productId: string, serialId: string) =>
    api.delete(`/products/${productId}/serials/${serialId}`).then((r) => r.data),
};

export const categoriesApi = {
  list: (): Promise<NamedCatalog[]> => api.get('/categories').then((r) => r.data),
  paged: (paging: PageQuery): Promise<Paginated<NamedCatalog>> =>
    api.get('/categories', { params: paging }).then((r) => r.data),
  create: (data: Partial<NamedCatalog>) => api.post('/categories', data).then((r) => r.data),
  update: (id: string, data: Partial<NamedCatalog>) => api.patch(`/categories/${id}`, data).then((r) => r.data),
  remove: (id: string) => api.delete(`/categories/${id}`).then((r) => r.data),
};

export const brandsApi = {
  list: (): Promise<NamedCatalog[]> => api.get('/brands').then((r) => r.data),
  paged: (paging: PageQuery): Promise<Paginated<NamedCatalog>> =>
    api.get('/brands', { params: paging }).then((r) => r.data),
  create: (data: Partial<NamedCatalog>) => api.post('/brands', data).then((r) => r.data),
  update: (id: string, data: Partial<NamedCatalog>) => api.patch(`/brands/${id}`, data).then((r) => r.data),
  remove: (id: string) => api.delete(`/brands/${id}`).then((r) => r.data),
};

export const customersApi = {
  list: (search?: string): Promise<Customer[]> =>
    api.get('/customers', { params: { search } }).then((r) => r.data),
  paged: (paging: PageQuery, search?: string): Promise<Paginated<Customer>> =>
    api.get('/customers', { params: { ...paging, search } }).then((r) => r.data),
  get: (id: string): Promise<Customer> => api.get(`/customers/${id}`).then((r) => r.data),
  create: (data: Partial<Customer>) => api.post('/customers', data).then((r) => r.data),
  update: (id: string, data: Partial<Customer>) => api.patch(`/customers/${id}`, data).then((r) => r.data),
  remove: (id: string) => api.delete(`/customers/${id}`).then((r) => r.data),
};

export type QuotationItemInput = {
  productId: string;
  unitId: string;
  quantity: number;
  unitPrice: number;
  description?: string;
  availability?: string;
};

export type QuotationTermsInput = {
  remarks?: string;
  projectDescription?: string;
  discount?: number;
  deliveryLeadtime?: string;
  paymentTerms?: string;
  inclusions?: string;
  otherTerms?: string;
};

export const quotationsApi = {
  list: (): Promise<Quotation[]> => api.get('/quotations').then((r) => r.data),
  paged: (paging: PageQuery): Promise<Paginated<Quotation>> =>
    api.get('/quotations', { params: paging }).then((r) => r.data),
  get: (id: string): Promise<Quotation> => api.get(`/quotations/${id}`).then((r) => r.data),
  create: (data: QuotationTermsInput & {
    customerId: string;
    validUntil?: string;
    items: QuotationItemInput[];
  }) => api.post('/quotations', data).then((r) => r.data),
  update: (
    id: string,
    data: QuotationTermsInput & {
      customerId?: string;
      validUntil?: string | null;
      status?: Quotation['status'];
      items?: QuotationItemInput[];
    },
  ) => api.patch(`/quotations/${id}`, data).then((r) => r.data),
  convert: (id: string, serials?: Array<{ productId: string; serialIds: string[] }>): Promise<Sale> =>
    api.post(`/quotations/${id}/convert`, { serials }).then((r) => r.data),
  cancel: (id: string) => api.post(`/quotations/${id}/cancel`).then((r) => r.data),
};

// ---------- Product Units ----------
export const productUnitsApi = {
  listForProduct: (productId: string): Promise<ProductUnit[]> =>
    api.get('/product-units', { params: { productId } }).then((r) => r.data),
  create: (data: { productId: string; unitName: string }) =>
    api.post('/product-units', data).then((r) => r.data),
  update: (id: string, data: { unitName?: string }) =>
    api.patch(`/product-units/${id}`, data).then((r) => r.data),
  remove: (id: string) => api.delete(`/product-units/${id}`).then((r) => r.data),
};

// ---------- Product Unit Conversions ----------
export const conversionsApi = {
  listForProduct: (productId: string): Promise<ProductUnitConversion[]> =>
    api.get('/product-unit-conversions', { params: { productId } }).then((r) => r.data),
  create: (data: { productId: string; fromUnitId: string; toUnitId: string; multiplier: number }) =>
    api.post('/product-unit-conversions', data).then((r) => r.data),
  update: (id: string, data: { multiplier: number }) =>
    api.patch(`/product-unit-conversions/${id}`, data).then((r) => r.data),
  remove: (id: string) => api.delete(`/product-unit-conversions/${id}`).then((r) => r.data),
};

// ---------- Suppliers ----------
export const suppliersApi = {
  list: (search?: string): Promise<Supplier[]> =>
    api.get('/suppliers', { params: { search } }).then((r) => r.data),
  paged: (paging: PageQuery, search?: string): Promise<Paginated<Supplier>> =>
    api.get('/suppliers', { params: { ...paging, search } }).then((r) => r.data),
  get: (id: string): Promise<Supplier> => api.get(`/suppliers/${id}`).then((r) => r.data),
  create: (data: Partial<Supplier>) => api.post('/suppliers', data).then((r) => r.data),
  update: (id: string, data: Partial<Supplier>) => api.patch(`/suppliers/${id}`, data).then((r) => r.data),
  remove: (id: string) => api.delete(`/suppliers/${id}`).then((r) => r.data),
};

// ---------- Stock ----------
export const stockApi = {
  list: () => api.get('/stock').then((r) => r.data),
  paged: (paging: PageQuery): Promise<Paginated<any>> => api.get('/stock', { params: paging }).then((r) => r.data),
  value: () => api.get('/stock/value').then((r) => r.data),
};

// ---------- Stock Movements ----------
export const stockMovementsApi = {
  list: (params?: { productId?: string; movementType?: string; take?: number }): Promise<StockMovement[]> =>
    api.get('/stock-movements', { params }).then((r) => r.data),
  paged: (paging: PageQuery, params?: { productId?: string; movementType?: string }): Promise<Paginated<StockMovement>> =>
    api.get('/stock-movements', { params: { ...params, ...paging } }).then((r) => r.data),
  create: (data: {
    productId: string;
    movementType: 'ADJUSTMENT_IN' | 'ADJUSTMENT_OUT' | 'RETURN_IN' | 'RETURN_OUT';
    unitId: string;
    quantity: number;
    remarks?: string;
  }) => api.post('/stock-movements', data).then((r) => r.data),
};

// ---------- Purchase Orders ----------
export const purchaseOrdersApi = {
  list: (): Promise<PurchaseOrder[]> => api.get('/purchase-orders').then((r) => r.data),
  paged: (paging: PageQuery): Promise<Paginated<PurchaseOrder>> =>
    api.get('/purchase-orders', { params: paging }).then((r) => r.data),
  get: (id: string): Promise<PurchaseOrder> => api.get(`/purchase-orders/${id}`).then((r) => r.data),
  create: (data: {
    supplierId: string;
    remarks?: string;
    items: Array<{ productId: string; unitId: string; quantity: number; unitCost: number }>;
  }) => api.post('/purchase-orders', data).then((r) => r.data),
  update: (
    id: string,
    data: {
      supplierId?: string;
      remarks?: string;
      items?: Array<{ productId: string; unitId: string; quantity: number; unitCost: number }>;
    },
  ) => api.patch(`/purchase-orders/${id}`, data).then((r) => r.data),
  receive: (id: string) => api.post(`/purchase-orders/${id}/receive`).then((r) => r.data),
  cancel: (id: string) => api.post(`/purchase-orders/${id}/cancel`).then((r) => r.data),
  remove: (id: string) => api.delete(`/purchase-orders/${id}`).then((r) => r.data),
};

// ---------- Sales ----------
export const salesApi = {
  list: (): Promise<Sale[]> => api.get('/sales').then((r) => r.data),
  paged: (paging: PageQuery): Promise<Paginated<Sale>> => api.get('/sales', { params: paging }).then((r) => r.data),
  get: (id: string): Promise<Sale> => api.get(`/sales/${id}`).then((r) => r.data),
  create: (data: {
    customerId?: string;
    customerName?: string;
    remarks?: string;
    items: Array<{
      productId: string;
      unitId: string;
      quantity: number;
      unitPrice: number;
      serialIds?: string[];
    }>;
  }) => api.post('/sales', data).then((r) => r.data),
  cancel: (id: string) => api.post(`/sales/${id}/cancel`).then((r) => r.data),
};

// ---------- Expenses ----------
export const expensesApi = {
  list: (params?: {
    category?: ExpenseCategory;
    paymentMethod?: ExpensePaymentMethod;
    status?: 'RECORDED' | 'VOIDED';
    from?: string;
    to?: string;
  }): Promise<Expense[]> => api.get('/expenses', { params }).then((r) => r.data),
  paged: (paging: PageQuery): Promise<Paginated<Expense>> =>
    api.get('/expenses', { params: paging }).then((r) => r.data),
  get: (id: string): Promise<Expense> => api.get(`/expenses/${id}`).then((r) => r.data),
  create: (data: {
    expenseDate: string;
    category: ExpenseCategory;
    amount: number;
    paymentMethod: ExpensePaymentMethod;
    description?: string;
    reference?: string;
    remarks?: string;
  }) => api.post('/expenses', data).then((r) => r.data),
  void: (id: string) => api.post(`/expenses/${id}/void`).then((r) => r.data),
};

// ---------- Reports ----------
export const reportsApi = {
  stockValuation: () => api.get('/reports/stock-valuation').then((r) => r.data),
  sales: (from?: string, to?: string) => api.get('/reports/sales', { params: { from, to } }).then((r) => r.data),
  purchases: (from?: string, to?: string) =>
    api.get('/reports/purchases', { params: { from, to } }).then((r) => r.data),
  expenses: (from?: string, to?: string) =>
    api.get('/reports/expenses', { params: { from, to } }).then((r) => r.data),
  movements: (productId?: string) => api.get('/reports/movements', { params: { productId } }).then((r) => r.data),
  products: (): Promise<ProductsReport> => api.get('/reports/products').then((r) => r.data),
  customers: (): Promise<CustomersReport> => api.get('/reports/customers').then((r) => r.data),
  profit: (from?: string, to?: string): Promise<ProfitReport> =>
    api.get('/reports/profit', { params: { from, to } }).then((r) => r.data),
};

// ---------- Users & Roles ----------
export const usersApi = {
  list: (): Promise<User[]> => api.get('/users').then((r) => r.data),
  paged: (paging: PageQuery): Promise<Paginated<User>> => api.get('/users', { params: paging }).then((r) => r.data),
  create: (data: { username: string; email: string; password: string; fullName: string; roleIds?: string[] }) =>
    api.post('/users', data).then((r) => r.data),
  update: (id: string, data: Partial<User> & { roleIds?: string[] }) =>
    api.patch(`/users/${id}`, data).then((r) => r.data),
  remove: (id: string) => api.delete(`/users/${id}`).then((r) => r.data),
};

export const rolesApi = {
  list: (): Promise<Role[]> => api.get('/roles').then((r) => r.data),
  permissions: (): Promise<Permission[]> => api.get('/roles/permissions').then((r) => r.data),
  create: (data: { name: string; description?: string; permissionIds?: string[] }) =>
    api.post('/roles', data).then((r) => r.data),
  update: (id: string, data: { name: string; description?: string | null; permissionIds?: string[] }) =>
    api.patch(`/roles/${id}`, data).then((r) => r.data),
};

// ---------- Settings ----------
export const settingsApi = {
  list: () => api.get('/settings').then((r) => r.data),
  upsert: (key: string, value: string) => api.put('/settings', { key, value }).then((r) => r.data),
};

// ---------- Audit Log ----------
export const auditLogApi = {
  list: (entityType?: string) => api.get('/audit-log', { params: { entityType } }).then((r) => r.data),
};

// ---------- Delivery Receipts ----------
export type DeliveryReceiptHeader = {
  deliveryAddress?: string;
  deliveryDate?: string;
  deliveredBy?: string;
  receivedBy?: string;
  vehicleNo?: string;
  remarks?: string;
};

export const deliveryReceiptsApi = {
  list: (saleId?: string): Promise<DeliveryReceipt[]> =>
    api.get('/delivery-receipts', { params: { saleId } }).then((r) => r.data),
  paged: (paging: PageQuery): Promise<Paginated<DeliveryReceipt>> =>
    api.get('/delivery-receipts', { params: paging }).then((r) => r.data),
  get: (id: string): Promise<DeliveryReceipt> => api.get(`/delivery-receipts/${id}`).then((r) => r.data),
  deliverable: (saleId: string): Promise<DeliverableSale> =>
    api.get(`/delivery-receipts/deliverable/${saleId}`).then((r) => r.data),
  summary: (params?: { from?: string; to?: string; status?: 'PENDING' | 'DELIVERED' }): Promise<DeliverySummary> =>
    api.get('/delivery-receipts/summary', { params }).then((r) => r.data),
  create: (data: DeliveryReceiptHeader & { saleId: string; items: Array<{ saleItemId: string; quantity: number }> }): Promise<DeliveryReceipt> =>
    api.post('/delivery-receipts', data).then((r) => r.data),
  update: (id: string, data: DeliveryReceiptHeader): Promise<DeliveryReceipt> =>
    api.patch(`/delivery-receipts/${id}`, data).then((r) => r.data),
  markDelivered: (id: string, receivedBy?: string): Promise<DeliveryReceipt> =>
    api.post(`/delivery-receipts/${id}/deliver`, receivedBy ? { receivedBy } : {}).then((r) => r.data),
  cancel: (id: string): Promise<DeliveryReceipt> => api.post(`/delivery-receipts/${id}/cancel`).then((r) => r.data),
};
