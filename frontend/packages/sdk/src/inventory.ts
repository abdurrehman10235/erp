import { client } from './client';

export interface Product {
  id: string;
  tenant_id: string;
  sku: string;
  name: string;
  description: string;
  cost_price: number;
  selling_price: number;
  status: string;
  created_at: string;
}

export interface StockLevel {
  id: string;
  tenant_id: string;
  product_id: string;
  warehouse_id: string;
  quantity: number;
  reserved_quantity: number;
  reorder_point: number;
  last_updated: string;
}

export const getProducts = async (): Promise<Product[]> => {
  const response = await client.get<{ success: boolean; data: Product[] }>('/inventory/products');
  return response.data.data || [];
};

export const getStockLevels = async (): Promise<StockLevel[]> => {
  const response = await client.get<{ success: boolean; data: StockLevel[] }>(
    '/inventory/stock-levels'
  );
  return response.data.data || [];
};

export const createProduct = async (data: {
  sku: string;
  name: string;
  description: string;
  costPrice: number;
  sellingPrice: number;
}): Promise<Product> => {
  const response = await client.post<{ success: boolean; data: Product }>('/inventory/products', data);
  return response.data.data;
};
