import React from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { Layout } from '../components/Layout';
import { useProtectedRoute } from '../components/ProtectedRoute';
import { Card, Table } from '@erp/ui';
import { getTotalRevenue, getCashBalance, getRevenueReport, getInvoices } from '@erp/sdk';

export default function DashboardPage() {
  useProtectedRoute();

  const { data: totalRevenue = 0, isLoading: isLoadingRevenue } = useQuery({
    queryKey: ['totalRevenue'],
    queryFn: getTotalRevenue,
  });

  const { data: cashBalance = 0, isLoading: isLoadingCash } = useQuery({
    queryKey: ['cashBalance'],
    queryFn: getCashBalance,
  });

  const { data: invoices = [], isLoading: isLoadingInvoices } = useQuery({
    queryKey: ['invoices'],
    queryFn: getInvoices,
  });

  const unpaidInvoices = invoices.filter((inv) => inv.status !== 'paid');
  const totalOutstanding = unpaidInvoices.reduce((sum, inv) => sum + inv.total, 0);

  return (
    <Layout title="Dashboard">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <Card>
          <p className="text-gray-600 text-sm mb-2">Total Revenue</p>
          <p className="text-3xl font-bold text-green-600">
            {isLoadingRevenue ? '...' : `$${totalRevenue.toFixed(2)}`}
          </p>
        </Card>

        <Card>
          <p className="text-gray-600 text-sm mb-2">Cash Balance</p>
          <p className="text-3xl font-bold text-blue-600">
            {isLoadingCash ? '...' : `$${cashBalance.toFixed(2)}`}
          </p>
        </Card>

        <Card>
          <p className="text-gray-600 text-sm mb-2">Outstanding Invoices</p>
          <p className="text-3xl font-bold text-orange-600">{unpaidInvoices.length}</p>
          <p className="text-sm text-gray-500">${totalOutstanding.toFixed(2)}</p>
        </Card>

        <Card>
          <p className="text-gray-600 text-sm mb-2">Total Invoices</p>
          <p className="text-3xl font-bold text-purple-600">{invoices.length}</p>
        </Card>
      </div>

      <div>
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold">Recent Invoices</h2>
          <Link href="/invoices/new" className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700">
            + New Invoice
          </Link>
        </div>

        <Card>
          <Table
            isLoading={isLoadingInvoices}
            columns={[
              { key: 'invoice_number', label: 'Invoice #' },
              { key: 'customer_id', label: 'Customer' },
              { key: 'total', label: 'Total', render: (v) => `$${v.toFixed(2)}` },
              {
                key: 'status',
                label: 'Status',
                render: (status) => (
                  <span
                    className={`px-3 py-1 rounded text-sm font-medium ${
                      status === 'paid' ? 'bg-green-100 text-green-800' : 'bg-orange-100 text-orange-800'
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
                  <Link href={`/invoices/${id}`} className="text-blue-600 hover:text-blue-800 font-medium">
                    View
                  </Link>
                ),
              },
            ]}
            data={invoices.slice(0, 10)}
            emptyMessage="No invoices yet"
          />
        </Card>
      </div>
    </Layout>
  );
}
