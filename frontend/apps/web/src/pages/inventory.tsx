import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Layout } from '../components/Layout';
import { useProtectedRoute } from '../components/ProtectedRoute';
import { Card, Table } from '@erp/ui';
import { getProducts } from '@erp/sdk';

export default function InventoryPage() {
  useProtectedRoute();

  const { data: products = [], isLoading } = useQuery({
    queryKey: ['products'],
    queryFn: getProducts,
  });

  return (
    <Layout title="Inventory">
      <div className="mb-6">
        <p className="text-gray-600">Total Products: {products.length}</p>
      </div>

      <Card>
        <Table
          isLoading={isLoading}
          columns={[
            { key: 'sku', label: 'SKU' },
            { key: 'name', label: 'Product Name' },
            { key: 'description', label: 'Description' },
            {
              key: 'cost_price',
              label: 'Cost Price',
              render: (v) => `$${v.toFixed(2)}`,
            },
            {
              key: 'selling_price',
              label: 'Selling Price',
              render: (v) => `$${v.toFixed(2)}`,
            },
            {
              key: 'status',
              label: 'Status',
              render: (status) => (
                <span
                  className={`px-3 py-1 rounded text-sm font-medium ${
                    status === 'active'
                      ? 'bg-green-100 text-green-800'
                      : 'bg-gray-100 text-gray-800'
                  }`}
                >
                  {status}
                </span>
              ),
            },
          ]}
          data={products}
          emptyMessage="No products found"
        />
      </Card>
    </Layout>
  );
}
