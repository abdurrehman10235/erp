import { client } from './client';

export interface InvoiceLineItem {
  id: string;
  invoice_id: string;
  description: string;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface Invoice {
  id: string;
  tenant_id: string;
  customer_id: string;
  invoice_number: string;
  invoice_date: string;
  due_date: string;
  subtotal: number;
  tax: number;
  total: number;
  status: 'draft' | 'sent' | 'paid' | 'overdue';
  created_at: string;
  updated_at?: string;
}

export interface CreateInvoiceRequest {
  customerId: string;
  invoiceDate: string;
  dueDate: string;
  lineItems: Array<{
    description: string;
    quantity: number;
    unitPrice: number;
  }>;
}

export interface PaymentRequest {
  amount: number;
  paymentMethod: string;
}

export const getInvoices = async (): Promise<Invoice[]> => {
  const response = await client.get<{ success: boolean; data: Invoice[] }>('/sales/invoices');
  return response.data.data || [];
};

export const getInvoice = async (id: string): Promise<Invoice> => {
  const response = await client.get<{ success: boolean; data: Invoice }>(`/sales/invoices/${id}`);
  return response.data.data;
};

export const createInvoice = async (data: CreateInvoiceRequest): Promise<Invoice> => {
  const response = await client.post<{ success: boolean; data: Invoice }>('/sales/invoices', data);
  return response.data.data;
};

export const payInvoice = async (id: string, payment: PaymentRequest): Promise<void> => {
  await client.post(`/sales/invoices/${id}/payment`, payment);
};

export const getCustomers = async () => {
  const response = await client.get<{ success: boolean; data: any[] }>('/sales/customers');
  return response.data.data || [];
};

export const createCustomer = async (data: { name: string; email: string; phone: string }) => {
  const response = await client.post<{ success: boolean; data: any }>('/sales/customers', data);
  return response.data.data;
};
