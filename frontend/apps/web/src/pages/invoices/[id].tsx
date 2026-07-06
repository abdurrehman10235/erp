import React, { useState } from 'react';
import { useRouter } from 'next/router';
import { useQuery } from '@tanstack/react-query';
import { Layout } from '../../components/Layout';
import { useProtectedRoute } from '../../components/ProtectedRoute';
import { Card, Button, Input, Modal } from '@erp/ui';
import { getInvoice, payInvoice } from '@erp/sdk';

export default function InvoiceDetailPage() {
  useProtectedRoute();
  const router = useRouter();
  const { id } = router.query;

  const { data: invoice, isLoading, refetch } = useQuery({
    queryKey: ['invoice', id],
    queryFn: () => getInvoice(id as string),
    enabled: !!id,
  });

  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');

  const handlePayment = async () => {
    setError('');
    setIsProcessing(true);

    try {
      const amount = parseFloat(paymentAmount);
      if (!amount || amount <= 0 || amount > (invoice?.total || 0)) {
        setError('Invalid payment amount');
        setIsProcessing(false);
        return;
      }

      await payInvoice(id as string, {
        amount,
        paymentMethod,
      });

      setShowPaymentModal(false);
      setPaymentAmount('');
      refetch();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to process payment');
    } finally {
      setIsProcessing(false);
    }
  };

  if (isLoading) return <Layout title="Loading...">Loading invoice...</Layout>;
  if (!invoice) return <Layout title="Not Found">Invoice not found</Layout>;

  const remaining = invoice.total;
  const isPaid = invoice.status === 'paid';

  return (
    <Layout title={`Invoice ${invoice.invoice_number}`}>
      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2">
          <Card>
            <div className="flex justify-between items-start mb-6">
              <div>
                <h2 className="text-2xl font-bold">{invoice.invoice_number}</h2>
                <p className="text-gray-600">Customer ID: {invoice.customer_id}</p>
              </div>
              <span
                className={`px-4 py-2 rounded font-medium text-white ${
                  isPaid ? 'bg-green-600' : 'bg-orange-600'
                }`}
              >
                {isPaid ? 'PAID' : 'UNPAID'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-6 mb-6 pb-6 border-b">
              <div>
                <p className="text-gray-600 text-sm mb-1">Invoice Date</p>
                <p className="font-semibold">{new Date(invoice.invoice_date).toLocaleDateString()}</p>
              </div>
              <div>
                <p className="text-gray-600 text-sm mb-1">Due Date</p>
                <p className="font-semibold">{new Date(invoice.invoice_date).toLocaleDateString()}</p>
              </div>
            </div>

            <div className="mb-6">
              <h3 className="text-lg font-semibold mb-4">Line Items</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-100">
                    <tr>
                      <th className="text-left px-4 py-2">Description</th>
                      <th className="text-right px-4 py-2">Qty</th>
                      <th className="text-right px-4 py-2">Price</th>
                      <th className="text-right px-4 py-2">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b">
                      <td className="px-4 py-2">Sample Line Item</td>
                      <td className="text-right px-4 py-2">1</td>
                      <td className="text-right px-4 py-2">$100.00</td>
                      <td className="text-right px-4 py-2">$100.00</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </Card>
        </div>

        {/* Totals & Payment */}
        <div className="space-y-4">
          <Card>
            <h3 className="text-lg font-semibold mb-4">Summary</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span>Subtotal:</span>
                <span>${invoice.subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>Tax:</span>
                <span>${invoice.tax.toFixed(2)}</span>
              </div>
              <div className="border-t pt-3 flex justify-between font-bold text-lg">
                <span>Total:</span>
                <span className="text-blue-600">${invoice.total.toFixed(2)}</span>
              </div>
            </div>
          </Card>

          {!isPaid && (
            <Card>
              <p className="text-sm text-gray-600 mb-2">Amount Due</p>
              <p className="text-2xl font-bold text-orange-600 mb-4">${remaining.toFixed(2)}</p>
              <Button
                variant="primary"
                onClick={() => setShowPaymentModal(true)}
                className="w-full"
              >
                Record Payment
              </Button>
            </Card>
          )}

          {isPaid && (
            <Card className="bg-green-50">
              <p className="text-green-700 font-semibold">✓ This invoice is fully paid</p>
            </Card>
          )}
        </div>
      </div>

      {/* Payment Modal */}
      <Modal
        isOpen={showPaymentModal}
        onClose={() => setShowPaymentModal(false)}
        title="Record Payment"
      >
        {error && <div className="bg-red-100 text-red-700 p-3 rounded mb-4 text-sm">{error}</div>}
        <div className="space-y-4">
          <div>
            <p className="text-gray-600 text-sm mb-2">Amount Due: ${remaining.toFixed(2)}</p>
            <Input
              label="Payment Amount"
              type="number"
              min="0"
              step="0.01"
              max={remaining}
              value={paymentAmount}
              onChange={(e) => setPaymentAmount(e.target.value)}
              placeholder="0.00"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Payment Method</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded"
            >
              <option value="cash">Cash</option>
              <option value="check">Check</option>
              <option value="credit_card">Credit Card</option>
              <option value="bank_transfer">Bank Transfer</option>
            </select>
          </div>
          <div className="flex gap-2 justify-end">
            <Button variant="secondary" onClick={() => setShowPaymentModal(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={handlePayment}
              isLoading={isProcessing}
              disabled={!paymentAmount}
            >
              Confirm Payment
            </Button>
          </div>
        </div>
      </Modal>
    </Layout>
  );
}
