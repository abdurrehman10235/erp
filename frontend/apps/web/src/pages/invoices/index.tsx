import React from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Layout } from '../components/Layout';
import { useProtectedRoute } from '../components/ProtectedRoute';
import { Card, Table, Button } from '@erp/ui';
import { getInvoices } from '@erp/sdk';

export default function InvoicesPage() {
  useProtectedRoute();

  const { data: invoices = [], isLoading, refetch } = useQuery({
    queryKey: ['invoices'],
    queryFn: getInvoices,
  });

  return (
    <Layout title="Invoices">
      <div className="mb-6 flex justify-between items-center">
        <div>
          <p className="text-gray-600">Total Invoices: {invoices.length}</p>
        </div>
        <Link href="/invoices/new">
          <Button variant="primary">+ New Invoice</Button>
        </Link>
      </div>

      <Card>
        <Table
          isLoading={isLoading}
          columns={[
            { key: 'invoice_number', label: 'Invoice #' },
            { key: 'customer_id', label: 'Customer' },
            {
              key: 'invoice_date',
              label: 'Date',
              render: (date) => new Date(date).toLocaleDateString(),
            },
            {
              key: 'due_date',
              label: 'Due Date',
              render: (date) => new Date(date).toLocaleDateString(),
            },
            { key: 'total', label: 'Amount', render: (v) => `$${v.toFixed(2)}` },
            {
              key: 'status',
              label: 'Status',
              render: (status) => (
                <span
                  className={`px-3 py-1 rounded text-sm font-medium ${
                    status === 'paid'
                      ? 'bg-green-100 text-green-800'
                      : status === 'draft'
                      ? 'bg-gray-100 text-gray-800'
                      : 'bg-orange-100 text-orange-800'
                  }`}
                >
                  {status}
                </span>
              ),
            },
            {
              key: 'id',
              label: 'Action',
              render: (id) => (
                <Link href={`/invoices/${id}`} className="text-blue-600 hover:text-blue-800">
                  View
                </Link>
              ),
            },
          ]}
          data={invoices}
          emptyMessage="No invoices found"
        />
      </Card>
    </Layout>
  );
}
